import { onUnmounted, ref, shallowRef, type Ref } from 'vue';

/**
 * 音频引擎（2026 重构）。
 *
 * 核心原则：**默认原生直出，只在确认安全时才接入 WebAudio**。
 * - 原生模式：`<audio>` 不设 crossOrigin、不过 AudioContext，任何 CDN 都能出声；
 * - 增强模式：仅当后端探测到音频地址带 ACAO、用户已产生手势且开启音效处理时，
 *   才建立 MediaElementSource → 5 段 EQ → 低音/高音增益 → 环绕 → 输出增益 → Analyser → 扬声器，
 *   用于均衡器、环绕声与左人声/右节奏双轨音轨；
 * - 看门狗：检测播放被浏览器拦截（NotAllowedError）、时间不前进（静音卡死）与网络停滞，
 *   上报给上层触发自动恢复（后端重新解析地址 + 降级音质 + 强制原生直出）。
 */
export type AudioMode = 'native' | 'webaudio';
export type FxPreset = 'flat' | 'pop' | 'rock' | 'vocal' | 'bass' | 'classical' | 'electronic' | 'surround' | 'custom';

export interface AudioFxConfig {
  preset: FxPreset;
  eq: number[];
  bass: number;
  treble: number;
  surround: number;
  gain: number;
  preferEnhanced: boolean;
}

export interface EngineTrack {
  id: number;
  name: string;
  artist: string;
  cover: string;
}

export interface EngineLoadContext {
  url: string;
  localPath?: string;
  track: EngineTrack | null;
  autoplay: boolean;
  volume: number;
  muted: boolean;
  speed?: number;
  startAt?: number;
  cors?: boolean;
  forceNative?: boolean;
  quality?: string;
}

export type EngineCommand =
  | ({ type: 'audio.load' } & EngineLoadContext)
  | { type: 'audio.play' }
  | { type: 'audio.pause' }
  | { type: 'audio.seek'; position: number }
  | { type: 'audio.volume'; volume: number; muted: boolean }
  | { type: 'audio.speed'; speed: number }
  | { type: 'audio.stop' };

export interface EngineStatus {
  playing?: boolean;
  position?: number;
  duration?: number;
  ended?: boolean;
  error?: string;
  stalled?: boolean;
  blocked?: boolean;
  silent?: boolean;
  mode?: AudioMode;
  readyState?: number;
  spectrum?: number[];
}

export interface EngineOptions {
  onStatus: (status: EngineStatus) => void;
  getFx: () => AudioFxConfig;
  onSilent?: () => void;
}

const EQ_FREQS = [60, 230, 910, 3600, 14000];
const VOCAL_FREQS = [250, 320, 400, 500, 630, 780, 960, 1200, 1500, 1850, 2300, 2800, 3200, 3600, 4100, 4600];
const BEAT_LOW = [42, 55, 70, 88, 108, 130, 155, 185];
const BEAT_HIGH = [3600, 4200, 5000, 6000, 7200, 8500, 10000, 12000];

function emptyFx(): AudioFxConfig {
  return { preset: 'flat', eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0, gain: 1, preferEnhanced: true };
}

function describeMediaError(element: HTMLAudioElement): string {
  const err = element.error;
  if (!err) return '';
  switch (err.code) {
    case 1: return '播放被中止，请重试';
    case 2: return '音频网络中断，请检查网络后重试';
    case 3: return '音频解码失败，尝试切换音质或重试';
    case 4: return '音频地址不可用或格式不支持（可能已过期或受限）';
    default: return err.message || '音频加载失败';
  }
}

export function useAudioEngine(options: EngineOptions) {
  const audio = shallowRef<HTMLAudioElement | null>(null);
  const mode = ref<AudioMode>('native');
  const blocked = ref(false);
  const unlocked = ref(false);

  let gesture = false;
  let context: AudioContext | null = null;
  let sourceNode: MediaElementAudioSourceNode | null = null;
  let analyserNode: AnalyserNode | null = null;
  let eqNodes: BiquadFilterNode[] = [];
  let bassNode: BiquadFilterNode | null = null;
  let trebleNode: BiquadFilterNode | null = null;
  let pannerNode: StereoPannerNode | null = null;
  let surroundOsc: OscillatorNode | null = null;
  let surroundDepth: GainNode | null = null;
  let outputGain: GainNode | null = null;

  let current: EngineLoadContext | null = null;
  let pendingCors = false;
  let pendingAutoplay = false;
  let pendingSeek = 0;
  let objectUrl = '';
  let disposed = false;
  let silentReportedFor = '';
  let loadSeq = 0;

  let wantPlaying = false;
  let lastTime = 0;
  let lastAdvanceAt = Date.now();
  let lastReportAt = 0;
  let spectrumTimer = 0;

  function rawContextCtor(): typeof AudioContext | null {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    return w.AudioContext ?? w.webkitAudioContext ?? null;
  }

  function ensureContext(create: boolean): AudioContext | null {
    if (context) return context;
    if (!create) return null;
    try {
      const Ctor = rawContextCtor();
      if (!Ctor) return null;
      context = new Ctor({ latencyHint: 'playback' });
      return context;
    } catch {
      context = null;
      return null;
    }
  }

  function fx(): AudioFxConfig {
    try {
      const value = options.getFx();
      return value && typeof value === 'object' ? { ...emptyFx(), ...value } : emptyFx();
    } catch {
      return emptyFx();
    }
  }

  /** 构建/更新音效链：source → EQ×5 → bass → treble → panner/环绕 → gain → analyser → destination */
  function wireGraph(element: HTMLAudioElement, ctx: AudioContext): boolean {
    try {
      sourceNode = ctx.createMediaElementSource(element);
      let node: AudioNode = sourceNode;
      eqNodes = EQ_FREQS.map((freq) => {
        const filter = ctx.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.05;
        filter.gain.value = 0;
        node.connect(filter);
        node = filter;
        return filter;
      });
      bassNode = ctx.createBiquadFilter();
      bassNode.type = 'lowshelf';
      bassNode.frequency.value = 90;
      node.connect(bassNode);
      node = bassNode;
      trebleNode = ctx.createBiquadFilter();
      trebleNode.type = 'highshelf';
      trebleNode.frequency.value = 7200;
      node.connect(trebleNode);
      node = trebleNode;

      if (typeof ctx.createStereoPanner === 'function') {
        pannerNode = ctx.createStereoPanner();
        node.connect(pannerNode);
        node = pannerNode;
        surroundOsc = ctx.createOscillator();
        surroundOsc.frequency.value = 0.24;
        surroundDepth = ctx.createGain();
        surroundDepth.gain.value = 0;
        surroundOsc.connect(surroundDepth);
        surroundDepth.connect(pannerNode.pan);
        try { surroundOsc.start(); } catch { /* ignore */ }
      }

      outputGain = ctx.createGain();
      outputGain.gain.value = 1;
      node.connect(outputGain);
      analyserNode = ctx.createAnalyser();
      analyserNode.fftSize = 1024;
      analyserNode.smoothingTimeConstant = 0.78;
      outputGain.connect(analyserNode);
      analyserNode.connect(ctx.destination);
      applyFxParams();
      return true;
    } catch {
      teardownGraphOnly();
      return false;
    }
  }

  function applyFxParams(): void {
    const config = fx();
    const eq = Array.isArray(config.eq) && config.eq.length === 5 ? config.eq : [0, 0, 0, 0, 0];
    eqNodes.forEach((node, index) => { try { node.gain.value = Math.max(-12, Math.min(12, Number(eq[index]) || 0)); } catch { /* ignore */ } });
    if (bassNode) { try { bassNode.gain.value = Math.max(0, Math.min(12, Number(config.bass) || 0)); } catch { /* ignore */ } }
    if (trebleNode) { try { trebleNode.gain.value = Math.max(0, Math.min(12, Number(config.treble) || 0)); } catch { /* ignore */ } }
    if (surroundDepth && pannerNode) {
      const amount = Math.max(0, Math.min(100, Number(config.surround) || 0)) / 100;
      try {
        surroundDepth.gain.value = amount * 0.32;
        pannerNode.pan.value = 0;
      } catch { /* ignore */ }
    }
    if (outputGain) {
      try { outputGain.gain.value = Math.max(0.5, Math.min(1.5, Number(config.gain) || 1)); } catch { /* ignore */ }
    }
  }

  function teardownGraphOnly(): void {
    try { surroundOsc?.stop(); } catch { /* ignore */ }
    for (const node of [sourceNode, ...eqNodes, bassNode, trebleNode, pannerNode, surroundDepth, outputGain, analyserNode]) {
      try { node?.disconnect(); } catch { /* ignore */ }
    }
    sourceNode = null;
    eqNodes = [];
    bassNode = null;
    trebleNode = null;
    pannerNode = null;
    surroundOsc = null;
    surroundDepth = null;
    outputGain = null;
    analyserNode = null;
  }

  function closeContext(): void {
    const ctx = context;
    context = null;
    if (ctx) { try { void ctx.close().catch(() => undefined); } catch { /* ignore */ } }
  }

  let elementListeners: Array<[string, EventListener]> = [];

  function teardownElement(): void {
    const element = audio.value;
    if (element) {
      try { element.pause(); } catch { /* ignore */ }
      for (const [type, fn] of elementListeners) {
        try { element.removeEventListener(type, fn); } catch { /* ignore */ }
      }
      try {
        element.removeAttribute('src');
        element.load();
      } catch { /* ignore */ }
    }
    elementListeners = [];
    teardownGraphOnly();
    audio.value = null;
  }

  function report(status: EngineStatus, immediate = false): void {
    if (disposed) return;
    const now = Date.now();
    if (!immediate && now - lastReportAt < 260) return;
    lastReportAt = now;
    try { options.onStatus(status); } catch { /* ignore */ }
  }

  function handlePlayFailure(error: unknown): void {
    const name = (error as { name?: string } | null)?.name || '';
    if (name === 'NotAllowedError') {
      // 无用户手势被浏览器拦截：保留 wantPlaying，等待用户任意一次点击后同步恢复
      blocked.value = true;
      wantPlaying = true;
      report({ blocked: true, error: '', mode: mode.value }, true);
      return;
    }
    if (name === 'AbortError') return; // 切歌/暂停导致的中止不报错
    const message = name === 'NotSupportedError' ? '当前环境不支持该音频格式' : (error instanceof Error ? error.message : '播放失败');
    report({ playing: false, error: message, mode: mode.value }, true);
  }

  function callPlay(element: HTMLAudioElement): void {
    try {
      const promise = element.play();
      if (promise && typeof promise.then === 'function') {
        promise.then(() => {
          blocked.value = false;
          wantPlaying = true;
          report({ playing: true, blocked: false, mode: mode.value }, true);
        }).catch((error) => handlePlayFailure(error));
      } else {
        report({ playing: true, blocked: false, mode: mode.value }, true);
      }
    } catch (error) {
      handlePlayFailure(error);
    }
  }

  function createElement(): HTMLAudioElement {
    const element = new Audio();
    element.preload = 'auto';
    element.setAttribute('playsinline', '');
    element.autoplay = false;
    const bind = (type: string, fn: EventListener): void => {
      element.addEventListener(type, fn);
      elementListeners.push([type, fn]);
    };
    bind('timeupdate', () => {
      report({ position: element.currentTime, duration: Number.isFinite(element.duration) ? element.duration : undefined, playing: !element.paused });
    });
    bind('loadedmetadata', () => {
      if (Number.isFinite(element.duration) && element.duration > 0) report({ duration: element.duration }, true);
      if (pendingSeek > 0) {
        const target = Math.min(pendingSeek, Math.max(0, (Number.isFinite(element.duration) ? element.duration : pendingSeek + 1) - 0.2));
        pendingSeek = 0;
        try { element.currentTime = Math.max(0, target); } catch { /* ignore */ }
      }
      if (pendingAutoplay) {
        pendingAutoplay = false;
        callPlay(element);
      }
    });
    bind('play', () => { blocked.value = false; report({ playing: true, mode: mode.value }, true); });
    bind('playing', () => { blocked.value = false; wantPlaying = true; lastAdvanceAt = Date.now(); report({ playing: true, blocked: false, stalled: false, mode: mode.value }, true); });
    bind('pause', () => {
      if (disposed || element.ended) return;
      if (!blocked.value) wantPlaying = false;
      report({ playing: false, mode: mode.value }, true);
    });
    bind('ended', () => { wantPlaying = false; report({ ended: true, playing: false, mode: mode.value }, true); });
    bind('waiting', () => report({ stalled: true, mode: mode.value }));
    bind('canplay', () => { lastAdvanceAt = Date.now(); report({ stalled: false, readyState: element.readyState }); });
    bind('error', () => {
      if (!element.getAttribute('src')) return;
      const message = describeMediaError(element) || '音频加载失败';
      report({ error: message, playing: false, mode: mode.value }, true);
    });
    return element;
  }

  /**
   * 装载并播放音频。
   * enhanced=true 时重建元素并接入音效链；否则使用纯原生直出（不设 crossOrigin）。
   */
  async function mountLoad(cmd: EngineLoadContext, enhanced: boolean): Promise<void> {
    const seq = ++loadSeq;
    // 新歌开始加载时重置静音看门狗，避免用上一首的计时/慢网缓冲误判为无声
    lastTime = 0;
    lastAdvanceAt = Date.now();
    silentReportedFor = '';
    teardownElement();
    mode.value = enhanced ? 'webaudio' : 'native';

    const element = createElement();
    audio.value = element;
    element.volume = Math.min(1, Math.max(0, Number(cmd.volume) || 0));
    element.muted = Boolean(cmd.muted);
    applySpeedTo(element, cmd.speed);
    pendingSeek = Math.max(0, Number(cmd.startAt) || 0);
    pendingAutoplay = Boolean(cmd.autoplay);

    let srcUrl = cmd.url || '';
    if (cmd.localPath) {
      try {
        const localUrl = await loadLocalBlob(cmd.localPath);
        if (seq !== loadSeq || disposed) return;
        srcUrl = localUrl;
      } catch (error) {
        report({ error: (error as Error).message || '本地文件无法播放', playing: false, mode: mode.value }, true);
        return;
      }
    }
    if (!srcUrl) {
      report({ error: '缺少音频地址', playing: false, mode: mode.value }, true);
      return;
    }

    if (enhanced && context) {
      // 仅在增强模式下设置 crossOrigin，且必须在设置 src 之前
      element.crossOrigin = 'anonymous';
      if (!wireGraph(element, context)) {
        // 建图失败回退原生，避免无声
        teardownElement();
        mode.value = 'native';
        await mountLoad(cmd, false);
        return;
      }
      if (context.state === 'suspended') void context.resume().catch(() => undefined);
    } else {
      element.removeAttribute('crossorigin');
    }

    element.src = srcUrl;
    try { element.load(); } catch { /* ignore */ }
    // 若浏览器缓存命中，loadedmetadata 可能稍后才来；这里兜底处理无 startAt 的自动播放
    if (pendingAutoplay && !pendingSeek && element.readyState >= 3) {
      pendingAutoplay = false;
      callPlay(element);
    }
  }

  function canEnhance(cors: boolean | undefined, forceNative: boolean | undefined): boolean {
    return Boolean(cors === true && !forceNative && fx().preferEnhanced && gesture && context && context.state === 'running');
  }

  function upgradeToEnhanced(): void {
    if (!current || mode.value === 'webaudio') return;
    if (!current.cors || current.forceNative || !fx().preferEnhanced) return;
    if (!gesture) return;
    const ctx = ensureContext(true);
    if (!ctx) return;
    if (ctx.state !== 'running') {
      // 无音频输出设备或上下文仍被挂起：保持原生直出，绝不切到无声的 WebAudio
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      return;
    }
    const element = audio.value;
    const snapshot: EngineLoadContext = {
      ...current,
      autoplay: Boolean(element && !element.paused),
      startAt: Number.isFinite(element?.currentTime) ? element!.currentTime : pendingSeek
    };
    pendingCors = false;
    void mountLoad(snapshot, true);
  }

  function applySpeedTo(element: HTMLAudioElement, speed: number | undefined): void {
    const rate = Number.isFinite(Number(speed)) ? Math.min(2, Math.max(0.5, Number(speed))) : 1;
    try {
      element.defaultPlaybackRate = rate;
      element.playbackRate = rate;
      const pitch = element as HTMLAudioElement & { preservesPitch?: boolean; mozPreservesPitch?: boolean; webkitPreservesPitch?: boolean };
      if ('preservesPitch' in pitch) pitch.preservesPitch = true;
      if ('mozPreservesPitch' in pitch) pitch.mozPreservesPitch = true;
      if ('webkitPreservesPitch' in pitch) pitch.webkitPreservesPitch = true;
    } catch { /* ignore */ }
  }

  function apply(command: EngineCommand): void {
    if (disposed) return;
    const element = audio.value;
    switch (command.type) {
      case 'audio.load': {
        const {
          type: _type, ...rest
        } = command;
        void _type;
        current = { ...rest };
        wantPlaying = Boolean(rest.autoplay);
        pendingCors = Boolean(rest.cors) && !rest.forceNative && fx().preferEnhanced;
        const ctx = gesture ? ensureContext(true) : null;
        if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
        const enhanced = canEnhance(rest.cors, rest.forceNative);
        void mountLoad(rest, enhanced);
        break;
      }
      case 'audio.play': {
        if (!element) return;
        wantPlaying = true;
        if (current) current.autoplay = true;
        if (element.readyState < 2) {
          pendingAutoplay = true;
          try { element.load(); } catch { /* ignore */ }
        } else {
          callPlay(element);
        }
        break;
      }
      case 'audio.pause': {
        wantPlaying = false;
        if (current) current.autoplay = false;
        pendingAutoplay = false;
        if (element) element.pause();
        break;
      }
      case 'audio.seek': {
        const position = Math.max(0, Number(command.position) || 0);
        if (current) current.startAt = position;
        if (!element) return;
        if (element.readyState >= 1) {
          try { element.currentTime = position; } catch { pendingSeek = position; }
        } else {
          pendingSeek = position;
        }
        break;
      }
      case 'audio.volume': {
        if (current) {
          current.volume = command.volume;
          current.muted = command.muted;
        }
        if (element) {
          element.volume = Math.min(1, Math.max(0, Number(command.volume) || 0));
          element.muted = Boolean(command.muted);
        }
        break;
      }
      case 'audio.speed': {
        if (current) current.speed = command.speed;
        if (element) applySpeedTo(element, command.speed);
        break;
      }
      case 'audio.stop': {
        loadSeq += 1;
        pendingAutoplay = false;
        wantPlaying = false;
        current = null;
        pendingCors = false;
        teardownElement();
        mode.value = 'native';
        blocked.value = false;
        break;
      }
    }
  }

  /** 每次用户点击/触摸都调用：在同步手势内解锁 AudioContext 并尝试补播被拦截的音频 */
  function unlock(): void {
    gesture = true;
    unlocked.value = true;
    const ctx = ensureContext(true);
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      try {
        if (ctx.state === 'suspended' || ctx.state === 'interrupted') void ctx.resume().catch(() => undefined);
        // 播一个静音采样，强制修复部分 WebView 的 AudioContext 挂起状态
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
      } catch { /* ignore */ }
    }
    const element = audio.value;
    if (element && element.getAttribute('src')) {
      const shouldPlay = blocked.value || wantPlaying || Boolean(current?.autoplay);
      if (shouldPlay && (blocked.value || (element.paused && !element.ended))) {
        wantPlaying = true;
        callPlay(element);
      }
    }
    if (pendingCors && current && !current.forceNative && fx().preferEnhanced) {
      if (mode.value === 'native' && element && element.getAttribute('src')) {
        setTimeout(() => upgradeToEnhanced(), 60);
      }
    }
  }

  /** 外部修改音效设置时调用 */
  function setFx(next?: AudioFxConfig): void {
    if (next) { /* 通过 getFx 读取最新值，无需缓存 */ }
    applyFxParams();
    if (mode.value === 'native' && pendingCors && current && gesture && fx().preferEnhanced) {
      const ctx = ensureContext(true);
      if (ctx && audio.value?.getAttribute('src')) upgradeToEnhanced();
    }
  }

  /** 音轨分析：返回 32 个 0..1 值，前 16 人声分频、后 16 节奏（低频 + 高频瞬态）；live 标记是否真实频谱 */
  function sampler(): { values: number[]; live: boolean } {
    const values = new Array<number>(32).fill(0);
    const node = analyserNode;
    const ctx = context;
    if (!node || !ctx || ctx.state !== 'running') return { values, live: false };
    try {
      const bins = node.frequencyBinCount;
      const data = new Uint8Array(bins);
      node.getByteFrequencyData(data as Uint8Array<ArrayBuffer>);
      const nyquist = ctx.sampleRate / 2;
      const binAt = (hz: number): number => Math.min(bins - 1, Math.max(0, Math.round((hz / nyquist) * bins)));
      const energyRange = (lo: number, hi: number): number => {
        const from = binAt(lo);
        const to = Math.max(from + 1, binAt(hi));
        let sum = 0;
        let count = 0;
        for (let i = from; i <= to && i < bins; i += 1) { sum += data[i]; count += 1; }
        return Math.min(1, Math.pow(sum / Math.max(1, count) / 255, 1.05));
      };
      for (let i = 0; i < 16; i += 1) {
        const lo = VOCAL_FREQS[i];
        const hi = i === 15 ? 6200 : VOCAL_FREQS[i + 1];
        values[i] = energyRange(lo, hi);
      }
      for (let i = 0; i < 8; i += 1) {
        values[16 + i] = energyRange(BEAT_LOW[i], i === 7 ? 230 : BEAT_LOW[i + 1]);
        values[24 + i] = energyRange(BEAT_HIGH[i], i === 7 ? 15000 : BEAT_HIGH[i + 1]);
      }
      return { values, live: true };
    } catch {
      return { values, live: false };
    }
  }

  function sampleSpectrum(): number[] {
    return sampler().values;
  }

  /** 状态巡检：静音/卡顿看门狗 + 低频状态上报 */
  function tick(): void {
    if (disposed) return;
    const element = audio.value;
    const now = Date.now();
    if (element && !element.paused && !element.ended) {
      if (element.currentTime > lastTime + 0.04) {
        lastTime = element.currentTime;
        lastAdvanceAt = now;
        if (silentReportedFor !== '') silentReportedFor = '';
      } else if (now - lastAdvanceAt > 2600) {
        const idle = now - lastAdvanceAt;
        if (element.readyState < 3) {
          // 仍在加载/缓冲：给足 9 秒，仅上报停滞让后端重取地址，不误判为「无声」降音质
          if (idle > 9000) {
            lastAdvanceAt = now;
            report({ stalled: true, mode: mode.value, readyState: element.readyState });
          }
        } else {
          // 已有足够数据、处于播放态但时间完全不走：这才判定为无声卡死
          lastAdvanceAt = now;
          const token = `${element.currentSrc || element.src}|${current?.track?.id ?? 0}`;
          if (silentReportedFor !== token) {
            silentReportedFor = token;
            report({ silent: true, playing: true, position: element.currentTime, duration: Number.isFinite(element.duration) ? element.duration : undefined, mode: mode.value }, true);
            try { options.onSilent?.(); } catch { /* ignore */ }
          }
        }
      }
    } else if (element && element.paused) {
      lastAdvanceAt = now;
    }
    // 约每 800ms 汇报一次进度与频谱（后端转给浮层/桌面歌词）
    if (element && now - lastReportAt > 760) {
      report({
        playing: !element.paused && !element.ended,
        position: Number.isFinite(element.currentTime) ? element.currentTime : 0,
        duration: Number.isFinite(element.duration) && element.duration > 0 ? element.duration : undefined,
        mode: mode.value,
        readyState: element.readyState,
        spectrum: sampleSpectrum()
      }, true);
    }
  }

  let objectUrlRef = '';
  function loadLocalBlob(path: string): Promise<string> {
    return new Promise((resolve, reject) => {
      (async () => {
        try {
          const parts: Uint8Array[] = [];
          let offset = 0;
          for (let guard = 0; guard < 420; guard += 1) {
            const chunk = await aicode.invoke<{ base64: string; size: number; done: boolean }>('download.chunk', { path, offset });
            if (!chunk || !chunk.base64) break;
            const bin = atob(chunk.base64.replace(/\s/g, ''));
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
            parts.push(bytes);
            offset += bytes.length;
            if (chunk.done || offset >= chunk.size) break;
          }
          if (!parts.length) throw new Error('本地文件读取失败');
          const blob = new Blob(parts as BlobPart[], { type: 'audio/mpeg' });
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          objectUrl = URL.createObjectURL(blob);
          objectUrlRef = objectUrl;
          void objectUrlRef;
          resolve(objectUrl);
        } catch (error) {
          reject(error);
        }
      })();
    });
  }

  // 巡检定时器（500ms）：页面不可见时减少为慢速，避免后台耗电
  let tickTimer = 0;
  function scheduleTick(): void {
    window.clearTimeout(tickTimer);
    const interval = document.hidden ? 2000 : 500;
    tickTimer = window.setTimeout(() => { tick(); scheduleTick(); }, interval);
  }
  scheduleTick();

  function hardReset(): void {
    loadSeq += 1;
    pendingAutoplay = false;
    teardownElement();
    mode.value = 'native';
    blocked.value = false;
    wantPlaying = false;
    lastTime = 0;
    lastAdvanceAt = Date.now();
    silentReportedFor = '';
  }

  onUnmounted(() => {
    disposed = true;
    window.clearTimeout(tickTimer);
    window.clearInterval(spectrumTimer);
    teardownElement();
    closeContext();
    if (objectUrl) { try { URL.revokeObjectURL(objectUrl); } catch { /* ignore */ } }
    objectUrl = '';
  });

  return {
    audio: audio as Ref<HTMLAudioElement | null>,
    mode,
    blocked,
    unlocked,
    unlock,
    apply,
    setFx,
    sampler,
    sampleSpectrum,
    analyser: (): AnalyserNode | null => analyserNode,
    hardReset
  };
}
