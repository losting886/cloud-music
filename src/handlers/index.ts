import { type PluginHandler, emit, hostCall } from '@jieapi/plugin-sdk';
import * as ne from '../runtime/netease';
import * as lib from '../runtime/library';
import * as player from '../runtime/player';
import * as dl from '../runtime/download';
import * as island from '../runtime/island';

/** 页面传参一律当不可信输入：数字用 toInt 兜底，字符串截断长度。 */
function toInt(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function toText(value: unknown, max = 200): string {
  return String(value ?? '').slice(0, max);
}

function toTrack(value: unknown): ne.Track {
  const raw = (value ?? {}) as Partial<ne.Track>;
  return {
    id: toInt(raw.id),
    name: toText(raw.name, 200),
    artist: toText(raw.artist, 200),
    album: toText(raw.album, 200),
    duration: toInt(raw.duration),
    cover: toText(raw.cover, 500),
    fee: toInt(raw.fee),
    artistIds: Array.isArray(raw.artistIds) ? raw.artistIds.map((id) => toInt(id)).slice(0, 8) : [],
    albumId: toInt(raw.albumId)
  };
}

/** 单次分片上限，低于宿主 fs.readBinary 的 512 KiB 限制。 */
const CHUNK_BYTES = 480 * 1024;

/** 单引号包裹并转义内部的单引号，避免路径里的空格与特殊字符被 shell 解释。 */
function shellQuote(text: string): string {
  return text.replace(/'/g, `'\\''`);
}

async function currentCookie(): Promise<string> {
  return ne.loadCookie();
}

/** 最近一次页面传进来的数据目录；浮层发来的指令也要用它定位本地文件。 */
let lastDataDir = '';

async function currentDataDir(): Promise<string> {
  return lastDataDir || player.getState().dataDir || '';
}

/** 只推状态，不重复拉歌词与收藏；用于高频的进度同步。 */
async function pushIslandState(): Promise<void> {
  const settings = await island.readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== 'overlay') return;
  await hostCall('host.overlay.postMessage', {
    surface: island.ISLAND_SURFACE,
    payload: { type: 'player.state', state: player.getState() }
  } as never).catch(() => undefined);
}

/** 把状态、歌词、收藏一次性推给浮层；浮层没有 invoke，只能这样给数据。 */
async function pushIslandSnapshot(): Promise<void> {
  await pushIslandState();

  const track = player.currentTrack();
  if (!track) return;
  try {
    const lines = await ne.lyric(track.id);
    await hostCall('host.overlay.postMessage', {
      surface: island.ISLAND_SURFACE,
      payload: { type: 'player.lyric', lyricLines: parseLyricLines(lines.lyric) }
    } as never).catch(() => undefined);
  } catch {
    await hostCall('host.overlay.postMessage', {
      surface: island.ISLAND_SURFACE,
      payload: { type: 'player.lyric', lyricLines: [] }
    } as never).catch(() => undefined);
  }

  const library = await lib.readLibrary();
  await hostCall('host.overlay.postMessage', {
    surface: island.ISLAND_SURFACE,
    payload: { type: 'player.favorites', favorites: library.favorites.slice(0, 100) }
  } as never).catch(() => undefined);
}

/** 与页面侧同一套 LRC 解析，保证浮层和主面板高亮的行一致。 */
function parseLyricLines(raw: string): Array<{ time: number; text: string }> {
  const lines: Array<{ time: number; text: string }> = [];
  const pattern = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  for (const line of raw.split('\n')) {
    pattern.lastIndex = 0;
    const matches = [...line.matchAll(pattern)];
    if (!matches.length) continue;
    const text = line.replace(pattern, '').trim();
    if (!text) continue;
    for (const match of matches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const ms = Number(match[3] ?? 0);
      lines.push({ time: minutes * 60 + seconds + ms / 1000, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

export const handlers: Record<string, PluginHandler> = {
  // -------------------------------------------------------------------------
  // 搜索
  // -------------------------------------------------------------------------
  'search.songs': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { tracks: [] };
    return { tracks: await ne.searchSongs(keyword, Math.min(toInt(args.limit, 30) || 30, 100)) };
  },

  'search.playlists': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { playlists: [] };
    return { playlists: await ne.searchPlaylists(keyword) };
  },

  'search.artists': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { artists: [] };
    return { artists: await ne.searchArtists(keyword) };
  },

  'search.hot': async () => ({ words: await ne.hotSearch().catch(() => []) }),

  'search.suggest': async (args) => ({
    words: await ne.searchSuggest(toText(args.keyword, 60)).catch(() => [])
  }),

  'search.remember': async (args) => ({
    recent: await lib.addRecentSearch(toText(args.keyword, 100))
  }),

  // -------------------------------------------------------------------------
  // 曲目与内容
  // -------------------------------------------------------------------------
  'song.detail': async (args) => ({
    tracks: await ne.songDetail((Array.isArray(args.ids) ? args.ids : []).map((id) => toInt(id)).slice(0, 100))
  }),

  'song.url': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    return ne.resolvePlayUrl(id, await currentCookie(), (args.level as 'standard' | 'higher' | 'exhigh') ?? 'exhigh');
  },

  'song.lyric': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    return ne.lyric(id);
  },

  'song.similar': async (args) => ({
    tracks: await ne.similarSongs(toInt(args.id)).catch(() => [])
  }),

  'song.comments': async (args) => ({
    comments: await ne.comments(toInt(args.id), toInt(args.offset, 0), Math.min(toInt(args.limit, 20) || 20, 50))
  }),

  'song.similarPlaylists': async (args) => ({
    playlists: await ne.similarPlaylists(toInt(args.id)).catch(() => [])
  }),

  'playlist.detail': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌单 id');
    return ne.playlistDetail(id);
  },

  'playlist.toplists': async () => ({ lists: await ne.topLists() }),

  'playlist.recommend': async () => ({ playlists: await ne.recommendPlaylists(12).catch(() => []) }),

  'album.detail': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少专辑 id');
    return ne.albumDetail(id);
  },

  'artist.songs': async (args) => ({ tracks: await ne.artistTopSongs(toInt(args.id)) }),

  'artist.albums': async (args) => ({ albums: await ne.artistAlbums(toInt(args.id)) }),

  // -------------------------------------------------------------------------
  // 本地曲库
  // -------------------------------------------------------------------------
  'library.state': async () => lib.readLibrary(),
  'library.favorite': async (args) => lib.toggleFavorite(toTrack(args.track)),

  'library.recordPlay': async (args) => {
    await lib.recordPlay(toTrack(args.track));
    return { ok: true };
  },

  'library.clearHistory': async () => {
    await lib.clearHistory();
    return { ok: true };
  },

  'library.createPlaylist': async (args) => lib.createPlaylist(toText(args.name, 60)),

  'library.deletePlaylist': async (args) => {
    await lib.deletePlaylist(toText(args.id, 60));
    return { ok: true };
  },

  'library.renamePlaylist': async (args) => {
    await lib.renamePlaylist(toText(args.id, 60), toText(args.name, 60));
    return { ok: true };
  },

  'library.addToPlaylist': async (args) => ({
    total: await lib.addTrackToPlaylist(toText(args.playlistId, 60), toTrack(args.track))
  }),

  'library.removeFromPlaylist': async (args) => ({
    total: await lib.removeTrackFromPlaylist(toText(args.playlistId, 60), toInt(args.trackId))
  }),

  'library.savePlaylistRef': async (args) => {
    await lib.savePlaylistRef(args.playlist as ne.Playlist);
    return { ok: true };
  },

  'library.removePlaylistRef': async (args) => {
    await lib.removePlaylistRef(toInt(args.id));
    return { ok: true };
  },

  'library.saveAlbumRef': async (args) => {
    await lib.saveAlbumRef(args.album as ne.Playlist);
    return { ok: true };
  },

  'library.removeAlbumRef': async (args) => {
    await lib.removeAlbumRef(toInt(args.id));
    return { ok: true };
  },

  'library.saveArtistRef': async (args) => {
    await lib.saveArtistRef(args.artist as { id: number; name: string; cover: string });
    return { ok: true };
  },

  'library.removeArtistRef': async (args) => {
    await lib.removeArtistRef(toInt(args.id));
    return { ok: true };
  },

  'library.clearSearches': async () => {
    await lib.clearRecentSearches();
    return { ok: true };
  },

  // -------------------------------------------------------------------------
  // 下载
  // -------------------------------------------------------------------------
  'download.track': async (args) => dl.downloadTrack(toTrack(args.track), await currentCookie(), toText(args.dataDir, 500)),

  'download.list': async () => ({ items: await dl.readDownloads() }),

  /**
   * 把已下载文件映射成本地可播放地址。
   *
   * 插件页 CSP 的 media-src 只放行 self/data/blob/https，不放行 http，
   * 所以 127.0.0.1 的本地 HTTP 服务在 WebView 里会被拦。
   * 这里改成给页面一个 data:// 可读路径 + 分片接口，由页面拼成 Blob 播放。
   */
  'download.source': async (args) => {
    const id = toInt(args.id);
    const items = await dl.readDownloads();
    const target = items.find((item) => item.id === id && item.path);
    if (!target) throw new Error('没有找到这个下载文件');
    const info = await hostCall('host.fs.stat', { path: target.path });
    return {
      path: target.path,
      size: info.size,
      name: target.name,
      artist: target.artist
    };
  },

  /** 读一段字节，返回 base64；单次上限 480 KiB，避开宿主 512 KiB 上限。 */
  'download.chunk': async (args) => {
    const path = toText(args.path, 500);
    const offset = Math.max(0, toInt(args.offset));
    if (!path.startsWith('data://downloads/')) throw new Error('路径不在下载目录内');
    const info = await hostCall('host.fs.stat', { path });
    const size = info.size;
    if (!size) throw new Error('文件不存在或为空');
    const length = Math.min(CHUNK_BYTES, Math.max(0, size - offset));
    if (length <= 0) return { base64: '', offset, size, done: true };
    // 宿主只能整文件读，所以用 bash 截取片段后转 base64，避免把整首读进内存。
    const command =
      `dd if='${shellQuote(path)}' bs=1 skip=${offset} count=${length} 2>/dev/null | base64 -w0`;
    const result = await hostCall('host.bash', { command, timeout: 60 });
    if (result.exitCode !== 0) throw new Error('读取分片失败');
    return {
      base64: result.output.trim(),
      offset,
      size,
      done: offset + length >= size
    };
  },

  'download.remove': async (args) => {
    await dl.removeDownload(toInt(args.id));
    return { ok: true };
  },

  // -------------------------------------------------------------------------
  // 账号
  // -------------------------------------------------------------------------
  'account.qrStart': async () => ne.qrUnikey(),

  'account.qrCheck': async (args) => {
    const state = await ne.qrCheck(toText(args.key, 80));
    if (state.code === 803 && state.cookie) {
      await ne.saveCookie(state.cookie);
      const info = await ne.accountInfo(state.cookie).catch(() => ({ ok: false, nickname: '', userId: 0 }));
      return { ...state, cookie: undefined, loggedIn: info.ok, nickname: info.nickname || state.nickname || '', userId: info.userId };
    }
    return state;
  },

  'account.saveCookie': async (args) => {
    const cookie = toText(args.cookie, 4000).trim();
    if (!cookie) {
      await ne.saveCookie('');
      return { ok: true, nickname: '', userId: 0 };
    }
    const info = await ne.accountInfo(cookie);
    if (!info.ok) throw new Error('cookie 无效或已过期');
    await ne.saveCookie(cookie);
    return { ok: true, nickname: info.nickname, userId: info.userId };
  },

  'account.logout': async () => {
    await ne.saveCookie('');
    return { ok: true };
  },

  'account.status': async () => {
    const cookie = await currentCookie();
    if (!cookie) return { loggedIn: false, nickname: '', userId: 0 };
    const info = await ne.accountInfo(cookie).catch(() => ({ ok: false, nickname: '', userId: 0 }));
    return { loggedIn: info.ok, nickname: info.nickname, userId: info.userId };
  },

  'account.playlists': async () => {
    const cookie = await currentCookie();
    if (!cookie) return { playlists: [] };
    const info = await ne.accountInfo(cookie);
    if (!info.ok) return { playlists: [] };
    return { playlists: await ne.userPlaylists(cookie, info.userId) };
  },

  'account.daily': async () => {
    const cookie = await currentCookie();
    if (!cookie) throw new Error('每日推荐需要登录');
    return { tracks: await ne.dailyRecommend(cookie) };
  },

  // -------------------------------------------------------------------------
  // 播放器
  // -------------------------------------------------------------------------
  'player.command': async (args) => {
    if (typeof args.dataDir === 'string' && args.dataDir) lastDataDir = args.dataDir;
    const result = await player.runCommand(args as never);
    // 浮层在播时同步一次快照，保证两边界面一致。
    if (player.getState().engine === 'overlay') await pushIslandSnapshot();
    return result;
  },

  'player.state': async () => {
    await player.restore();
    return player.getState();
  },

  /** 页面挂载后拉一次，补上启动阶段错过的 audio.command。 */
  'player.lastCommand': async () => player.getLastAudioCommand(),

  // -------------------------------------------------------------------------
  // 灵动岛
  // -------------------------------------------------------------------------
  'island.settings': async () => island.readSettings(),

  'island.ensure': async (args) => {
    const result = await island.ensureOverlay(args.force === true);
    return result;
  },

  'island.update': async (args) => {
    const patch: Partial<island.IslandSettings> = {};
    if (typeof args.enabled === 'boolean') patch.enabled = args.enabled;
    if (args.preferred === 'inApp' || args.preferred === 'overlay') patch.preferred = args.preferred;
    if (typeof args.offsetTop === 'number') patch.offsetTop = args.offsetTop;
    if (typeof args.scale === 'number') patch.scale = args.scale;
    if (typeof args.opacity === 'number') patch.opacity = args.opacity;
    return island.updateSettings(patch);
  },

  'island.close': async () => {
    await island.closeOverlay();
    return { ok: true };
  },

  /**
   * 自启动：插件启用或 App 启动时由页面调用。
   * 有上次的队列与位置就重新加载当前曲目并回到该位置，
   * 是否出声仍由页面在用户手势后决定。
   */
  'player.autoResume': async () => {
    await player.restore();
    const saved = player.getState();
    if (!saved.queue.length || saved.index < 0) return { resumed: false };
    const result = await player.runCommand({
      action: 'resume',
      position: saved.position,
      dataDir: toText(saved.dataDir, 500)
    });
    return { resumed: result.ok, position: saved.position, message: result.message };
  },

  'player.status': async (args) => {
    await player.applyAudioStatus(
      {
        playing: typeof args.playing === 'boolean' ? args.playing : undefined,
        position: typeof args.position === 'number' ? args.position : undefined,
        duration: typeof args.duration === 'number' ? args.duration : undefined,
        ended: args.ended === true,
        error: typeof args.error === 'string' ? args.error : undefined
      },
      args.from === 'overlay' ? 'overlay' : 'panel'
    );
    // 进度与状态一变就推给浮层，否则浮层的歌词与进度会一直滞后。
    if (args.from !== 'overlay') await pushIslandState();
    return { ok: true };
  },

  /** 悬浮窗把交互回传给进程，再由进程推给所有已打开页面。 */
  'overlay.message': async (args) => {
    const payload = (args.payload ?? {}) as Record<string, unknown>;

    // 浮层就绪：把全量状态推过去，避免浮层先加载时空白。
    if (payload.type === 'overlay.ready') {
      await player.restore();
      await pushIslandSnapshot();
      return { ok: true };
    }

    if (payload.type === 'overlay.closed') {
      await island.closeOverlay();
      return { ok: true };
    }

    if (payload.type === 'player.command') {
      const command = (payload.command ?? {}) as Record<string, unknown>;
      const result = await player.runCommand({
        ...command,
        dataDir: await currentDataDir()
      } as never);
      await pushIslandSnapshot();
      return result;
    }

    if (payload.type === 'player.status') {
      await player.applyAudioStatus((payload.status ?? {}) as never, 'overlay');
      return { ok: true };
    }

    // 浮层里的队列/收藏列表点击：交给主面板执行，它持有完整队列。
    if (payload.type === 'play.at') {
      emit('overlay.action', payload as never);
      return { ok: true };
    }

    emit('overlay.action', payload as never);
    return { ok: true };
  }
};

/** AI 可调用工具。 */
export const tools: Record<string, PluginHandler> = {
  'tools.searchSongs': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) throw new Error('缺少 keyword');
    const tracks = await ne.searchSongs(keyword, Math.min(toInt(args.limit, 10) || 10, 30));
    return {
      tracks: tracks.map((track) => ({
        id: track.id,
        name: track.name,
        artist: track.artist,
        album: track.album,
        duration: track.duration
      }))
    };
  },

  'tools.playUrl': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    return ne.resolvePlayUrl(id, await currentCookie());
  },

  'tools.lyric': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    const result = await ne.lyric(id);
    return { lyric: result.lyric.slice(0, 20000), translation: result.translation.slice(0, 20000) };
  },

  'tools.library': async () => {
    const state = await lib.readLibrary();
    return {
      favorites: state.favorites.length,
      playlists: state.playlists.map((item) => ({ name: item.name, count: item.tracks.length })),
      history: state.history.length
    };
  },

  'tools.control': async (args) => {
    const action = toText(args.action, 20);
    const allowed = ['play', 'pause', 'toggle', 'next', 'prev', 'mode', 'volume'];
    if (!allowed.includes(action)) throw new Error(`不支持的操作：${action}`);
    return player.runCommand({
      action,
      mode: args.mode as never,
      volume: typeof args.volume === 'number' ? args.volume : undefined
    });
  },

  'tools.nowPlaying': async () => {
    await player.restore();
    const state = player.getState();
    const track = player.currentTrack();
    return {
      playing: state.playing,
      mode: state.mode,
      position: state.position,
      duration: state.duration,
      track: track ? { id: track.id, name: track.name, artist: track.artist, album: track.album } : null
    };
  },

  'tools.queue': async () => {
    await player.restore();
    const state = player.getState();
    return {
      index: state.index,
      queue: state.queue.slice(0, 50).map((item, index) => ({
        index,
        id: item.id,
        name: item.name,
        artist: item.artist
      }))
    };
  },

  'tools.download': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    const detail = await ne.songDetail([id]);
    const track = detail[0];
    if (!track) throw new Error('歌曲不存在');
    const item = await dl.downloadTrack(track, await currentCookie(), toText(args.dataDir, 500));
    return { path: item.path, size: item.size };
  },

  'tools.comments': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    const list = await ne.comments(id, 0, Math.min(toInt(args.limit, 20) || 20, 50));
    return {
      comments: list.map((item) => ({ user: item.user, content: item.content.slice(0, 500), liked: item.liked }))
    };
  },

  'tools.toplists': async () => ({ lists: await ne.topLists() }),

  'tools.playlistTracks': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌单 id');
    const detail = await ne.playlistDetail(id);
    return {
      name: detail.playlist.name,
      tracks: detail.tracks.slice(0, 100).map((track) => ({
        id: track.id,
        name: track.name,
        artist: track.artist,
        duration: track.duration
      }))
    };
  }
};
