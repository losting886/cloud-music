import { type PluginHandler, emit, hostCall } from '@jieapi/plugin-sdk';
import * as ne from '../runtime/netease';
import * as lib from '../runtime/library';
import * as player from '../runtime/player';
import * as dl from '../runtime/download';
import * as overlay from '../runtime/overlay';
import * as vip from '../runtime/vip';
import * as musiclib from '../runtime/musiclib';
import { parseLyrics } from '../shared/lyrics';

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
    albumId: toInt(raw.albumId),
    ...(raw.source === 'library' ? { source: 'library' as const } : {}),
    ...(typeof raw.level === 'string' && raw.level ? { level: toText(raw.level, 20) } : {}),
    ...(typeof raw.br === 'number' && raw.br > 0 ? { br: toInt(raw.br) } : {}),
    ...(typeof raw.size === 'number' && raw.size > 0 ? { size: toInt(raw.size) } : {}),
    ...(typeof raw.hasLyric === 'boolean' ? { hasLyric: raw.hasLyric } : {})
  };
}

function toPlaylist(value: unknown): ne.Playlist {
  const raw = (value ?? {}) as Partial<ne.Playlist>;
  return {
    id: toInt(raw.id),
    name: toText(raw.name, 200),
    cover: toText(raw.cover, 500),
    trackCount: toInt(raw.trackCount),
    creator: toText(raw.creator, 120),
    updateFrequency: toText(raw.updateFrequency, 60),
    description: toText(raw.description, 500),
    playCount: toInt(raw.playCount),
    publishTime: toInt(raw.publishTime),
    tags: toText(raw.tags, 120)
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

/** 主面板提取的封面调色板缓存：trackId -> palette。 */
let lastPalette: Record<string, unknown> | null = null;
let lastPaletteTrackId = 0;

/** 只推状态，不重复拉歌词与收藏；用于高频的进度同步。 */
async function pushOverlayState(): Promise<void> {
  const settings = await overlay.readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== 'overlay') return;
  await overlay.postToOverlay({ type: 'player.state', state: player.getState() });
}

/** 把状态、歌词、收藏、设置、调色板一次性推给浮层；浮层没有 invoke，只能这样给数据。 */
async function pushOverlaySnapshot(): Promise<void> {
  const settings = await overlay.readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== 'overlay') return;
  const state = player.getState();
  await overlay.postToOverlay({ type: 'player.state', state });
  await overlay.postToOverlay({
    type: 'overlay.settings',
    settings: {
      mode: settings.mode,
      locked: settings.locked,
      showTranslation: settings.showTranslation,
      showSpectrum: settings.showSpectrum,
      opacity: settings.opacity,
      paletteLinked: settings.paletteLinked
    }
  });

  const track = player.currentTrack();
  if (track) {
    try {
      let bundle: ne.LyricResult | null = null;
      if (track.source === 'library') {
        bundle = await musiclib.vaultLyric(track.id).catch(() => null);
        if (bundle && !bundle.lyric && !bundle.translation) bundle = null;
      }
      if (!bundle) bundle = await ne.lyric(track.id);
      const lines = parseLyrics({
        lyric: bundle.lyric,
        translation: bundle.translation,
        yrc: bundle.yrc,
        romalrc: bundle.romalrc
      });
      await overlay.postToOverlay({ type: 'player.lyric', trackId: track.id, lines });
    } catch {
      await overlay.postToOverlay({ type: 'player.lyric', trackId: track.id, lines: [] });
    }
  } else {
    await overlay.postToOverlay({ type: 'player.lyric', trackId: 0, lines: [] });
  }

  const library = await lib.readLibrary();
  await overlay.postToOverlay({ type: 'player.favorites', favorites: library.favorites.slice(0, 120) });
  if (lastPalette && track && lastPaletteTrackId === track.id) {
    await overlay.postToOverlay({ type: 'player.palette', trackId: track.id, palette: lastPalette });
  }
}

/** 从收藏库里挑出与偏爱匹配的曲目，用于「偏好」设置后的轻量推荐。 */
function tasteScore(track: ne.Track, taste: lib.TastePrefs): number {
  let score = 0;
  const haystack = `${track.name} ${track.artist} ${track.album}`.toLowerCase();
  for (const word of [...taste.genres, ...taste.moods, ...taste.artists]) {
    if (word && haystack.includes(word.toLowerCase())) score += 1;
  }
  return score;
}

export const handlers: Record<string, PluginHandler> = {
  // -------------------------------------------------------------------------
  // 搜索
  // -------------------------------------------------------------------------
  'search.songs': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { tracks: [] };
    return { tracks: await ne.searchSongs(keyword, Math.min(toInt(args.limit, 30) || 30, 100), toInt(args.offset, 0)) };
  },

  'search.playlists': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { playlists: [] };
    return { playlists: await ne.searchPlaylists(keyword, Math.min(toInt(args.limit, 20) || 20, 40)) };
  },

  'search.albums': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { albums: [] };
    return { albums: await ne.searchAlbums(keyword, Math.min(toInt(args.limit, 20) || 20, 40)) };
  },

  'search.artists': async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { artists: [] };
    return { artists: await ne.searchArtists(keyword, Math.min(toInt(args.limit, 20) || 20, 40)) };
  },

  'search.hot': async () => ({ words: await ne.hotSearch().catch(() => []) }),

  'search.suggest': async (args) => ({
    words: await ne.searchSuggest(toText(args.keyword, 60)).catch(() => [])
  }),

  'search.remember': async (args) => ({
    recent: await lib.addRecentSearch(toText(args.keyword, 100))
  }),

  'search.removeRecent': async (args) => ({
    recent: await lib.removeRecentSearch(toText(args.keyword, 60))
  }),

  // -------------------------------------------------------------------------
  // 自制音乐库（Aurora Vault）
  // -------------------------------------------------------------------------
  'musiclib.stats': async () => musiclib.vaultStats(),

  'musiclib.list': async (args) => {
    const keyword = toText(args.keyword, 60).trim();
    const limit = Math.min(toInt(args.limit, 100) || 100, 200);
    const offset = Math.max(0, toInt(args.offset, 0));
    return musiclib.vaultList({
      keyword,
      limit,
      offset,
      sort: args.sort === 'new' ? 'new' : 'pop'
    });
  },

  'musiclib.url': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    return { url: await musiclib.vaultSongUrl(id) };
  },

  'musiclib.refresh': async () => {
    musiclib.clearVaultCache();
    return { ok: true };
  },

  /** 2026.12.19 起曲库页的「网易云 VIP 热歌」版块：展示曲库里的网易云 VIP 曲目（非在线榜单）。 */
  'musiclib.vipHot': async (args) => ({
    tracks: await musiclib.vaultVipHot(Math.min(Math.max(toInt(args.limit, 30), 1), 60))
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
    if (args.source === 'library') {
      return { url: await musiclib.vaultSongUrl(id), free: true };
    }
    return ne.resolvePlayUrl(id, await currentCookie(), (args.level as 'standard' | 'higher' | 'exhigh') ?? 'exhigh');
  },

  'song.lyric': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少歌曲 id');
    let bundle: ne.LyricResult | null = null;
    if (args.source === 'library') {
      bundle = await musiclib.vaultLyric(id).catch(() => null);
      // 音乐库没有歌词或接口异常时，回退到网易云同一 id 的歌词。
      if (bundle && !bundle.lyric && !bundle.translation) bundle = null;
    }
    if (!bundle) bundle = await ne.lyric(id);
    return {
      ...bundle,
      lines: parseLyrics({
        lyric: bundle.lyric,
        translation: bundle.translation,
        yrc: bundle.yrc,
        romalrc: bundle.romalrc
      })
    };
  },

  'song.similar': async (args) => ({
    tracks: await ne.similarSongs(toInt(args.id)).catch(() => [])
  }),

  'song.comments': async (args) => ({
    comments: await ne
      .comments(toInt(args.id), toInt(args.offset, 0), Math.min(toInt(args.limit, 20) || 20, 50))
      .catch(() => [])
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

  'playlist.recommend': async (args) => ({
    playlists: await ne.recommendPlaylists(Math.min(toInt(args.limit, 12) || 12, 30)).catch(() => [])
  }),

  'playlist.newAlbums': async (args) => ({
    albums: await ne.newAlbums(Math.min(toInt(args.limit, 12) || 12, 30)).catch(() => [])
  }),

  'playlist.category': async (args) => ({
    playlists: await ne.categoryPlaylists(toText(args.category, 30) || '流行', Math.min(toInt(args.limit, 12) || 12, 30)).catch(() => [])
  }),

  'album.detail': async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error('缺少专辑 id');
    return ne.albumDetail(id);
  },

  'artist.songs': async (args) => ({ tracks: await ne.artistTopSongs(toInt(args.id)) }),

  'artist.albums': async (args) => ({ albums: await ne.artistAlbums(toInt(args.id)) }),

  'artist.detail': async (args) => ({ artist: await ne.artistDetail(toInt(args.id)) }),

  // -------------------------------------------------------------------------
  // 本地曲库
  // -------------------------------------------------------------------------
  'library.state': async () => lib.readLibrary(),

  /** 首页/发现页一次拿齐需要的内容，减少首屏往返。 */
  'home.feed': async (args) => {
    const [recommend, ranks, albums, hot] = await Promise.all([
      ne.recommendPlaylists(Math.min(toInt(args.limit, 10) || 10, 20)).catch(() => []),
      ne.topLists().catch(() => []),
      ne.newAlbums(10).catch(() => []),
      ne.hotSearch().catch(() => [])
    ]);
    const library = await lib.readLibrary();
    const pool = [...library.favorites, ...library.history.map((item) => item.track)];
    const seen = new Set<number>();
    const picks: ne.Track[] = [];
    for (const item of pool) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      picks.push(item);
      if (picks.length >= 12) break;
    }
    const taste = library.taste;
    const hasTaste = taste.genres.length + taste.moods.length + taste.artists.length > 0;
    if (picks.length) {
      picks.sort((a, b) => tasteScore(b, taste) - tasteScore(a, taste));
    }
    return { recommend, ranks: ranks.slice(0, 12), albums, hot: hot.slice(0, 12), picks, hasTaste };
  },

  'library.favorite': async (args) => lib.toggleFavorite(toTrack(args.track)),

  'library.recordPlay': async (args) => {
    await lib.recordPlay(toTrack(args.track));
    return { ok: true };
  },

  'library.addListening': async (args) => {
    return lib.addListening(Number(args.seconds) || 0, args.track ? toTrack(args.track) : player.currentTrack());
  },

  'library.stats': async () => lib.getStatsReport(),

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
    await lib.savePlaylistRef(toPlaylist(args.playlist));
    return { ok: true };
  },

  'library.removePlaylistRef': async (args) => {
    await lib.removePlaylistRef(toInt(args.id));
    return { ok: true };
  },

  'library.saveAlbumRef': async (args) => {
    await lib.saveAlbumRef(toPlaylist(args.album));
    return { ok: true };
  },

  'library.removeAlbumRef': async (args) => {
    await lib.removeAlbumRef(toInt(args.id));
    return { ok: true };
  },

  'library.saveArtistRef': async (args) => {
    const artist = (args.artist ?? {}) as { id?: number; name?: string; cover?: string };
    await lib.saveArtistRef({
      id: toInt(artist.id),
      name: toText(artist.name, 80),
      cover: toText(artist.cover, 500)
    });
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
  // 偏好与品味
  // -------------------------------------------------------------------------
  'prefs.set': async (args) => {
    const raw = (args.prefs ?? {}) as Record<string, unknown>;
    const patch: Partial<lib.AppPrefs> = {};
    if (raw.themeMode === 'light' || raw.themeMode === 'dark' || raw.themeMode === 'auto') patch.themeMode = raw.themeMode;
    if (typeof raw.themePreset === 'string') patch.themePreset = raw.themePreset.slice(0, 30);
    if (raw.quality === 'standard' || raw.quality === 'higher' || raw.quality === 'exhigh') patch.quality = raw.quality;
    if (typeof raw.eqPreset === 'string') patch.eqPreset = raw.eqPreset.slice(0, 20);
    if (Array.isArray(raw.eqGains)) patch.eqGains = raw.eqGains.slice(0, 10).map((n) => Math.max(-12, Math.min(12, Number(n) || 0)));
    if (typeof raw.haptics === 'boolean') patch.haptics = raw.haptics;
    if (typeof raw.overlayOpacity === 'number') patch.overlayOpacity = Math.max(0.3, Math.min(1, raw.overlayOpacity));
    if (typeof raw.autoCarousel === 'boolean') patch.autoCarousel = raw.autoCarousel;
    if (typeof raw.showCover === 'boolean') patch.showCover = raw.showCover;
    if (raw.lyric && typeof raw.lyric === 'object') {
      const lyricRaw = raw.lyric as Record<string, unknown>;
      const lyric: Partial<lib.LyricPrefs> = {};
      if (typeof lyricRaw.size === 'number') lyric.size = Math.max(18, Math.min(40, lyricRaw.size));
      if (typeof lyricRaw.gap === 'number') lyric.gap = Math.max(10, Math.min(56, lyricRaw.gap));
      if (lyricRaw.align === 'left' || lyricRaw.align === 'center') lyric.align = lyricRaw.align;
      if (typeof lyricRaw.offset === 'number') lyric.offset = Math.max(-3, Math.min(3, lyricRaw.offset));
      if (typeof lyricRaw.showTrans === 'boolean') lyric.showTrans = lyricRaw.showTrans;
      if (typeof lyricRaw.showRoman === 'boolean') lyric.showRoman = lyricRaw.showRoman;
      if (typeof lyricRaw.reduceMotion === 'boolean') lyric.reduceMotion = lyricRaw.reduceMotion;
      patch.lyric = lyric as lib.LyricPrefs;
    }
    return { prefs: await lib.setPrefs(patch) };
  },

  'taste.set': async (args) => {
    const pick = (value: unknown): string[] =>
      (Array.isArray(value) ? value : []).map((item) => toText(item, 30)).filter(Boolean).slice(0, 20);
    return {
      taste: await lib.setTaste({
        genres: pick(args.genres),
        moods: pick(args.moods),
        artists: pick(args.artists)
      })
    };
  },

  // -------------------------------------------------------------------------
  // 畅听会员（插件内权益）
  // -------------------------------------------------------------------------
  'vip.status': async () => vip.getVipStatus(),

  'vip.checkin': async () => vip.checkin(),

  'vip.claimTask': async (args) => vip.claimTask(toText(args.id, 30)),

  'vip.redeem': async (args) => vip.redeem(toText(args.id, 40)),

  // -------------------------------------------------------------------------
  // 下载
  // -------------------------------------------------------------------------
  'download.track': async (args) =>
    dl.downloadTrack(
      toTrack(args.track),
      await currentCookie(),
      toText(args.dataDir, 500) || (await currentDataDir()),
      toText(args.workspace, 500)
    ),

  'download.list': async () => ({ items: await dl.readDownloads() }),

  /**
   * 把已下载文件映射成本地可播放地址。
   * 插件页 CSP 的 media-src 只放行 self/data/blob/https，不放行 http，
   * 所以给页面一个 data:// 可读路径 + 分片接口，由页面拼成 Blob 播放。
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
    const command = `dd if='${shellQuote(path)}' bs=1 skip=${offset} count=${length} 2>/dev/null | base64 -w0`;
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
      const info = await ne.accountInfo(state.cookie).catch(() => null);
      return {
        ...state,
        cookie: undefined,
        loggedIn: Boolean(info?.ok),
        nickname: info?.nickname || state.nickname || '',
        userId: info?.userId ?? 0,
        avatarUrl: info?.avatarUrl ?? ''
      };
    }
    return state;
  },

  'account.saveCookie': async (args) => {
    const cookie = toText(args.cookie, 4000).trim();
    if (!cookie) {
      await ne.saveCookie('');
      return { ok: true, nickname: '', userId: 0 };
    }
    if (!/MUSIC_U=/.test(cookie)) {
      throw new Error('cookie 里没有 MUSIC_U 字段，请粘贴包含 MUSIC_U=... 的完整 Cookie');
    }
    const info = await ne.accountInfo(cookie);
    if (!info.ok) {
      throw new Error('网易云未识别到登录态：MUSIC_U 可能已过期，请在网页版重新登录后复制最新 Cookie');
    }
    await ne.saveCookie(cookie);
    return { ok: true, nickname: info.nickname, userId: info.userId, avatarUrl: info.avatarUrl };
  },

  'account.logout': async () => {
    await ne.saveCookie('');
    return { ok: true };
  },

  'account.status': async () => {
    const cookie = await currentCookie();
    if (!cookie) {
      return {
        loggedIn: false,
        nickname: '',
        userId: 0,
        avatarUrl: '',
        signature: '',
        vipType: 0,
        follows: 0,
        followeds: 0,
        listenSongs: 0,
        createTime: 0,
        level: 0
      };
    }
    const info = await ne.accountInfo(cookie).catch(() => null);
    if (!info?.ok) {
      return {
        loggedIn: false,
        nickname: '',
        userId: 0,
        avatarUrl: '',
        signature: '',
        vipType: 0,
        follows: 0,
        followeds: 0,
        listenSongs: 0,
        createTime: 0,
        level: 0
      };
    }
    return {
      loggedIn: true,
      nickname: info.nickname,
      userId: info.userId,
      avatarUrl: info.avatarUrl,
      signature: info.signature,
      vipType: info.vipType,
      follows: info.follows,
      followeds: info.followeds,
      listenSongs: info.listenSongs,
      createTime: info.createTime,
      level: info.level
    };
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
    if (player.getState().engine === 'overlay') await pushOverlaySnapshot();
    return result;
  },

  'player.state': async () => {
    await player.restore();
    return player.getState();
  },

  /** 页面挂载后拉一次，补上启动阶段错过的 audio.command。 */
  'player.lastCommand': async () => player.getLastAudioCommand(),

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
    if (args.from !== 'overlay') await pushOverlayState();
    return { ok: true };
  },

  /** 主面板从封面提取出的主色板，转发给浮层，让跨应用歌词窗与播放页同色。 */
  'player.palette': async (args) => {
    const trackId = toInt(args.trackId);
    const palette = (args.palette ?? null) as Record<string, unknown> | null;
    if (!trackId || !palette) return { ok: false };
    lastPalette = palette;
    lastPaletteTrackId = trackId;
    const track = player.currentTrack();
    if (track && track.id === trackId) {
      await overlay.postToOverlay({ type: 'player.palette', trackId, palette });
    }
    return { ok: true };
  },

  /**
   * 面板与浮层之间的「交接」：2.0 起音频固定由主面板承载，
   * 浮层只作为跨应用遥控器与歌词显示器，这里只同步一次快照。
   */
  'player.handoff': async (args) => {
    const settings = await overlay.readSettings();
    if (args.to === 'overlay' && settings.enabled && settings.effective === 'overlay') {
      player.getState().overlayVisible = true;
      await pushOverlaySnapshot();
      return { ok: true, engine: 'panel' };
    }
    if (args.to !== 'overlay') {
      player.getState().overlayVisible = settings.effective === 'overlay';
    }
    return { ok: true, engine: 'panel' };
  },

  // -------------------------------------------------------------------------
  // 悬浮歌词窗（保留 island.* 历史命名，内部已升级为 overlay 模块）
  // -------------------------------------------------------------------------
  'island.settings': async () => overlay.readSettings(),

  'overlay.guide': async (args) => overlay.explainOverlayError(toText(args.error, 200)),

  'island.ensure': async (args) => {
    const result = await overlay.ensureOverlay(args.force === true);
    if (result.mode === 'overlay') {
      player.getState().overlayVisible = true;
      await vip.markOverlayOpened().catch(() => undefined);
      await pushOverlaySnapshot();
    }
    return result;
  },

  'island.update': async (args) => {
    const patch: overlay.UpdatePatch = {};
    if (typeof args.enabled === 'boolean') patch.enabled = args.enabled;
    if (args.preferred === 'inApp' || args.preferred === 'overlay') patch.preferred = args.preferred;
    if (args.mode === 'mini' || args.mode === 'standard' || args.mode === 'full') patch.mode = args.mode;
    if (typeof args.locked === 'boolean') patch.locked = args.locked;
    if (typeof args.showTranslation === 'boolean') patch.showTranslation = args.showTranslation;
    if (typeof args.showSpectrum === 'boolean') patch.showSpectrum = args.showSpectrum;
    if (args.visibilityPolicy === 'always' || args.visibilityPolicy === 'foreground' || args.visibilityPolicy === 'background') {
      patch.visibilityPolicy = args.visibilityPolicy;
    }
    if (typeof args.paletteLinked === 'boolean') patch.paletteLinked = args.paletteLinked;
    if (typeof args.opacity === 'number') patch.opacity = args.opacity;
    if (typeof args.offsetTop === 'number') patch.offsetTop = args.offsetTop;
    if (typeof args.scale === 'number') patch.scale = args.scale;
    if (typeof args.legacyOpacity === 'number') patch.legacyOpacity = args.legacyOpacity;
    const result = await overlay.updateSettings(patch);
    if (result.settings.effective === 'overlay') {
      // 开关翻译、透明度、配色联动等都要让浮层立刻感知，统一推全量快照。
      await pushOverlaySnapshot();
    }
    return result;
  },

  'island.close': async () => {
    await overlay.closeOverlay();
    player.getState().overlayVisible = false;
    if (player.getState().engine === 'overlay') await player.setEngine('panel');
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
      dataDir: toText(saved.dataDir, 500) || lastDataDir
    });
    return { resumed: result.ok, position: saved.position, message: result.message };
  },

  // -------------------------------------------------------------------------
  // 浮层消息（浮层页面没有 invoke，所有交互走这里）
  // -------------------------------------------------------------------------
  'overlay.message': async (args) => {
    const payload = (args.payload ?? {}) as Record<string, unknown>;

    // 浮层就绪：把全量状态推过去，避免浮层先加载时空白。
    if (payload.type === 'overlay.ready') {
      await player.restore();
      const state = player.getState();
      state.overlayVisible = true;
      await pushOverlaySnapshot();
      return { ok: true };
    }

    if (payload.type === 'overlay.closed') {
      // 用户在悬浮歌词里直接点了关闭：收起窗口并把状态同步回主面板与设置页。
      await overlay.closeOverlay();
      player.getState().overlayVisible = false;
      emit('player.state', player.getState() as never);
      return { ok: true };
    }

    if (payload.type === 'overlay.request') {
      await pushOverlaySnapshot();
      return { ok: true };
    }

    if (payload.type === 'overlay.resize') {
      const mode = payload.mode === 'mini' || payload.mode === 'standard' || payload.mode === 'full' ? payload.mode : undefined;
      const locked = typeof payload.locked === 'boolean' ? payload.locked : undefined;
      const result = await overlay.updateSettings({ ...(mode ? { mode } : {}), ...(locked !== undefined ? { locked } : {}) });
      await pushOverlaySnapshot();
      return { ok: true, settings: result.settings, error: result.error };
    }

    if (payload.type === 'overlay.settings') {
      const patch = (payload.patch ?? {}) as Record<string, unknown>;
      const result = await overlay.updateSettings({
        showTranslation: typeof patch.showTranslation === 'boolean' ? patch.showTranslation : undefined,
        showSpectrum: typeof patch.showSpectrum === 'boolean' ? patch.showSpectrum : undefined,
        paletteLinked: typeof patch.paletteLinked === 'boolean' ? patch.paletteLinked : undefined,
        opacity: typeof patch.opacity === 'number' ? patch.opacity : undefined,
        locked: typeof patch.locked === 'boolean' ? patch.locked : undefined,
        mode: patch.mode === 'mini' || patch.mode === 'standard' || patch.mode === 'full' ? patch.mode : undefined
      });
      await pushOverlaySnapshot();
      return { ok: true, settings: result.settings, error: result.error };
    }

    if (payload.type === 'overlay.panel') {
      // 浮层里点「打开播放页」等动作转给主面板。
      emit('overlay.action', payload as never);
      return { ok: true };
    }

    if (payload.type === 'player.command') {
      const command = (payload.command ?? {}) as Record<string, unknown>;
      const result = await player.runCommand({
        ...command,
        dataDir: await currentDataDir()
      } as never);
      await pushOverlaySnapshot();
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
    const lines = parseLyrics(result);
    return {
      lyric: result.lyric.slice(0, 20000),
      translation: result.translation.slice(0, 20000),
      hasWordByWord: lines.some((line) => line.words.length > 1)
    };
  },

  'tools.library': async () => {
    const state = await lib.readLibrary();
    return {
      favorites: state.favorites.length,
      playlists: state.playlists.map((item) => ({ name: item.name, count: item.tracks.length })),
      history: state.history.length,
      totalSeconds: state.stats.totalSeconds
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
    const item = await dl.downloadTrack(track, await currentCookie(), toText(args.dataDir, 500) || (await currentDataDir()), toText(args.workspace, 500));
    return { path: item.path, size: item.size, format: item.format, exportPath: item.exportPath || '' };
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
