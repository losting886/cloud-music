import { emit, hostCall } from '@jieapi/plugin-sdk';
import type { Track } from './netease';
import * as ne from './netease';
import * as island from './island';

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
const OVERLAY_SURFACE = 'player';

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
    state.showLyric = saved.showLyric !== false;
    state.position = typeof saved.position === 'number' ? Math.max(0, saved.position) : 0;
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
  const toOverlay = state.engine === 'overlay' && state.overlayVisible;
  const target = toOverlay ? 'overlay' : 'panel';
  // 存档里就要带上 target 与 seq，页面主动补拉时才能判断是否该自己处理。
  lastAudioCommand = { ...payload, target, seq: audioCommandSeq };
  if (toOverlay) {
    await hostCall('host.overlay.postMessage', {
      surface: OVERLAY_SURFACE,
      payload: lastAudioCommand
    } as never).catch(() => undefined);
    return;
  }
  emit('audio.command', lastAudioCommand as never);
}

async function pushState(): Promise<void> {
  emitState();
  await pushToOverlay();
}

/**
 * 推状态给系统浮层。
 *
 * 浮层是否开着以 island 设置为准：旧版靠 overlayVisible 字段，
 * 新版灵动岛直接读 island.json 的 effective，否则浮层永远收不到状态，
 * 表现就是浮层里的歌名、进度一直对不上。
 */
async function pushToOverlay(): Promise<void> {
  const settings = await island.readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== 'overlay') return;
  await hostCall('host.overlay.postMessage', {
    surface: OVERLAY_SURFACE,
    payload: { type: 'player.state', state }
  } as never).catch(() => undefined);
}

async function loadCurrent(autoplay: boolean): Promise<void> {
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
  await pushState();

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
      muted: state.muted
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
 * 所以交给本地媒体服务器按 Range 提供，audio 可以直接拖动播放。
 */
async function resolveSource(
  track: Track
): Promise<{ url: string; local: boolean; path?: string }> {
  if (state.dataDir) {
    const items = await readDownloadIndex().catch(() => []);
    const hit = items.find((item) => item.id === track.id && item.path);
    if (hit?.path) {
      // 不用本地 HTTP：插件页 CSP 的 media-src 不放行 http，
      // 所以把文件路径交给页面，由它分片读出来拼成 blob: 播放。
      return { url: '', local: true, path: hit.path };
    }
  }
  const cookie = await ne.loadCookie();
  const resolved = await ne.resolvePlayUrl(track.id, cookie);
  return { url: resolved.url, local: false };
}

function nextIndex(): number {
  if (state.queue.length === 0) return -1;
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
  const target = delta > 0 ? nextIndex() : prevIndex();
  if (target < 0) return;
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
  if (typeof payload.position === 'number' && Number.isFinite(payload.position)) {
    state.position = Math.max(0, payload.position);
    // 进度每 5 秒落一次盘，避免每次 timeupdate 都写文件；
    // 进程被杀时最多丢 5 秒进度。
    if (Date.now() - lastPersistAt > PERSIST_INTERVAL_MS) {
      lastPersistAt = Date.now();
      void persist();
    }
  }
  if (typeof payload.duration === 'number' && payload.duration > 0) {
    state.duration = payload.duration;
  }
  if (typeof payload.playing === 'boolean') state.playing = payload.playing;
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
    case 'toggle': {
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
          track,
          autoplay: false,
          volume: state.volume,
          muted: state.muted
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
      const result = await island.ensureOverlay(true);
      if (result.mode === 'overlay') {
        state.overlayVisible = true;
        await pushState();
      }
      return { ok: result.mode === 'overlay', message: result.error || undefined };
    }
    case 'overlay.close': {
      await island.closeOverlay();
      state.overlayVisible = false;
      await pushState();
      return { ok: true };
    }
    default:
      return { ok: false, message: `未知操作：${args.action}` };
  }
}

/** 主面板接管音频时调用，确保悬浮窗不会同时出声。 */
export async function setEngine(engine: Engine): Promise<void> {
  if (state.engine === engine) return;
  const previous = state.engine;
  state.engine = engine;
  // 换引擎时让旧引擎停掉，避免残留一路静音音频继续占着解码器。
  if (previous === 'overlay' && state.overlayVisible) {
    await hostCall('host.overlay.postMessage', {
      surface: OVERLAY_SURFACE,
      payload: { type: 'audio.stop', target: 'overlay' }
    } as never).catch(() => undefined);
  } else {
    emit('audio.command', { type: 'audio.stop', target: 'panel' } as never);
  }
  await pushState();
}
