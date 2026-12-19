import { hostCall } from '@jieapi/plugin-sdk';
import { httpRequest } from './net';
import * as ne from './netease';

/**
 * 自制音乐库（Aurora Vault）。
 *
 * 对接用户自建的音乐库服务 `https://test.300077.xyz/music/`：
 * - 曲库全部免费，以 FLAC 无损为主，支持 Range 流式播放；
 * - 接口只提供曲目元数据，不提供封面，这里按同一网易云歌曲 id 批量补封面并落盘缓存；
 * - 任何网络失败都抛出可读的中文原因，由页面给出重试，不拖垮其它界面。
 */
export const VAULT_BASE = 'https://test.300077.xyz/music';
/**
 * 接口线路：真机蜂窝网络下 HTTPS 域名偶发 TLS 握手超时，因此 API 按顺序自动回退到
 * HTTP 域名与 IP 直连；媒体 URL 仍统一使用 HTTPS 域名（宿主 CSP 的 media-src 只放行 https）。
 */
const API_BASES = [VAULT_BASE, 'http://test.300077.xyz/music', 'http://38.76.190.114/music'];
const BASE_COOLDOWN = 3 * 60 * 1000;
/** 注意：宿主 host.http.request 的 timeout 单位是「秒」，合法范围 1..60，不能传毫秒。 */
const API_TIMEOUT = 10;
const COVER_BUDGET = 4500;
const COVER_BATCH_TIMEOUT = 4;
const UA =
  'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const COVERS_PATH = 'data://musiclib-covers.json';
const STATS_TTL = 30000;
const LIST_TTL = 60000;
const URL_TTL = 10 * 60 * 1000;

/** 每个节点失败后的冷却截止时间；优先走最近可用的节点，避免每次都等超时。 */
const baseCooldown = new Map<string, number>();
let preferredBase = '';

export interface VaultStats {
  songs: number;
  totalBytes: number;
  totalGb: number;
  withLyric: number;
  fetchedAt: number;
}

export interface VaultList {
  total: number;
  items: ne.Track[];
}

interface RawItem {
  id?: number;
  name?: string;
  artist?: string;
  album?: string;
  duration?: number;
  fee?: number;
  br?: number;
  level?: string;
  size?: number;
  has_lyric?: number | boolean;
}

interface RawList {
  total?: number;
  items?: RawItem[];
}

let statsCache: { at: number; value: VaultStats } | null = null;
const listCache = new Map<string, { at: number; value: VaultList }>();
const urlCache = new Map<number, { at: number; url: string }>();

function describeNetworkError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  if (/timeout|timed out|time out/i.test(text)) return '连接自制音乐库超时（已尝试备用线路），请稍后重试';
  return '无法连接自制音乐库（已尝试备用线路），请检查网络后重试';
}

function orderedBases(): string[] {
  const now = Date.now();
  const all = [...API_BASES];
  const alive = all.filter((base) => (baseCooldown.get(base) ?? 0) <= now);
  const cooling = all.filter((base) => (baseCooldown.get(base) ?? 0) > now);
  const head = preferredBase && alive.includes(preferredBase) ? [preferredBase] : [];
  return [...head, ...alive.filter((base) => base !== preferredBase), ...cooling];
}

async function fetchFromBase(base: string, path: string, timeout: number): Promise<string> {
  const response = await httpRequest(`${base}${path}`, {
    headers: {
      'User-Agent': UA,
      Accept: 'application/json',
      Referer: `${base}/`
    },
    timeout
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`自制音乐库返回异常（HTTP ${response.status}）`);
  }
  if (!response.body || !response.body.trim()) {
    throw new Error('自制音乐库返回了空响应');
  }
  return response.body;
}

async function vaultGet<T>(path: string, timeout = API_TIMEOUT): Promise<T> {
  const bases = orderedBases();
  let lastError: unknown = null;
  for (const base of bases) {
    try {
      const body = await fetchFromBase(base, path, timeout);
      let parsed: T;
      try {
        parsed = JSON.parse(body) as T;
      } catch {
        throw new Error('自制音乐库返回的数据格式异常');
      }
      preferredBase = base;
      baseCooldown.delete(base);
      return parsed;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      // 结构性错误（4xx/格式异常）换节点也没用，直接抛出；网络/超时/5xx 冷却后尝试下一线路。
      if (/^自制音乐库返回(异常（HTTP 4\d\d）|的数据格式异常|了空响应)/.test(message)) {
        throw new Error(message);
      }
      baseCooldown.set(base, Date.now() + BASE_COOLDOWN);
      if (preferredBase === base) preferredBase = '';
    }
  }
  throw new Error(describeNetworkError(lastError));
}

function encodeUrl(raw: string): string {
  try {
    return encodeURI(decodeURI(raw));
  } catch {
    return encodeURI(raw);
  }
}

function normalizeMediaUrl(raw: string | undefined): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  let url = value;
  if (url.startsWith('/')) {
    // 接口返回 /media/xxx.flac（相对 /music 挂载点）；也兼容直接带 /music 前缀的路径。
    url = url.startsWith('/music/') ? `${VAULT_BASE}${url.slice('/music'.length)}` : `${VAULT_BASE}${url}`;
  }
  url = url.replace(/^http:\/\//, 'https://');
  if (!/^https:\/\//i.test(url)) return '';
  return encodeUrl(url);
}

// ---------------------------------------------------------------------------
// 封面补全：按网易云歌曲 id 批量查询并缓存到数据目录
// ---------------------------------------------------------------------------
let covers: Record<string, string> | null = null;
let coverLoading: Promise<Record<string, string>> | null = null;

async function loadCovers(): Promise<Record<string, string>> {
  if (covers) return covers;
  if (!coverLoading) {
    coverLoading = (async () => {
      const map: Record<string, string> = {};
      try {
        const file = await hostCall('host.fs.read', { path: COVERS_PATH });
        const parsed = JSON.parse(file.content) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          for (const [key, value] of Object.entries(parsed)) {
            if (/^\d+$/.test(key) && typeof value === 'string' && /^https:\/\//.test(value)) {
              map[key] = value;
            }
          }
        }
      } catch {
        // 首次使用还没有缓存文件。
      }
      covers = map;
      return map;
    })();
  }
  return coverLoading;
}

async function enrichCovers(tracks: ne.Track[]): Promise<ne.Track[]> {
  if (!tracks.length) return tracks;
  const map = await loadCovers();
  const missing: number[] = [];
  for (const track of tracks) {
    const hit = map[String(track.id)];
    if (hit) track.cover = hit;
    else if (!track.cover) missing.push(track.id);
  }
  if (!missing.length) return tracks;

  let changed = false;
  const deadline = Date.now() + COVER_BUDGET;
  // 每批 40 首，避免接口 URL 过长；单批失败不影响其它批次与列表本身。
  // 总耗时限制在 COVER_BUDGET 内：封面是锦上添花，绝不能拖慢曲库列表本身。
  for (let i = 0; i < missing.length; i += 40) {
    const remain = deadline - Date.now();
    if (remain < 600) break;
    const chunk = missing.slice(i, i + 40);
    try {
      const coverTimeout = Math.max(1, Math.min(COVER_BATCH_TIMEOUT, Math.round(remain / 1000)));
      const details = await ne.songDetail(chunk, coverTimeout);
      for (const detail of details) {
        const cover = (detail.cover || '').replace(/^http:\/\//, 'https://');
        if (cover && /^https:\/\//.test(cover)) {
          map[String(detail.id)] = cover;
          changed = true;
        }
      }
    } catch {
      // 网易云侧封面接口异常时保持空封面（页面有渐变色兜底），不影响曲库浏览与播放。
    }
  }

  if (changed) {
    const keys = Object.keys(map);
    if (keys.length > 800) {
      for (const key of keys.slice(0, keys.length - 800)) delete map[key];
    }
    await hostCall('host.fs.write', { path: COVERS_PATH, content: JSON.stringify(map) }).catch(
      () => undefined
    );
  }
  for (const track of tracks) {
    if (!track.cover) track.cover = map[String(track.id)] ?? '';
  }
  return tracks;
}

// ---------------------------------------------------------------------------
// 对外接口
// ---------------------------------------------------------------------------
function toTrack(raw: RawItem): ne.Track {
  const level = typeof raw.level === 'string' && raw.level ? raw.level.slice(0, 20) : 'lossless';
  return {
    id: Math.max(0, Math.trunc(Number(raw.id) || 0)),
    name: String(raw.name ?? '').slice(0, 200),
    artist: String(raw.artist ?? '').slice(0, 200),
    album: String(raw.album ?? '').slice(0, 200),
    duration: Math.max(0, Math.round(Number(raw.duration) || 0)),
    cover: '',
    // 曲库曲目全部免费：fee 置 0，界面不会显示 VIP 标记，也不会被当成受限曲。
    fee: 0,
    artistIds: [],
    albumId: 0,
    source: 'library',
    level,
    br: Math.max(0, Math.round(Number(raw.br) || 0)),
    size: Math.max(0, Math.round(Number(raw.size) || 0)),
    hasLyric: raw.has_lyric === undefined ? true : Boolean(raw.has_lyric)
  };
}

export async function vaultStats(): Promise<VaultStats> {
  if (statsCache && Date.now() - statsCache.at < STATS_TTL) return statsCache.value;
  const raw = await vaultGet<{
    songs?: number;
    total_bytes?: number;
    total_gb?: number;
    with_lyric?: number;
  }>('/api/stats');
  const value: VaultStats = {
    songs: Math.max(0, Math.trunc(Number(raw.songs) || 0)),
    totalBytes: Math.max(0, Math.trunc(Number(raw.total_bytes) || 0)),
    totalGb: Math.max(0, Number(raw.total_gb) || 0),
    withLyric: Math.max(0, Math.trunc(Number(raw.with_lyric) || 0)),
    fetchedAt: Date.now()
  };
  statsCache = { at: Date.now(), value };
  return value;
}

export async function vaultList(params: {
  limit?: number;
  offset?: number;
  sort?: 'pop' | 'new';
  keyword?: string;
} = {}): Promise<VaultList> {
  const keyword = (params.keyword ?? '').trim().slice(0, 60);
  const sort = params.sort === 'new' ? 'new' : 'pop';
  const limit = Math.min(Math.max(Math.trunc(Number(params.limit) || 100), 1), 200);
  const offset = Math.max(0, Math.trunc(Number(params.offset) || 0));
  const key = `${keyword ? 'q' : 'l'}|${keyword}|${sort}|${limit}|${offset}`;
  const cached = listCache.get(key);
  if (cached && Date.now() - cached.at < LIST_TTL) return cached.value;

  const path = keyword
    ? `/api/search?q=${encodeURIComponent(keyword)}&limit=${limit}`
    : `/api/list?limit=${limit}&offset=${offset}&sort=${sort}`;
  const raw = await vaultGet<RawList>(path);
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map(toTrack)
    .filter((track) => track.id > 0 && track.name);
  const total = Math.max(0, Math.trunc(Number(raw.total) || items.length));
  await enrichCovers(items);
  const value: VaultList = { total, items };
  // 封面未补全时不写入列表缓存，下次进入曲库会继续补封面（已补全的会命中封面缓存）。
  const coversIncomplete = items.some((track) => !track.cover);
  if (!coversIncomplete) {
    if (listCache.size >= 24) listCache.clear();
    listCache.set(key, { at: Date.now(), value });
  }
  return value;
}

// ---------------------------------------------------------------------------
// 曲库「网易云 VIP 热歌」：曲库里 fee=1 的网易云 VIP 曲目（按曲库热度排序），
// 不是在线拉取网易云榜单 —— 展示的每一首都能直接从曲库无损播放/下载。
// ---------------------------------------------------------------------------
const VIP_TTL = 60 * 1000;
let vipCache: { at: number; value: ne.Track[] } | null = null;

export async function vaultVipHot(limit = 30): Promise<ne.Track[]> {
  const maxLimit = Math.min(Math.max(Math.trunc(Number(limit) || 30), 1), 60);
  if (vipCache && Date.now() - vipCache.at < VIP_TTL) return vipCache.value.slice(0, maxLimit);

  // 曲库目前数百首，按 200/页最多翻 4 页即可覆盖全库；sort=pop 保持曲库自身的推荐热度顺序。
  const picked: RawItem[] = [];
  for (let page = 0; page < 4 && picked.length < 60; page++) {
    const raw = await vaultGet<RawList>(`/api/list?limit=200&offset=${page * 200}&sort=pop`);
    const pageItems = Array.isArray(raw.items) ? raw.items : [];
    for (const item of pageItems) {
      if (Math.trunc(Number(item.fee)) === 1) picked.push(item);
      if (picked.length >= 60) break;
    }
    const total = Math.max(0, Math.trunc(Number(raw.total) || 0));
    if (pageItems.length < 200 || (total > 0 && (page + 1) * 200 >= total)) break;
  }

  const result: ne.Track[] = [];
  const seen = new Set<number>();
  for (const item of picked) {
    const track = toTrack(item);
    if (!track.id || !track.name || seen.has(track.id)) continue;
    seen.add(track.id);
    // 保留 VIP 标记只为界面角标；曲库曲目仍通过 source='library' 免费播放与下载。
    track.fee = 1;
    result.push(track);
  }
  await enrichCovers(result);
  vipCache = { at: Date.now(), value: result };
  return result.slice(0, maxLimit);
}

export async function vaultSongUrl(id: number): Promise<string> {
  if (!id || !Number.isFinite(id)) throw new Error('缺少歌曲 id');
  const cached = urlCache.get(id);
  if (cached && Date.now() - cached.at < URL_TTL) return cached.url;
  const raw = await vaultGet<{ url?: string }>(`/api/song/${id}`);
  const url = normalizeMediaUrl(raw.url);
  if (!url) throw new Error('自制音乐库没有返回可用的播放地址');
  if (urlCache.size >= 300) urlCache.clear();
  urlCache.set(id, { at: Date.now(), url });
  return url;
}

export async function vaultLyric(id: number): Promise<ne.LyricResult> {
  if (!id || !Number.isFinite(id)) throw new Error('缺少歌曲 id');
  const raw = await vaultGet<{
    lrc?: string;
    tlyric?: string;
    lyric?: string;
    translation?: string;
    yrc?: string;
  }>(`/api/lyric/${id}`);
  return {
    lyric: String(raw.lrc ?? raw.lyric ?? ''),
    translation: String(raw.tlyric ?? raw.translation ?? ''),
    yrc: String(raw.yrc ?? ''),
    romalrc: ''
  };
}

/** 清空内存缓存（手动刷新曲库时调用）。 */
export function clearVaultCache(): void {
  statsCache = null;
  vipCache = null;
  listCache.clear();
  urlCache.clear();
}
