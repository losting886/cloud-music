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
  /** 曲目来源：缺省为网易云；library 表示自制音乐库。 */
  source?: 'netease' | 'library';
  /** 自制音乐库音质标识（lossless / exhigh / standard）。 */
  level?: string;
  /** 码率（bps）与文件大小（字节），仅自制音乐库提供。 */
  br?: number;
  size?: number;
  hasLyric?: boolean;
}

export interface Playlist {
  id: number;
  name: string;
  cover: string;
  trackCount: number;
  creator: string;
  /** 以下字段按接口可用性补充，旧数据缺省不影响读取。 */
  updateFrequency?: string;
  description?: string;
  playCount?: number;
  publishTime?: number;
  tags?: string;
  artist?: string;
}

export interface Artist {
  id: number;
  name: string;
  cover: string;
  albumSize: number;
  musicSize?: number;
  alias?: string;
  briefDesc?: string;
}

export interface LyricResult {
  lyric: string;
  translation: string;
  /** 逐字歌词（YRC），没有时为空串。 */
  yrc: string;
  /** 罗马音，没有时为空串。 */
  romalrc: string;
}

export interface Comment {
  id: number;
  user: string;
  avatar: string;
  content: string;
  liked: number;
  time: number;
  /** 是否热评。 */
  hot?: boolean;
  /** 被回复次数。 */
  replied?: number;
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
  return url.replace(/^http:\/\//, 'https://');
}

function sizedCover(url: string | undefined, size: number): string {
  const fixed = normalizeCover(url);
  if (!fixed) return '';
  return fixed + (fixed.includes('?') ? '&' : '?') + `param=${size}y${size}`;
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
    result?: {
      playlists?: Array<{
        id: number;
        name: string;
        coverImgUrl?: string;
        trackCount?: number;
        playCount?: number;
        creator?: { nickname?: string };
      }>;
    };
  }>(url);
  return (data.result?.playlists ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.coverImgUrl, 400),
    trackCount: item.trackCount ?? 0,
    creator: item.creator?.nickname ?? '',
    playCount: item.playCount ?? 0
  }));
}

export async function searchAlbums(keyword: string, limit = 20): Promise<Playlist[]> {
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=10&limit=${limit}&offset=0`;
  const data = await requestJson<{
    result?: {
      albums?: Array<{
        id: number;
        name: string;
        picUrl?: string;
        blurPicUrl?: string;
        size?: number;
        publishTime?: number;
        company?: string;
        artist?: { name?: string };
        artists?: Array<{ name?: string }>;
      }>;
    };
  }>(url);
  return (data.result?.albums ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.picUrl ?? item.blurPicUrl, 400),
    trackCount: item.size ?? 0,
    creator: item.artist?.name ?? item.artists?.map((a) => a.name).filter(Boolean).join(' / ') ?? '',
    publishTime: item.publishTime ?? 0
  }));
}

export async function searchArtists(keyword: string, limit = 20): Promise<Artist[]> {
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=100&limit=${limit}`;
  const data = await requestJson<{
    result?: {
      artists?: Array<{
        id: number;
        name: string;
        picUrl?: string;
        img1v1Url?: string;
        albumSize?: number;
        musicSize?: number;
        alias?: string[];
      }>;
    };
  }>(url);
  return (data.result?.artists ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.picUrl ?? item.img1v1Url, 300),
    albumSize: item.albumSize ?? 0,
    musicSize: item.musicSize ?? 0,
    alias: (item.alias ?? []).join(' / ')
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

export async function songDetail(ids: number[], timeout?: number): Promise<Track[]> {
  if (ids.length === 0) return [];
  const c = JSON.stringify(ids.map((id) => ({ id })));
  const url = `${API}/v3/song/detail?c=${encodeURIComponent(c)}`;
  const data = await requestJson<{ songs?: RawSong[] }>(url, timeout ? { timeout } : {});
  return (data.songs ?? []).map(toTrack);
}

interface RawPlaylist {
  id: number;
  name: string;
  coverImgUrl?: string;
  trackCount?: number;
  playCount?: number;
  description?: string;
  updateFrequency?: string;
  tags?: string[];
  creator?: { nickname?: string };
  tracks?: RawSong[];
}

export async function playlistDetail(id: number): Promise<{ playlist: Playlist; tracks: Track[] }> {
  // v6 接口偶尔会要求风控验证（code=-462，没有 playlist），此时回退到旧版 /api/playlist/detail。
  let playlist: RawPlaylist | undefined;
  let rawTracks: RawSong[] = [];
  try {
    const data = await requestJson<{ playlist?: RawPlaylist }>(`${API}/v6/playlist/detail?id=${id}&n=1000&s=0`, { timeout: 15 });
    playlist = data.playlist;
    rawTracks = playlist?.tracks ?? [];
  } catch {
    // 走下面的旧接口回退。
  }
  if (!playlist || !rawTracks.length) {
    const fallback = await requestJson<{ result?: RawPlaylist }>(`${API}/playlist/detail?id=${id}`, { timeout: 15 });
    if (fallback.result) {
      playlist = fallback.result;
      rawTracks = playlist.tracks ?? [];
    }
  }
  if (!playlist) throw new Error('歌单不存在或已下架');
  return {
    playlist: {
      id: playlist.id,
      name: playlist.name,
      cover: sizedCover(playlist.coverImgUrl, 600),
      trackCount: playlist.trackCount ?? rawTracks.length,
      creator: playlist.creator?.nickname ?? '',
      playCount: playlist.playCount ?? 0,
      description: (playlist.description ?? '').slice(0, 300),
      updateFrequency: playlist.updateFrequency ?? '',
      tags: (playlist.tags ?? []).join(' / ')
    },
    tracks: rawTracks.map(toTrack)
  };
}

export async function albumDetail(id: number): Promise<{ album: Playlist; tracks: Track[] }> {
  const url = `${API}/v1/album/${id}`;
  const data = await requestJson<{
    album?: {
      id: number;
      name: string;
      picUrl?: string;
      size?: number;
      publishTime?: number;
      company?: string;
      description?: string;
      artist?: { name?: string };
    };
    songs?: RawSong[];
  }>(url);
  const album = data.album;
  if (!album) throw new Error('专辑不存在');
  return {
    album: {
      id: album.id,
      name: album.name,
      cover: sizedCover(album.picUrl, 600),
      trackCount: album.size ?? data.songs?.length ?? 0,
      creator: album.artist?.name ?? '',
      publishTime: album.publishTime ?? 0,
      description: (album.description ?? '').slice(0, 300),
      tags: album.company ?? ''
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
    hotAlbums?: Array<{ id: number; name: string; picUrl?: string; size?: number; publishTime?: number }>;
  }>(url);
  return (data.hotAlbums ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.picUrl, 400),
    trackCount: item.size ?? 0,
    creator: '',
    publishTime: item.publishTime ?? 0
  }));
}

export async function artistDetail(id: number): Promise<Artist> {
  const url = `${API}/v1/artist/${id}`;
  const data = await requestJson<{
    artist?: {
      id: number;
      name: string;
      picUrl?: string;
      img1v1Url?: string;
      albumSize?: number;
      musicSize?: number;
      briefDesc?: string;
      alias?: string[];
    };
  }>(url);
  const artist = data.artist;
  if (!artist) throw new Error('歌手不存在');
  return {
    id: artist.id,
    name: artist.name,
    cover: sizedCover(artist.picUrl ?? artist.img1v1Url, 500),
    albumSize: artist.albumSize ?? 0,
    musicSize: artist.musicSize ?? 0,
    alias: (artist.alias ?? []).join(' / '),
    briefDesc: (artist.briefDesc ?? '').slice(0, 400)
  };
}

export async function lyric(id: number): Promise<LyricResult> {
  const url = `${API}/song/lyric?id=${id}&lv=-1&kv=-1&tv=-1&yv=-1&rv=-1&ytv=-1&yrv=-1`;
  const data = await requestJson<{
    lrc?: { lyric?: string };
    tlyric?: { lyric?: string };
    yrc?: { lyric?: string };
    romalrc?: { lyric?: string };
  }>(url);
  return {
    lyric: data.lrc?.lyric ?? '',
    translation: data.tlyric?.lyric ?? '',
    yrc: data.yrc?.lyric ?? '',
    romalrc: data.romalrc?.lyric ?? ''
  };
}

interface RawComment {
  commentId: number;
  content?: string;
  likedCount?: number;
  time?: number;
  beRepliedCount?: number;
  user?: { nickname?: string; avatarUrl?: string };
}

/** 歌曲评论；热评在前，附带热评标记与回复数。 */
export async function comments(songId: number, offset = 0, limit = 20): Promise<Comment[]> {
  const url = `${API}/v1/resource/comments/R_SO_4_${songId}?limit=${limit}&offset=${offset}`;
  const data = await requestJson<{
    total?: number;
    hotComments?: RawComment[];
    comments?: RawComment[];
  }>(url);
  const seen = new Set<number>();
  const result: Comment[] = [];
  const push = (item: RawComment, hot: boolean): void => {
    if (seen.has(item.commentId)) return;
    seen.add(item.commentId);
    result.push({
      id: item.commentId,
      user: item.user?.nickname ?? '匿名用户',
      avatar: sizedCover(item.user?.avatarUrl, 100),
      content: item.content ?? '',
      liked: item.likedCount ?? 0,
      time: Math.floor((item.time ?? 0) / 1000),
      hot,
      replied: item.beRepliedCount ?? 0
    });
  };
  for (const item of data.hotComments ?? []) push(item, true);
  for (const item of data.comments ?? []) push(item, false);
  return result.slice(0, limit);
}

/** 榜单列表；免登录可用。 */
export async function topLists(): Promise<Playlist[]> {
  const data = await requestJson<{
    list?: Array<{
      id: number | string;
      name: string;
      coverImgUrl?: string;
      updateFrequency?: string;
      trackCount?: number | string;
      description?: string;
    }>;
  }>(`${API}/toplist`);
  return (data.list ?? []).map((item) => ({
    id: Number(item.id),
    name: item.name,
    cover: sizedCover(item.coverImgUrl, 400),
    trackCount: Number(item.trackCount ?? 0) || 100,
    creator: '官方榜单',
    updateFrequency: item.updateFrequency ?? '',
    description: (item.description ?? '').slice(0, 160)
  }));
}

/**
 * 网易云 VIP 热歌：取当日「热歌榜」（榜单 id 3778678）中 VIP 专享（fee=1）的曲目。
 * 接口使用兼容性更好的旧版 /api/playlist/detail（返回 200 首，字段由 toTrack 统一兼容）。
 * 结果缓存 10 分钟，避免频繁刷榜。
 */
let vipHotCache: { at: number; tracks: Track[] } | null = null;
export async function vipHotSongs(limit = 30): Promise<Track[]> {
  if (vipHotCache && Date.now() - vipHotCache.at < 10 * 60 * 1000) return vipHotCache.tracks.slice(0, limit);
  const data = await requestJson<{ result?: { tracks?: RawSong[] } }>(`${API}/playlist/detail?id=3778678`, { timeout: 15 });
  const raw = data.result?.tracks ?? [];
  if (!raw.length) throw new Error('网易云热歌榜暂时不可用');
  const tracks = raw.map(toTrack).filter((track) => track.id > 0 && track.name);
  const picked: Track[] = [];
  const seen = new Set<number>();
  // 先取 VIP 专享，再按榜单顺序补齐，保证版块永远有内容。
  for (const track of [...tracks.filter((item) => item.fee === 1), ...tracks]) {
    if (picked.length >= 30) break;
    if (seen.has(track.id)) continue;
    seen.add(track.id);
    picked.push(track);
  }
  vipHotCache = { at: Date.now(), tracks: picked };
  return picked.slice(0, limit);
}

/** 热搜词；接口不可用时回退到一组常驻热词，避免首页出现空块。 */
export async function hotSearch(): Promise<string[]> {
  try {
    const data = await requestJson<{ data?: Array<{ searchWord?: string }> }>(`${API}/search/hot/detail`);
    const words = (data.data ?? []).map((item) => item.searchWord ?? '').filter(Boolean);
    if (words.length) return words.slice(0, 20);
  } catch {
    // 接口已被官方下线时继续走回退词库。
  }
  return [
    'Wilder',
    '陈奕迅',
    '周杰伦',
    '林俊杰',
    '薛之谦',
    '邓紫棋',
    '毛不易',
    '华语流行',
    '深夜治愈',
    '通勤歌单'
  ];
}

/** 推荐歌单；免登录可用，作为首页内容来源。 */
export async function recommendPlaylists(limit = 12): Promise<Playlist[]> {
  const url = `${API}/personalized/playlist?limit=${limit}`;
  const data = await requestJson<{
    result?: Array<{
      id: number;
      name: string;
      picUrl?: string;
      trackCount?: number;
      playCount?: number;
      copywriter?: string;
    }>;
  }>(url);
  return (data.result ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.picUrl, 500),
    trackCount: item.trackCount ?? 0,
    creator: item.copywriter ?? '',
    playCount: item.playCount ?? 0
  }));
}

/** 新碟上架；免登录可用。 */
export async function newAlbums(limit = 12): Promise<Playlist[]> {
  const data = await requestJson<{
    albums?: Array<{
      id: number;
      name: string;
      picUrl?: string;
      blurPicUrl?: string;
      size?: number;
      publishTime?: number;
      company?: string;
      artists?: Array<{ name?: string }>;
    }>;
  }>(`${API}/discovery/newAlbum`);
  return (data.albums ?? []).slice(0, limit).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.picUrl ?? item.blurPicUrl, 500),
    trackCount: item.size ?? 0,
    creator: item.artists?.map((a) => a.name).filter(Boolean).join(' / ') ?? '',
    publishTime: item.publishTime ?? 0,
    tags: item.company ?? ''
  }));
}

/**
 * 分类歌单。
 * 老的 `playlist/list` 接口容易触发风控，这里用搜索接口按分类词查歌单，
 * 稳定且字段一致；分类清单在页面侧维护。
 */
export async function categoryPlaylists(category: string, limit = 12): Promise<Playlist[]> {
  return searchPlaylists(category, limit);
}

export async function similarSongs(id: number): Promise<Track[]> {
  const data = await requestJson<{ songs?: RawSong[] }>(
    `${API}/discovery/simiSong?limit=30&songid=${id}`
  );
  return enrichCovers((data.songs ?? []).map(toTrack));
}

export async function similarPlaylists(id: number): Promise<Playlist[]> {
  const data = await requestJson<{
    playlists?: Array<{
      id: number;
      name: string;
      coverImgUrl?: string;
      trackCount?: number;
      playCount?: number;
      creator?: { nickname?: string };
    }>;
  }>(`${API}/discovery/simiPlaylist?limit=6&songid=${id}`);
  return (data.playlists ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.coverImgUrl, 400),
    trackCount: item.trackCount ?? 0,
    creator: item.creator?.nickname ?? '',
    playCount: item.playCount ?? 0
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

export interface AccountInfo {
  ok: boolean;
  nickname: string;
  userId: number;
  avatarUrl: string;
  signature: string;
  vipType: number;
  follows: number;
  followeds: number;
  listenSongs: number;
  createTime: number;
  level: number;
}

export async function accountInfo(cookie: string): Promise<AccountInfo> {
  const data = await requestJson<{
    code?: number;
    account?: { id?: number; vipType?: number; createTime?: number } | null;
    profile?: {
      nickname?: string;
      avatarUrl?: string;
      signature?: string;
      vipType?: number;
      follows?: number;
      followeds?: number;
      listenSongs?: number;
      createTime?: number;
      level?: number;
      userId?: number;
    } | null;
  }>(`${API}/nuser/account/get`, { cookie });
  const account = data.account ?? null;
  const profile = data.profile ?? null;
  // 部分风控返回 code 200 但 account 为空，按未登录处理。
  const ok = Boolean(account?.id ?? profile?.userId);
  return {
    ok,
    nickname: profile?.nickname ?? '',
    userId: account?.id ?? profile?.userId ?? 0,
    avatarUrl: sizedCover(profile?.avatarUrl, 200),
    signature: (profile?.signature ?? '').slice(0, 120),
    vipType: account?.vipType ?? profile?.vipType ?? 0,
    follows: profile?.follows ?? 0,
    followeds: profile?.followeds ?? 0,
    listenSongs: profile?.listenSongs ?? 0,
    createTime: account?.createTime ?? profile?.createTime ?? 0,
    level: profile?.level ?? 0
  };
}

export async function userPlaylists(cookie: string, userId: number): Promise<Playlist[]> {
  const url = `${API}/user/playlist?uid=${userId}&limit=100&offset=0`;
  const data = await requestJson<{
    playlist?: Array<{
      id: number;
      name: string;
      coverImgUrl?: string;
      trackCount?: number;
      playCount?: number;
      creator?: { nickname?: string };
    }>;
  }>(url, { cookie });
  return (data.playlist ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    cover: sizedCover(item.coverImgUrl, 400),
    trackCount: item.trackCount ?? 0,
    creator: item.creator?.nickname ?? '',
    playCount: item.playCount ?? 0
  }));
}

export async function dailyRecommend(cookie: string): Promise<Track[]> {
  const data = await requestJson<{ data?: { dailySongs?: RawSong[] } }>(
    `${API}/discovery/recommend/songs`,
    { cookie }
  );
  return enrichCovers((data.data?.dailySongs ?? []).map(toTrack));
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
    message:
      body.message ??
      (code === 803
        ? '登录成功'
        : code === 802
          ? '已扫码，请在手机上确认'
          : code === 800
            ? '二维码已过期'
            : '等待扫码')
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
