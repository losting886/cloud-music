<template>
  <!--
    灵动岛。
    `inline` 为 true 时是应用内嵌版本（不需要任何权限）；
    为 false 时是系统浮层页面，由宿主窗口承载，页面本身只画内容。
  -->
  <div
    class="island-root"
    :class="{ 'as-overlay': !inline, expanded }"
    :style="rootStyle"
  >
    <transition name="island">
      <div
        v-if="!expanded"
        class="island"
        :class="{ playing: state.playing, loading: state.loading }"
        :style="capsuleStyle"
        @click="open"
      >
        <div class="island-cover" :class="{ spinning: state.playing }">
          <img v-if="track && track.cover" :src="track.cover" alt="" />
          <span v-else class="island-fallback"><Icon name="disc" :size="16" /></span>
          <span class="island-cover-ring"></span>
        </div>

        <div class="island-lyric">
          <transition :name="lineShift" mode="out-in">
            <span :key="lineKey" class="island-line">{{ currentLine || emptyText }}</span>
          </transition>
        </div>

        <div class="island-wave">
          <Spectrum :analyser="analyser" :playing="state.playing" :height="20" :bars="12" rounded />
        </div>

        <button class="island-expand" title="展开" @click.stop="open">
          <Icon name="expand" :size="12" />
        </button>
      </div>
    </transition>

    <transition name="panel">
      <div v-if="expanded" class="island-panel">
        <div class="panel-glow" :style="glowStyle"></div>

        <header class="panel-top">
          <div class="panel-cover">
            <img v-if="track && track.cover" :src="track.cover" alt="" />
            <span v-else class="island-fallback"><Icon name="disc" :size="22" /></span>
          </div>
          <div class="panel-meta">
            <span class="panel-title">{{ track ? track.name : '未在播放' }}</span>
            <span class="panel-artist">{{ track ? track.artist : emptyText }}</span>
          </div>
          <button class="panel-icon" title="收起" @click="close">
            <Icon name="collapse" :size="16" />
          </button>
        </header>

        <div class="panel-wave">
          <Spectrum :analyser="analyser" :playing="state.playing" :height="28" :bars="36" />
        </div>

        <div class="panel-progress" @click="onSeek">
          <div class="panel-progress-fill" :style="{ width: percent + '%' }"></div>
          <div class="panel-progress-knob" :style="{ left: percent + '%' }"></div>
        </div>
        <div class="panel-times">
          <span>{{ formatTime(state.position) }}</span>
          <span>{{ formatTime(state.duration) }}</span>
        </div>

        <div class="panel-controls">
          <button class="panel-icon" :title="modeLabel" @click="send({ action: 'mode' })">
            <Icon :name="modeIcon" :size="17" />
          </button>
          <button class="panel-icon" title="上一首" @click="send({ action: 'prev' })">
            <Icon name="prev" :size="19" />
          </button>
          <button class="panel-play" :title="state.playing ? '暂停' : '播放'" @click="toggle">
            <span v-if="state.loading" class="panel-spin"></span>
            <Icon v-else :name="state.playing ? 'pause' : 'play'" :size="20" />
          </button>
          <button class="panel-icon" title="下一首" @click="send({ action: 'next' })">
            <Icon name="next" :size="19" />
          </button>
          <button class="panel-icon" :title="state.muted ? '取消静音' : '静音'" @click="send({ action: 'mute' })">
            <Icon :name="state.muted ? 'mute' : 'volume'" :size="17" />
          </button>
        </div>

        <div class="panel-tabs">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            class="panel-tab"
            :class="{ active: activeTab === tab.value }"
            @click="activeTab = tab.value"
          >
            {{ tab.label }}
            <span class="panel-tab-count">{{ tab.value === 'queue' ? state.queue.length : favorites.length }}</span>
          </button>
        </div>

        <div class="panel-list">
          <div
            v-for="(item, index) in visibleTracks"
            :key="item.id + '-' + index"
            class="panel-row"
            :class="{ playing: isCurrent(item.id, index) }"
            @click="playAt(index)"
          >
            <span class="panel-row-index">{{ index + 1 }}</span>
            <div class="panel-row-main">
              <span class="panel-row-title">{{ item.name }}</span>
              <span class="panel-row-sub">{{ item.artist }}</span>
            </div>
            <span class="panel-row-dot"></span>
          </div>
          <div v-if="!visibleTracks.length" class="panel-empty">
            {{ activeTab === 'queue' ? '队列为空' : '还没有收藏' }}
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from './Icon.vue';
import Spectrum from './Spectrum.vue';

interface Track {
  id: number;
  name: string;
  artist: string;
  cover: string;
}

interface PlayerState {
  queue: Track[];
  index: number;
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  mode: string;
  volume: number;
  muted: boolean;
  url: string;
  error: string;
}

const props = withDefaults(
  defineProps<{
    state: PlayerState;
    lyricLines: Array<{ time: number; text: string }>;
    activeLyric: number;
    analyser: () => AnalyserNode | null;
    favorites: Track[];
    /** 应用内嵌版为 true；系统浮层页为 false。 */
    inline?: boolean;
    /** 顶部偏移（px），从状态栏下方开始算。 */
    offsetTop?: number;
    /** 缩放比例，1 为默认尺寸。 */
    scale?: number;
    /** 胶囊不透明度。 */
    opacity?: number;
  }>(),
  { inline: true, offsetTop: 8, scale: 1, opacity: 0.62 }
);

const emit = defineEmits<{
  (e: 'command', payload: Record<string, unknown>): void;
  (e: 'seek', position: number): void;
  (e: 'playAt', payload: { list: 'queue' | 'favorites'; index: number }): void;
}>();

const expanded = ref(false);
const activeTab = ref<'queue' | 'favorites'>('queue');
const lineShift = ref('line-up');

const track = computed<Track | null>(() => {
  const index = props.state.index;
  if (index < 0 || index >= props.state.queue.length) return null;
  return props.state.queue[index];
});

const currentLine = computed(() => {
  const line = props.lyricLines[props.activeLyric];
  return line ? line.text : '';
});

const lineKey = computed(() => `${props.activeLyric}-${currentLine.value}`);

const emptyText = computed(() => (props.state.error ? props.state.error : '选一首歌开始'));

const percent = computed(() => {
  if (!props.state.duration) return 0;
  return Math.min(100, Math.max(0, (props.state.position / props.state.duration) * 100));
});

const modeLabel = computed(() => {
  const map: Record<string, string> = {
    order: '顺序播放',
    'repeat-all': '列表循环',
    'repeat-one': '单曲循环',
    shuffle: '随机播放'
  };
  return map[props.state.mode] ?? '列表循环';
});

const modeIcon = computed(() => {
  const map: Record<string, string> = {
    order: 'order',
    'repeat-all': 'repeat-all',
    'repeat-one': 'repeat-one',
    shuffle: 'shuffle'
  };
  return map[props.state.mode] ?? 'repeat-all';
});

const glowStyle = computed(() => {
  const cover = track.value?.cover;
  return cover ? { backgroundImage: `url(${cover})` } : {};
});

/** 位置、缩放与透明度都由设置页传入，默认贴在顶部中央。 */
const rootStyle = computed<Record<string, string>>(() => {
  if (!props.inline) return {};
  return {
    top: `calc(${props.offsetTop}px + env(safe-area-inset-top, 0px))`,
    transform: `scale(${props.scale})`,
    transformOrigin: 'top center'
  };
});

const capsuleStyle = computed<Record<string, string>>(() => ({
  '--island-alpha': String(props.opacity)
}));

const tabs = [
  { label: '队列', value: 'queue' as const },
  { label: '收藏', value: 'favorites' as const }
];

const visibleTracks = computed<Track[]>(() =>
  activeTab.value === 'queue' ? props.state.queue : props.favorites
);

function isCurrent(id: number, index: number): boolean {
  if (activeTab.value === 'queue') return props.state.index === index;
  return track.value?.id === id;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function send(command: Record<string, unknown>): void {
  emit('command', command);
}

function toggle(): void {
  emit('command', { action: 'toggle' });
}

function onSeek(event: MouseEvent): void {
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  emit('seek', Math.round(ratio * props.state.duration));
}

function playAt(index: number): void {
  emit('playAt', { list: activeTab.value, index });
}

function open(): void {
  expanded.value = true;
}

function close(): void {
  expanded.value = false;
}

watch(
  () => props.activeLyric,
  (next, prev) => {
    lineShift.value = next >= prev ? 'line-up' : 'line-down';
  }
);

let offBack: (() => void) | null = null;

onMounted(async () => {
  if (!props.inline) return;
  // 应用内嵌版接管返回键：展开时先收起。
  offBack = await aicode.ui.onBack(() => {
    if (expanded.value) {
      expanded.value = false;
      return true;
    }
    return false;
  });
});

onUnmounted(() => {
  offBack?.();
});
</script>

<style scoped>
.island-root {
  --accent: #1f9d76;
  --accent-glow: #40e0a0;
  position: fixed;
  left: 0;
  right: 0;
  /* 默认贴在屏幕顶部中央，与状态栏保持安全距离。 */
  top: calc(8px + env(safe-area-inset-top, 0px));
  bottom: auto;
  z-index: 45;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  pointer-events: none;
}

/* 系统浮层页面：占满宿主给的窗口，不参与页面布局。 */
.island-root.as-overlay {
  position: static;
  inset: auto;
  padding: 0;
  width: 100%;
  height: 100%;
  justify-content: center;
  bottom: auto;
}

.island-root.as-overlay.expanded {
  justify-content: center;
}

/* ---------- 胶囊 ---------- */
.island {
  pointer-events: auto;
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  /* 胶囊化：按内容收缩并水平居中，不再拉满整行。 */
  width: auto;
  max-width: min(80%, 300px);
  height: 34px;
  padding: 3px 26px 3px 3px;
  border-radius: 17px;
  background: color-mix(in srgb, var(--aicode-bg) calc(var(--island-alpha, 0.62) * 100%), transparent);
  backdrop-filter: blur(24px) saturate(1.9);
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 16%, transparent);
  /* 不用外阴影：阴影会盖住下方内容，看起来像遮挡触摸。 */
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.island.playing {
  /* 播放态只用主题色描边，不再叠加阴影。 */
  border-color: color-mix(in srgb, var(--accent) 45%, transparent);
}

.island-cover {
  position: relative;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  overflow: hidden;
  flex: none;
  background: color-mix(in srgb, var(--aicode-on-surface) 10%, transparent);
}

.island-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.island-cover.spinning img {
  animation: spin 9s linear infinite;
}

.island-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: color-mix(in srgb, var(--aicode-on-surface) 45%, transparent);
}

.island-cover-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, var(--accent) 55%, transparent);
  opacity: 0;
}

.island.playing .island-cover-ring {
  opacity: 1;
  animation: pulseRing 2.6s ease-in-out infinite;
}

.island-lyric {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: center;
  overflow: hidden;
}

.island-line {
  font-size: 11px;
  line-height: 1.2;
  color: var(--aicode-on-surface);
  text-shadow: 0 0 10px color-mix(in srgb, var(--accent) 38%, transparent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 130px;
}

.island-wave {
  flex: none;
  width: 34px;
  height: 16px;
  display: flex;
  align-items: center;
}

.island-expand {
  position: absolute;
  right: 3px;
  top: 50%;
  transform: translateY(-50%);
  width: 18px;
  height: 18px;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--aicode-on-surface) 10%, transparent);
  color: color-mix(in srgb, var(--aicode-on-surface) 60%, transparent);
  transition: transform 160ms ease, background 160ms ease;
}

.island-expand:active {
  transform: translateY(-50%) scale(0.88);
  background: color-mix(in srgb, var(--accent) 18%, transparent);
}

/* ---------- 展开面板 ---------- */
.island-panel {
  pointer-events: auto;
  position: relative;
  width: 100%;
  max-width: 400px;
  max-height: 58vh;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  border-radius: 22px;
  background: color-mix(in srgb, var(--aicode-bg) 80%, transparent);
  backdrop-filter: blur(30px) saturate(1.8);
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 15%, transparent);
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.panel-glow {
  position: absolute;
  inset: -50% -20% auto -20%;
  height: 150px;
  background-size: cover;
  background-position: center;
  filter: blur(42px) saturate(1.8);
  opacity: 0.38;
  pointer-events: none;
}

.panel-top {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
}

.panel-cover {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  overflow: hidden;
  flex: none;
  background: color-mix(in srgb, var(--aicode-on-surface) 10%, transparent);
}

.panel-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.panel-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.panel-title {
  font-size: 13.5px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-artist {
  font-size: 11px;
  color: color-mix(in srgb, var(--aicode-on-surface) 58%, transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-icon {
  border: 0;
  background: transparent;
  color: color-mix(in srgb, var(--aicode-on-surface) 72%, transparent);
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  flex: none;
  transition: transform 160ms ease, background 160ms ease, color 160ms ease;
}

.panel-icon:active {
  transform: scale(0.88);
  background: color-mix(in srgb, var(--accent) 14%, transparent);
  color: var(--accent);
}

.panel-wave {
  position: relative;
  border-radius: 9px;
  padding: 2px 6px;
  background: color-mix(in srgb, var(--aicode-on-surface) 5%, transparent);
}

.panel-progress {
  position: relative;
  height: 3px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--aicode-on-surface) 16%, transparent);
  cursor: pointer;
}

.panel-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--accent);
  box-shadow: 0 0 12px color-mix(in srgb, var(--accent) 60%, transparent);
  transition: width 220ms linear;
}

.panel-progress-knob {
  position: absolute;
  top: 50%;
  width: 8px;
  height: 8px;
  margin-left: -4px;
  border-radius: 50%;
  background: var(--accent);
  transform: translateY(-50%);
  box-shadow: 0 0 10px var(--accent);
}

.panel-times {
  display: flex;
  justify-content: space-between;
  font-size: 9.5px;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--aicode-on-surface) 55%, transparent);
  margin-top: -5px;
}

.panel-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.panel-play {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 0;
  display: grid;
  place-items: center;
  background: var(--accent);
  color: #fff;
  box-shadow: 0 0 20px color-mix(in srgb, var(--accent) 46%, transparent);
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease;
}

.panel-play:active {
  transform: scale(0.9);
}

.panel-spin {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  animation: spin 720ms linear infinite;
}

.panel-tabs {
  display: flex;
  gap: 5px;
  padding: 3px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--aicode-on-surface) 5%, transparent);
}

.panel-tab {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: color-mix(in srgb, var(--aicode-on-surface) 58%, transparent);
  font-size: 11.5px;
  transition: color 180ms ease, background 180ms ease;
}

.panel-tab.active {
  color: var(--accent);
  background: color-mix(in srgb, var(--aicode-bg) 92%, var(--aicode-on-surface));
}

.panel-tab-count {
  font-size: 9.5px;
  padding: 0 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--aicode-on-surface) 10%, transparent);
}

.panel-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.panel-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 4px;
  border-radius: 8px;
  transition: background 180ms ease;
}

.panel-row:active {
  background: color-mix(in srgb, var(--accent) 10%, transparent);
}

.panel-row.playing .panel-row-title {
  color: var(--accent);
  font-weight: 600;
}

.panel-row-index {
  width: 17px;
  font-size: 10px;
  text-align: center;
  color: color-mix(in srgb, var(--aicode-on-surface) 45%, transparent);
  flex: none;
}

.panel-row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.panel-row-title {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-row-sub {
  font-size: 10px;
  color: color-mix(in srgb, var(--aicode-on-surface) 54%, transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-row-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: transparent;
  flex: none;
}

.panel-row.playing .panel-row-dot {
  background: var(--accent);
  box-shadow: 0 0 10px var(--accent);
  animation: dotPulse 1.4s ease-in-out infinite;
}

.panel-empty {
  padding: 20px 8px;
  text-align: center;
  font-size: 11.5px;
  color: color-mix(in srgb, var(--aicode-on-surface) 45%, transparent);
}

/* ---------- 过渡 ---------- */
.island-enter-active,
.island-leave-active {
  transition: opacity 220ms ease, transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.island-enter-from,
.island-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.92);
}

.panel-enter-active,
.panel-leave-active {
  transition: opacity 220ms ease, transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translateY(14px) scale(0.95);
}

.line-up-enter-active,
.line-up-leave-active,
.line-down-enter-active,
.line-down-leave-active {
  transition: opacity 200ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.line-up-enter-from {
  opacity: 0;
  transform: translateY(9px);
}

.line-up-leave-to {
  opacity: 0;
  transform: translateY(-9px);
}

.line-down-enter-from {
  opacity: 0;
  transform: translateY(-9px);
}

.line-down-leave-to {
  opacity: 0;
  transform: translateY(9px);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes pulseRing {
  0%,
  100% {
    opacity: 0.3;
    transform: scale(1);
  }
  50% {
    opacity: 0.85;
    transform: scale(1.05);
  }
}

@keyframes dotPulse {
  0%,
  100% {
    opacity: 0.5;
    transform: scale(0.8);
  }
  50% {
    opacity: 1;
    transform: scale(1.1);
  }
}

@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 1ms !important;
    transition-duration: 1ms !important;
  }
}
</style>
