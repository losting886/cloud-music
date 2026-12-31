import { hostCall } from '@jieapi/plugin-sdk';
import { httpRequest, requestJson } from './net';
import { weapiRequest } from './weapi';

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
  description?: string;
  playCount?: number;
  updateTime?: number;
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

export type CommentSort = 'recommend' | 'hot' | 'new';

export interface CommentSegment {
  type: 'text' | 'emoji';
  text: string;
}

export interface CommentRef {
  user: string;
  content: string;
}

export interface Comment {
  id: number;
  user: string;
  userId: number;
  avatar: string;
  vip: boolean;
  content: string;
  /** 含表情/图片等富文本片段；普通文本为单段 text */
  segments: CommentSegment[];
  liked: number;
  likedByMe: boolean;
  time: number;
  timeStr: string;
  location: string;
  replyCount: number;
  owner: boolean;
  beReplied: CommentRef[];
  floorPreviews: Comment[];
}

export interface CommentListResult {
  sort: CommentSort;
  hot: Comment[];
  comments: Comment[];
  total: number;
  hasMore: boolean;
  cursor: string;
  fallback: boolean;
}

export interface CommentFloorResult {
  comments: Comment[];
  total: number;
  hasMore: boolean;
  time: number;
  ownerComment: Comment | null;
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

interface SearchResponse<T> { code?: number; result?: T }

async function searchRequest<T>(keyword: string, type: number, limit: number, offset = 0): Promise<T | undefined> {
  const q = encodeURIComponent(keyword);
  const size = Math.min(Math.max(limit, 1), 100);
  const start = Math.max(0, offset);
  const urls = [
    `${API}/search/get/web?s=${q}&type=${type}&limit=${size}&offset=${start}&total=true`,
    `${API}/search/pc?s=${q}&type=${type}&offset=${start}&limit=${size}`,
    `${API}/cloudsearch/pc?s=${q}&type=${type}&offset=${start}&limit=${size}`,
    `${API}/search/get?s=${q}&type=${type}&offset=${start}&limit=${size}`
  ];
  let code = 0;
  for (const url of urls) {
    try {
      const data = await requestJson<SearchResponse<T>>(url);
      code = Number(data.code ?? 0);
      if (code === 200 && data.result) return data.result;
    } catch { /* try next */ }
  }
  throw new Error(code === -462 ? '搜索触发风控，请稍后重试或登录后重试' : '搜索服务暂时不可用');
}

export async function searchSongs(keyword: string, limit = 30, offset = 0): Promise<Track[]> {
  const result = await searchRequest<{ songs?: RawSong[] }>(keyword, 1, limit, offset);
  return enrichCovers((result?.songs ?? []).map(toTrack));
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
  const result = await searchRequest<{ playlists?: Array<{ id: number; name: string; coverImgUrl?: string; trackCount?: number; creator?: { nickname?: string } }> }>(keyword, 1000, limit);
  return (result?.playlists ?? []).map((item) => ({ id: item.id, name: item.name, cover: normalizeCover(item.coverImgUrl), trackCount: item.trackCount ?? 0, creator: item.creator?.nickname ?? '' }));
}

export async function searchArtists(keyword: string, limit = 20): Promise<Artist[]> {
  const result = await searchRequest<{ artists?: Array<{ id: number; name: string; picUrl?: string; albumSize?: number }> }>(keyword, 100, limit);
  return (result?.artists ?? []).map((item) => ({ id: item.id, name: item.name, cover: normalizeCover(item.picUrl), albumSize: item.albumSize ?? 0 }));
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

export async function hotSearch(): Promise<string[]> {
  try {
    const data = await requestJson<{ data?: Array<{ searchWord?: string }> }>(`${API}/hotsearchlist/get`);
    const words = (data.data ?? []).map((item) => item.searchWord ?? '').filter(Boolean);
    if (words.length) return Array.from(new Set(words)).slice(0, 20);
  } catch { /* fallback */ }
  return ['周杰伦', '晴天', '林俊杰', '陈奕迅', '薛之谦', '邓紫棋', '毛不易', '华语流行'];
}

export async function topLists(): Promise<Playlist[]> {
  const data = await requestJson<{ list?: Array<{ id: number; name: string; coverImgUrl?: string; description?: string; playCount?: number; updateTime?: number; trackCount?: number }> }>(`${API}/toplist`);
  return (data.list ?? []).map((item) => ({ id: item.id, name: item.name, cover: normalizeCover(item.coverImgUrl), trackCount: item.trackCount ?? 100, creator: '网易云音乐', description: item.description ?? '', playCount: item.playCount ?? 0, updateTime: item.updateTime ?? 0 }));
}

export async function recommendPlaylists(limit = 12): Promise<Playlist[]> {
  const data = await requestJson<{ result?: Array<{ id: number; name: string; picUrl?: string; trackCount?: number; creator?: { nickname?: string }; description?: string; playCount?: number }> }>(`${API}/personalized/playlist?limit=${limit}`);
  return (data.result ?? []).map((item) => ({ id: item.id, name: item.name, cover: normalizeCover(item.picUrl), trackCount: item.trackCount ?? 0, creator: item.creator?.nickname ?? '', description: item.description ?? '', playCount: item.playCount ?? 0 }));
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

/* ── 评论（weapi 新版接口：排序、分页、楼中楼、点赞、发表、回复、删除） ── */

const COMMENT_THREAD = (songId: number): string => `R_SO_4_${songId}`;

function httpsUrl(value: unknown): string {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (text.startsWith('//')) return `https:${text}`;
  return text.replace(/^http:\/\//i, 'https://');
}

function normalizeAvatar(url: unknown): string {
  const raw = httpsUrl(url);
  if (!raw) return '';
  return raw + (raw.includes('?') ? '&' : '?') + 'param=120y120';
}

function commentSegments(raw: { content?: string; richContent?: unknown }): CommentSegment[] {
  const content = raw.content ?? '';
  let rich: unknown = raw.richContent;
  if (typeof rich === 'string') {
    const text = rich.trim();
    if (text.startsWith('[')) {
      try { rich = JSON.parse(text); } catch { rich = null; }
    } else {
      rich = null;
    }
  }
  const segments: CommentSegment[] = [];
  if (Array.isArray(rich) && rich.length) {
    for (const item of rich) {
      if (!item || typeof item !== 'object') continue;
      const node = item as Record<string, unknown>;
      const text = typeof node.text === 'string' ? node.text : '';
      const ext = (node.ext && typeof node.ext === 'object' ? node.ext : {}) as Record<string, unknown>;
      const emoji = typeof ext.emojiUrl === 'string' ? ext.emojiUrl : typeof ext.url === 'string' ? ext.url : '';
      if (emoji && /^https?:/.test(emoji)) {
        segments.push({ type: 'emoji', text: text || '表情' });
      } else if (text) {
        segments.push({ type: 'text', text });
      }
    }
  }
  if (segments.length) return segments;
  // 回退：按 [表情] 语法拆段，前端渲染时映射为内置表情
  const out: CommentSegment[] = [];
  const pattern = /(\[[^\[\]]{1,8}\])/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content))) {
    if (match.index > last) out.push({ type: 'text', text: content.slice(last, match.index) });
    out.push({ type: 'emoji', text: match[1] });
    last = match.index + match[1].length;
  }
  if (last < content.length) out.push({ type: 'text', text: content.slice(last) });
  return out.length ? out : [{ type: 'text', text: content }];
}

function rawComment(raw: Record<string, unknown>): Comment {
  const user = (raw.user && typeof raw.user === 'object' ? raw.user : {}) as Record<string, unknown>;
  const vipRights = (user.vipRights && typeof user.vipRights === 'object' ? user.vipRights : {}) as Record<string, unknown>;
  const assoc = (vipRights.associator && typeof vipRights.associator === 'object' ? vipRights.associator : {}) as Record<string, unknown>;
  const pkg = (vipRights.musicPackage && typeof vipRights.musicPackage === 'object' ? vipRights.musicPackage : {}) as Record<string, unknown>;
  const vip = Boolean(user.vipType) || assoc.rights === true || pkg.rights === true;
  const ip = (raw.ipLocation && typeof raw.ipLocation === 'object' ? raw.ipLocation : {}) as Record<string, unknown>;
  const location = String(ip.location ?? '').replace(/^IP属地[:：]?\s*/, '').slice(0, 24);
  const replied = (Array.isArray(raw.beReplied) ? raw.beReplied : [])
    .map((item) => {
      const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const u = (row.user && typeof row.user === 'object' ? row.user : {}) as Record<string, unknown>;
      return { user: String(u.nickname ?? ''), content: String(row.content ?? '') };
    })
    .filter((it) => it.content);
  const floorWrap = (raw.showFloorComment && typeof raw.showFloorComment === 'object' ? raw.showFloorComment : {}) as Record<string, unknown>;
  const floorList = Array.isArray(floorWrap.comments) ? (floorWrap.comments as Record<string, unknown>[]) : [];
  const replyCount = Math.max(
    Number(raw.replyCount) || 0,
    Number(floorWrap.replyCount) || 0
  );
  const content = String(raw.content ?? '');
  return {
    id: Number(raw.commentId) || 0,
    user: String(user.nickname ?? '匿名用户'),
    userId: Number(user.userId) || 0,
    avatar: normalizeAvatar(user.avatarUrl),
    vip,
    content,
    segments: commentSegments({ content, richContent: raw.richContent }),
    liked: Number(raw.likedCount) || 0,
    likedByMe: raw.liked === true,
    time: Number(raw.time) || 0,
    timeStr: String(raw.timeStr ?? ''),
    location,
    replyCount,
    owner: raw.owner === true,
    beReplied: replied,
    floorPreviews: floorList.slice(0, 3).map(rawComment)
  };
}

function normalizeSort(sort: unknown): CommentSort {
  return sort === 'hot' || sort === 'new' ? sort : 'recommend';
}

/**
 * 评论列表（新版接口，支持推荐 / 热度 / 时间排序与游标分页）。
 * 失败时自动降级旧接口，保证评论区永远有内容。
 */
export async function commentList(
  songId: number,
  options: { sort?: CommentSort | string; cursor?: string; pageNo?: number; limit?: number; offset?: number } = {}
): Promise<CommentListResult> {
  const sort = normalizeSort(options.sort);
  const pageSize = Math.min(30, Math.max(1, Number(options.limit) || 20));
  const sortType = sort === 'new' ? 3 : sort === 'hot' ? 2 : 99;
  const cursor = String(options.cursor ?? '0') || '0';
  const pageNo = Math.max(1, Number(options.pageNo) || 1);
  try {
    const result = await weapiRequest<{
      hotComments?: Record<string, unknown>[];
      topComments?: Record<string, unknown>[];
      comments?: Record<string, unknown>[];
      totalCount?: number;
      hasMore?: boolean;
      cursor?: string | number;
    }>('/weapi/comment/resource/comments/get', {
      threadId: COMMENT_THREAD(songId),
      pageNo,
      showInner: true,
      pageSize,
      cursor,
      sortType
    });
    if (result.code === 200 && result.data) {
      const d = result.data;
      return {
        sort,
        hot: (d.hotComments ?? []).map(rawComment).filter((c) => c.id),
        comments: (d.comments ?? []).map(rawComment).filter((c) => c.id),
        total: Number(d.totalCount) || 0,
        hasMore: d.hasMore === true,
        cursor: d.cursor !== undefined && d.cursor !== null ? String(d.cursor) : '',
        fallback: false
      };
    }
  } catch { /* 降级旧接口 */ }

  // 旧接口兜底：只能拿热评 + 最新评论
  const offset = Math.max(0, Number(options.offset) || 0);
  const fallback = await requestJson<{
    hotComments?: Record<string, unknown>[];
    comments?: Record<string, unknown>[];
    total?: number;
  }>(`${API}/v1/resource/comments/R_SO_4_${songId}?limit=${pageSize}&offset=${offset}`);
  const hot = (fallback.hotComments ?? []).map(rawComment).filter((c) => c.id);
  const comments = (fallback.comments ?? []).map(rawComment).filter((c) => c.id);
  return {
    sort,
    hot,
    comments,
    total: Number(fallback.total) || 0,
    hasMore: comments.length >= pageSize,
    cursor: '',
    fallback: true
  };
}

/** 兼容旧调用：返回热评 + 当前页评论（去重后取前 limit 条）。 */
export async function comments(songId: number, offset = 0, limit = 20): Promise<Comment[]> {
  const res = await commentList(songId, { sort: 'recommend', offset, limit });
  const seen = new Set<number>();
  const out: Comment[] = [];
  for (const item of [...res.hot, ...res.comments]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

/** 楼中楼回复列表 */
export async function commentFloor(
  songId: number,
  parentCommentId: number,
  time = -1,
  limit = 20
): Promise<CommentFloorResult> {
  const result = await weapiRequest<{
    comments?: Record<string, unknown>[];
    totalCount?: number;
    hasMore?: boolean;
    time?: number;
    ownerComment?: Record<string, unknown> | null;
  }>('/weapi/resource/comment/floor/get', {
    parentCommentId,
    threadId: COMMENT_THREAD(songId),
    time,
    limit: Math.min(50, Math.max(1, limit))
  });
  if (result.code !== 200 || !result.data) {
    throw new Error(result.message || result.msg || '回复列表加载失败');
  }
  const d = result.data;
  return {
    comments: (d.comments ?? []).map(rawComment).filter((c) => c.id),
    total: Number(d.totalCount) || 0,
    hasMore: d.hasMore === true,
    time: Number(d.time) || -1,
    ownerComment: d.ownerComment ? rawComment(d.ownerComment) : null
  };
}

/** 评论写操作统一鉴权与错误翻译 */
async function commentAction(
  path: string,
  songId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const cookie = await loadCookie();
  if (!cookie || !cookie.includes('MUSIC_U=')) {
    throw new Error('请先登录网易云账号后再操作');
  }
  const result = await weapiRequest<Record<string, unknown>>(path, {
    threadId: COMMENT_THREAD(songId),
    ...payload
  }, cookie);
  const code = Number(result.code);
  if (code === 200) return (result.data ?? {}) as Record<string, unknown>;
  if (code === 301 || code === 302) throw new Error('登录状态已失效，请重新登录网易云账号');
  if (code === -462) throw new Error('触发了网易云安全验证，请稍后再试或先在官方客户端完成一次验证');
  if (code === 250) throw new Error('评论内容可能包含敏感词，请修改后再试');
  const message = String(result.message || result.msg || '').trim();
  throw new Error(message && !/^java\.|Exception/.test(message) ? message : `评论操作失败（${code}）`);
}

/** 点赞 / 取消点赞评论 */
export async function commentLike(
  songId: number,
  commentId: number,
  like: boolean
): Promise<{ liked: boolean }> {
  await commentAction(like ? '/weapi/v1/comment/like' : '/weapi/v1/comment/unlike', songId, { commentId });
  return { liked: like };
}

/** 发表评论 */
export async function commentAdd(songId: number, content: string): Promise<{ ok: boolean }> {
  const text = content.trim();
  if (!text) throw new Error('评论内容不能为空');
  if (text.length > 140) throw new Error('评论最多 140 个字');
  await commentAction('/weapi/resource/comments/add', songId, { content: text });
  return { ok: true };
}

/** 回复某条评论（进入楼中楼） */
export async function commentReply(songId: number, commentId: number, content: string): Promise<{ ok: boolean }> {
  const text = content.trim();
  if (!text) throw new Error('回复内容不能为空');
  if (text.length > 140) throw new Error('回复最多 140 个字');
  await commentAction('/weapi/resource/comments/reply', songId, { commentId, content: text });
  return { ok: true };
}

/** 删除自己的评论 */
export async function commentDelete(songId: number, commentId: number): Promise<{ ok: boolean }> {
  await commentAction('/weapi/resource/comments/delete', songId, { commentId });
  return { ok: true };
}

/** 封面取色兜底：页面 canvas 因 CORS 读不到像素时，由容器内 Node 代下图片转 data URL。 */
export async function coverImage(url: string): Promise<{ dataUrl: string }> {
  if (!/^https?:\/\//i.test(url)) throw new Error('封面地址无效');
  const nodeBin = process.execPath.replace(/'/g, `'\\''`);
  const safeUrl = url.replace(/'/g, `'\\''`).slice(0, 1200);
  const script =
    "const https=require('https');const u=process.argv[2];" +
    "https.get(u,{headers:{'User-Agent':'Mozilla/5.0','Referer':'https://music.163.com/'}},r=>{" +
    "if(r.statusCode>=300){process.exit(3);return;}" +
    "let n=0;const c=[];r.on('data',d=>{n+=d.length;if(n>900000){r.destroy();process.exit(4);}c.push(d);});" +
    "r.on('end',()=>process.stdout.write(Buffer.concat(c).toString('base64')));" +
    "}).on('error',()=>process.exit(5));";
  const b64js = Buffer.from(script, 'utf8').toString('base64');
  const res = await hostCall('host.bash', {
    command: `echo ${b64js} | base64 -d | '${nodeBin}' - '${safeUrl}'`,
    timeout: 20
  });
  if (res.exitCode !== 0) throw new Error('封面代理下载失败');
  const b64 = String(res.output || '').replace(/\s+/g, '');
  if (!b64) throw new Error('封面内容为空');
  const mime = /\.png(?:\?|$)/i.test(url) ? 'image/png' : /\.webp(?:\?|$)/i.test(url) ? 'image/webp' : 'image/jpeg';
  return { dataUrl: `data:${mime};base64,${b64}` };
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

export type QualityLevel = 'standard' | 'higher' | 'exhigh' | 'lossless' | 'hires';

export const QUALITY_ORDER: QualityLevel[] = ['standard', 'higher', 'exhigh', 'lossless', 'hires'];

export interface ResolvedSource {
  url: string;
  free: boolean;
  cors: boolean;
  quality: QualityLevel;
  br: number;
  contentType: string;
}

interface ProbeResult { ok: boolean; cors: boolean; contentType: string; status: number }

/** 对音频直链做一次 2 字节 Range 探测：确认可播 + 是否带 ACAO（决定能否接 WebAudio 音效/频谱）。 */
async function probeAudioUrl(url: string): Promise<ProbeResult> {
  try {
    const res = await httpRequest(url, {
      headers: {
        'User-Agent': UA,
        Referer: `${BASE}/`,
        Origin: 'https://appassets.androidplatform.net',
        Range: 'bytes=0-1'
      },
      timeout: 12
    });
    const ct = res.headers['content-type'] || '';
    const acao = res.headers['access-control-allow-origin'] || '';
    const ok = (res.status === 200 || res.status === 206) && !/text\/html/i.test(ct);
    const cors = ok && (acao === '*' || acao.includes('appassets.androidplatform.net'));
    return { ok, cors, contentType: ct, status: res.status };
  } catch {
    return { ok: false, cors: false, contentType: '', status: 0 };
  }
}

function normalizeQuality(level: unknown): QualityLevel {
  return level === 'higher' || level === 'exhigh' || level === 'lossless' || level === 'hires' ? level : 'standard';
}

/** 登录态：按请求音质逐级向下尝试官方 v1/旧版接口，返回第一个真实可播放的 URL。 */
async function resolveAuthedUrl(
  id: number,
  cookie: string,
  level: QualityLevel
): Promise<{ url: string; br: number } | null> {
  const start = QUALITY_ORDER.indexOf(level);
  for (let idx = start; idx >= 0; idx -= 1) {
    const want = QUALITY_ORDER[idx];
    const authHeaders = { Cookie: `os=pc; appver=8.9.70; ${cookie}` };
    // 新接口：按 level 精度取流
    try {
      const v1 = await requestJson<{ data?: Array<{ url?: string | null; br?: number }> }>(
        `${API}/song/enhance/player/url/v1?ids=%5B${id}%5D&level=${want}&encodeType=flac`,
        { headers: authHeaders }
      );
      const hit = v1.data?.[0];
      if (hit?.url) return { url: upgradeToHttps(hit.url), br: Number(hit.br) || 0 };
    } catch { /* 尝试旧版接口 */ }
    // 旧接口：按 br 取流
    try {
      const br = want === 'standard' ? 128000 : want === 'higher' ? 192000 : want === 'exhigh' ? 320000 : want === 'lossless' ? 999000 : 1999000;
      const legacy = await requestJson<{ data?: Array<{ url?: string | null; br?: number }> }>(
        `${API}/song/enhance/player/url?ids=%5B${id}%5D&br=${br}`,
        { headers: authHeaders }
      );
      const hit = legacy.data?.[0];
      if (hit?.url) return { url: upgradeToHttps(hit.url), br: Number(hit.br) || br };
    } catch { /* 降级下一档 */ }
  }
  return null;
}

async function resolveFreeUrl(id: number, cookie: string): Promise<{ url: string; br: number } | null> {
  // 网易云偶发返回 200 HTML（瞬时风控/抖动），重试一次通常即可恢复 302 直链
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await httpRequest(`${BASE}/song/media/outer/url?id=${id}.mp3`, {
        headers: {
          'User-Agent': UA,
          Referer: `${BASE}/`,
          ...(cookie ? { Cookie: cookie } : {})
        }
      });
      const location = response.headers.location;
      if (response.status >= 300 && response.status < 400 && location) {
        if (/\/404(?:\?|$)/.test(location) || !/\/\/[^/]+\//.test(location)) return null;
        return { url: upgradeToHttps(location), br: 128000 };
      }
    } catch { /* 瞬时网络异常，稍后重试 */ }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 450));
  }
  return null;
}

/**
 * 解析播放直链（带可播与 CORS 探针）。
 *
 * 恢复策略：
 * 1. 已登录时按请求音质逐档向下拿官方地址（无损/Hi-Res 需会员，不足会自动降档）；
 * 2. 未登录或官方无地址时退回免登录 outer/url 直链（302 到 /404 视为不可播）；
 * 3. 候选地址必须通过 Range 探测才算成功，避免拿到 403/HTML 错误页。
 */
export async function resolvePlayUrl(
  id: number,
  cookie: string,
  level: QualityLevel = 'exhigh'
): Promise<ResolvedSource> {
  const want = normalizeQuality(level);
  let authed: { url: string; br: number } | null = null;
  if (cookie && cookie.includes('MUSIC_U=')) {
    try { authed = await resolveAuthedUrl(id, cookie, want); } catch { authed = null; }
  }

  if (authed?.url) {
    const probe = await probeAudioUrl(authed.url);
    if (probe.ok) {
      return {
        url: authed.url,
        free: false,
        cors: probe.cors,
        quality: want,
        br: authed.br || 320000,
        contentType: probe.contentType || 'audio/mpeg'
      };
    }
  }

  let free: { url: string; br: number } | null = null;
  try { free = await resolveFreeUrl(id, cookie); } catch { free = null; }
  if (free?.url) {
    const probe = await probeAudioUrl(free.url);
    if (probe.ok) {
      return {
        url: free.url,
        free: true,
        cors: probe.cors,
        quality: 'standard',
        br: free.br || 128000,
        contentType: probe.contentType || 'audio/mpeg'
      };
    }
  }

  if (cookie && cookie.includes('MUSIC_U=') && authed?.url) {
    throw new Error('音频地址已失效或暂时不可用，请稍后重试');
  }
  throw new Error('该曲目暂时无法播放：可能需要 VIP / 版权受限，或触发了网易云瞬时限制，请稍后重试或登录账号');
}

function upgradeToHttps(url: string): string {
  if (url.startsWith('http://')) return 'https://' + url.slice('http://'.length);
  if (url.startsWith('//')) return 'https:' + url;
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

export interface ArtistDetail extends Artist {
  briefDesc: string;
  alias: string[];
}

export async function artistDetail(id: number): Promise<ArtistDetail> {
  const data = await requestJson<{ artist?: { id?: number; name?: string; picUrl?: string; img1v1Url?: string; briefDesc?: string; albumSize?: number; alias?: string[] } }>(`${API}/v1/artist/${id}`);
  const artist = data.artist;
  if (!artist?.id) throw new Error('歌手不存在');
  return {
    id: artist.id,
    name: artist.name ?? '',
    cover: normalizeCover(artist.picUrl ?? artist.img1v1Url),
    albumSize: artist.albumSize ?? 0,
    briefDesc: (artist.briefDesc ?? '').slice(0, 400),
    alias: (artist.alias ?? []).filter(Boolean).slice(0, 4)
  };
}
