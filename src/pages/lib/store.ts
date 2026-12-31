import { reactive, computed } from 'vue';
import type {
  Artist, AudioFxPrefs, Comment, CommentSort, CoverPalette, FloorState, LibraryState, LocalPlaylist,
  OverlaySettings, PageName, PageRoute, PlayerNotice, PlayerState, Playlist, TabName, Track, UiPrefs
} from './types';
import { applyPaletteVars, applyUi, defaultFx, defaultUi, extractCoverPalette, isColorDark } from './theme';
import { errorText } from './format';
import { applyPreset } from './audioFx';

export interface CommentListResult {
  sort: CommentSort;
  hot: Comment[];
  comments: Comment[];
  total: number;
  hasMore: boolean;
  cursor: string;
  fallback: boolean;
}

interface FloorResult {
  comments: Comment[];
  total: number;
  hasMore: boolean;
  time: number;
  ownerComment: Comment | null;
}

const emptyLibrary = (): LibraryState => ({
  favorites: [], playlists: [], history: [], recentSearches: [], savedPlaylists: [], savedAlbums: [], savedArtists: []
});

const defaultPlayer = (): PlayerState => ({
  queue: [], index: -1, playing: false, loading: false, position: 0, duration: 0,
  mode: 'repeat-all', volume: 0.8, muted: false, url: '', error: '', engine: 'panel',
  overlayVisible: false, showLyric: true, speed: 1, quality: 'exhigh', sleepEndAt: 0,
  cors: false, audioMode: 'native', soundIssue: '', recovered: 0
});

const emptyComments = () => ({
  trackId: 0,
  sort: 'recommend' as CommentSort,
  cursor: '0',
  pageNo: 1,
  items: [] as Comment[],
  hot: [] as Comment[],
  total: 0,
  hasMore: false,
  fallback: false,
  loading: false,
  loadingMore: false,
  sortLoading: false,
  error: '',
  floors: {} as Record<number, FloorState>,
  replyTo: null as null | { commentId: number; user: string },
  sending: false
});

export const store = reactive({
  tab: 'home' as TabName,
  pages: [] as PageRoute[],
  booted: false,
  bootError: '',
  player: defaultPlayer(),
  library: emptyLibrary(),
  ui: { ...defaultUi, audioFx: { ...defaultFx } } as UiPrefs,
  overlay: {} as OverlaySettings,
  account: { loggedIn: false, nickname: '', userId: 0 },
  home: { loading: false, loaded: false, recommend: [] as Playlist[], topLists: [] as Playlist[], hotWords: [] as string[] },
  search: { keyword: '', submitted: '', type: 'song' as 'song' | 'playlist' | 'artist', loading: false, loadingMore: false, error: '', offset: 0, hasMore: false, songs: [] as Track[], playlists: [] as Playlist[], artists: [] as Artist[] },
  detail: { loading: false, error: '', playlist: null as Playlist | null, tracks: [] as Track[] },
  artist: { loading: false, error: '', artist: null as Artist | null, tracks: [] as Track[], albums: [] as Playlist[] },
  comments: emptyComments(),
  downloads: [] as Array<{ id: number; name: string; artist: string; album: string; path: string; size: number; createdAt: number; status: string }>,
  toast: null as null | { id: number; kind: 'ok' | 'warn' | 'info'; text: string },
  notice: null as PlayerNotice | null,
  palette: null as CoverPalette | null,
  dataDir: '',
  librarySegment: 'favorites' as 'favorites' | 'playlists' | 'history' | 'downloads'
});

let toastTimer = 0;
let noticeTimer = 0;
let noticeSeq = 0;
let searchToken = 0;
let paletteToken = 0;
let paletteCover = '';
let spectrumSampler: (() => { values: number[]; live: boolean } | null) | null = null;

export function setSpectrumSampler(fn: (() => { values: number[]; live: boolean } | null) | null): void {
  spectrumSampler = fn;
}
export function getSpectrumSampler(): (() => { values: number[]; live: boolean } | null) | null {
  return spectrumSampler;
}

export function currentTrack(): Track | null {
  const { queue, index } = store.player;
  return index >= 0 && index < queue.length ? queue[index] : null;
}

export function isLight(): boolean {
  return document.documentElement.dataset.scheme === 'light';
}

export function notify(text: string, kind: 'ok' | 'warn' | 'info' = 'info', duration = 2200): void {
  store.toast = { id: Date.now(), kind, text };
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { store.toast = null; }, duration);
}

export function pushNotice(kind: PlayerNotice['kind'], text: string, action: PlayerNotice['action'] = '', duration = 4200): void {
  noticeSeq += 1;
  store.notice = { id: noticeSeq, kind, text, action };
  window.clearTimeout(noticeTimer);
  if (kind !== 'error' || action !== 'retry') {
    noticeTimer = window.setTimeout(() => { if (store.notice?.id === noticeSeq) store.notice = null; }, duration);
  }
}

export function dismissNotice(): void {
  store.notice = null;
  window.clearTimeout(noticeTimer);
}

export async function rpc<T = unknown>(handler: string, args: Record<string, unknown> = {}): Promise<T> {
  return aicode.invoke<T>(handler, args);
}

export function setTab(tab: TabName): void {
  store.tab = tab;
}

export function openPage(name: PageName, options: Omit<PageRoute, 'key' | 'name'> = {}): void {
  store.pages.push({ key: `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, ...options });
}

export function backPage(): void {
  store.pages.pop();
}

export function openPlayer(): void {
  if (!currentTrack()) return;
  openPage('player');
}

export function openLyrics(): void {
  if (!currentTrack()) return;
  openPage('lyrics');
}

export function openSound(): void {
  openPage('sound', { title: '音质与音效' });
}

function normalizeUi(raw: Partial<UiPrefs> | null | undefined): UiPrefs {
  const base = { ...defaultUi, audioFx: { ...defaultFx } };
  if (!raw || typeof raw !== 'object') return base;
  const incomingFx = (raw.audioFx && typeof raw.audioFx === 'object' ? raw.audioFx : {}) as Partial<AudioFxPrefs>;
  return {
    ...base,
    ...raw,
    lyricSize: Number.isFinite(Number(raw.lyricSize)) ? Math.min(30, Math.max(16, Number(raw.lyricSize))) : base.lyricSize,
    lyricOffset: Number.isFinite(Number(raw.lyricOffset)) ? Number(raw.lyricOffset) : 0,
    audioFx: {
      ...base.audioFx,
      ...incomingFx,
      eq: Array.isArray(incomingFx.eq) && incomingFx.eq.length === 5 ? incomingFx.eq.map((n) => Number(n) || 0) : base.audioFx.eq
    }
  };
}

export async function boot(): Promise<void> {
  store.booted = false;
  store.bootError = '';
  try {
    const context = await Promise.race([
      aicode.context(),
      new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('宿主上下文读取超时，请检查 AiCode 是否正常运行')), 3500))
    ]);
    store.dataDir = (context as unknown as { dataDir?: string }).dataDir || '';
    const [state, library, ui, overlay, account] = await Promise.all([
      rpc<PlayerState>('player.state'),
      rpc<LibraryState>('library.state'),
      rpc<UiPrefs>('ui.settings').catch(() => defaultUi),
      rpc<OverlaySettings>('overlay.settings').catch((): OverlaySettings => ({ enabled: false, effective: 'off', lastError: '', style: 'glass', size: 'compact', lyricSize: 16, opacity: 0.9, showTranslation: true, showSpectrum: true, showProgress: true, showCover: true, locked: false })),
      rpc<{ loggedIn: boolean; nickname: string; userId: number }>('account.state').catch(() => ({ loggedIn: false, nickname: '', userId: 0 }))
    ]);
    store.player = { ...defaultPlayer(), ...state };
    store.library = { ...emptyLibrary(), ...library };
    store.ui = normalizeUi(ui);
    store.overlay = overlay;
    store.account = account;
    applyTheme();
    await refreshPalette();
    void Promise.all([loadHome(), refreshDownloads()]);
    if (currentTrack()) {
      await rpc('player.autoResume', { dataDir: store.dataDir }).catch(() => undefined);
      await refreshPlayer();
    }
    store.booted = true;
  } catch (error) {
    store.booted = true;
    store.bootError = errorText(error);
  }
}

export function applyTheme(): void {
  const root = document.documentElement;
  let nativeLight = false;
  try {
    const style = getComputedStyle(root);
    const bg = style.getPropertyValue('--aicode-bg').trim() || style.getPropertyValue('--aicode-page-bg').trim();
    if (bg) nativeLight = !isColorDark(bg);
    else nativeLight = window.matchMedia?.('(prefers-color-scheme: light)').matches === true;
  } catch { nativeLight = false; }
  applyUi(root, store.ui, nativeLight);
  // 主题深浅变化会影响取色亮度，切换后异步重算一次
  void refreshPalette();
}

export async function updateUi(patch: Partial<UiPrefs>): Promise<void> {
  let nextFx: AudioFxPrefs | undefined;
  if (patch.audioFx) {
    const merged = { ...store.ui.audioFx, ...patch.audioFx, ...(patch.audioFx.eq ? { eq: [...patch.audioFx.eq] } : {}) };
    // 切换预设且未同时显式给出 EQ 时，前端同步套用预设参数，保证试听立即生效
    const presetChanged = patch.audioFx.preset && patch.audioFx.preset !== store.ui.audioFx.preset && !patch.audioFx.eq;
    nextFx = presetChanged ? applyPreset(merged, patch.audioFx.preset as AudioFxPrefs['preset']) : merged;
  }
  store.ui = { ...store.ui, ...patch, ...(nextFx ? { audioFx: nextFx } : {}) };
  const themeChanged = patch.theme !== undefined && patch.theme !== store.ui.theme;
  applyTheme();
  void rpc('ui.update', { ...patch, ...(nextFx ? { audioFx: nextFx } : {}) }).catch(() => undefined);
  if (themeChanged || patch.accent !== undefined) void refreshPalette();
}

export async function refreshPalette(): Promise<void> {
  const cover = currentTrack()?.cover ?? '';
  const token = ++paletteToken;
  if (!cover) {
    store.palette = null;
    paletteCover = '';
    applyPaletteVars(null);
    void rpc('player.palette', { palette: null }).catch(() => undefined);
    return;
  }
  const key = `${isLight() ? 'l' : 'd'}:${cover}`;
  if (key === paletteCover && store.palette) return;
  paletteCover = key;
  const palette = await extractCoverPalette(cover, isLight());
  if (token !== paletteToken) return;
  store.palette = palette;
  applyPaletteVars(palette);
  void rpc('player.palette', { palette }).catch(() => undefined);
}

export async function refreshPlayer(): Promise<void> {
  const state = await rpc<PlayerState>('player.state');
  const prevCover = currentTrack()?.cover ?? '';
  store.player = { ...defaultPlayer(), ...state };
  const nextCover = currentTrack()?.cover ?? '';
  if (prevCover !== nextCover) await refreshPalette();
}

export async function refreshLibrary(): Promise<void> {
  store.library = { ...emptyLibrary(), ...(await rpc<LibraryState>('library.state')) };
}

export async function refreshAccount(): Promise<void> {
  store.account = await rpc<{ loggedIn: boolean; nickname: string; userId: number }>('account.state').catch(() => ({ loggedIn: false, nickname: '', userId: 0 }));
}

export async function refreshDownloads(): Promise<void> {
  store.downloads = await rpc<Array<{ id: number; name: string; artist: string; album: string; path: string; size: number; createdAt: number; status: string }>>('download.list').catch(() => []);
}

export async function loadHome(): Promise<void> {
  if (store.home.loading) return;
  store.home.loading = true;
  try {
    const [recommend, topLists, hotWords] = await Promise.all([
      rpc<{ playlists: Playlist[] }>('playlist.recommend', { limit: 12 }),
      rpc<{ lists: Playlist[] }>('playlist.toplists'),
      rpc<{ words: string[] }>('search.hot')
    ]);
    store.home.recommend = recommend.playlists;
    store.home.topLists = topLists.lists;
    store.home.hotWords = hotWords.words;
    store.home.loaded = true;
  } catch (error) {
    notify(errorText(error), 'warn');
  } finally {
    store.home.loading = false;
  }
}

export async function submitSearch(keyword: string): Promise<void> {
  const word = keyword.trim();
  if (!word) return;
  const token = ++searchToken;
  store.search.keyword = word;
  store.search.submitted = word;
  store.search.loading = true;
  store.search.error = '';
  store.search.offset = 0;
  store.tab = 'search';
  try {
    if (store.search.type === 'song') {
      const result = await rpc<{ tracks: Track[]; nextOffset: number }>('search.songs', { keyword: word, limit: 30, offset: 0 });
      if (token !== searchToken) return;
      store.search.songs = result.tracks;
      store.search.offset = result.nextOffset;
      store.search.hasMore = result.tracks.length >= 30;
    } else if (store.search.type === 'playlist') {
      const result = await rpc<{ playlists: Playlist[] }>('search.playlists', { keyword: word });
      if (token !== searchToken) return;
      store.search.playlists = result.playlists;
    } else {
      const result = await rpc<{ artists: Artist[] }>('search.artists', { keyword: word });
      if (token !== searchToken) return;
      store.search.artists = result.artists;
    }
    const recent = await rpc<{ recent: string[] }>('search.remember', { keyword: word }).catch(() => null);
    if (recent) store.library.recentSearches = recent.recent;
  } catch (error) {
    if (token === searchToken) store.search.error = errorText(error);
  } finally {
    if (token === searchToken) store.search.loading = false;
  }
}

export async function loadMoreSearch(): Promise<void> {
  if (store.search.type !== 'song' || store.search.loadingMore || !store.search.hasMore) return;
  store.search.loadingMore = true;
  try {
    const result = await rpc<{ tracks: Track[]; nextOffset: number }>('search.songs', { keyword: store.search.submitted, limit: 30, offset: store.search.offset });
    const seen = new Set(store.search.songs.map((track) => track.id));
    const fresh = result.tracks.filter((track) => !seen.has(track.id));
    store.search.songs.push(...fresh);
    store.search.offset = result.nextOffset;
    store.search.hasMore = fresh.length > 0;
  } catch (error) {
    notify(errorText(error), 'warn');
  } finally {
    store.search.loadingMore = false;
  }
}

export async function switchSearchType(type: 'song' | 'playlist' | 'artist'): Promise<void> {
  store.search.type = type;
  if (store.search.submitted) await submitSearch(store.search.submitted);
}

export async function playQueue(tracks: Track[], index = 0, open = false): Promise<void> {
  if (!tracks.length) return;
  await command({ action: 'playQueue', tracks, index, autoplay: true, dataDir: store.dataDir });
  await refreshPlayer();
  await refreshLibrary();
  if (open) openPlayer();
}

export async function playTrack(track: Track): Promise<void> {
  await command({ action: 'playTrack', track, dataDir: store.dataDir });
  await refreshPlayer();
  await refreshLibrary();
}

export async function command(args: Record<string, unknown>): Promise<{ ok: boolean; message?: string }> {
  const result = await rpc<{ ok: boolean; message?: string }>('player.command', { ...args, dataDir: store.dataDir });
  if (!result.ok && result.message) notify(result.message, 'warn');
  else await refreshPlayer();
  return result;
}

export async function togglePlay(): Promise<void> {
  // 被浏览器拦截自动播放时，点击应触发「恢复播放」而不是把意图状态翻成暂停
  if (store.player.soundIssue === 'blocked') {
    await command({ action: 'play' });
    return;
  }
  await command({ action: 'toggle' });
}

export async function next(): Promise<void> {
  await command({ action: 'next' });
}

export async function prev(): Promise<void> {
  await command({ action: 'prev' });
}

export async function seek(position: number): Promise<void> {
  await command({ action: 'seek', position: Math.max(0, position) });
}

export async function toggleFavorite(track: Track): Promise<void> {
  const result = await rpc<{ favorite: boolean; total: number }>('library.favorite', { track });
  await refreshLibrary();
  notify(result.favorite ? '已加入我喜欢' : '已取消喜欢', 'ok');
}

export function isFavorite(id: number): boolean {
  return store.library.favorites.some((track) => track.id === id);
}

export async function addToPlaylist(track: Track, playlistId: string): Promise<void> {
  await rpc('library.addToPlaylist', { playlistId, track });
  await refreshLibrary();
  notify('已加入歌单', 'ok');
}

export async function createPlaylist(name: string): Promise<LocalPlaylist> {
  const playlist = await rpc<LocalPlaylist>('library.createPlaylist', { name });
  await refreshLibrary();
  return playlist;
}

export async function openPlaylist(id: number, kind: 'playlist' | 'album' = 'playlist'): Promise<void> {
  openPage('playlist', { id, kind, title: kind === 'album' ? '专辑' : '歌单' });
}

export async function openArtist(id: number): Promise<void> {
  openPage('artist', { id, title: '歌手' });
}

export async function loadDetail(id: number | string, kind: 'playlist' | 'album' = 'playlist'): Promise<void> {
  store.detail.loading = true;
  store.detail.error = '';
  try {
    const numericId = Number(id);
    const result = kind === 'album'
      ? await rpc<{ album: Playlist; tracks: Track[] }>('album.detail', { id: numericId })
      : await rpc<{ playlist: Playlist; tracks: Track[] }>('playlist.detail', { id: numericId });
    store.detail.playlist = 'album' in result ? result.album : result.playlist;
    store.detail.tracks = result.tracks;
  } catch (error) {
    store.detail.error = errorText(error);
  } finally {
    store.detail.loading = false;
  }
}

export async function loadArtist(id: number): Promise<void> {
  store.artist.loading = true;
  store.artist.error = '';
  try {
    const [artist, tracks, albums] = await Promise.all([
      rpc<Artist>('artist.detail', { id }),
      rpc<{ tracks: Track[] }>('artist.songs', { id }),
      rpc<{ albums: Playlist[] }>('artist.albums', { id })
    ]);
    store.artist.artist = artist;
    store.artist.tracks = tracks.tracks;
    store.artist.albums = albums.albums;
  } catch (error) {
    store.artist.error = errorText(error);
  } finally {
    store.artist.loading = false;
  }
}

/* ── 评论区 ── */

function requireLogin(message = '登录后才能进行该操作'): boolean {
  if (store.account.loggedIn) return true;
  notify(message, 'warn', 2600);
  openPage('login', { title: '登录' });
  return false;
}

export async function openComments(track: Track): Promise<void> {
  store.comments = emptyComments();
  store.comments.trackId = track.id;
  store.comments.sort = 'recommend';
  openPage('comments', { track, title: '评论' });
}

export async function loadComments(id: number, sort: CommentSort = store.comments.sort, reset = true): Promise<void> {
  if (reset) {
    store.comments.trackId = id;
    store.comments.sort = sort;
    store.comments.loading = true;
    store.comments.sortLoading = true;
    store.comments.error = '';
    store.comments.items = [];
    store.comments.hot = [];
    store.comments.cursor = '0';
    store.comments.pageNo = 1;
    store.comments.hasMore = false;
    store.comments.fallback = false;
    store.comments.floors = {};
    store.comments.replyTo = null;
  }
  try {
    const res = await rpc<CommentListResult>('song.comments', { id, sort, cursor: '0', pageNo: 1, limit: 20 });
    if (store.comments.trackId !== id || store.comments.sort !== sort) return;
    store.comments.hot = Array.isArray(res.hot) ? res.hot : [];
    store.comments.items = Array.isArray(res.comments) ? res.comments : [];
    store.comments.total = Number(res.total) || 0;
    store.comments.hasMore = res.hasMore === true;
    store.comments.cursor = res.cursor || '';
    store.comments.fallback = res.fallback === true;
    store.comments.pageNo = 1;
  } catch (error) {
    store.comments.error = errorText(error);
  } finally {
    if (store.comments.trackId === id) {
      store.comments.loading = false;
      store.comments.sortLoading = false;
    }
  }
}

export async function setCommentSort(sort: CommentSort): Promise<void> {
  if (store.comments.sort === sort && store.comments.items.length) return;
  await loadComments(store.comments.trackId, sort, true);
}

export async function loadMoreComments(): Promise<void> {
  const c = store.comments;
  if (c.loading || c.loadingMore || !c.hasMore || !c.trackId) return;
  c.loadingMore = true;
  try {
    const nextPage = c.pageNo + 1;
    const res = await rpc<CommentListResult>('song.comments', {
      id: c.trackId, sort: c.sort, cursor: c.cursor || '0', pageNo: nextPage, limit: 20
    });
    const seen = new Set(c.items.map((item) => item.id));
    const fresh = (res.comments || []).filter((item) => !seen.has(item.id));
    c.items.push(...fresh);
    c.total = Math.max(c.total, Number(res.total) || 0);
    c.hasMore = res.hasMore === true && fresh.length > 0;
    c.cursor = res.cursor || '';
    c.pageNo = nextPage;
  } catch (error) {
    notify(errorText(error), 'warn');
  } finally {
    c.loadingMore = false;
  }
}

function floorOf(commentId: number): FloorState {
  if (!store.comments.floors[commentId]) {
    store.comments.floors[commentId] = { items: [], total: 0, hasMore: false, time: -1, open: false, loading: false, error: '' };
  }
  return store.comments.floors[commentId];
}

export async function loadFloor(commentId: number, more = false): Promise<void> {
  const id = store.comments.trackId;
  if (!id) return;
  const floor = floorOf(commentId);
  if (floor.loading) return;
  floor.loading = true;
  floor.error = '';
  try {
    const res = await rpc<FloorResult>('comment.floor', {
      id, commentId, time: more ? floor.time : -1, limit: 12
    });
    const seen = new Set(floor.items.map((item) => item.id));
    const fresh = (res.comments || []).filter((item) => !seen.has(item.id));
    floor.items.push(...fresh);
    floor.total = Math.max(floor.total, Number(res.total) || 0);
    floor.hasMore = res.hasMore === true;
    floor.time = Number(res.time) || -1;
  } catch (error) {
    floor.error = errorText(error);
  } finally {
    floor.loading = false;
  }
}

export async function toggleFloor(commentId: number): Promise<void> {
  const floor = floorOf(commentId);
  floor.open = !floor.open;
  if (floor.open && !floor.items.length && !floor.loading) await loadFloor(commentId, false);
}

export async function toggleCommentLike(comment: Comment): Promise<void> {
  if (!requireLogin('登录后才能给评论点赞')) return;
  const id = store.comments.trackId;
  if (!id) return;
  const beforeLiked = comment.likedByMe;
  const beforeCount = comment.liked;
  comment.likedByMe = !beforeLiked;
  comment.liked = Math.max(0, beforeCount + (beforeLiked ? -1 : 1));
  try {
    await rpc('comment.like', { id, commentId: comment.id, like: comment.likedByMe });
  } catch (error) {
    comment.likedByMe = beforeLiked;
    comment.liked = beforeCount;
    notify(errorText(error), 'warn');
  }
}

export function setReplyTarget(target: { commentId: number; user: string } | null): void {
  store.comments.replyTo = target;
}

export async function submitComment(text: string): Promise<boolean> {
  if (!requireLogin('登录后才能发表评论')) return false;
  const content = text.trim();
  if (!content) { notify('评论内容不能为空', 'warn'); return false; }
  if (content.length > 140) { notify('评论最多 140 个字，当前 ' + content.length + ' 字', 'warn'); return false; }
  const c = store.comments;
  if (!c.trackId || c.sending) return false;
  c.sending = true;
  const reply = c.replyTo;
  try {
    if (reply) await rpc('comment.reply', { id: c.trackId, commentId: reply.commentId, content });
    else await rpc('comment.add', { id: c.trackId, content });
    c.replyTo = null;
    notify(reply ? '回复已发布' : '评论已发布', 'ok');
    await loadComments(c.trackId, c.sort, true);
    if (reply) {
      await toggleFloor(reply.commentId);
    }
    return true;
  } catch (error) {
    notify(errorText(error), 'warn', 3200);
    return false;
  } finally {
    c.sending = false;
  }
}

export async function deleteComment(comment: Comment): Promise<boolean> {
  const c = store.comments;
  if (!c.trackId) return false;
  try {
    await rpc('comment.delete', { id: c.trackId, commentId: comment.id });
    c.items = c.items.filter((item) => item.id !== comment.id);
    c.hot = c.hot.filter((item) => item.id !== comment.id);
    for (const floor of Object.values(c.floors)) floor.items = floor.items.filter((item) => item.id !== comment.id);
    c.total = Math.max(0, c.total - 1);
    notify('评论已删除', 'ok');
    return true;
  } catch (error) {
    notify(errorText(error), 'warn', 3200);
    return false;
  }
}

export async function openTrackMenu(track: Track): Promise<void> {
  openPage('trackMenu', { track, title: '歌曲操作' });
}

export async function download(track: Track): Promise<void> {
  notify('开始下载…', 'info');
  try {
    await rpc('download.track', { track, dataDir: store.dataDir });
    await refreshDownloads();
    notify('下载完成', 'ok');
  } catch (error) {
    notify(errorText(error), 'warn');
  }
}

export async function openDesktopLyric(): Promise<OverlaySettings> {
  const result = await rpc<OverlaySettings & { ok?: boolean; error?: string }>('overlay.open');
  if (result.ok === false) notify(result.error || '悬浮窗开启失败', 'warn', 3200);
  else notify('桌面歌词已开启', 'ok');
  store.overlay = result;
  await refreshPlayer();
  return result;
}

export async function closeDesktopLyric(): Promise<void> {
  store.overlay = await rpc('overlay.close');
  await refreshPlayer();
  notify('桌面歌词已关闭', 'ok');
}

export async function updateOverlay(patch: Partial<OverlaySettings>): Promise<void> {
  store.overlay = await rpc('overlay.update', patch);
}

export async function logout(): Promise<void> {
  await rpc('account.logout');
  await refreshAccount();
  notify('已退出登录', 'ok');
}

export const progress = computed(() => {
  const { position, duration } = store.player;
  return duration > 0 ? Math.min(100, Math.max(0, position / duration * 100)) : 0;
});

export const modeLabel = computed(() => ({
  order: '顺序播放', 'repeat-all': '列表循环', 'repeat-one': '单曲循环', shuffle: '随机播放'
}[store.player.mode]));
