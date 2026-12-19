import { hostCall } from '@jieapi/plugin-sdk';
import type { Playlist, Track } from './netease';

/**
 * 本地曲库。宿主页面 WebView 的 domStorageEnabled 为 false，localStorage 不可用，
 * 所以收藏、自建歌单、播放历史、统计与偏好全部落 data:// 的 JSON 文件，
 * 卸载插件时随数据目录清理。
 */
export interface StoredPlaylist {
  id: string;
  name: string;
  createdAt: number;
  tracks: Track[];
}

export interface HistoryItem {
  track: Track;
  playedAt: number;
}

export interface LibraryStats {
  /** 累计播放次数（切歌或首次播放计一次）。 */
  totalPlays: number;
  /** 累计收听秒数。 */
  totalSeconds: number;
  /** 按本地日期聚合的收听秒数：YYYY-MM-DD -> 秒。 */
  dailySeconds: Record<string, number>;
  /** 歌手 -> 播放次数。 */
  artistPlays: Record<string, number>;
  /** 曲目 id -> 播放次数。 */
  trackPlays: Record<string, number>;
  lastPlayedAt: number;
}

export interface CheckinState {
  lastDate: string;
  streak: number;
  totalDays: number;
  points: number;
  dates: string[];
}

export interface TastePrefs {
  genres: string[];
  moods: string[];
  artists: string[];
  updatedAt: number;
}

export interface LyricPrefs {
  size: number;
  gap: number;
  align: 'left' | 'center';
  offset: number;
  showTrans: boolean;
  showRoman: boolean;
  reduceMotion: boolean;
}

export interface AppPrefs {
  themeMode: 'light' | 'dark' | 'auto';
  themePreset: string;
  quality: 'standard' | 'higher' | 'exhigh';
  eqPreset: string;
  eqGains: number[];
  haptics: boolean;
  /** 悬浮歌词条不透明度 0.3~1。 */
  overlayOpacity: number;
  lyric: LyricPrefs;
  /** 首页卡片自动轮播。 */
  autoCarousel: boolean;
  /** 列表显示歌曲封面。 */
  showCover: boolean;
}

export interface LibraryState {
  favorites: Track[];
  playlists: StoredPlaylist[];
  history: HistoryItem[];
  recentSearches: string[];
  /** 本地收藏的网易云歌单（只存引用，曲目按需拉取）。 */
  savedPlaylists: Playlist[];
  /** 本地收藏的专辑。 */
  savedAlbums: Playlist[];
  /** 本地收藏的歌手。 */
  savedArtists: Array<{ id: number; name: string; cover: string }>;
  stats: LibraryStats;
  checkin: CheckinState;
  taste: TastePrefs;
  prefs: AppPrefs;
}

const LIBRARY_PATH = 'data://library.json';
const MAX_HISTORY = 200;
const MAX_SEARCHES = 24;

export function defaultPrefs(): AppPrefs {
  return {
    themeMode: 'light',
    themePreset: 'cover',
    quality: 'exhigh',
    eqPreset: 'flat',
    eqGains: [0, 0, 0, 0, 0, 0, 0, 0],
    haptics: true,
    overlayOpacity: 0.86,
    lyric: {
      size: 25,
      gap: 26,
      align: 'left',
      offset: 0,
      showTrans: true,
      showRoman: false,
      reduceMotion: false
    },
    autoCarousel: true,
    showCover: true
  };
}

function defaultStats(): LibraryStats {
  return {
    totalPlays: 0,
    totalSeconds: 0,
    dailySeconds: {},
    artistPlays: {},
    trackPlays: {},
    lastPlayedAt: 0
  };
}

function defaultCheckin(): CheckinState {
  return { lastDate: '', streak: 0, totalDays: 0, points: 0, dates: [] };
}

function defaultTaste(): TastePrefs {
  return { genres: [], moods: [], artists: [], updatedAt: 0 };
}

function emptyLibrary(): LibraryState {
  return {
    favorites: [],
    playlists: [],
    history: [],
    recentSearches: [],
    savedPlaylists: [],
    savedAlbums: [],
    savedArtists: [],
    stats: defaultStats(),
    checkin: defaultCheckin(),
    taste: defaultTaste(),
    prefs: defaultPrefs()
  };
}

function mergePrefs(raw: unknown): AppPrefs {
  const base = defaultPrefs();
  const value = (raw ?? {}) as Partial<AppPrefs>;
  const lyric = (value.lyric ?? {}) as Partial<LyricPrefs>;
  return {
    ...base,
    ...value,
    lyric: { ...base.lyric, ...lyric }
  };
}

/** 本地日期键，用于按天统计与签到。 */
export function dateKey(timestamp = Date.now()): string {
  const date = new Date(timestamp);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 把任意存档规整为完整结构，兼容 1.x 版本缺字段的旧数据。 */
function normalize(parsed: Partial<LibraryState>): LibraryState {
  return {
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
    history: Array.isArray(parsed.history) ? parsed.history : [],
    recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
    savedPlaylists: Array.isArray(parsed.savedPlaylists) ? parsed.savedPlaylists : [],
    savedAlbums: Array.isArray(parsed.savedAlbums) ? parsed.savedAlbums : [],
    savedArtists: Array.isArray(parsed.savedArtists) ? parsed.savedArtists : [],
    stats: { ...defaultStats(), ...(parsed.stats ?? {}) },
    checkin: { ...defaultCheckin(), ...(parsed.checkin ?? {}) },
    taste: { ...defaultTaste(), ...(parsed.taste ?? {}) },
    prefs: mergePrefs(parsed.prefs)
  };
}

export async function readLibrary(): Promise<LibraryState> {
  try {
    const file = await hostCall('host.fs.read', { path: LIBRARY_PATH });
    const parsed = JSON.parse(file.content) as Partial<LibraryState>;
    return normalize(parsed);
  } catch {
    // 首次运行或文件损坏时回到空库，不向调用方抛错。
    return emptyLibrary();
  }
}

async function writeLibrary(state: LibraryState): Promise<void> {
  await hostCall('host.fs.write', {
    path: LIBRARY_PATH,
    content: JSON.stringify(state)
  });
}

/**
 * 串行化所有读改写。
 * 多个 handler 可能被页面并发调用（收藏 + 记录播放 + 签到），
 * 不排队会出现后写覆盖先写。
 */
let mutationChain: Promise<unknown> = Promise.resolve();

function mutate<T>(task: (state: LibraryState) => Promise<T> | T): Promise<T> {
  const run = mutationChain.then(async () => {
    const state = await readLibrary();
    const result = await task(state);
    await writeLibrary(state);
    return result;
  });
  // 某个任务失败不能阻断后续队列。
  mutationChain = run.catch(() => undefined);
  return run;
}

export async function toggleFavorite(track: Track): Promise<{ favorite: boolean; total: number }> {
  return mutate((state) => {
    const index = state.favorites.findIndex((item) => item.id === track.id);
    if (index >= 0) {
      state.favorites.splice(index, 1);
    } else {
      state.favorites.unshift(track);
    }
    return { favorite: index < 0, total: state.favorites.length };
  });
}

export async function isFavorite(id: number): Promise<boolean> {
  const state = await readLibrary();
  return state.favorites.some((item) => item.id === id);
}

export async function recordPlay(track: Track): Promise<{ totalPlays: number }> {
  return mutate((state) => {
    state.history = [
      { track, playedAt: Date.now() },
      ...state.history.filter((item) => item.track.id !== track.id)
    ].slice(0, MAX_HISTORY);
    state.stats.totalPlays += 1;
    state.stats.lastPlayedAt = Date.now();
    state.stats.trackPlays[String(track.id)] = (state.stats.trackPlays[String(track.id)] ?? 0) + 1;
    const artistKey = track.artist.split(' / ')[0] || '未知歌手';
    state.stats.artistPlays[artistKey] = (state.stats.artistPlays[artistKey] ?? 0) + 1;
    return { totalPlays: state.stats.totalPlays };
  });
}

/**
 * 累计收听时长。页面每 5 秒上报一次增量，进程只做累加，
 * 不信任客户端传来的「总时长」，避免异常值把统计写坏。
 */
export async function addListening(seconds: number, track: Track | null): Promise<{ totalSeconds: number }> {
  const delta = Math.min(Math.max(Number.isFinite(seconds) ? seconds : 0, 0), 30);
  if (delta <= 0) return { totalSeconds: (await readLibrary()).stats.totalSeconds };
  return mutate((state) => {
    state.stats.totalSeconds += delta;
    const key = dateKey();
    state.stats.dailySeconds[key] = (state.stats.dailySeconds[key] ?? 0) + delta;
    if (track) {
      state.stats.trackPlays[String(track.id)] = state.stats.trackPlays[String(track.id)] ?? 0;
    }
    return { totalSeconds: state.stats.totalSeconds };
  });
}

export async function addRecentSearch(keyword: string): Promise<string[]> {
  const trimmed = keyword.trim().slice(0, 60);
  if (!trimmed) return (await readLibrary()).recentSearches;
  return mutate((state) => {
    state.recentSearches = [trimmed, ...state.recentSearches.filter((item) => item !== trimmed)].slice(
      0,
      MAX_SEARCHES
    );
    return state.recentSearches;
  });
}

export async function removeRecentSearch(keyword: string): Promise<string[]> {
  return mutate((state) => {
    state.recentSearches = state.recentSearches.filter((item) => item !== keyword);
    return state.recentSearches;
  });
}

export async function clearHistory(): Promise<void> {
  await mutate((state) => {
    state.history = [];
  });
}

export async function createPlaylist(name: string): Promise<StoredPlaylist> {
  return mutate((state) => {
    const playlist: StoredPlaylist = {
      id: `local-${Date.now()}`,
      name: name.trim().slice(0, 40) || '新建歌单',
      createdAt: Date.now(),
      tracks: []
    };
    state.playlists.unshift(playlist);
    return playlist;
  });
}

export async function deletePlaylist(id: string): Promise<void> {
  await mutate((state) => {
    state.playlists = state.playlists.filter((item) => item.id !== id);
  });
}

export async function renamePlaylist(id: string, name: string): Promise<void> {
  await mutate((state) => {
    const target = state.playlists.find((item) => item.id === id);
    if (!target) throw new Error('歌单不存在');
    target.name = name.trim().slice(0, 40) || target.name;
  });
}

export async function addTrackToPlaylist(id: string, track: Track): Promise<number> {
  return mutate((state) => {
    const target = state.playlists.find((item) => item.id === id);
    if (!target) throw new Error('歌单不存在');
    if (!target.tracks.some((item) => item.id === track.id)) {
      target.tracks.push(track);
    }
    return target.tracks.length;
  });
}

export async function removeTrackFromPlaylist(id: string, trackId: number): Promise<number> {
  return mutate((state) => {
    const target = state.playlists.find((item) => item.id === id);
    if (!target) throw new Error('歌单不存在');
    target.tracks = target.tracks.filter((item) => item.id !== trackId);
    return target.tracks.length;
  });
}

export async function savePlaylistRef(playlist: Playlist): Promise<void> {
  await mutate((state) => {
    if (!state.savedPlaylists.some((item) => item.id === playlist.id)) {
      state.savedPlaylists.unshift(playlist);
    }
  });
}

export async function removePlaylistRef(id: number): Promise<void> {
  await mutate((state) => {
    state.savedPlaylists = state.savedPlaylists.filter((item) => item.id !== id);
  });
}

export async function saveAlbumRef(album: Playlist): Promise<void> {
  await mutate((state) => {
    if (!state.savedAlbums.some((item) => item.id === album.id)) {
      state.savedAlbums.unshift(album);
    }
  });
}

export async function removeAlbumRef(id: number): Promise<void> {
  await mutate((state) => {
    state.savedAlbums = state.savedAlbums.filter((item) => item.id !== id);
  });
}

export async function saveArtistRef(artist: { id: number; name: string; cover: string }): Promise<void> {
  await mutate((state) => {
    if (!state.savedArtists.some((item) => item.id === artist.id)) {
      state.savedArtists.unshift(artist);
    }
  });
}

export async function removeArtistRef(id: number): Promise<void> {
  await mutate((state) => {
    state.savedArtists = state.savedArtists.filter((item) => item.id !== id);
  });
}

export async function clearRecentSearches(): Promise<void> {
  await mutate((state) => {
    state.recentSearches = [];
  });
}

export async function setPrefs(patch: Partial<AppPrefs>): Promise<AppPrefs> {
  return mutate((state) => {
    const next = mergePrefs({
      ...state.prefs,
      ...patch,
      lyric: { ...state.prefs.lyric, ...(patch.lyric ?? {}) }
    });
    state.prefs = next;
    return next;
  });
}

export async function setTaste(patch: Partial<TastePrefs>): Promise<TastePrefs> {
  return mutate((state) => {
    state.taste = {
      genres: Array.isArray(patch.genres) ? patch.genres.slice(0, 20) : state.taste.genres,
      moods: Array.isArray(patch.moods) ? patch.moods.slice(0, 20) : state.taste.moods,
      artists: Array.isArray(patch.artists) ? patch.artists.slice(0, 20) : state.taste.artists,
      updatedAt: Date.now()
    };
    return state.taste;
  });
}

export interface StatsReport extends LibraryStats {
  todaySeconds: number;
  weekSeconds: number;
  weekDaily: Array<{ date: string; seconds: number }>;
  topArtists: Array<{ name: string; plays: number }>;
  topTracks: Array<{ id: number; plays: number }>;
  favoriteCount: number;
  playlistCount: number;
  historyCount: number;
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** 汇总统计页所需的数据（按本地时区计算今日、近 7 天与排行）。 */
export async function getStatsReport(): Promise<StatsReport> {
  const library = await readLibrary();
  const now = Date.now();
  const todayKey = dateKey(now);
  const weekDaily: Array<{ date: string; seconds: number }> = [];
  let weekSeconds = 0;
  const dayMs = 24 * 3600 * 1000;
  const todayStart = startOfDay(now);
  for (let i = 6; i >= 0; i -= 1) {
    const key = dateKey(todayStart - i * dayMs);
    const seconds = library.stats.dailySeconds[key] ?? 0;
    weekDaily.push({ date: key, seconds });
    weekSeconds += seconds;
  }
  const topArtists = Object.entries(library.stats.artistPlays)
    .map(([name, plays]) => ({ name, plays }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 6);
  const topTracks = Object.entries(library.stats.trackPlays)
    .map(([id, plays]) => ({ id: Number(id), plays }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 6);
  return {
    ...library.stats,
    todaySeconds: library.stats.dailySeconds[todayKey] ?? 0,
    weekSeconds,
    weekDaily,
    topArtists,
    topTracks,
    favoriteCount: library.favorites.length,
    playlistCount: library.playlists.length,
    historyCount: library.history.length
  };
}
