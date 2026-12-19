import { onUnmounted, ref, shallowRef } from 'vue';
import { hostBridge } from './host';

/**
 * 音频引擎。
 *
 * 宿主 WebView 默认要求用户手势才能出声，所以整个会话只复用一个 <audio>：
 * 第一次点播放后就解锁，后续自动切歌不会被浏览器策略拦截。
 * 同时挂一个 AnalyserNode 供频谱使用：网易云 CDN 返回 access-control-allow-origin: *，
 * audio 设置 crossOrigin=anonymous 后音频数据才能进入分析图（失败则静默降级）。
 *
 * 页面与悬浮窗共用同一份实现：当前版本音频固定在主面板播放，
 * 悬浮窗只通过 postMessage 发送控制指令，不会自己创建引擎。
 */
export interface EngineTrack {
  id: number;
  name: string;
  artist: string;
  cover: string;
}

export type EngineCommand =
  | {
      type: 'audio.load';
      url: string;
      /** 本地下载文件路径；有值时先分片读成 blob 再播。 */
      localPath?: string;
      track: EngineTrack | null;
      autoplay: boolean;
      volume: number;
      muted: boolean;
      /** 倍速，缺省 1。 */
      rate?: number;
    }
  | { type: 'audio.play' }
  | { type: 'audio.pause' }
  | { type: 'audio.seek'; position: number }
  | { type: 'audio.volume'; volume: number; muted: boolean }
  | { type: 'audio.rate'; rate: number }
  | { type: 'audio.stop' };

export interface AudioStatusSnapshot {
  position?: number;
  duration?: number;
  playing?: boolean;
  loading?: boolean;
  ended?: boolean;
  error?: string;
}

export function useAudioEngine(onStatus: (status: AudioStatusSnapshot) => void) {
  const audio = shallowRef<HTMLAudioElement | null>(null);
  const unlocked = ref(false);
  const analyserNode = shallowRef<AnalyserNode | null>(null);
  const contextRef = shallowRef<AudioContext | null>(null);
  let context: AudioContext | null = null;
  let source: MediaElementAudioSourceNode | null = null;
  let unlockedOnce = false;
  /** 上一次 timeupdate 上报时间，做 200ms 节流，减少跨进程 invoke 频率。 */
  let lastTickEmit = 0;

  /** 惰性建图：AudioContext 必须在用户手势后创建，否则会被挂起。 */
  function ensureGraph(element: HTMLAudioElement): void {
    if (source) return;
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
      source = context.createMediaElementSource(element);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.8;
      analyser.minDecibels = -84;
      analyser.maxDecibels = -18;
      source.connect(analyser);
      analyser.connect(context.destination);
      analyserNode.value = analyser;
      contextRef.value = context;
    } catch {
      // 分析图创建失败时保持静默：音频仍从元素直出，只是没有频谱。
      analyserNode.value = null;
    }
  }

  function emitThrottled(force = false): void {
    const element = audio.value;
    if (!element) return;
    const now = Date.now();
    if (!force && now - lastTickEmit < 200) return;
    lastTickEmit = now;
    onStatus({ position: element.currentTime, duration: element.duration, playing: !element.paused });
  }

  function ensure(): HTMLAudioElement {
    if (audio.value) return audio.value;
    const element = new Audio();
    element.preload = 'auto';
    element.crossOrigin = 'anonymous';
    element.addEventListener('timeupdate', () => emitThrottled());
    element.addEventListener('durationchange', () => {
      if (Number.isFinite(element.duration)) onStatus({ duration: element.duration });
    });
    element.addEventListener('playing', () => emitThrottled(true));
    element.addEventListener('play', () => onStatus({ playing: true }));
    element.addEventListener('pause', () => onStatus({ playing: false }));
    element.addEventListener('waiting', () => onStatus({ loading: true }));
    element.addEventListener('canplay', () => onStatus({ loading: false }));
    element.addEventListener('ended', () => onStatus({ ended: true, playing: false }));
    element.addEventListener('error', () => {
      const code = element.error?.code;
      onStatus({
        error: code === 4 ? '音频格式不支持或地址失效' : '音频加载失败',
        playing: false,
        loading: false
      });
    });
    audio.value = element;
    return element;
  }

  /** 任何一次用户点击都调用它，把播放权限提前解锁。 */
  function unlock(): void {
    const element = ensure();
    ensureGraph(element);
    const ctx = context as AudioContext | null;
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    // 已经在正常出声时不要做静音试播，否则会打断当前播放。
    if (!element.paused && element.currentTime > 0.2) {
      unlockedOnce = true;
      unlocked.value = true;
      return;
    }
    if (unlockedOnce) return;
    unlockedOnce = true;
    unlocked.value = true;
    element.muted = true;
    const promise = element.play();
    if (promise) {
      promise
        .then(() => {
          element.pause();
          element.muted = false;
          element.currentTime = 0;
        })
        .catch(() => {
          // 没被允许自动试播也无所谓，真正点播放时会再尝试。
          element.muted = false;
        });
    } else {
      element.muted = false;
    }
  }

  function applyRate(element: HTMLAudioElement, rate: number | undefined): void {
    const value = Number.isFinite(rate) ? Math.min(2, Math.max(0.5, Number(rate))) : 1;
    element.defaultPlaybackRate = value;
    element.playbackRate = value;
  }

  function apply(command: EngineCommand): void {
    const element = ensure();
    const ctx = context as AudioContext | null;
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    switch (command.type) {
      case 'audio.load': {
        applyRate(element, command.rate);
        if (command.localPath) {
          // 本地文件：CSP 不允许 http，所以分片读出来拼成 blob: 再播。
          void loadLocal(element, command);
          break;
        }
        element.src = command.url;
        element.volume = Math.min(Math.max(command.volume, 0), 1);
        element.muted = command.muted;
        if (command.autoplay) {
          const promise = element.play();
          if (promise) {
            promise.catch(() => {
              onStatus({ playing: false, error: '' });
            });
          }
        }
        break;
      }
      case 'audio.play': {
        const promise = element.play();
        if (promise) promise.catch(() => onStatus({ playing: false }));
        break;
      }
      case 'audio.pause':
        element.pause();
        break;
      case 'audio.seek':
        if (Number.isFinite(command.position)) {
          try {
            element.currentTime = Math.max(0, command.position);
          } catch {
            // 元数据未就绪时 currentTime 可能抛错，等 canplay 后再由上层补偿。
          }
        }
        break;
      case 'audio.volume':
        element.volume = Math.min(Math.max(command.volume, 0), 1);
        element.muted = command.muted;
        break;
      case 'audio.rate':
        applyRate(element, command.rate);
        break;
      case 'audio.stop':
        element.pause();
        element.removeAttribute('src');
        element.load();
        break;
    }
  }

  function analyser(): AnalyserNode | null {
    return analyserNode.value;
  }

  function seekTo(seconds: number): void {
    const element = audio.value;
    if (!element) return;
    try {
      element.currentTime = Math.max(0, seconds);
    } catch {
      // 忽略未就绪。
    }
  }

  /** 上一个 blob 地址，切换曲目时释放，避免内存一直涨。 */
  let objectUrl = '';

  /**
   * 本地文件播放。
   *
   * 宿主 fs 单次只给 512 KiB，所以按 480 KiB 分片循环读，
   * 拼成 Blob 后生成 blob: 地址交给 audio。CSP 的 media-src 允许 blob:。
   */
  async function loadLocal(
    element: HTMLAudioElement,
    command: Extract<EngineCommand, { type: 'audio.load' }>
  ): Promise<void> {
    const path = command.localPath ?? '';
    if (!path) return;
    try {
      onStatus({ loading: true });
      const parts: Uint8Array[] = [];
      let offset = 0;
      let total = 0;
      // 循环上限防止异常文件把内存吃满（上限约 200 MB）。
      for (let guard = 0; guard < 420; guard += 1) {
        const chunk = await invokeChunk(path, offset);
        total = chunk.size;
        if (!chunk.base64) break;
        parts.push(base64ToBytes(chunk.base64));
        offset += Math.max(1, bytesOf(chunk.base64));
        if (chunk.done || offset >= chunk.size) break;
      }
      if (!parts.length) throw new Error('本地文件读取失败');
      const ext = ((command.localPath || '').split('.').pop() || 'mp3').toLowerCase();
      const mime =
        ext === 'flac' ? 'audio/flac' : ext === 'wav' ? 'audio/wav' : ext === 'm4a' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : 'audio/mpeg';
      const blob = new Blob(parts as BlobPart[], { type: mime });
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(blob);
      element.src = objectUrl;
      element.volume = Math.min(Math.max(command.volume, 0), 1);
      element.muted = command.muted;
      applyRate(element, command.rate);
      onStatus({ loading: false, duration: total ? total / 32000 : 0 });
      if (command.autoplay) {
        const promise = element.play();
        if (promise) promise.catch(() => onStatus({ playing: false }));
      }
    } catch (error) {
      onStatus({ loading: false, error: (error as Error).message || '本地文件无法播放' });
    }
  }

  /** 调进程读一段；失败直接抛给上层统一提示。 */
  async function invokeChunk(
    path: string,
    offset: number
  ): Promise<{ base64: string; size: number; done: boolean }> {
    const bridge = hostBridge();
    if (!bridge || typeof bridge.invoke !== 'function') {
      throw new Error('页面桥尚未就绪，请重新打开插件');
    }
    return bridge.invoke<{ base64: string; size: number; done: boolean }>('download.chunk', { path, offset });
  }

  function bytesOf(base64: string): number {
    const clean = base64.replace(/\s/g, '');
    return Math.floor((clean.length * 3) / 4);
  }

  function base64ToBytes(base64: string): Uint8Array {
    const binary = atob(base64.replace(/\s/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  onUnmounted(() => {
    const element = audio.value;
    if (element) {
      element.pause();
      element.removeAttribute('src');
      element.load();
    }
    audio.value = null;
    analyserNode.value = null;
    contextRef.value = null;
    source?.disconnect();
    source = null;
    void context?.close().catch(() => undefined);
    context = null;
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = '';
    }
  });

  return { audio, unlocked, unlock, apply, analyser, seekTo };
}
