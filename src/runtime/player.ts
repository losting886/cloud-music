import { emit, hostCall } from '@jieapi/plugin-sdk';
import type { Track } from './netease';
import * as ne from './netease';
import type { QualityLevel } from './netease';
import * as overlay from './overlay';
import { parseLyric } from './lyric';

export interface DownloadRecord {
  id: number;
  path: string;
}

async function readDownloadIndex(): Promise<DownloadRecord[]> {
  try {
    const file = await hostCall('host.fs.read', { path: 'data://downloads.json' });
    const parsed = JSON.parse(file.content) as DownloadRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export type PlayMode = 'order' | 'repeat-all' | 'repeat-one' | 'shuffle';
export type Engine = 'panel' | 'overlay';
export type AudioMode = 'native' | 'webaudio';
export type SoundIssue = '' | 'blocked' | 'silent' | 'stalled' | 'error';

export interface PlayerState {
  queue: Track[];
  index: number;
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  mode: PlayMode;
  volume: number;
  muted: boolean;
  url: string;
  error: string;
  engine: Engine;
  overlayVisible: boolean;
  showLyric: boolean;
  speed: number;
  quality: QualityLevel;
  sleepEndAt: number;
  spectrum?: number[];
  dataDir: string;
  cors: boolean;
  audioMode: AudioMode;
  soundIssue: SoundIssue;
  recovered: number;
}

const STATE_PATH = 'data://player.json';
const QUALITIES: QualityLevel[] = ['standard', 'higher', 'exhigh', 'lossless', 'hires'];

function normalizeQuality(value: unknown): QualityLevel {
  return value === 'higher' || value === 'exhigh' || value === 'lossless' || value === 'hires' ? value : 'standard';
}

function defaultState(): PlayerState {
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
    url: '',
    error: '',
    engine: 'panel',
    overlayVisible: false,
    showLyric: true,
    speed: 1,
    quality: 'exhigh',
    sleepEndAt: 0,
    dataDir: '',
    cors: false,
    audioMode: 'native',
    soundIssue: '',
    recovered: 0
  };
}

let state: PlayerState = defaultState();
let restored = false;
const shuffleHistory: number[] = [];
let consecutiveErrors = 0;
let lastPersistAt = 0;
const PERSIST_INTERVAL_MS = 5000;

let lastAudioCommand: Record<string, unknown> | null = null;
let audioCommandSeq = 0;

let lastLoadInfo: { url: string; local: boolean; path?: string; cors: boolean; quality: QualityLevel } | null = null;
let paletteCache: unknown = null;

let overlayAlive = false;
let panelReady = false;
let panelPingAt = Date.now();
void panelPingAt;
let lastEngineSwitchAt = 0;
let lastOverlayTickAt = 0;
let lastRecoverAt = 0;
let recoverAttempts = 0;
let lastNoticeAt = 0;
let lastNoticeText = '';

const lyricCache = new Map<number, { lines: ReturnType<typeof parseLyric>; at: number }>();

async function lyricLines(trackId: number): Promise<ReturnType<typeof parseLyric>> {
  const hit = lyricCache.get(trackId);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.lines;
  try {
    const result = await ne.lyric(trackId);
    const lines = parseLyric(result.lyric, result.translation).slice(0, 500);
    lyricCache.set(trackId, { lines, at: Date.now() });
    return lines;
  } catch {
    return [];
  }
}

export function getState(): PlayerState {
  return state;
}

export function getLastAudioCommand(): { command: Record<string, unknown> | null; seq: number } {
  return { command: lastAudioCommand, seq: audioCommandSeq };
}

export function currentTrack(): Track | null {
  if (state.index < 0 || state.index >= state.queue.length) return null;
  return state.queue[state.index];
}

function notify(kind: 'info' | 'warn' | 'error' | 'ok', text: string, action?: string): void {
  const now = Date.now();
  if (text === lastNoticeText && now - lastNoticeAt < 1600) return;
  lastNoticeAt = now;
  lastNoticeText = text;
  emit('player.notice', { kind, text, action: action || '' } as never);
}

async function persist(): Promise<void> {
  const payload = {
    queue: state.queue.slice(0, 500),
    index: state.index,
    mode: state.mode,
    volume: state.volume,
    muted: state.muted,
    showLyric: state.showLyric,
    speed: state.speed,
    quality: state.quality,
    sleepEndAt: state.sleepEndAt,
    position: Math.round(state.position),
    updatedAt: Date.now()
  };
  await hostCall('host.fs.write', { path: STATE_PATH, content: JSON.stringify(payload) }).catch(() => undefined);
}

export async function restore(): Promise<void> {
  if (restored) return;
  restored = true;
  try {
    const file = await hostCall('host.fs.read', { path: STATE_PATH });
    const saved = JSON.parse(file.content) as Partial<PlayerState>;
    state.queue = Array.isArray(saved.queue) ? saved.queue : [];
    state.index = typeof saved.index === 'number' ? saved.index : -1;
    state.mode = saved.mode === 'order' || saved.mode === 'repeat-one' || saved.mode === 'shuffle' ? saved.mode : 'repeat-all';
    state.volume = typeof saved.volume === 'number' ? Math.min(1, Math.max(0, saved.volume)) : 0.8;
    state.muted = saved.muted === true;
    state.showLyric = saved.showLyric !== false;
    state.position = typeof saved.position === 'number' ? Math.max(0, saved.position) : 0;
    state.speed = typeof saved.speed === 'number' ? Math.min(2, Math.max(0.5, saved.speed)) : 1;
    state.quality = normalizeQuality(saved.quality ?? 'exhigh');
    state.sleepEndAt = typeof saved.sleepEndAt === 'number' && saved.sleepEndAt > Date.now() ? saved.sleepEndAt : 0;
  } catch { /* 首次运行没有存档 */ }
}

function emitState(): void {
  emit('player.state', state as never);
}

function stateView(): Record<string, unknown> {
  const { dataDir: _dataDir, ...rest } = state;
  void _dataDir;
  return rest as unknown as Record<string, unknown>;
}

async function postToOverlayRaw(payload: Record<string, unknown>): Promise<boolean> {
  const settings = await overlay.readOverlaySettings();
  if (!settings.enabled || settings.effective !== 'overlay') return false;
  const params: Record<string, unknown> = {
    ...(settings.overlayId ? { overlayId: settings.overlayId } : { surface: overlay.OVERLAY_SURFACE }),
    payload
  };
  try {
    await hostCall('host.overlay.postMessage', params as never);
    return true;
  } catch {
    return false;
  }
}

export async function pushOverlayTick(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastOverlayTickAt < 250) return;
  lastOverlayTickAt = now;
  await postToOverlayRaw({
    type: 'tick',
    state: stateView(),
    spectrum: state.spectrum ?? [],
    palette: paletteCache
  });
}

export async function pushOverlaySnapshot(): Promise<void> {
  const settings = await overlay.readOverlaySettings();
  if (!settings.enabled || settings.effective !== 'overlay') return;
  const track = currentTrack();
  await postToOverlayRaw({
    type: 'snapshot',
    state: stateView(),
    track,
    lines: track ? await lyricLines(track.id) : [],
    config: settings,
    palette: paletteCache
  });
}

async function emitStateAndOverlay(): Promise<void> {
  emitState();
  await pushOverlayTick(true);
}

/**
 * 把音频指令发给当前引擎。每条指令带 target，页面只处理发给自己的命令，避免双声。
 */
async function sendToEngine(payload: Record<string, unknown>): Promise<void> {
  audioCommandSeq += 1;
  const target: Engine = state.engine;
  lastAudioCommand = { ...payload, target, seq: audioCommandSeq };
  if (target === 'overlay') {
    await postToOverlayRaw(lastAudioCommand);
    return;
  }
  emit('audio.command', lastAudioCommand as never);
}

async function switchTo(target: Engine, _reason: string): Promise<void> {
  if (state.engine === target) return;
  const now = Date.now();
  if (now - lastEngineSwitchAt < 500) return;
  lastEngineSwitchAt = now;
  const previous = state.engine;
  state.engine = target;
  state.overlayVisible = target === 'overlay';
  if (previous === 'overlay') await postToOverlayRaw({ type: 'audio.stop', target: 'overlay' });
  else emit('audio.command', { type: 'audio.stop', target: 'panel' } as never);
  await emitStateAndOverlay();
  await pushOverlaySnapshot();
  await pushCurrentToEngine();
}

async function stopCurrentEngineOnly(): Promise<void> {
  if (state.engine === 'overlay') await postToOverlayRaw({ type: 'audio.stop', target: 'overlay' });
  else emit('audio.command', { type: 'audio.stop', target: 'panel' } as never);
}

async function pushCurrentToEngine(): Promise<void> {
  const track = currentTrack();
  if (!track) return;
  if (lastLoadInfo && (lastLoadInfo.url || lastLoadInfo.path)) {
    await sendToEngine({
      type: 'audio.load',
      url: lastLoadInfo.url,
      localPath: lastLoadInfo.local ? lastLoadInfo.path : undefined,
      track,
      autoplay: state.playing,
      volume: state.volume,
      muted: state.muted,
      speed: state.speed,
      startAt: state.position,
      cors: lastLoadInfo.cors,
      quality: lastLoadInfo.quality
    });
    return;
  }
  await loadCurrent(state.playing, { startAt: state.position });
}

/* ── 面板 / 浮层生命周期 ── */

export async function onPanelReady(): Promise<void> {
  panelReady = true;
  panelPingAt = Date.now();
}

/**
 * 面板可见性变化。
 * - 仅隐藏（退后台）时不切引擎：Android WebView 的 onPause 不一定暂停音频，贸然切到尚未获得用户手势的浮窗反而会被浏览器拦截。
 * - gone=true（页面被宿主销毁/卸载）且浮窗在线时才自动把播放交给浮窗（若被拦截，浮窗会显示点击恢复提示）。
 * - 面板回到前台时若当前由浮窗播，则切回主面板并从原位置续播。
 */
export async function onPanelVisibility(visible: boolean, gone = false): Promise<void> {
  panelReady = !gone;
  panelPingAt = Date.now();
  if (gone) {
    if (overlayAlive && (await overlay.isOverlayActive())) {
      await switchTo('overlay', 'panel-gone');
    }
    return;
  }
  if (visible && state.engine === 'overlay') {
    await switchTo('panel', 'panel-visible');
  }
}

export async function onOverlayOpened(): Promise<void> {
  overlayAlive = true;
  state.overlayVisible = true;
  await pushOverlaySnapshot();
}

export async function onOverlayReady(): Promise<void> {
  overlayAlive = true;
  await pushOverlaySnapshot();
  // 若面板已经失联并把引擎交给了浮窗，浮窗重载后要重新装载当前曲目
  if (state.engine === 'overlay' && !panelReady) await pushCurrentToEngine();
}

/**
 * 用户在浮窗上主动操作（点播放/切歌等）时调用：
 * 浮窗此刻拥有真实用户手势，立刻把引擎切到浮窗并由浮窗自己出声，
 * 解掉「主面板退后台/被冻结时在浮窗点播放没声音」的问题。
 */
export async function onOverlayCommand(): Promise<void> {
  overlayAlive = true;
  if (state.engine !== 'overlay') {
    await stopCurrentEngineOnly();
    state.engine = 'overlay';
    state.overlayVisible = true;
    await emitStateAndOverlay();
    await pushOverlaySnapshot();
    await pushCurrentToEngine();
    return;
  }
  // 已是浮窗引擎：若浮窗尚未装载当前曲目（例如刚打开就点播放），先补发装载
  if (currentTrack() && !lastAudioCommand) await pushCurrentToEngine();
}

export async function onOverlayClosed(): Promise<void> {
  overlayAlive = false;
  state.overlayVisible = false;
  if (state.engine === 'overlay') await switchTo('panel', 'overlay-closed');
}

export function setPalette(palette: unknown): void {
  paletteCache = palette;
  void pushOverlayTick(true);
}

/* ── 播放核心 ── */

async function resolveSource(
  track: Track,
  levelOverride?: QualityLevel
): Promise<{ url: string; local: boolean; path?: string; cors: boolean; quality: QualityLevel }> {
  if (state.dataDir) {
    const items = await readDownloadIndex().catch(() => []);
    const hit = items.find((item) => item.id === track.id && item.path);
    if (hit?.path) return { url: '', local: true, path: hit.path, cors: true, quality: levelOverride || state.quality };
  }
  const cookie = await ne.loadCookie();
  const level = levelOverride || state.quality;
  const resolved = await ne.resolvePlayUrl(track.id, cookie, level);
  return { url: resolved.url, local: false, cors: resolved.cors, quality: level };
}

async function loadCurrent(autoplay: boolean, opts: { startAt?: number; fromStep?: boolean } = {}): Promise<void> {
  const track = currentTrack();
  if (!track) {
    state.playing = false;
    state.url = '';
    lastLoadInfo = null;
    await emitStateAndOverlay();
    return;
  }
  state.loading = true;
  state.error = '';
  state.soundIssue = '';
  state.position = Math.max(0, opts.startAt ?? 0);
  state.duration = track.duration || 0;
  if (!opts.fromStep) recoverAttempts = 0;
  await emitStateAndOverlay();

  try {
    const resolved = await resolveSource(track);
    lastLoadInfo = { url: resolved.url || '', local: resolved.local, path: resolved.path, cors: resolved.cors, quality: resolved.quality };
    state.url = resolved.url || resolved.path || '';
    state.cors = resolved.cors;
    state.audioMode = resolved.cors ? 'webaudio' : 'native';
    state.loading = false;
    state.playing = autoplay;
    state.error = '';
    state.soundIssue = '';
    consecutiveErrors = 0;
    if (!opts.fromStep) recoverAttempts = 0;
    await emitStateAndOverlay();
    await sendToEngine({
      type: 'audio.load',
      url: resolved.url,
      localPath: resolved.local ? resolved.path : undefined,
      track,
      autoplay,
      volume: state.volume,
      muted: state.muted,
      speed: state.speed,
      startAt: state.position,
      cors: resolved.cors,
      quality: state.quality
    });
    // 尝试把最新曲目歌词推给浮层
    void pushOverlaySnapshot();
  } catch (error) {
    state.loading = false;
    state.playing = false;
    state.error = error instanceof Error ? error.message : '播放失败';
    state.soundIssue = 'error';
    await emitStateAndOverlay();
    notify('error', state.error);
    consecutiveErrors += 1;
    const maxTries = Math.min(state.queue.length, 3);
    if (consecutiveErrors < maxTries) {
      await step(1, true, true);
    } else if (state.queue.length > 0) {
      notify('warn', '队列里暂时没有可播放的曲目，登录网易云账号可解锁 VIP 歌曲');
    }
  }
}

function nextIndex(): number {
  if (state.queue.length === 0) return -1;
  if (state.mode === 'shuffle') {
    if (state.queue.length === 1) return 0;
    let candidate = state.index;
    while (candidate === state.index) candidate = Math.floor(Math.random() * state.queue.length);
    return candidate;
  }
  if (state.mode === 'order') return Math.min(state.queue.length - 1, state.index + 1);
  return (state.index + 1) % state.queue.length;
}

function prevIndex(): number {
  if (state.queue.length === 0) return -1;
  if (state.mode === 'shuffle' && shuffleHistory.length > 0) {
    const last = shuffleHistory.pop();
    return last ?? 0;
  }
  if (state.mode === 'order') return Math.max(0, state.index - 1);
  return (state.index - 1 + state.queue.length) % state.queue.length;
}

async function step(delta: number, auto = false, fromFailure = false): Promise<void> {
  if (state.queue.length === 0) return;
  const hasError = Boolean(state.error) || state.soundIssue === 'error';
  if (state.mode === 'repeat-one' && auto && !hasError) {
    state.position = 0;
    state.playing = true;
    await emitStateAndOverlay();
    await sendToEngine({ type: 'audio.seek', position: 0 });
    await sendToEngine({ type: 'audio.play' });
    return;
  }
  let target = delta > 0 ? nextIndex() : prevIndex();
  if (state.mode === 'order' && delta > 0 && state.index >= state.queue.length - 1) {
    // 顺序播放到底：自动停止
    if (auto) {
      state.playing = false;
      state.position = 0;
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.stop' });
      return;
    }
    target = state.queue.length - 1;
  }
  if (target < 0) return;
  if (state.mode === 'shuffle' && delta > 0) shuffleHistory.push(state.index);
  if (target === state.index && fromFailure) return;
  state.index = target;
  state.position = 0;
  await loadCurrent(true, { fromStep: fromFailure });
  await persist();
}

export interface AudioStatus {
  playing?: boolean;
  position?: number;
  duration?: number;
  ended?: boolean;
  error?: string;
  stalled?: boolean;
  spectrum?: number[];
  blocked?: boolean;
  silent?: boolean;
  mode?: AudioMode;
  readyState?: number;
}

/** 引擎回报的真实播放状态。非当前引擎的回报直接丢弃。 */
export async function applyAudioStatus(payload: AudioStatus, from: Engine): Promise<void> {
  if (from !== state.engine) return;
  if (typeof payload.position === 'number' && Number.isFinite(payload.position) && payload.position >= 0) {
    state.position = payload.position;
    if (Date.now() - lastPersistAt > PERSIST_INTERVAL_MS) {
      lastPersistAt = Date.now();
      void persist();
    }
  }
  if (typeof payload.duration === 'number' && payload.duration > 0 && Number.isFinite(payload.duration)) {
    state.duration = payload.duration;
  }
  if (typeof payload.playing === 'boolean') {
    state.playing = payload.playing;
    if (payload.playing) {
      state.loading = false;
      if (!payload.silent && !payload.blocked && !payload.error) {
        state.soundIssue = '';
        state.error = '';
        // 播放恢复正常后重置连续恢复计数，保证下次真实故障仍能自动兜底
        if (recoverAttempts > 0) recoverAttempts = 0;
      }
    }
  }
  if (payload.mode === 'native' || payload.mode === 'webaudio') state.audioMode = payload.mode;
  if (Array.isArray(payload.spectrum)) {
    state.spectrum = payload.spectrum.slice(0, 32).map((n) => Math.min(1, Math.max(0, Number(n) || 0)));
  }
  if (payload.stalled) state.loading = true;
  if (state.sleepEndAt && Date.now() >= state.sleepEndAt && state.playing) {
    state.sleepEndAt = 0;
    state.playing = false;
    await sendToEngine({ type: 'audio.pause' });
    await persist();
  }

  let issue: '' | 'blocked' | 'silent' | 'error' = '';
  if (payload.blocked) issue = 'blocked';
  else if (payload.silent) issue = 'silent';
  else if (payload.error) issue = 'error';

  if (issue === 'blocked') {
    // 保留「意图播放」：等用户一次点击手势就地恢复，不把状态回退成暂停
    state.soundIssue = 'blocked';
    state.playing = true;
    state.loading = false;
    notify('warn', '浏览器拦截了自动播放，点一下页面或播放键即可恢复声音', 'resume');
  } else if (issue === 'silent') {
    state.soundIssue = 'silent';
    void recoverFromIssue('silent', from);
  } else if (issue === 'error') {
    state.soundIssue = 'error';
    state.playing = false;
    state.loading = false;
    state.error = payload.error || '音频播放失败';
    notify('error', state.error);
    void recoverFromIssue('error', from);
  }

  emitState();
  await pushOverlayTick();
  if (payload.ended) await step(1, true);
}

/** 无声/报错自动恢复：逐级降质 → 原生直出 → 重新解析链接，最多两次，仍失败则明确报错。 */
async function recoverFromIssue(reason: 'silent' | 'error', from: Engine, force = false): Promise<void> {
  if (from !== state.engine && !force) return;
  const now = Date.now();
  if (!force && now - lastRecoverAt < 4500) return;
  lastRecoverAt = now;
  if (!force && recoverAttempts >= 2) {
    state.playing = false;
    state.loading = false;
    state.soundIssue = reason;
    if (!state.error) state.error = '检测到没有声音输出，已自动切换音频通道仍未成功，请点击重试';
    await emitStateAndOverlay();
    notify('error', state.error, 'retry');
    return;
  }
  recoverAttempts += 1;
  state.recovered += 1;
  // 本次恢复临时降到 standard（最兼容），但不改写用户的音质偏好，下次正常播放仍按原设置
  const recoverLevel: QualityLevel = state.quality === 'standard' ? 'standard' : 'standard';
  state.soundIssue = '';
  state.loading = true;
  state.playing = true;
  await emitStateAndOverlay();
  notify('info', reason === 'silent' ? '检测到声音没有输出，正在自动恢复…' : '音频加载异常，正在重新解析播放地址…');
  try {
    const track = currentTrack();
    if (!track) return;
    const resolved = await resolveSource(track, recoverLevel);
    lastLoadInfo = { url: resolved.url || '', local: resolved.local, path: resolved.path, cors: resolved.cors, quality: resolved.quality };
    state.url = resolved.url || resolved.path || '';
    state.cors = false; // 恢复首轮强制原生直出，避开 WebAudio/CORS 静音
    state.audioMode = 'native';
    state.loading = false;
    state.playing = true;
    state.error = '';
    await emitStateAndOverlay();
    await sendToEngine({
      type: 'audio.load',
      url: resolved.url,
      localPath: resolved.local ? resolved.path : undefined,
      track,
      autoplay: true,
      volume: state.volume,
      muted: state.muted,
      speed: state.speed,
      startAt: state.position,
      cors: false,
      forceNative: true,
      quality: resolved.quality
    });
  } catch (error) {
    state.loading = false;
    state.playing = false;
    state.error = error instanceof Error ? error.message : '自动恢复失败';
    await emitStateAndOverlay();
    notify('error', state.error, 'retry');
  }
}

export interface CommandArgs {
  action: string;
  tracks?: Track[];
  track?: Track;
  index?: number;
  position?: number;
  mode?: PlayMode;
  volume?: number;
  muted?: boolean;
  playing?: boolean;
  playlistId?: string;
  autoplay?: boolean;
  dataDir?: string;
  speed?: number;
  minutes?: number;
  quality?: QualityLevel;
  reason?: string;
}

export async function runCommand(args: CommandArgs): Promise<{ ok: boolean; message?: string }> {
  await restore();
  if (args.dataDir) state.dataDir = args.dataDir;
  switch (args.action) {
    case 'playQueue': {
      const tracks = Array.isArray(args.tracks) ? args.tracks : [];
      if (tracks.length === 0) return { ok: false, message: '队列为空' };
      state.queue = tracks.slice(0, 500);
      state.index = Math.min(Math.max(args.index ?? 0, 0), state.queue.length - 1);
      shuffleHistory.length = 0;
      consecutiveErrors = 0;
      recoverAttempts = 0;
      await loadCurrent(args.autoplay !== false);
      await persist();
      return { ok: true };
    }
    case 'playTrack': {
      if (!args.track) return { ok: false, message: '缺少曲目' };
      const existing = state.queue.findIndex((item) => item.id === args.track?.id);
      if (existing >= 0) state.index = existing;
      else {
        state.queue.splice(state.index + 1, 0, args.track);
        state.index += 1;
      }
      consecutiveErrors = 0;
      recoverAttempts = 0;
      await loadCurrent(true);
      await persist();
      return { ok: true };
    }
    case 'toggle': {
      if (!state.url && !state.error) {
        await loadCurrent(true);
        return { ok: true };
      }
      const nextPlaying = !state.playing;
      if (nextPlaying) {
        state.error = '';
        state.soundIssue = '';
      }
      state.playing = nextPlaying;
      await emitStateAndOverlay();
      await sendToEngine(nextPlaying ? { type: 'audio.play' } : { type: 'audio.pause' });
      return { ok: true };
    }
    case 'play': {
      if (!state.url) {
        await loadCurrent(true);
        return { ok: true };
      }
      state.error = '';
      state.soundIssue = '';
      state.playing = true;
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.play' });
      return { ok: true };
    }
    case 'resume': {
      const track = currentTrack();
      if (!track) return { ok: false, message: '没有可恢复的曲目' };
      const resumeAt = Math.max(0, args.position ?? state.position ?? 0);
      try {
        const resolved = await resolveSource(track);
        lastLoadInfo = { url: resolved.url || '', local: resolved.local, path: resolved.path, cors: resolved.cors, quality: state.quality };
        state.url = resolved.url || resolved.path || '';
        state.cors = resolved.cors;
        state.audioMode = resolved.cors ? 'webaudio' : 'native';
        state.position = resumeAt;
        state.duration = state.duration || track.duration;
        state.error = '';
        state.playing = false;
        await emitStateAndOverlay();
        await sendToEngine({
          type: 'audio.load',
          url: resolved.url,
          localPath: resolved.local ? resolved.path : undefined,
          track,
          autoplay: false,
          volume: state.volume,
          muted: state.muted,
          speed: state.speed,
          startAt: resumeAt,
          cors: resolved.cors,
          quality: state.quality
        });
        void pushOverlaySnapshot();
        return { ok: true };
      } catch (error) {
        state.error = error instanceof Error ? error.message : '恢复播放失败';
        await emitStateAndOverlay();
        return { ok: false, message: state.error };
      }
    }
    case 'recover': {
      recoverAttempts = 0;
      lastRecoverAt = 0;
      state.error = '';
      state.soundIssue = '';
      await recoverFromIssue((args.reason as 'silent' | 'error') || 'error', state.engine, true);
      return { ok: true };
    }
    case 'reload': {
      await loadCurrent(state.playing || true, { startAt: state.position });
      return { ok: true };
    }
    case 'pause':
      state.playing = false;
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.pause' });
      return { ok: true };
    case 'next':
      await step(1);
      return { ok: true };
    case 'prev':
      await step(-1);
      return { ok: true };
    case 'seek': {
      const position = Math.max(0, args.position ?? 0);
      state.position = position;
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.seek', position });
      return { ok: true };
    }
    case 'mode': {
      const order: PlayMode[] = ['order', 'repeat-all', 'repeat-one', 'shuffle'];
      state.mode = args.mode && order.includes(args.mode) ? args.mode : order[(order.indexOf(state.mode) + 1) % order.length];
      await emitStateAndOverlay();
      await persist();
      return { ok: true, message: state.mode };
    }
    case 'volume': {
      state.volume = Math.min(Math.max(args.volume ?? 0.8, 0), 1);
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.volume', volume: state.volume, muted: state.muted });
      await persist();
      return { ok: true };
    }
    case 'mute': {
      state.muted = args.muted ?? !state.muted;
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.volume', volume: state.volume, muted: state.muted });
      await persist();
      return { ok: true };
    }
    case 'speed': {
      state.speed = Math.min(2, Math.max(0.5, Number(args.speed) || 1));
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.speed', speed: state.speed });
      await persist();
      return { ok: true, message: String(state.speed) };
    }
    case 'quality': {
      state.quality = normalizeQuality(args.quality);
      await persist();
      await loadCurrent(state.playing || true, { startAt: 0 });
      return { ok: true, message: state.quality };
    }
    case 'sleep': {
      const minutes = Math.min(1440, Math.max(0, Number(args.minutes) || 0));
      state.sleepEndAt = minutes ? Date.now() + minutes * 60000 : 0;
      await emitStateAndOverlay();
      await persist();
      return { ok: true, message: minutes ? `${minutes} 分钟后暂停` : '已取消睡眠定时' };
    }
    case 'playNext': {
      if (!args.track) return { ok: false, message: '缺少曲目' };
      const at = Math.min(state.index + 1, state.queue.length);
      state.queue.splice(at, 0, args.track);
      await emitStateAndOverlay();
      await persist();
      return { ok: true };
    }
    case 'shuffleQueue': {
      if (state.queue.length < 2) return { ok: true };
      const current = currentTrack();
      const rest = state.queue.filter((_, index) => index !== state.index);
      for (let i = rest.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      state.queue = current ? [current, ...rest] : rest;
      state.index = current ? 0 : -1;
      await emitStateAndOverlay();
      await persist();
      return { ok: true };
    }
    case 'dedupeQueue': {
      const seen = new Set<number>();
      let removed = 0;
      const next = state.queue.filter((track) => {
        if (seen.has(track.id)) { removed += 1; return false; }
        seen.add(track.id);
        return true;
      });
      const currentId = currentTrack()?.id;
      state.queue = next;
      state.index = Math.max(0, next.findIndex((track) => track.id === currentId));
      await emitStateAndOverlay();
      await persist();
      return { ok: true, message: `已移除 ${removed} 首重复歌曲` };
    }
    case 'removeFromQueue': {
      const index = args.index ?? -1;
      if (index < 0 || index >= state.queue.length) return { ok: false, message: '索引无效' };
      const wasCurrent = index === state.index;
      state.queue.splice(index, 1);
      if (state.queue.length === 0) {
        state.index = -1;
        state.url = '';
        state.playing = false;
        lastLoadInfo = null;
        await emitStateAndOverlay();
        await sendToEngine({ type: 'audio.stop' });
      } else if (wasCurrent) {
        state.index = Math.min(state.index, state.queue.length - 1);
        await loadCurrent(state.playing);
      } else if (index < state.index) {
        state.index -= 1;
      }
      await emitStateAndOverlay();
      await persist();
      return { ok: true };
    }
    case 'clearQueue': {
      state.queue = [];
      state.index = -1;
      state.url = '';
      state.playing = false;
      state.position = 0;
      state.error = '';
      lastLoadInfo = null;
      await emitStateAndOverlay();
      await sendToEngine({ type: 'audio.stop' });
      await persist();
      return { ok: true };
    }
    case 'reorder': {
      const from = args.index ?? -1;
      const to = typeof args.position === 'number' ? Math.trunc(args.position) : -1;
      if (from < 0 || to < 0 || from >= state.queue.length || to >= state.queue.length) {
        return { ok: false, message: '索引无效' };
      }
      const [moved] = state.queue.splice(from, 1);
      state.queue.splice(to, 0, moved);
      if (state.index === from) state.index = to;
      else if (from < state.index && to >= state.index) state.index -= 1;
      else if (from > state.index && to <= state.index) state.index += 1;
      await emitStateAndOverlay();
      await persist();
      return { ok: true };
    }
    case 'showLyric': {
      state.showLyric = args.playing ?? !state.showLyric;
      await emitStateAndOverlay();
      await persist();
      return { ok: true };
    }
    case 'overlay.open': {
      const result = await overlay.openOverlay();
      if (result.mode === 'overlay') {
        state.overlayVisible = true;
        await onOverlayOpened();
      }
      return { ok: result.mode === 'overlay', message: result.error || undefined };
    }
    case 'overlay.close': {
      await overlay.closeOverlay();
      await onOverlayClosed();
      return { ok: true };
    }
    default:
      return { ok: false, message: `未知操作：${args.action}` };
  }
}

/** 主面板接管音频（兼容旧调用）。 */
export async function setEngine(engine: Engine): Promise<void> {
  if (state.engine === engine) return;
  const previous = state.engine;
  state.engine = engine;
  if (previous === 'overlay') await postToOverlayRaw({ type: 'audio.stop', target: 'overlay' });
  else emit('audio.command', { type: 'audio.stop', target: 'panel' } as never);
  await emitStateAndOverlay();
  await pushCurrentToEngine();
}

export { QUALITIES };
