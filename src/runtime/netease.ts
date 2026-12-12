import { hostCall } from '@jieapi/plugin-sdk';
import { httpRequest, requestJson } from './net';

/** 网易云网页版接口。全部为免登录可用的老接口，登录态只用于解锁更高码率与受限曲目。 */
const BASE = 'https://music.163.com';
const API = `${BASE}/api`;
const UA =
  'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';

export interface Track {
  id: number;
  name: string;
  artist: string;
  album: string;
  /** 秒 */
  duration: number;
  cover: string;
  /** 网易云 fee：0 免费、1 VIP、4 购买专辑、8 低音质免费 */
  fee: number;
  artistIds: number[];
  albumId: number;
}

export interface Playlist {
  id: number;
  name: string;
  cover: string;
  trackCount: number;
  creator: string;
}

export interface Artist {
  id: number;
  name: string;
  cover: string;
  albumSize: number;
}

export interface LyricResult {
  lyric: string;
  translation: string;
}

export interface Comment {
  id: number;
  user: string;
  avatar: string;
  content: string;
  liked: number;
  time: number;
}

interface RawSong {
  id: number;
  name: string;
  fee?: number;
  dt?: number;
  duration?: number;
  ar?: Array<{ id: number; name: string }>;
  artists?: Array<{ id: number; name: string }>;
  al?: { id: number; name: string; picUrl?: string; picId?: number };
  album?: { id: number; name: string; picUrl?: string; blurPicUrl?: string; picId?: number };
}

function normalizeCover(url: string | undefined): string {
  if (!url) return '';
  // 网易云 CDN 同时支持 https，统一升级避免被 CSP 拦掉。
  return url.replace(/^http:\/\//, 'https://') + (url.includes('?') ? '&' : '?') + 'param=300y300';
}

/**
 * 搜索结果只给 picId，不给完整图片地址，而网易云图片路径里含一段无法从 picId 推导的哈希，
 * 所以搜索后必须再用 `song/detail` 按 id 批量补封面。
 */
function resolveCover(raw: RawSong): string {
  const album = raw.al ?? raw.album;
  const direct = album?.picUrl ?? (raw.album as { blurPicUrl?: string } | undefined)?.blurPicUrl;
  return direct ? normalizeCover(direct) : '';
}

export function toTrack(raw: RawSong): Track {
  const artists = raw.ar ?? raw.artists ?? [];
  const album = raw.al ?? raw.album;
  return {
    id: raw.id,
    name: raw.name ?? '',
    artist: artists.map((item) => item.name).join(' / '),
    album: album?.name ?? '',
    duration: Math.round((raw.dt ?? raw.duration ?? 0) / 1000),
    cover: resolveCover(raw),
    fee: raw.fee ?? 0,
    artistIds: artists.map((item) => item.id),
    albumId: album?.id ?? 0
  };
}

export async function searchSongs(keyword: string, limit = 30, offset = 0): Promise<Track[]> {
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=1&limit=${limit}&offset=${offset}`;
  const data = await requestJson<{ result?: { songs?: RawSong[] } }>(url);
  const tracks = (data.result?.songs ?? []).map(toTrack);
  return enrichCovers(tracks);
}

/** 搜索接口不带封面地址，按 id 批量补一次；失败时保留原结果，不影响列表可用性。 */
async function enrichCovers(tracks: Track[]): Promise<Track[]> {
  const missing = tracks.filter((item) => !item.cover).map((item) => item.id);
  if (missing.length === 0) return tracks;
  try {
    const url = `${API}/song/detail/?ids=${encodeURIComponent(JSON.stringify(missing.slice(0, 100)))}`;
    const data = await requestJson<{ songs?: RawSong[] }>(url);
    const covers = new Map<number, string>();
    for (const raw of data.songs ?? []) {
      const cover = resolveCover(raw);
      if (cover) covers.set(raw.id, cover);
    }
    return tracks.map((item) => (item.cover ? item : { ...item, cover: covers.get(item.id) ?? '' }));
  } catch {
    return tracks;
  }
}

export async function searchPlaylists(keyword: string, limit = 20): Promise<Playlist[]> {
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=1000&limit=${limit}`;
  const data = await requestJson<{
    result?: { playlists?: Array<{ id: number; name: string; coverImgUrl?: string; trackCount?: number; creator?: { nickname?: string } }> };
  }>(url);
  return (data.result?.playlists ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: normalizeCover(item.coverImgUrl),
    trackCount: item.trackCount ?? 0,
    creator: item.creator?.nickname ?? ''
  }));
}

export async function searchArtists(keyword: string, limit = 20): Promise<Artist[]> {
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=100&limit=${limit}`;
  const data = await requestJson<{
    result?: { artists?: Array<{ id: number; name: string; picUrl?: string; albumSize?: number }> };
  }>(url);
  return (data.result?.artists ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: normalizeCover(item.picUrl),
    albumSize: item.albumSize ?? 0
  }));
}

/** 搜索建议；接口返回专辑/歌手/歌单混合结果，这里只取文本关键词用于补全。 */
export async function searchSuggest(keyword: string): Promise<string[]> {
  const url = `${API}/search/suggest/web?limit=8&s=${encodeURIComponent(keyword)}`;
  const data = await requestJson<{
    result?: {
      songs?: Array<{ name: string }>;
      artists?: Array<{ name: string }>;
      albums?: Array<{ name: string }>;
      playlists?: Array<{ name: string }>;
    };
  }>(url);
  const words = [
    ...(data.result?.songs ?? []).map((item) => item.name),
    ...(data.result?.artists ?? []).map((item) => item.name),
    ...(data.result?.albums ?? []).map((item) => item.name),
    ...(data.result?.playlists ?? []).map((item) => item.name)
  ];
  return Array.from(new Set(words.filter(Boolean))).slice(0, 8);
}

export async function songDetail(ids: number[]): Promise<Track[]> {
  if (ids.length === 0) return [];
  const c = JSON.stringify(ids.map((id) => ({ id })));
  const url = `${API}/v3/song/detail?c=${encodeURIComponent(c)}`;
  const data = await requestJson<{ songs?: RawSong[] }>(url);
  return (data.songs ?? []).map(toTrack);
}

export async function playlistDetail(id: number): Promise<{ playlist: Playlist; tracks: Track[] }> {
  const url = `${API}/v6/playlist/detail?id=${id}&n=1000&s=0`;
  const data = await requestJson<{
    playlist?: {
      id: number;
      name: string;
      coverImgUrl?: string;
      trackCount?: number;
      creator?: { nickname?: string };
      tracks?: RawSong[];
    };
  }>(url);
  const playlist = data.playlist;
  if (!playlist) throw new Error('歌单不存在或已下架');
  return {
    playlist: {
      id: playlist.id,
      name: playlist.name,
      cover: normalizeCover(playlist.coverImgUrl),
      trackCount: playlist.trackCount ?? playlist.tracks?.length ?? 0,
      creator: playlist.creator?.nickname ?? ''
    },
    tracks: (playlist.tracks ?? []).map(toTrack)
  };
}

export async function albumDetail(id: number): Promise<{ album: Playlist; tracks: Track[] }> {
  const url = `${API}/v1/album/${id}`;
  const data = await requestJson<{
    album?: { id: number; name: string; picUrl?: string; size?: number; artist?: { name?: string } };
    songs?: RawSong[];
  }>(url);
  const album = data.album;
  if (!album) throw new Error('专辑不存在');
  return {
    album: {
      id: album.id,
      name: album.name,
      cover: normalizeCover(album.picUrl),
      trackCount: album.size ?? data.songs?.length ?? 0,
      creator: album.artist?.name ?? ''
    },
    tracks: (data.songs ?? []).map(toTrack)
  };
}

export async function artistTopSongs(id: number): Promise<Track[]> {
  const url = `${API}/v1/artist/songs?id=${id}&offset=0&limit=50`;
  const data = await requestJson<{ songs?: RawSong[] }>(url);
  return (data.songs ?? []).map(toTrack);
}

export async function artistAlbums(id: number): Promise<Playlist[]> {
  const url = `${API}/artist/albums/${id}?limit=50&offset=0`;
  const data = await requestJson<{
    hotAlbums?: Array<{ id: number; name: string; picUrl?: string; size?: number }>;
  }>(url);
  return (data.hotAlbums ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: normalizeCover(item.picUrl),
    trackCount: item.size ?? 0,
    creator: ''
  }));
}

export async function lyric(id: number): Promise<LyricResult> {
  const url = `${API}/song/lyric?id=${id}&lv=-1&kv=-1&tv=-1`;
  const data = await requestJson<{
    lrc?: { lyric?: string };
    tlyric?: { lyric?: string };
  }>(url);
  return {
    lyric: data.lrc?.lyric ?? '',
    translation: data.tlyric?.lyric ?? ''
  };
}

/** 歌曲评论；热评在前。 */
export async function comments(songId: number, offset = 0, limit = 20): Promise<Comment[]> {
  const url = `${API}/v1/resource/comments/R_SO_4_${songId}?limit=${limit}&offset=${offset}`;
  const data = await requestJson<{
    hotComments?: Array<{
      commentId: number;
      content?: string;
      likedCount?: number;
      time?: number;
      user?: { nickname?: string; avatarUrl?: string };
    }>;
    comments?: Array<{
      commentId: number;
      content?: string;
      likedCount?: number;
      time?: number;
      user?: { nickname?: string; avatarUrl?: string };
    }>;
  }>(url);
  const raw = [...(data.hotComments ?? []), ...(data.comments ?? [])];
  const seen = new Set<number>();
  const result: Comment[] = [];
  for (const item of raw) {
    if (seen.has(item.commentId)) continue;
    seen.add(item.commentId);
    result.push({
      id: item.commentId,
      user: item.user?.nickname ?? '匿名用户',
      avatar: normalizeCover(item.user?.avatarUrl),
      content: item.content ?? '',
      liked: item.likedCount ?? 0,
      time: item.time ?? 0
    });
  }
  return result.slice(0, limit);
}

/** 榜单列表；免登录可用。 */
export async function topLists(): Promise<Array<{ id: number; name: string }>> {
  const data = await requestJson<{ list?: Array<{ id: number; name: string }> }>(`${API}/toplist`);
  return (data.list ?? []).map((item) => ({ id: item.id, name: item.name }));
}

export async function hotSearch(): Promise<string[]> {
  const url = `${API}/search/hot/detail`;
  const data = await requestJson<{ data?: Array<{ searchWord?: string }> }>(url);
  return (data.data ?? []).map((item) => item.searchWord ?? '').filter(Boolean);
}

/** 推荐歌单；免登录可用，作为首页内容来源。 */
export async function recommendPlaylists(limit = 12): Promise<Playlist[]> {
  const url = `${API}/personalized/playlist?limit=${limit}`;
  const data = await requestJson<{
    result?: Array<{ id: number; name: string; picUrl?: string; trackCount?: number; copywriter?: string }>;
  }>(url);
  return (data.result ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: normalizeCover(item.picUrl),
    trackCount: item.trackCount ?? 0,
    creator: item.copywriter ?? ''
  }));
}

export async function similarSongs(id: number): Promise<Track[]> {
  const data = await requestJson<{ songs?: RawSong[] }>(
    `${API}/discovery/simiSong?limit=30&songid=${id}`
  );
  return (data.songs ?? []).map(toTrack);
}

export async function similarPlaylists(id: number): Promise<Playlist[]> {
  const data = await requestJson<{
    playlists?: Array<{ id: number; name: string; coverImgUrl?: string; trackCount?: number; creator?: { nickname?: string } }>;
  }>(`${API}/discovery/simiPlaylist?limit=6&songid=${id}`);
  return (data.playlists ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: normalizeCover(item.coverImgUrl),
    trackCount: item.trackCount ?? 0,
    creator: item.creator?.nickname ?? ''
  }));
}

/**
 * 解析播放直链。
 *
 * 免登录只能走 `outer/url`，它对免费曲返回 302 到 CDN，对受限曲返回 302 到 404 页面。
 * CDN 地址是 http，而插件页 CSP 的 media-src 只放行 https，所以必须把协议升级。
 * 带 cookie 时先问官方接口，拿到的地址码率更高，也能覆盖更多曲目。
 */
export async function resolvePlayUrl(
  id: number,
  cookie: string,
  level: 'standard' | 'higher' | 'exhigh' = 'exhigh'
): Promise<{ url: string; free: boolean }> {
  if (cookie) {
    const br = level === 'standard' ? 128000 : level === 'higher' ? 192000 : 320000;
    const url = `${API}/song/enhance/player/url?ids=%5B${id}%5D&br=${br}`;
    try {
      const data = await requestJson<{
        data?: Array<{ url?: string | null; code?: number; fee?: number }>;
      }>(url, { headers: { Cookie: `os=pc; appver=8.9.70; ${cookie}` } });
      const direct = data.data?.[0]?.url;
      if (direct) return { url: upgradeToHttps(direct), free: false };
    } catch {
      // 登录态失效或接口拒绝时退回免费直链，不向页面暴露失败细节。
    }
  }

  const response = await httpRequest(`${BASE}/song/media/outer/url?id=${id}.mp3`, {
    headers: {
      'User-Agent': UA,
      Referer: `${BASE}/`,
      ...(cookie ? { Cookie: cookie } : {})
    }
  });

  const location = response.headers.location;
  if (response.status >= 300 && response.status < 400 && location) {
    // 受限曲的 302 指向 music.163.com/404 网页，不是音频，必须当失败处理。
    if (/\/404(?:\?|$)/.test(location) || !/\/\/[^/]+\//.test(location)) {
      throw new Error('该曲目需要 VIP 或已下架，扫码登录后可尝试播放');
    }
    return { url: upgradeToHttps(location), free: true };
  }
  throw new Error('该曲目需要 VIP 或已下架，扫码登录后可尝试播放');
}

function upgradeToHttps(url: string): string {
  if (url.startsWith('http://')) return 'https://' + url.slice('http://'.length);
  return url;
}

export async function accountInfo(cookie: string): Promise<{ ok: boolean; nickname: string; userId: number }> {
  const data = await requestJson<{
    account?: { id?: number } | null;
    profile?: { nickname?: string } | null;
  }>(`${API}/nuser/account/get`, { cookie });
  return {
    ok: Boolean(data.account?.id),
    nickname: data.profile?.nickname ?? '',
    userId: data.account?.id ?? 0
  };
}

export async function userPlaylists(cookie: string, userId: number): Promise<Playlist[]> {
  const url = `${API}/user/playlist?uid=${userId}&limit=100&offset=0`;
  const data = await requestJson<{
    playlist?: Array<{ id: number; name: string; coverImgUrl?: string; trackCount?: number; creator?: { nickname?: string } }>;
  }>(url, { cookie });
  return (data.playlist ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: normalizeCover(item.coverImgUrl),
    trackCount: item.trackCount ?? 0,
    creator: item.creator?.nickname ?? ''
  }));
}

export async function dailyRecommend(cookie: string): Promise<Track[]> {
  const data = await requestJson<{ data?: { dailySongs?: RawSong[] } }>(
    `${API}/discovery/recommend/songs`,
    { cookie }
  );
  return (data.data?.dailySongs ?? []).map(toTrack);
}

// ---------------------------------------------------------------------------
// 二维码登录
// ---------------------------------------------------------------------------

export interface QrLoginState {
  /** 801 等待扫码、802 已扫码待确认、803 登录成功、800 二维码过期 */
  code: number;
  message: string;
  /** 803 时返回拼接好的 cookie */
  cookie?: string;
  nickname?: string;
}

/**
 * 取一个登录二维码 key。
 *
 * 扫码页 https://music.163.com/login?codekey=<key> 由用户在系统浏览器里打开；
 * 插件 WebView 会拦截所有外部导航（shouldOverrideUrlLoading 恒为 true），所以不能在页面内跳转。
 */
export async function qrUnikey(): Promise<{ key: string; url: string }> {
  const data = await requestJson<{ unikey?: string; code?: number }>(
    `${API}/login/qrcode/unikey?type=1`
  );
  if (!data.unikey) throw new Error('获取登录二维码失败');
  return { key: data.unikey, url: `${BASE}/login?codekey=${data.unikey}` };
}

/**
 * 轮询扫码状态。
 *
 * 登录成功时接口在 set-cookie 里下发 MUSIC_U 等凭据，宿主不跟随重定向也不自动收 cookie，
 * 所以这里直接读响应头的 set-cookie 拼出 cookie 串。
 */
export async function qrCheck(key: string): Promise<QrLoginState> {
  const url = `${API}/login/qrcode/client/login?key=${encodeURIComponent(key)}&type=1`;
  const response = await httpRequest(url, {
    headers: { 'User-Agent': UA, Referer: `${BASE}/` }
  });
  let body: { code?: number; message?: string; nickname?: string } = {};
  try {
    body = JSON.parse(response.body) as typeof body;
  } catch {
    throw new Error('登录状态解析失败');
  }
  const code = body.code ?? 0;
  const state: QrLoginState = {
    code,
    message: body.message ?? (code === 803 ? '登录成功' : code === 802 ? '已扫码，请在手机上确认' : code === 800 ? '二维码已过期' : '等待扫码')
  };
  if (code === 803) {
    const cookie = collectCookies(response.headers);
    if (!cookie.includes('MUSIC_U=')) throw new Error('登录成功但未拿到凭据，请重试');
    state.cookie = cookie;
    state.nickname = body.nickname ?? '';
  }
  return state;
}

/** 把 set-cookie 里的 name=value 逐个取出，只保留网易云需要的字段。 */
function collectCookies(headers: Record<string, string>): string {
  const raw = headers['set-cookie'] ?? '';
  if (!raw) return '';
  const wanted = new Set(['MUSIC_U', 'MUSIC_A', '__csrf', 'NMTID', '__remember_me']);
  const parts: string[] = [];
  for (const chunk of raw.split(/,(?=\s*[A-Za-z_][A-Za-z0-9_-]*=)/)) {
    const pair = chunk.trim().split(';')[0];
    const name = pair.split('=')[0]?.trim();
    if (!name || !wanted.has(name)) continue;
    parts.push(pair);
  }
  return parts.join('; ');
}

/** 把 cookie 存进宿主的加密键值存储，避免明文落盘到 data://。 */
export async function saveCookie(cookie: string): Promise<void> {
  if (cookie) {
    await hostCall('host.secrets.set', { key: 'netease_cookie', value: cookie });
  } else {
    await hostCall('host.secrets.delete', { key: 'netease_cookie' }).catch(() => undefined);
  }
}

export async function loadCookie(): Promise<string> {
  try {
    const result = await hostCall('host.secrets.get', { key: 'netease_cookie' });
    return result.value ?? '';
  } catch {
    return '';
  }
}
