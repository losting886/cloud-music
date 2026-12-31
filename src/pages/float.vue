<template>
  <div class="fx" @pointerdown.capture="onGesture" :class="[`fx--${config.style}`, { dot: config.size === 'dot', playing: state.playing, dragging: config.locked, blocked: state.soundIssue === 'blocked' || state.soundIssue === 'silent' }]" :style="rootStyle">
    <div v-if="config.size === 'compact'" class="fx__drag" aria-hidden="true"><i></i><i></i><i></i></div>
    <template v-if="config.size === 'compact'">
      <div class="fx__cover-wrap">
        <img v-if="config.showCover && track?.cover" class="fx__cover" :src="track.cover" alt="" referrerpolicy="no-referrer">
        <span v-else class="fx__cover fx__cover--fallback"><Icon name="disc" :size="20" /></span>
        <i class="fx__cover-ring" :class="{ spinning: state.playing }"></i>
      </div>
      <div class="fx__lyric">
        <strong :key="currentText">{{ currentText || '让歌词随音乐浮现' }}</strong>
        <span v-if="state.soundIssue === 'blocked'" class="fx__hint-warn">点一下浮窗恢复声音</span>
        <span v-else-if="config.showTranslation && currentTrans">{{ currentTrans }}</span>
        <span v-else>{{ track?.artist || '云音乐' }}</span>
      </div>
      <DualSpectrum v-if="config.showSpectrum" class="fx__track" :sampler="sampler" :playing="state.playing" :height="24" compact :show-labels="false" />
      <div class="fx__controls">
        <button class="fx__btn" aria-label="上一首" @click="send('prev')"><Icon name="prev" :size="17" /></button>
        <button class="fx__btn fx__play" :class="{ 'is-blocked': state.soundIssue === 'blocked' || state.soundIssue === 'silent' }" :aria-label="state.playing ? '暂停' : '播放'" @click="send('toggle')">
          <Icon :name="state.playing ? 'pause' : 'play'" :size="18" />
        </button>
        <button class="fx__btn" aria-label="下一首" @click="send('next')"><Icon name="next" :size="17" /></button>
      </div>
      <button class="fx__close" aria-label="关闭桌面歌词" @click="close"><Icon name="close" :size="13" /></button>
      <div v-if="config.showProgress" class="fx__progress"><i :style="{ width: percent + '%' }"></i></div>
    </template>
    <template v-else>
      <span class="fx__dot-ring" :class="{ spinning: state.playing }"></span>
      <button class="fx__dot" aria-label="播放或暂停" @click="send('toggle')"><Icon :name="state.playing ? 'pause' : 'lyric'" :size="20" /></button>
      <button class="fx__dot-close" aria-label="关闭桌面歌词" @click="close"><Icon name="close" :size="11" /></button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import Icon from './shared/Icon.vue';
import DualSpectrum from './shared/DualSpectrum.vue';
import { activeLyricIndex } from './shared/lyric';
import { useAudioEngine, type EngineCommand, type EngineStatus } from './shared/engine';
import type { CoverPalette, FxPreset, LyricLine, OverlaySettings, PlayerState, Track } from './lib/types';

const fallbackConfig: OverlaySettings = { enabled: true, effective: 'overlay', lastError: '', style: 'glass', size: 'compact', lyricSize: 16, opacity: .9, showTranslation: true, showSpectrum: true, showProgress: true, showCover: true, locked: false };
const config = reactive<OverlaySettings>({ ...fallbackConfig });
const state = reactive<PlayerState>({ queue: [], index: -1, playing: false, loading: false, position: 0, duration: 0, mode: 'repeat-all', volume: .8, muted: false, url: '', error: '', engine: 'panel', overlayVisible: true, showLyric: true, speed: 1, quality: 'exhigh', sleepEndAt: 0, cors: false, audioMode: 'native', soundIssue: '', recovered: 0 });
const track = ref<Track | null>(null);
const lines = ref<LyricLine[]>([]);
const tickSpectrum = ref<number[]>([]);
const palette = ref<CoverPalette | null>(null);
const position = ref(0);
const lastTickAt = ref(0);
const lastTickPosition = ref(0);
let offMessage: (() => void) | null = null;
let raf = 0;

const activeIndex = computed(() => activeLyricIndex(lines.value, position.value));
const currentLine = computed(() => lines.value[activeIndex.value]);
const currentText = computed(() => currentLine.value?.text ?? '');
const currentTrans = computed(() => currentLine.value?.translation ?? '');
const percent = computed(() => (state.duration > 0 ? Math.min(100, Math.max(0, (position.value / state.duration) * 100)) : 0));
const rootStyle = computed(() => {
  const primary = palette.value?.primary || '#7dd3fc';
  const secondary = palette.value?.secondary || '#a78bfa';
  return {
    '--fx-accent': primary,
    '--fx-accent-rgb': palette.value?.primaryRgb || '125,211,252',
    '--fx-accent-2': secondary,
    '--fx-glow': palette.value?.glow || secondary,
    opacity: config.opacity
  };
});

const FLAT_FX = {
  getFx: () => ({ preset: 'flat' as FxPreset, eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0, gain: 1, preferEnhanced: false })
};

let reportTimer = 0;
let pendingStatus: EngineStatus | null = null;
function flushStatus(): void {
  reportTimer = 0;
  if (!pendingStatus) return;
  const status = pendingStatus;
  pendingStatus = null;
  void aicode.overlay.postMessage({ type: 'player.status', status: { ...status, from: 'overlay' } }).catch(() => undefined);
}
function reportStatus(status: EngineStatus): void {
  pendingStatus = { ...(pendingStatus || {}), ...status };
  if (!reportTimer) reportTimer = window.setTimeout(flushStatus, 220);
}

// 悬浮窗自带播放引擎：主面板进入后台后由这里出声，避免后台 WebView 被冻结导致无声
const engine = useAudioEngine({
  onStatus: reportStatus,
  getFx: FLAT_FX.getFx
});
const sampler = (): { values: number[]; live: boolean } | null => {
  if (state.engine === 'overlay') {
    const s = engine.sampler();
    if (s.live) return s;
    return s;
  }
  if (tickSpectrum.value.length >= 32) return { values: tickSpectrum.value, live: true };
  return null;
};

function onGesture(): void {
  // 浮窗任意触摸都算用户手势：立刻解锁引擎，被浏览器拦截的音频会自动从原位置续播
  try { engine.unlock(); } catch { /* ignore */ }
}

function send(action: string): void {
  // 点击本身就是用户手势：先同步解锁，避免宿主 mediaPlaybackRequiresUserGesture 拦截
  try { engine.unlock(); } catch { /* ignore */ }
  let next = action;
  // 浮窗尚未成为播放引擎（主面板可能在后台/已失联），此时点「暂停」按键实际是想听到声音 → 改为恢复播放
  if ((next === 'toggle' || next === 'pause') && state.engine !== 'overlay' && state.playing) next = 'play';
  if (next === 'toggle' && state.soundIssue === 'blocked') next = 'play';
  // 如果浮窗已经是引擎且已载入当前曲目，同步补播一次，避免等一次后端往返才出声
  if (next === 'play' && state.engine === 'overlay' && state.url) {
    try { engine.apply({ type: 'audio.play' }); } catch { /* ignore */ }
  }
  void aicode.overlay.postMessage({ type: 'player.command', command: { action: next } }).catch(() => undefined);
}

async function close(): Promise<void> {
  await aicode.overlay.postMessage({ type: 'overlay.closed' }).catch(() => undefined);
  await aicode.overlay.close().catch(() => undefined);
}

async function resizeSelf(): Promise<void> {
  const w = config.size === 'dot' ? 56 : 336;
  const h = config.size === 'dot' ? 56 : 92;
  try {
    const overlay = (aicode as unknown as { overlay?: { resize?: (w: number, h: number, o?: Record<string, unknown>) => Promise<unknown> } }).overlay;
    if (overlay?.resize) await overlay.resize(w, h, { animate: true });
  } catch { /* 旧宿主不支持 resize 时由后端 overlay.update 兜底 */ }
}

async function toggleSize(): Promise<void> {
  const next = config.size === 'compact' ? 'dot' : 'compact';
  config.size = next;
  await resizeSelf();
  await aicode.overlay.postMessage({ type: 'ui.size', size: next }).catch(() => undefined);
}

async function setDrag(): Promise<void> {
  if (config.locked) {
    await aicode.overlay.setDragRegion({ left: 0, top: 0, width: 0, height: 0 }).catch(() => undefined);
    return;
  }
  const rect = document.body.getBoundingClientRect();
  const dragHeight = config.size === 'dot' ? 18 : 24;
  await aicode.overlay.setDragRegion({ left: 0, top: 0, width: rect.width, height: dragHeight }).catch(() => undefined);
}

function applySnapshot(payload: Record<string, unknown>): void {
  if (payload.state) Object.assign(state, payload.state);
  if (payload.track) track.value = payload.track as Track;
  if (Array.isArray(payload.lines)) lines.value = payload.lines as LyricLine[];
  if (payload.config) {
    const prevSize = config.size;
    Object.assign(config, payload.config);
    if (config.size !== prevSize) void resizeSelf();
  }
  if (payload.palette) palette.value = payload.palette as CoverPalette;
  position.value = state.position;
  lastTickAt.value = Date.now();
  lastTickPosition.value = state.position;
  void setDrag();
}

function applyTick(payload: Record<string, unknown>): void {
  if (payload.state) Object.assign(state, payload.state);
  if (Array.isArray(payload.spectrum) && payload.spectrum.length >= 32) tickSpectrum.value = (payload.spectrum as number[]).slice(0, 32);
  if (payload.palette) palette.value = payload.palette as CoverPalette;
  position.value = Number((payload.state as PlayerState | undefined)?.position ?? state.position);
  lastTickAt.value = Date.now();
  lastTickPosition.value = position.value;
}

function loop(): void {
  if (state.playing && lastTickAt.value) {
    const predicted = lastTickPosition.value + (Date.now() - lastTickAt.value) / 1000;
    if (state.duration > 0) position.value = Math.min(state.duration, predicted);
    else position.value = predicted;
  }
  raf = window.requestAnimationFrame(loop);
}

function onMessage(message: unknown): void {
  const payload = message as Record<string, unknown>;
  if (!payload || !payload.type) return;
  const type = String(payload.type);
  if (type === 'snapshot') applySnapshot(payload);
  else if (type === 'tick') applyTick(payload);
  else if (type === 'ui.size') {
    const size = payload.size === 'dot' ? 'dot' : 'compact';
    if (config.size !== size) { config.size = size; void resizeSelf(); }
  } else if (type === 'dragStart') document.body.classList.add('dragging');
  else if (type === 'dragEnd') document.body.classList.remove('dragging');
  else if (type.startsWith('audio.')) {
    if (payload.target && payload.target !== 'overlay') return;
    engine.apply(payload as unknown as EngineCommand);
    if (type === 'audio.stop') {
      tickSpectrum.value = [];
    }
  }
}

watch(() => config.size, () => { void setDrag(); });
watch(() => config.locked, () => { void setDrag(); });

onMounted(async () => {
  (window as unknown as { __fx?: unknown }).__fx = { state, config, engine };
  offMessage = aicode.overlay.onMessage(onMessage);
  const info = await aicode.overlay.self().catch(() => null) as { width?: number } | null;
  if (info?.width) document.body.dataset.width = String(info.width);
  await setDrag();
  await aicode.overlay.postMessage({ type: 'overlay.ready' }).catch(() => undefined);
  raf = window.requestAnimationFrame(loop);
});

onUnmounted(() => {
  offMessage?.();
  window.clearTimeout(reportTimer);
  window.cancelAnimationFrame(raf);
});
</script>

<style>
*, *::before, *::after { box-sizing: border-box; }
html, body, #app { width: 100%; height: 100%; margin: 0; overflow: hidden; background: transparent; }
body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", system-ui, sans-serif; }
button { border: 0; margin: 0; padding: 0; background: transparent; color: inherit; }
.fx {
  --fx-accent: #7dd3fc;
  --fx-accent-rgb: 125, 211, 252;
  --fx-accent-2: #a78bfa;
  --fx-glow: #a78bfa;
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 20px 8px 8px 9px;
  border: 1px solid rgba(255, 255, 255, .14);
  border-radius: 20px;
  overflow: hidden;
  color: #fff;
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(var(--fx-accent-rgb), .28), transparent 55%),
    linear-gradient(160deg, rgba(20, 22, 34, .88), rgba(10, 12, 20, .84));
  box-shadow: 0 12px 30px rgba(0, 0, 0, .34), inset 0 1px 0 rgba(255, 255, 255, .12);
  font-size: 13px;
  user-select: none;
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
}
.fx--ink { background: rgba(247, 244, 237, .95); color: #171717; border-color: rgba(0, 0, 0, .08); }
.fx--ink .fx__lyric span { opacity: .62; }
.fx--minimal { background: rgba(10, 12, 18, .46); border-color: rgba(255, 255, 255, .08); box-shadow: none; backdrop-filter: blur(8px); }
.fx__drag { position: absolute; top: 0; left: 0; right: 0; height: 24px; display: flex; align-items: center; justify-content: center; gap: 3px; cursor: grab; }
.fx__drag i { width: 3px; height: 3px; border-radius: 50%; background: currentColor; opacity: .28; }
.fx__cover-wrap { position: relative; width: 40px; height: 40px; flex: none; display: grid; place-items: center; }
.fx__cover { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 1px rgba(255, 255, 255, .18), 0 4px 12px rgba(0, 0, 0, .3); }
.fx__cover--fallback { display: grid; place-items: center; background: var(--cover-gradient, linear-gradient(135deg, #343a5c, #121420)); color: rgba(255, 255, 255, .7); }
.fx__cover-ring { position: absolute; inset: -4px; border-radius: 50%; border: 1px solid rgba(var(--fx-accent-rgb), .5); border-top-color: transparent; opacity: 0; transition: opacity .3s; pointer-events: none; }
.fx.playing .fx__cover-ring { opacity: 1; animation: fx-spin 6s linear infinite; }
.fx__lyric { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.fx__lyric strong { font-size: 14.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 0 16px rgba(var(--fx-accent-rgb), .32); animation: fx-line-in .26s ease both; }
.fx__lyric span { font-size: 10px; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fx__lyric .fx__hint-warn { color: #ffd0a8; opacity: .95; font-weight: 600; }
.fx .fx__track { width: 40px !important; flex: 0 0 40px !important; }
.fx__controls { display: flex; align-items: center; gap: 0; flex: none; }
.fx__btn { width: 24px; height: 32px; border-radius: 9px; display: grid; place-items: center; color: inherit; opacity: .84; transition: transform .18s cubic-bezier(.34, 1.56, .64, 1), background .18s ease, opacity .18s ease; }
.fx__btn:active { transform: scale(.82); background: rgba(255, 255, 255, .1); }
.fx__play { width: 30px; height: 30px; border-radius: 50%; color: #0b1020; background: #fff; opacity: 1; box-shadow: 0 4px 12px rgba(0, 0, 0, .25); }
.fx__play.is-blocked { animation: fx-blocked 1.5s ease-in-out infinite; }
.fx__close { position: absolute; top: 4px; right: 5px; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; color: inherit; opacity: .48; }
.fx__close:active { transform: rotate(90deg) scale(.86); opacity: 1; }
.fx__progress { position: absolute; left: 12px; right: 12px; bottom: 4px; height: 2px; border-radius: 999px; background: rgba(255, 255, 255, .14); overflow: hidden; }
.fx__progress i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--fx-accent), var(--fx-accent-2)); }
.fx.dot { width: 56px; height: 56px; padding: 0; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 30% 25%, rgba(var(--fx-accent-rgb), .5), rgba(15, 18, 26, .95) 72%); }
.fx__dot { position: relative; z-index: 1; width: 100%; height: 100%; display: grid; place-items: center; }
.fx__dot-ring { position: absolute; inset: 3px; border-radius: 50%; border: 1.5px solid rgba(var(--fx-accent-rgb), .55); border-top-color: transparent; opacity: .8; }
.fx__dot-ring.spinning { animation: fx-spin 4.5s linear infinite; }
.fx__dot-close { position: absolute; top: -2px; right: -2px; width: 19px; height: 19px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(0, 0, 0, .72); }
@keyframes fx-spin { to { transform: rotate(360deg); } }
@keyframes fx-line-in { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
@keyframes fx-blocked { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 138, 96, .6), 0 4px 12px rgba(0, 0, 0, .25); } 50% { box-shadow: 0 0 0 9px rgba(255, 138, 96, 0), 0 4px 12px rgba(0, 0, 0, .25); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
</style>
