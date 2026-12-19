import { computed, ref, watch } from 'vue';
import type {
  AccountInfo,
  AppPrefs,
  AppView,
  DownloadItem,
  LibraryState,
  LyricLine,
  LyricPrefs,
  MainTab,
  OverlaySettings,
  Palette,
  PlayerState,
  StatsReport,
  Track,
  VipStatus,
  ToastItem
} from './types';
import { DEFAULT_PALETTE, applyPaletteVars, extractPalette, fallbackPalette } from './palette';
import type { EngineCommand } from './engine';
import { vibrate } from './format';
import { waitForBridge } from './host';

/**
 * 页面层全局状态仓库（Aurora Store）。
 *
 * 整个主面板只有一个页面实例，所以用模块级单例即可：
 * 视图组件只读状态、调用动作，不直接碰桥；
 * 所有 invoke、事件订阅、配色与歌词联动都收在这里，逻辑集中、便于排查。
 */

// ---------------------------------------------------------------------------
// 桥
// ---------------------------------------------------------------------------

/** 宿主注入的页面桥（/__aicode/aicode.js）。用 window 上的安全查找代替裸全局，脚本缺失时给出可读错误而不是 ReferenceError。 */
interface PageBridge {
  invoke?: <R>(handler: string, args?: Record<string, unknown>) => Promise<R>;
  context?: () => Promise<Record<string, unknown>>;
  events?: { on?: (handler: (event: { name?: string; payload?: unknown }) => void) => () => void };
}

function pageBridge(): PageBridge | null {
  const value = (window as unknown as { aicode?: PageBridge }).aicode;
  return value && typeof value === 'object' ? value : null;
}

export async function invoke<T>(handler: string, args: Record<string, unknown> = {}): Promise<T> {
  let bridge = pageBridge();
  if (!bridge || typeof bridge.invoke !== 'function') {
    // 宿主桥是动态加载的：各视图 onMounted 里的首次请求可能比脚本就绪更早，
    // 这里等一小会儿再重试，避免首屏数据因为时序问题永久缺失。
    await waitForBridge(1500);
    bridge = pageBridge();
  }
  if (!bridge || typeof bridge.invoke !== 'function') {
    throw new Error('页面桥尚未就绪，请关闭后重新打开插件');
  }
  return bridge.invoke<T>(handler, args);
}

/** 已解析到的当前页面上下文（供歌单/下载等需要 dataDir 的能力使用）。 */
export const dataDir = ref('');
/** 手机工作目录（context().workspace）；下载的 MP3 会同步导出到其下的 CloudMusic 目录。 */
export const workspaceDir = ref('');

// ---------------------------------------------------------------------------
// 状态
// ---------------------------------------------------------------------------

function emptyLibrary(): LibraryState {
  return {
    favorites: [],
    playlists: [],
    history: [],
    recentSearches: [],
    savedPlaylists: [],
    savedAlbums: [],
    savedArtists: [],
    prefs: {
      themeMode: 'auto',
      themePreset: 'aurora',
      quality: 'exhigh',
      eqPreset: 'flat',
      eqGains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      haptics: true,
      overlayOpacity: 0.92,
      lyric: {
        size: 24,
        gap: 30,
        align: 'left',
        offset: 0,
        showTrans: true,
        showRoman: false,
        reduceMotion: false
      },
      autoCarousel: true,
      showCover: true
    },
    taste: { genres: [], moods: [], artists: [], updatedAt: 0 },
    stats: {
      totalPlays: 0,
      totalSeconds: 0,
      dailySeconds: {},
      artistPlays: {},
      trackPlays: {},
      lastPlayedAt: 0
    }
  };
}

function emptyPlayer(): PlayerState {
  return {
    queue: [],
    index: -1,
    playing: false,
    loading: false,
    position: 0,
    duration: 0,
    mode: 'repeat-all',
    volume: 0.8,
    muted: false,
    rate: 1,
    url: '',
    error: '',
    engine: 'panel',
    overlayVisible: false,
    showLyric: true,
    dataDir: ''
  };
}

export const player = ref<PlayerState>(emptyPlayer());
export const library = ref<LibraryState>(emptyLibrary());
export const lyricLines = ref<LyricLine[]>([]);
export const lyricTrackId = ref(0);
export const lyricLoading = ref(false);
export const palette = ref<Palette>({ ...DEFAULT_PALETTE });
export const paletteTrackId = ref(0);
export const overlaySettings = ref<OverlaySettings>({
  enabled: true,
  preferred: 'overlay',
  effective: 'inApp',
  lastError: '',
  lastErrorCode: '',
  overlayId: '',
  mode: 'standard',
  locked: false,
  modeBeforeLock: 'standard',
  showTranslation: true,
  showSpectrum: true,
  visibilityPolicy: 'always',
  paletteLinked: true,
  opacity: 0.92,
  offsetTop: 8,
  scale: 1,
  legacyOpacity: 0.62
});
export const vip = ref<VipStatus | null>(null);
export const account = ref<AccountInfo>({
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
});
export const stats = ref<StatsReport | null>(null);
export const downloads = ref<DownloadItem[]>([]);
export const toasts = ref<ToastItem[]>([]);
export const appReady = ref(false);
export const navDirection = ref<'forward' | 'back'>('forward');

// ---------------------------------------------------------------------------
// 导航
// ---------------------------------------------------------------------------

export interface DetailTarget {
  kind: 'playlist' | 'album' | 'artist' | 'toplist' | 'local' | 'saved' | 'history' | 'downloads';
  id: number | string;
  title: string;
  cover?: string;
  subtitle?: string;
}

export const view = ref<AppView>('home');
export const tab = ref<MainTab>('home');
export const detail = ref<DetailTarget | null>(null);

interface NavEntry {
  view: AppView;
  tab: MainTab;
  detail: DetailTarget | null;
}

const navStack = ref<NavEntry[]>([]);

function snapshot(): NavEntry {
  return { view: view.value, tab: tab.value, detail: detail.value };
}

/** 跳到某个主视图（播放页 / 歌词页 / 设置 / 会员 / 搜索），压入返回栈。 */
export function go(next: AppView): void {
  if (view.value === next) return;
  navStack.value.push(snapshot());
  navDirection.value = 'forward';
  view.value = next;
}

export function openDetail(target: DetailTarget): void {
  navStack.value.push(snapshot());
  navDirection.value = 'forward';
  detail.value = target;
  view.value = 'detail';
}

/** 搜索入口：把关键词交给搜索页（已有关键词时立即检索）。 */
export const searchSeed = ref('');
export function openSearch(keyword = ''): void {
  searchSeed.value = keyword;
  go('search');
}

/** 视图之间传递的轻量指令（例如首页热词 → 搜索页）。 */
const TAB_ORDER: MainTab[] = ['home', 'feed', 'library', 'discover', 'profile'];

export function switchTab(next: MainTab): void {
  if (view.value === next) {
    // 再点一次当前 Tab：回到列表顶部（交给视图里的滚动容器监听）。
    window.dispatchEvent(new CustomEvent('aurora:scroll-top', { detail: next }));
    return;
  }
  const from = TAB_ORDER.indexOf(tab.value);
  const to = TAB_ORDER.indexOf(next);
  navStack.value = [];
  tab.value = next;
  // 往右切 Tab 新页从右侧滑入（forward），往左切从左滑入（back），方向与手指滑动一致。
  navDirection.value = to >= 0 && from >= 0 && to < from ? 'back' : 'forward';
  view.value = next;
}

export function back(): boolean {
  if (view.value === 'player' || view.value === 'lyrics') {
    // 从全屏播放页返回时回到进入前的页面；没有历史则回首页。
    if (navStack.value.length) {
      const prev = navStack.value.pop() as NavEntry;
      navDirection.value = 'back';
      view.value = prev.view;
      tab.value = prev.tab === 'home' && prev.view === 'detail' ? tab.value : prev.tab;
      detail.value = prev.detail;
      return true;
    }
    navDirection.value = 'back';
    view.value = tab.value;
    return true;
  }
  const prev = navStack.value.pop();
  if (!prev) {
    if (view.value !== tab.value) {
      navDirection.value = 'back';
      view.value = tab.value;
      return true;
    }
    return false;
  }
  navDirection.value = 'back';
  view.value = prev.view;
  tab.value = prev.tab;
  detail.value = prev.detail;
  return true;
}

// ---------------------------------------------------------------------------
// 计算属性
// ---------------------------------------------------------------------------

export const currentTrack = computed<Track | null>(() => {
  const s = player.value;
  if (s.index < 0 || s.index >= s.queue.length) return null;
  return s.queue[s.index] ?? null;
});

export const currentId = computed(() => currentTrack.value?.id ?? 0);
export const isPlaying = computed(() => player.value.playing);
export const progressPercent = computed(() => {
  const { position, duration } = player.value;
  if (!duration || duration <= 0) return 0;
  return Math.min(100, Math.max(0, (position / duration) * 100));
});
export const prefs = computed<AppPrefs>(() => library.value.prefs);
export const lyricPrefs = computed<LyricPrefs>(() => library.value.prefs.lyric);
export const favoriteIds = computed(() => new Set(library.value.favorites.map((t) => t.id)));

export function isFavorite(id: number): boolean {
  return favoriteIds.value.has(id);
}

// ---------------------------------------------------------------------------
// Toast / 触感
// ---------------------------------------------------------------------------

let toastSeq = 0;
export function toast(text: string, icon = 'info', tone: ToastItem['tone'] = 'default'): void {
  const id = (toastSeq += 1);
  toasts.value = [...toasts.value.slice(-2), { id, text, icon, tone }];
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((item) => item.id !== id);
  }, 2400);
}

export function haptic(pattern: number | number[] = 12): void {
  vibrate(pattern, library.value.prefs.haptics);
}

export function dismissToast(id: number): void {
  toasts.value = toasts.value.filter((item) => item.id !== id);
}

// ---------------------------------------------------------------------------
// 音频指令
// ---------------------------------------------------------------------------

type IncomingCommand = EngineCommand & { target?: string; seq?: number };

let commandSink: ((command: IncomingCommand) => void) | null = null;
let lastSeq = 0;

export function setCommandSink(sink: (command: IncomingCommand) => void): void {
  commandSink = sink;
}

/** 当前音频引擎的分析器获取函数；供刷歌页等需要频谱的视图共享，避免重复建图。 */
export const analyzeStore: { analyser: (() => AnalyserNode | null) | null } = { analyser: null };
export function setAnalyserGetter(fn: () => AnalyserNode | null): void {
  analyzeStore.analyser = fn;
}

/** 全局曲目操作菜单 / 加入歌单面板：由视图派发、面板外壳统一承载。 */
export function emitTrackMenu(track: Track): void {
  window.dispatchEvent(new CustomEvent('aurora:track-menu', { detail: track }));
}
export function emitAddToPlaylist(track: Track): void {
  window.dispatchEvent(new CustomEvent('aurora:add-to-playlist', { detail: track }));
}

function acceptCommand(command: IncomingCommand | null | undefined): void {
  if (!command || !command.type) return;
  // 指令发给其他页面（例如浮层）时忽略，避免重复播放。
  if (command.target && command.target !== 'panel') return;
  if (typeof command.seq === 'number') {
    if (command.seq <= lastSeq) return;
    lastSeq = command.seq;
  }
  commandSink?.(command);
}

/** 补拉启动阶段可能错过的音频指令。 */
export async function syncLastCommand(): Promise<void> {
  const result = await invoke<{ command: IncomingCommand | null; seq: number }>('player.lastCommand').catch(
    () => ({ command: null, seq: 0 })
  );
  acceptCommand(result.command);
}

function patchState(patch: Partial<PlayerState>): void {
  player.value = { ...player.value, ...patch };
}

/** 发送播放器命令；dataDir 随命令带上，进程重启后也能定位本地下载文件。 */
export async function command(payload: Record<string, unknown>): Promise<{ ok: boolean; message?: string }> {
  try {
    return await invoke<{ ok: boolean; message?: string }>('player.command', {
      ...payload,
      dataDir: dataDir.value || player.value.dataDir || ''
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '操作失败';
    toast(message, 'warning', 'error');
    return { ok: false, message };
  }
}

export function togglePlay(): void {
  haptic(14);
  void command({ action: 'toggle' });
}

export function nextTrack(): void {
  haptic(10);
  void command({ action: 'next' });
}

export function prevTrack(): void {
  haptic(10);
  void command({ action: 'prev' });
}

export function seekTo(position: number): void {
  void command({ action: 'seek', position: Math.max(0, position) });
}

export function setMode(mode: PlayerState['mode']): void {
  void command({ action: 'mode', mode });
}

export function cycleMode(): void {
  haptic(10);
  void command({ action: 'mode' });
}

export function setVolume(volume: number): void {
  void command({ action: 'volume', volume });
}

export function toggleMute(): void {
  void command({ action: 'mute' });
}

export function setRate(rate: number): void {
  void command({ action: 'rate', rate });
}

export function toggleShowLyric(): void {
  void command({ action: 'showLyric' });
}

export function removeFromQueue(index: number): void {
  void command({ action: 'removeFromQueue', index });
}

export function clearQueue(): void {
  void command({ action: 'clearQueue' });
}

export function reorderQueue(from: number, to: number): void {
  void command({ action: 'reorder', index: from, position: to });
}

export async function playQueue(tracks: Track[], startIndex = 0): Promise<void> {
  if (!tracks.length) return;
  haptic(18);
  await command({ action: 'playQueue', tracks, index: Math.max(0, Math.min(startIndex, tracks.length - 1)) });
}

export async function playTrack(track: Track): Promise<void> {
  haptic(18);
  await command({ action: 'playTrack', track });
}

/** 播放下一首并返回是否成功（用于「下一首」按钮的 toast 提示）。 */
export async function playNext(track: Track): Promise<void> {
  await command({ action: 'playTrack', track });
  toast('已加入队列并播放', 'play', 'success');
}

// ---------------------------------------------------------------------------
// 曲库 / 偏好 / 主题
// ---------------------------------------------------------------------------

function normalizeLibrary(raw: Partial<LibraryState> | null | undefined): LibraryState {
  const base = emptyLibrary();
  if (!raw) return base;
  return {
    favorites: Array.isArray(raw.favorites) ? raw.favorites : [],
    playlists: Array.isArray(raw.playlists) ? raw.playlists : [],
    history: Array.isArray(raw.history) ? raw.history : [],
    recentSearches: Array.isArray(raw.recentSearches) ? raw.recentSearches : [],
    savedPlaylists: Array.isArray(raw.savedPlaylists) ? raw.savedPlaylists : [],
    savedAlbums: Array.isArray(raw.savedAlbums) ? raw.savedAlbums : [],
    savedArtists: Array.isArray(raw.savedArtists) ? raw.savedArtists : [],
    prefs: {
      ...base.prefs,
      ...(raw.prefs ?? {}),
      lyric: { ...base.prefs.lyric, ...((raw.prefs?.lyric as LyricPrefs | undefined) ?? {}) }
    },
    taste: { ...base.taste, ...(raw.taste ?? {}) },
    stats: { ...base.stats, ...(raw.stats ?? {}) }
  };
}

export async function refreshLibrary(): Promise<void> {
  try {
    const raw = await invoke<LibraryState>('library.state');
    library.value = normalizeLibrary(raw);
  } catch {
    // 保留旧值。
  }
  applyTheme();
}

export async function toggleFavorite(track: Track): Promise<void> {
  haptic(12);
  try {
    const result = await invoke<{ favorite: boolean; total: number }>('library.favorite', { track });
    await refreshLibrary();
    toast(result.favorite ? `已喜欢 · 共 ${result.total} 首` : '已取消喜欢', result.favorite ? 'heartFill' : 'heart', result.favorite ? 'success' : 'default');
  } catch (error) {
    toast(error instanceof Error ? error.message : '操作失败', 'warning', 'error');
  }
}

export async function setPrefs(patch: Partial<AppPrefs> & { lyric?: Partial<LyricPrefs> }): Promise<void> {
  try {
    const result = await invoke<{ prefs: AppPrefs }>('prefs.set', { prefs: patch });
    if (result?.prefs) {
      library.value = {
        ...library.value,
        prefs: { ...library.value.prefs, ...result.prefs, lyric: { ...library.value.prefs.lyric, ...result.prefs.lyric } }
      };
    }
  } catch (error) {
    toast(error instanceof Error ? error.message : '设置保存失败', 'warning', 'error');
  }
  applyTheme();
}

export async function setLyricPrefs(patch: Partial<LyricPrefs>): Promise<void> {
  await setPrefs({ lyric: { ...lyricPrefs.value, ...patch } });
}

export async function saveTaste(patch: { genres?: string[]; moods?: string[]; artists?: string[] }): Promise<void> {
  try {
    await invoke('taste.set', {
      genres: patch.genres ?? library.value.taste.genres,
      moods: patch.moods ?? library.value.taste.moods,
      artists: patch.artists ?? library.value.taste.artists
    });
    await refreshLibrary();
  } catch {
    // 忽略。
  }
}

/** 主题：light / dark / auto → 写到 <html data-theme>，并给状态栏留出主题色。 */
export function applyTheme(): void {
  const mode = library.value.prefs.themeMode;
  let resolved: 'light' | 'dark' = 'light';
  if (mode === 'dark') resolved = 'dark';
  else if (mode === 'light') resolved = 'light';
  else {
    const host = document.documentElement.getAttribute('data-aicode-theme') || document.documentElement.dataset.hostTheme || '';
    if (host === 'dark') resolved = 'dark';
    else if (host === 'light') resolved = 'light';
    else if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches) resolved = 'dark';
  }
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.themePreset = library.value.prefs.themePreset || 'aurora';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0c0e16' : '#f6f7fb');
}

// ---------------------------------------------------------------------------
// 歌词与配色
// ---------------------------------------------------------------------------

let lyricRequest = 0;
let lyricKey = '';

export async function loadLyric(trackId: number, source?: string, force = false): Promise<void> {
  if (!trackId) {
    lyricLines.value = [];
    lyricTrackId.value = 0;
    lyricKey = '';
    return;
  }
  const key = `${source === 'library' ? 'library' : 'netease'}:${trackId}`;
  if (!force && lyricKey === key && lyricLines.value.length) return;
  const request = (lyricRequest += 1);
  // 换歌时先清空上一首歌词：否则新歌请求期间会先挂着旧歌词、拿到结果后整屏替换，出现明显闪跳。
  if (lyricKey !== key) {
    lyricLines.value = [];
    lyricTrackId.value = trackId;
  }
  lyricLoading.value = true;
  try {
    const result = await invoke<{ lines: LyricLine[] }>('song.lyric', {
      id: trackId,
      ...(source === 'library' ? { source: 'library' } : {})
    });
    if (request !== lyricRequest) return;
    lyricLines.value = Array.isArray(result?.lines) ? result.lines : [];
    lyricTrackId.value = trackId;
    lyricKey = key;
  } catch {
    if (request === lyricRequest) {
      lyricLines.value = [];
      lyricTrackId.value = trackId;
      lyricKey = key;
    }
  } finally {
    if (request === lyricRequest) lyricLoading.value = false;
  }
}

let paletteRequest = 0;

/** 按封面像素提取配色并写入 CSS 变量；失败时按曲目哈希回退精选色板。 */
export async function syncPalette(track: Track | null): Promise<void> {
  if (!track) {
    palette.value = { ...DEFAULT_PALETTE };
    applyPaletteVars(palette.value);
    return;
  }
  if (paletteTrackId.value === track.id) return;
  const request = (paletteRequest += 1);
  paletteTrackId.value = track.id;
  // 先用哈希色板顶一下，避免换歌时界面出现灰白闪帧。
  const quick = fallbackPalette(`${track.id}:${track.name}`);
  palette.value = quick;
  applyPaletteVars(quick);
  const extracted = await extractPalette(track.cover || '', track.id);
  if (request !== paletteRequest) return;
  palette.value = extracted;
  applyPaletteVars(extracted);
  void invoke('player.palette', { trackId: track.id, palette: extracted }).catch(() => undefined);
}

/** 手动指定色板（设置里选择主题预设时使用）。 */
export function forcePalette(next: Palette, trackId = 0): void {
  palette.value = next;
  paletteTrackId.value = trackId;
  applyPaletteVars(next);
}

// ---------------------------------------------------------------------------
// 悬浮歌词窗
// ---------------------------------------------------------------------------

export async function refreshOverlay(): Promise<void> {
  try {
    const settings = await invoke<OverlaySettings>('island.settings');
    if (settings) overlaySettings.value = { ...overlaySettings.value, ...settings };
  } catch {
    // 忽略。
  }
}

export async function ensureOverlay(force = true): Promise<{ mode: 'overlay' | 'inApp'; error: string; code: string }> {
  try {
    const result = await invoke<{ mode: 'overlay' | 'inApp'; error: string; code: string }>('island.ensure', { force });
    await refreshOverlay();
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : '悬浮窗不可用';
    await refreshOverlay();
    return { mode: 'inApp', error: message, code: '' };
  }
}

export async function updateOverlay(patch: Record<string, unknown>): Promise<void> {
  try {
    const result = await invoke<{ settings: OverlaySettings; error?: string; code?: string }>('island.update', patch);
    if (result?.settings) overlaySettings.value = { ...overlaySettings.value, ...result.settings };
    if (result?.error) toast(result.error, 'warning', 'error');
  } catch (error) {
    toast(error instanceof Error ? error.message : '设置失败', 'warning', 'error');
  }
}

export async function closeOverlayWindow(): Promise<void> {
  try {
    await invoke('island.close');
    await refreshOverlay();
    patchState({ overlayVisible: false });
  } catch {
    // 忽略。
  }
}

// ---------------------------------------------------------------------------
// 会员 / 账号 / 统计 / 下载
// ---------------------------------------------------------------------------

export async function refreshVip(): Promise<void> {
  try {
    vip.value = await invoke<VipStatus>('vip.status');
  } catch {
    // 保留旧值。
  }
}

export async function refreshAccount(): Promise<void> {
  try {
    const info = await invoke<AccountInfo>('account.status');
    if (info) account.value = { ...account.value, ...info };
  } catch {
    // 忽略。
  }
}

export async function refreshStats(): Promise<void> {
  try {
    stats.value = await invoke<StatsReport>('library.stats');
  } catch {
    // 忽略。
  }
}

export async function refreshDownloads(): Promise<void> {
  try {
    const result = await invoke<{ items: DownloadItem[] }>('download.list');
    downloads.value = Array.isArray(result?.items) ? result.items : [];
  } catch {
    // 忽略。
  }
}

export const downloadingIds = ref<Record<number, boolean>>({});

export async function downloadTrack(track: Track): Promise<void> {
  if (downloadingIds.value[track.id]) return;
  downloadingIds.value = { ...downloadingIds.value, [track.id]: true };
  toast(`开始下载：${track.name}`, 'download');
  try {
    const item = await invoke<DownloadItem>('download.track', { track, dataDir: dataDir.value, workspace: workspaceDir.value });
    await refreshDownloads();
    if (item && item.status === 'done') {
      toast(item.exportPath ? `已转为 MP3 并保存到工作目录：${track.name}` : `下载完成：${track.name}`, 'downloadDone', 'success');
      haptic([12, 30, 18]);
    } else {
      toast(item?.error || '下载失败', 'warning', 'error');
    }
  } catch (error) {
    toast(error instanceof Error ? error.message : '下载失败', 'warning', 'error');
  } finally {
    const next = { ...downloadingIds.value };
    delete next[track.id];
    downloadingIds.value = next;
  }
}

export async function removeDownload(id: number): Promise<void> {
  try {
    await invoke('download.remove', { id });
    await refreshDownloads();
    toast('已删除下载', 'trash');
  } catch (error) {
    toast(error instanceof Error ? error.message : '删除失败', 'warning', 'error');
  }
}

// ---------------------------------------------------------------------------
// 睡眠定时（定时关闭）
// ---------------------------------------------------------------------------

/** 用户选定的定时分钟数；0 表示未开启。 */
export const sleepMinutes = ref(0);
/** 剩余秒数，驱动播放页按钮上的倒计时。 */
export const sleepRemain = ref(0);
let sleepDeadline = 0;
let sleepTimer = 0;

function stopSleepTicker(): void {
  if (sleepTimer) {
    window.clearInterval(sleepTimer);
    sleepTimer = 0;
  }
}

function tickSleep(): void {
  const left = Math.max(0, Math.round((sleepDeadline - Date.now()) / 1000));
  sleepRemain.value = left;
  if (left <= 0) {
    stopSleepTicker();
    sleepMinutes.value = 0;
    sleepDeadline = 0;
    if (player.value.playing) void command({ action: 'pause' });
    toast('定时关闭：已为你暂停播放', 'moonStar', 'success');
  }
}

/** 设置睡眠定时（分钟）；传 0 取消。到点自动暂停播放。 */
export function setSleepTimer(minutes: number): void {
  stopSleepTicker();
  const value = Math.max(0, Math.min(240, Math.round(minutes || 0)));
  if (!value) {
    sleepMinutes.value = 0;
    sleepRemain.value = 0;
    sleepDeadline = 0;
    toast('已取消定时关闭', 'moonStar');
    return;
  }
  sleepMinutes.value = value;
  sleepDeadline = Date.now() + value * 60000;
  sleepRemain.value = value * 60;
  sleepTimer = window.setInterval(tickSleep, 1000);
  toast(`将在 ${value} 分钟后自动暂停播放`, 'moonStar', 'success');
}

/** 格式化为 mm:ss（用于定时剩余时间）。 */
export function formatSleepRemain(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// 初始化
// ---------------------------------------------------------------------------

let initialized = false;
let offEvents: (() => void) | null = null;

function handleOverlayAction(payload: { type?: string; payload?: Record<string, unknown> }): void {
  if (payload?.type === 'play.at' && payload.payload) {
    const list = payload.payload.list === 'favorites' ? 'favorites' : 'queue';
    const index = Number(payload.payload.index ?? 0);
    void (async () => {
      if (list === 'favorites') {
        const tracks = library.value.favorites;
        if (tracks[index]) await playQueue(tracks, index);
      } else {
        await command({ action: 'playAt', index });
      }
    })();
  } else if (payload?.type === 'overlay.panel') {
    const action = String(payload.payload?.action ?? 'open');
    if (action === 'open') go('player');
    else if (action === 'lyrics') go('lyrics');
  }
}

/**
 * 启动主面板：拉上下文与首屏数据、订阅事件、同步配色/歌词。
 * 返回后界面即可交互；音频指令的补拉由调用方在引擎就绪后执行 syncLastCommand。
 */
export async function initStore(): Promise<void> {
  if (initialized) return;
  initialized = true;

  // 宿主桥（aicode.js）是动态加载的：正常几十毫秒就绪，这里最多等 1.6 秒；
  // 超时后仍继续初始化，页面会以「无桥模式」渲染并给出可读提示，而不是卡死或白屏。
  await waitForBridge(1600);

  try {
    const bridge = pageBridge();
    const context = (await bridge?.context?.()) ?? {};
    if ('dataDir' in context && typeof context.dataDir === 'string' && context.dataDir) {
      dataDir.value = context.dataDir;
      patchState({ dataDir: context.dataDir });
    }
    if ('workspace' in context && typeof context.workspace === 'string') {
      workspaceDir.value = context.workspace;
    }
    if ('theme' in context && (context.theme === 'dark' || context.theme === 'light')) {
      document.documentElement.dataset.hostTheme = context.theme;
    }
  } catch {
    // 上下文拿不到时仍可运行（例如纯浏览器预览）。
  }

  try {
    await refreshLibrary();
  } catch {
    // refreshLibrary 内部已兜底，这里再保一层，避免首屏初始化中断。
  }
  applyTheme();

  try {
    offEvents = pageBridge()?.events?.on?.((event) => {
      if (event.name === 'player.state') {
        const incoming = event.payload as unknown as Partial<PlayerState>;
        if (incoming && typeof incoming === 'object') {
          player.value = { ...emptyPlayer(), ...player.value, ...incoming };
        }
      } else if (event.name === 'audio.command') {
        acceptCommand(event.payload as unknown as IncomingCommand);
      } else if (event.name === 'overlay.action') {
        handleOverlayAction(event.payload as unknown as { type?: string; payload?: Record<string, unknown> });
      }
    }) ?? null;
  } catch {
    // 事件订阅失败不影响首屏渲染。
  }

  // 曲目变化：歌词 + 封面取色 + 喜欢状态检查，三件事并行走。
  watch(
    () => currentTrack.value,
    (track) => {
      void loadLyric(track?.id ?? 0, track?.source);
      void syncPalette(track);
    },
    { immediate: true }
  );

  // 首次拉取播放器状态（restore 后可能是上次会话的队列）。
  try {
    const state = await invoke<PlayerState>('player.state');
    if (state) player.value = { ...emptyPlayer(), ...state, dataDir: dataDir.value || state.dataDir || '' };
  } catch {
    // 忽略。
  }

  await Promise.allSettled([refreshOverlay(), refreshVip(), refreshAccount(), refreshStats(), refreshDownloads()]);
  appReady.value = true;
}

export function disposeStore(): void {
  offEvents?.();
  offEvents = null;
}
