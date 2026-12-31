import { hostCall } from '@jieapi/plugin-sdk';
import type { Playlist, Track } from './netease';

/**
 * 本地曲库。宿主页面 WebView 的 domStorageEnabled 为 false，localStorage 不可用，
 * 所以收藏、自建歌单、播放历史全部落 data:// 的 JSON 文件，卸载插件时随数据目录清理。
 */
export interface StoredPlaylist {
  id: string;
  name: string;
  createdAt: number;
  tracks: Track[];
}

export interface LibraryState {
  favorites: Track[];
  playlists: StoredPlaylist[];
  history: Array<{ track: Track; playedAt: number }>;
  recentSearches: string[];
  /** 本地收藏的网易云歌单（只存引用，曲目按需拉取）。 */
  savedPlaylists: Playlist[];
  /** 本地收藏的专辑。 */
  savedAlbums: Playlist[];
  /** 本地收藏的歌手。 */
  savedArtists: Array<{ id: number; name: string; cover: string }>;
}

const LIBRARY_PATH = 'data://library.json';
const MAX_HISTORY = 200;
const MAX_SEARCHES = 20;

function emptyLibrary(): LibraryState {
  return {
    favorites: [],
    playlists: [],
    history: [],
    recentSearches: [],
    savedPlaylists: [],
    savedAlbums: [],
    savedArtists: []
  };
}

export async function readLibrary(): Promise<LibraryState> {
  try {
    const file = await hostCall('host.fs.read', { path: LIBRARY_PATH });
    const parsed = JSON.parse(file.content) as Partial<LibraryState>;
    return {
      favorites: parsed.favorites ?? [],
      playlists: parsed.playlists ?? [],
      history: parsed.history ?? [],
      recentSearches: parsed.recentSearches ?? [],
      savedPlaylists: parsed.savedPlaylists ?? [],
      savedAlbums: parsed.savedAlbums ?? [],
      savedArtists: parsed.savedArtists ?? []
    };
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

export async function toggleFavorite(track: Track): Promise<{ favorite: boolean; total: number }> {
  const state = await readLibrary();
  const index = state.favorites.findIndex((item) => item.id === track.id);
  if (index >= 0) {
    state.favorites.splice(index, 1);
  } else {
    state.favorites.unshift(track);
  }
  await writeLibrary(state);
  return { favorite: index < 0, total: state.favorites.length };
}

export async function isFavorite(id: number): Promise<boolean> {
  const state = await readLibrary();
  return state.favorites.some((item) => item.id === id);
}

export async function recordPlay(track: Track): Promise<void> {
  const state = await readLibrary();
  state.history = [
    { track, playedAt: Date.now() },
    ...state.history.filter((item) => item.track.id !== track.id)
  ].slice(0, MAX_HISTORY);
  await writeLibrary(state);
}

export async function addRecentSearch(keyword: string): Promise<string[]> {
  const trimmed = keyword.trim();
  if (!trimmed) return (await readLibrary()).recentSearches;
  const state = await readLibrary();
  state.recentSearches = [trimmed, ...state.recentSearches.filter((item) => item !== trimmed)].slice(
    0,
    MAX_SEARCHES
  );
  await writeLibrary(state);
  return state.recentSearches;
}

export async function clearHistory(): Promise<void> {
  const state = await readLibrary();
  state.history = [];
  await writeLibrary(state);
}

export async function createPlaylist(name: string): Promise<StoredPlaylist> {
  const state = await readLibrary();
  const playlist: StoredPlaylist = {
    id: `local-${Date.now()}`,
    name: name.trim() || '新建歌单',
    createdAt: Date.now(),
    tracks: []
  };
  state.playlists.unshift(playlist);
  await writeLibrary(state);
  return playlist;
}

export async function deletePlaylist(id: string): Promise<void> {
  const state = await readLibrary();
  state.playlists = state.playlists.filter((item) => item.id !== id);
  await writeLibrary(state);
}

export async function renamePlaylist(id: string, name: string): Promise<void> {
  const state = await readLibrary();
  const target = state.playlists.find((item) => item.id === id);
  if (!target) throw new Error('歌单不存在');
  target.name = name.trim() || target.name;
  await writeLibrary(state);
}

export async function addTrackToPlaylist(id: string, track: Track): Promise<number> {
  const state = await readLibrary();
  const target = state.playlists.find((item) => item.id === id);
  if (!target) throw new Error('歌单不存在');
  if (!target.tracks.some((item) => item.id === track.id)) {
    target.tracks.push(track);
    await writeLibrary(state);
  }
  return target.tracks.length;
}

export async function removeTrackFromPlaylist(id: string, trackId: number): Promise<number> {
  const state = await readLibrary();
  const target = state.playlists.find((item) => item.id === id);
  if (!target) throw new Error('歌单不存在');
  target.tracks = target.tracks.filter((item) => item.id !== trackId);
  await writeLibrary(state);
  return target.tracks.length;
}

export async function savePlaylistRef(playlist: Playlist): Promise<void> {
  const state = await readLibrary();
  if (!state.savedPlaylists.some((item) => item.id === playlist.id)) {
    state.savedPlaylists.unshift(playlist);
    await writeLibrary(state);
  }
}

export async function removePlaylistRef(id: number): Promise<void> {
  const state = await readLibrary();
  state.savedPlaylists = state.savedPlaylists.filter((item) => item.id !== id);
  await writeLibrary(state);
}

export async function saveAlbumRef(album: Playlist): Promise<void> {
  const state = await readLibrary();
  if (!state.savedAlbums.some((item) => item.id === album.id)) {
    state.savedAlbums.unshift(album);
    await writeLibrary(state);
  }
}

export async function removeAlbumRef(id: number): Promise<void> {
  const state = await readLibrary();
  state.savedAlbums = state.savedAlbums.filter((item) => item.id !== id);
  await writeLibrary(state);
}

export async function saveArtistRef(artist: { id: number; name: string; cover: string }): Promise<void> {
  const state = await readLibrary();
  if (!state.savedArtists.some((item) => item.id === artist.id)) {
    state.savedArtists.unshift(artist);
    await writeLibrary(state);
  }
}

export async function removeArtistRef(id: number): Promise<void> {
  const state = await readLibrary();
  state.savedArtists = state.savedArtists.filter((item) => item.id !== id);
  await writeLibrary(state);
}

export async function clearRecentSearches(): Promise<void> {
  const state = await readLibrary();
  state.recentSearches = [];
  await writeLibrary(state);
}

export async function removeHistoryItem(trackId: number): Promise<void> {
  const state = await readLibrary();
  state.history = state.history.filter((item) => item.track.id !== trackId);
  await writeLibrary(state);
}

export async function removeRecentSearch(keyword: string): Promise<string[]> {
  const state = await readLibrary();
  state.recentSearches = state.recentSearches.filter((item) => item !== keyword);
  await writeLibrary(state);
  return state.recentSearches;
}
