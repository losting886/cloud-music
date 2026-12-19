import { emit, hostCall } from '@jieapi/plugin-sdk';
import type { Track } from './netease';
import * as ne from './netease';
import * as overlay from './overlay';
import * as lib from './library';
import * as musiclib from './musiclib';

export interface DownloadRecord {
  id: number;
  path: string;
}

async function readDownloadIndex(): Promise<DownloadRecord[]> {
  try {
    const file = await hostCall('host.fs.read', { path: 'data://downloads.json' });
    const parsed = JSON.parse(file.content);
    return Array.isArray(parsed) ? (parsed as DownloadRecord[]) : [];
  } catch {
    return [];
  }
}

export type PlayMode = 'order' | 'repeat-all' | 'repeat-one' | 'shuffle';
export type Engine = 'overlay' | 'panel';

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
  /** 倍速，1 为原速。 */
  rate: number;
  url: string;
  error: string;
  /** 音频由哪个页面承载。同一时刻只有一个引擎在播，避免两处同时出声。 */
  engine: Engine;
  overlayVisible: boolean;
  showLyric: boolean;
  /** 页面把 context().dataDir 传进来，用于定位已下载文件。 */
  dataDir: string;
}

const STATE_PATH = 'data://player.json';
const OVERLAY_SURFACE = overlay.OVERLAY_SURFACE;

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
    rate: 1,
    url: '',
    error: '',
    engine: 'panel',
    overlayVisible: false,
    showLyric: true,
    dataDir: ''
  };
}

let state: PlayerState = defaultState();
let restored = false;
/** 随机模式下的播放历史，供上一首回退。 */
const shuffleHistory: number[] = [];
/** 连续解析失败计数，防止整队不可播时无限跳。 */
let consecutiveErrors = 0;
/** 进度落盘的节流时间戳。 */
let lastPersistAt = 0;
const PERSIST_INTERVAL_MS = 5000;

/**
 * 最近一次音频指令。
 *
 * 宿主的事件只推给「已加载」的页面，页面刚打开时监听可能还没注册，
 * 指令会丢，表现就是点了播放没声音、重启后才正常。
 * 这里把最后一条指令留着，页面挂载后主动拉一次补上。
 */
let lastAudioCommand: Record<string, unknown> | null = null;
/** 指令序号，页面用它判断是否已经应用过。 */
let audioCommandSeq = 0;

/** 收听时长累计器：只统计引擎真实推进的进度，避免拖动进度条刷时长。 */
let listeningAccumulator = 0;
let lastTickPosition = -1;
let lastTickAt = 0;

export function getState(): PlayerState {
  return state;
}

/** 页面挂载后调用，补上可能错过的音频指令。 */
export function getLastAudioCommand(): { command: Record<string, unknown> | null; seq: number } {
  return { command: lastAudioCommand, seq: audioCommandSeq };
}

export function currentTrack(): Track | null {
  if (state.index < 0 || state.index >= state.queue.length) return null;
  return state.queue[state.index];
}

async function persist(): Promise<void> {
  const payload = {
    queue: state.queue.slice(0, 500),
    index: state.index,
    mode: state.mode,
    volume: state.volume,
    muted: state.muted,
    rate: state.rate,
    showLyric: state.showLyric,
    // 记住播放位置，下次进页面可以接着放。
    position: Math.round(state.position),
    updatedAt: Date.now()
  };
  await hostCall('host.fs.write', { path: STATE_PATH, content: JSON.stringify(payload) }).catch(
    () => undefined
  );
}

export async function restore(): Promise<void> {
  if (restored) return;
  restored = true;
  try {
    const file = await hostCall('host.fs.read', { path: STATE_PATH });
    const saved = JSON.parse(file.content) as Partial<PlayerState>;
    state.queue = Array.isArray(saved.queue) ? saved.queue : [];
    state.index = typeof saved.index === 'number' ? saved.index : -1;
    state.mode = saved.mode ?? 'repeat-all';
    state.volume = typeof saved.volume === 'number' ? saved.volume : 0.8;
    state.muted = saved.muted === true;
    state.rate = typeof saved.rate === 'number' && saved.rate > 0.25 ? Math.min(2, saved.rate) : 1;
    state.showLyric = saved.showLyric !== false;
    state.position = typeof saved.position === 'number' ? Math.max(0, saved.position) : 0;
    // 队列被裁剪后索引可能越界，做一次修正。
    if (state.index >= state.queue.length) state.index = state.queue.length - 1;
  } catch {
    // 首次运行没有存档，保持默认状态。
  }
}

function emitState(): void {
  emit('player.state', state as never);
}

/**
 * 把音频指令发给当前引擎。
 *
 * emit 会广播给同插件所有已加载页面，所以每条指令都带 target，
 * 页面只处理目标为自己的那些，否则主面板与悬浮窗会同时出声。
 */
async function sendToEngine(payload: Record<string, unknown>): Promise<void> {
  audioCommandSeq += 1;
  // 音频始终由主面板页面承载：浮层窗口只做「显示 + 遥控」，
  // 这样切到后台、锁定、收起浮层都不会打断声音，也不会出现两个引擎同时出声。
  state.engine = 'panel';
  lastAudioCommand = { ...payload, target: 'panel', seq: audioCommandSeq };
  emit('audio.command', lastAudioCommand as never);
}

async function pushToOverlay(): Promise<void> {
  const settings = await overlay.readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== 'overlay') return;
  await hostCall('host.overlay.postMessage', {
    surface: OVERLAY_SURFACE,
    payload: { type: 'player.state', state }
  } as never).catch(() => undefined);
}

async function pushState(): Promise<void> {
  emitState();
  await pushToOverlay();
}

/** 把累计的收听秒数落盘；切歌、暂停、销毁前都会冲刷一次。 */
async function flushListening(): Promise<void> {
  if (listeningAccumulator <= 0) return;
  const delta = Math.min(listeningAccumulator, 30);
  listeningAccumulator = 0;
  await lib.addListening(delta, currentTrack()).catch(() => undefined);
}

async function loadCurrent(autoplay: boolean): Promise<void> {
  await flushListening();
  const track = currentTrack();
  if (!track) {
    state.playing = false;
    state.url = '';
    await pushState();
    return;
  }
  state.loading = true;
  state.error = '';
  state.position = 0;
  state.duration = track.duration;
  lastTickPosition = -1;
  await pushState();
  void lib.recordPlay(track).catch(() => undefined);

  try {
    const resolved = await resolveSource(track);
    state.url = resolved.url || resolved.path || '';
    state.loading = false;
    await pushState();
    await sendToEngine({
      type: 'audio.load',
      url: resolved.url,
      localPath: resolved.path,
      track,
      autoplay,
      volume: state.volume,
      muted: state.muted,
      rate: state.rate
    });
    consecutiveErrors = 0;
  } catch (error) {
    state.loading = false;
    state.playing = false;
    state.error = error instanceof Error ? error.message : '播放失败';
    await pushState();
    consecutiveErrors += 1;
    if (consecutiveErrors < Math.min(state.queue.length, 5)) {
      await step(1, true);
    }
  }
}

/**
 * 优先用已下载的本地文件，没有再解析在线直链。
 *
 * 下载目录里的 MP3 有几 MB，宿主 fs.readBinary 只给 512 KiB，
 * 所以页面分片读成 Blob 播放，避免整首读进进程内存。
 */
async function resolveSource(
  track: Track
): Promise<{ url: string; local: boolean; path?: string }> {
  if (state.dataDir) {
    const items = await readDownloadIndex().catch(() => []);
    const hit = items.find((item) => item.id === track.id && item.path);
    if (hit?.path) {
      // 下载记录可能指向已被用户清理/迁移的文件：确认文件仍在，否则回退到在线解析，避免整首无法播放。
      const info = await hostCall('host.fs.stat', { path: hit.path }).catch(() => null);
      if (info && Number(info.size) > 0) return { url: '', local: true, path: hit.path };
    }
  }
  // 自制音乐库曲目：直链来自自建服务（FLAC 无损，支持 Range），不经过网易云解析。
  if (track.source === 'library') {
    const url = await musiclib.vaultSongUrl(track.id);
    return { url, local: false };
  }
  const cookie = await ne.loadCookie();
  const settings = await lib.readLibrary().catch(() => null);
  const quality = (settings?.prefs.quality ?? 'exhigh') as 'standard' | 'higher' | 'exhigh';
  const resolved = await ne.resolvePlayUrl(track.id, cookie, quality);
  return { url: resolved.url, local: false };
}

function nextIndex(auto = false): number {
  if (state.queue.length === 0) return -1;
  if (state.mode === 'order' && auto && state.index >= state.queue.length - 1) return -1;
  if (state.mode === 'shuffle') {
    if (state.queue.length === 1) return 0;
    let candidate = state.index;
    while (candidate === state.index) {
      candidate = Math.floor(Math.random() * state.queue.length);
    }
    return candidate;
  }
  return (state.index + 1) % state.queue.length;
}

function prevIndex(): number {
  if (state.queue.length === 0) return -1;
  if (state.mode === 'shuffle' && shuffleHistory.length > 0) {
    const last = shuffleHistory.pop();
    return last ?? 0;
  }
  return (state.index - 1 + state.queue.length) % state.queue.length;
}

/** 切换曲目。`auto` 表示由播放结束或失败触发，需按当前模式决定是否继续。 */
async function step(delta: number, auto = false): Promise<void> {
  if (state.queue.length === 0) return;
  if (state.mode === 'repeat-one' && auto) {
    state.position = 0;
    await sendToEngine({ type: 'audio.seek', position: 0 });
    await sendToEngine({ type: 'audio.play' });
    state.playing = true;
    await pushState();
    return;
  }
  const target = delta > 0 ? nextIndex(auto) : prevIndex();
  if (target < 0) {
    // 顺序播放到队尾：停下并停在最后一首，符合「顺序播放」直觉。
    state.playing = false;
    state.position = state.duration || state.position;
    await pushState();
    await persist();
    return;
  }
  if (state.mode === 'shuffle' && delta > 0) shuffleHistory.push(state.index);
  state.index = target;
  await loadCurrent(true);
  await persist();
}

export interface AudioStatus {
  playing?: boolean;
  position?: number;
  duration?: number;
  ended?: boolean;
  error?: string;
  stalled?: boolean;
}

/** 引擎回报的真实播放状态。非当前引擎的回报直接丢弃。 */
export async function applyAudioStatus(payload: AudioStatus, from: Engine): Promise<void> {
  if (from !== state.engine) return;
  const now = Date.now();
  if (typeof payload.position === 'number' && Number.isFinite(payload.position)) {
    const position = Math.max(0, payload.position);
    // 仅当进度自然推进（间隔合理）时累计收听秒数，拖进度条不算。
    if (payload.playing !== false && payload.ended !== true && lastTickPosition >= 0) {
      const delta = position - lastTickPosition;
      const wall = (now - lastTickAt) / 1000;
      if (delta > 0 && delta <= 4 && wall <= 3 && Math.abs(delta - wall) < 2.2) {
        listeningAccumulator += delta;
        if (listeningAccumulator >= 5) void flushListening();
      }
    }
    lastTickPosition = position;
    lastTickAt = now;
    state.position = position;
    // 进度每 5 秒落一次盘，避免每次 timeupdate 都写文件；
    // 进程被杀时最多丢 5 秒进度。
    if (now - lastPersistAt > PERSIST_INTERVAL_MS) {
      lastPersistAt = now;
      void persist();
    }
  }
  if (typeof payload.duration === 'number' && payload.duration > 0) {
    state.duration = payload.duration;
  }
  if (typeof payload.playing === 'boolean') {
    state.playing = payload.playing;
    if (!payload.playing) void flushListening();
  }
  if (payload.error) {
    state.error = payload.error;
    state.playing = false;
  }
  emitState();
  // 浮层是状态源之一，回报后只回推给主面板，避免来回触发。
  if (from === 'panel') {
    await pushToOverlay();
  }
  if (payload.ended) {
    await step(1, true);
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
  rate?: number;
  muted?: boolean;
  playing?: boolean;
  playlistId?: string;
  autoplay?: boolean;
  dataDir?: string;
}

export async function runCommand(args: CommandArgs): Promise<{ ok: boolean; message?: string }> {
  await restore();
  // 每次控制都带上最新的数据目录，避免进程重启后丢失本地播放能力。
  if (args.dataDir) state.dataDir = args.dataDir;
  switch (args.action) {
    case 'playQueue': {
      const tracks = Array.isArray(args.tracks) ? args.tracks : [];
      if (tracks.length === 0) return { ok: false, message: '队列为空' };
      state.queue = tracks.slice(0, 500);
      state.index = Math.min(Math.max(args.index ?? 0, 0), state.queue.length - 1);
      shuffleHistory.length = 0;
      consecutiveErrors = 0;
      await loadCurrent(args.autoplay !== false);
      await persist();
      return { ok: true };
    }
    case 'playTrack': {
      if (!args.track) return { ok: false, message: '缺少曲目' };
      const existing = state.queue.findIndex((item) => item.id === args.track?.id);
      if (existing >= 0) {
        state.index = existing;
      } else {
        state.queue.splice(state.index + 1, 0, args.track);
        state.index += 1;
      }
      consecutiveErrors = 0;
      await loadCurrent(true);
      await persist();
      return { ok: true };
    }
    case 'playAt': {
      const index = args.index ?? -1;
      if (index < 0 || index >= state.queue.length) return { ok: false, message: '索引无效' };
      state.index = index;
      consecutiveErrors = 0;
      await loadCurrent(true);
      await persist();
      return { ok: true };
    }
    case 'toggle': {
      if (!state.url && !state.queue.length) return { ok: false, message: '队列为空' };
      if (!state.url) {
        await loadCurrent(true);
        return { ok: true };
      }
      const nextPlaying = !state.playing;
      await sendToEngine({ type: nextPlaying ? 'audio.play' : 'audio.pause' });
      state.playing = nextPlaying;
      await pushState();
      return { ok: true };
    }
    case 'play':
      await sendToEngine({ type: 'audio.play' });
      state.playing = true;
      await pushState();
      return { ok: true };
    /**
     * 启动恢复：重新加载当前曲目并回到上次的位置。
     * 浏览器策略要求用户手势才能出声，所以这里只做到“就绪”，
     * 不把 playing 写成 true，避免界面显示在播但实际没声音。
     */
    case 'resume': {
      const track = currentTrack();
      if (!track) return { ok: false, message: '没有可恢复的曲目' };
      const resumeAt = Math.max(0, args.position ?? state.position ?? 0);
      try {
        const resolved = await resolveSource(track);
        state.url = resolved.url;
        state.position = resumeAt;
        state.duration = state.duration || track.duration;
        state.error = '';
        await pushState();
        await sendToEngine({
          type: 'audio.load',
          url: resolved.url,
          localPath: resolved.path,
          track,
          autoplay: false,
          volume: state.volume,
          muted: state.muted,
          rate: state.rate
        });
        if (resumeAt > 0) {
          await sendToEngine({ type: 'audio.seek', position: resumeAt });
        }
        return { ok: true };
      } catch (error) {
        state.error = error instanceof Error ? error.message : '恢复播放失败';
        await pushState();
        return { ok: false, message: state.error };
      }
    }
    case 'pause':
      await sendToEngine({ type: 'audio.pause' });
      state.playing = false;
      await pushState();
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
      lastTickPosition = -1;
      await sendToEngine({ type: 'audio.seek', position });
      await pushState();
      return { ok: true };
    }
    case 'mode': {
      const order: PlayMode[] = ['order', 'repeat-all', 'repeat-one', 'shuffle'];
      state.mode = args.mode && order.includes(args.mode) ? args.mode : order[(order.indexOf(state.mode) + 1) % order.length];
      await pushState();
      await persist();
      return { ok: true, message: state.mode };
    }
    case 'volume': {
      state.volume = Math.min(Math.max(args.volume ?? 0.8, 0), 1);
      await sendToEngine({ type: 'audio.volume', volume: state.volume, muted: state.muted });
      await pushState();
      await persist();
      return { ok: true };
    }
    case 'rate': {
      state.rate = Math.min(2, Math.max(0.5, args.rate ?? 1));
      await sendToEngine({ type: 'audio.rate', rate: state.rate });
      await pushState();
      await persist();
      return { ok: true };
    }
    case 'mute': {
      state.muted = args.muted ?? !state.muted;
      await sendToEngine({ type: 'audio.volume', volume: state.volume, muted: state.muted });
      await pushState();
      await persist();
      return { ok: true };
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
        await sendToEngine({ type: 'audio.stop' });
      } else if (wasCurrent) {
        state.index = Math.min(state.index, state.queue.length - 1);
        await loadCurrent(state.playing);
      } else if (index < state.index) {
        state.index -= 1;
      }
      await pushState();
      await persist();
      return { ok: true };
    }
    case 'clearQueue': {
      state.queue = [];
      state.index = -1;
      state.url = '';
      state.playing = false;
      state.position = 0;
      await sendToEngine({ type: 'audio.stop' });
      await pushState();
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
      await pushState();
      await persist();
      return { ok: true };
    }
    case 'showLyric': {
      state.showLyric = args.playing ?? !state.showLyric;
      await pushState();
      await persist();
      return { ok: true };
    }
    case 'overlay.open': {
      const result = await overlay.ensureOverlay(true);
      if (result.mode === 'overlay') {
        state.overlayVisible = true;
        state.engine = 'panel';
        await pushState();
      }
      return { ok: result.mode === 'overlay', message: result.error || undefined };
    }
    case 'overlay.close': {
      await overlay.closeOverlay();
      state.overlayVisible = false;
      state.engine = 'panel';
      await pushState();
      return { ok: true };
    }
    default:
      return { ok: false, message: `未知操作：${args.action}` };
  }
}

/**
 * 引擎切换：2.0 起音频固定由主面板承载，浮层只转发控制指令。
 * 字段与函数保留是为了兼容 1.x 存档与旧调用点，实际不再切换。
 */
export async function setEngine(engine: Engine): Promise<void> {
  const next: Engine = 'panel';
  if (state.engine === next && engine !== 'overlay') return;
  state.engine = next;
  if (engine === 'overlay') state.overlayVisible = true;
  await pushState();
}
