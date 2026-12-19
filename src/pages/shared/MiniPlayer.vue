<template>
  <Transition name="mini">
    <div v-if="track" class="mini" :class="{ 'with-tab': withTab, playing: isPlaying }">
      <!-- 顶部细进度 -->
      <div class="mini-progress" aria-hidden="true">
        <div class="mini-progress-fill" :style="{ width: percent + '%' }"></div>
      </div>

      <div
        class="mini-body"
        role="button"
        tabindex="0"
        :aria-label="`正在播放：${track.name}，点击打开播放页`"
        @click="openPlayer"
        @pointerdown="onDown"
        @pointerup="onUp"
        @pointercancel="onCancel"
      >
        <div class="mini-cover" :class="{ spin: isPlaying }">
          <Cover :src="track.cover" :size="46" :radius="15" :shadow="true" :request-size="256" />
          <button class="mini-lyric-tag" aria-label="歌词" @click.stop="openLyrics">词</button>
        </div>
        <div class="mini-text">
          <span class="mini-name ellipsis">{{ track.name }}</span>
          <span class="mini-sub ellipsis">
            <span v-if="isPlaying" class="mini-eq"><span class="eq"><i></i><i></i><i></i></span></span>
            {{ track.artist || '未知歌手' }}
            <template v-if="player.rate !== 1"> · {{ player.rate }}x</template>
          </span>
        </div>
        <div class="mini-actions">
          <button class="mini-btn" :aria-label="isPlaying ? '暂停' : '播放'" @click.stop="togglePlay">
            <span v-if="player.loading" class="mini-spin"></span>
            <Icon v-else :name="isPlaying ? 'pause' : 'play'" :size="20" />
          </button>
          <button class="mini-btn ghost" aria-label="下一首" @click.stop="nextTrack">
            <Icon name="next" :size="20" />
          </button>
        </div>
      </div>

      <!-- 悬浮封面外圈光晕 -->
      <div class="mini-glow" aria-hidden="true"></div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from './Icon.vue';
import Cover from './Cover.vue';
import { useSmoothPosition } from './useSmoothPosition';
import { currentTrack, go, isPlaying, nextTrack, player, prevTrack, togglePlay } from './store';

/**
 * 迷你播放条（MiniPlayer）。
 *
 * 常驻在首页 / 发现 / 我的等浏览页底部：顶部一条随进度流动的细线，
 * 左侧封面在播放时缓慢旋转，右侧是播放与下一首。
 * 整条可左右滑动切歌，点击任意处进入全屏播放页，封面角上的「词」直达歌词舞台。
 */
withDefaults(defineProps<{ withTab?: boolean }>(), { withTab: false });

const track = currentTrack;
const { position } = useSmoothPosition();

const percent = computed(() => {
  const p = player.value;
  const duration = p.duration > 0 ? p.duration : track.value?.duration || 0;
  if (!duration) return 0;
  return Math.min(100, Math.max(0, (position.value / duration) * 100));
});

function openPlayer(): void {
  if (suppressClick) return;
  go('player');
}
function openLyrics(): void {
  go('lyrics');
}

// 左右滑动切歌：位移超过 46px 触发，避免误触。
let startX = 0;
let startY = 0;
let tracking = false;
let suppressClick = false;

function onDown(event: PointerEvent): void {
  if ((event.target as HTMLElement).closest('button')) return;
  tracking = true;
  startX = event.clientX;
  startY = event.clientY;
}
function onUp(event: PointerEvent): void {
  if (!tracking) return;
  tracking = false;
  const dx = event.clientX - startX;
  const dy = event.clientY - startY;
  if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    suppressClick = true;
    window.setTimeout(() => (suppressClick = false), 60);
    if (dx < 0) nextTrack();
    else prevTrack();
  }
}
function onCancel(): void {
  tracking = false;
}
</script>

<style scoped>
.mini {
  position: absolute;
  z-index: 40;
  left: 12px;
  right: 12px;
  bottom: calc(14px + var(--safe-bottom));
  max-width: 536px;
  margin: 0 auto;
  border-radius: 26px;
  background: color-mix(in srgb, var(--surface-solid) 82%, transparent);
  backdrop-filter: blur(26px) saturate(1.6);
  -webkit-backdrop-filter: blur(26px) saturate(1.6);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-lg), 0 0 0 0.5px rgba(255, 255, 255, 0.2) inset;
  transition: bottom var(--dur-3) var(--ease-out), transform var(--dur-3) var(--ease-spring), box-shadow var(--dur-3) ease;
}
.mini.with-tab {
  bottom: calc(74px + var(--safe-bottom));
}
.mini:active {
  transform: scale(0.985);
}
.mini-glow {
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  z-index: -1;
  background: linear-gradient(120deg, color-mix(in srgb, var(--p-primary) 36%, transparent), transparent 42%, color-mix(in srgb, var(--p-accent) 28%, transparent));
  filter: blur(16px);
  opacity: 0.5;
  pointer-events: none;
  transition: opacity var(--dur-3) ease;
}
.mini.playing .mini-glow {
  opacity: 0.85;
  animation: glowPulse 3.2s ease-in-out infinite;
}

.mini-progress {
  position: absolute;
  top: 0;
  left: 22px;
  right: 22px;
  height: 2.5px;
  border-radius: 999px;
  background: var(--surface-4);
  overflow: hidden;
}
.mini-progress-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--p-gradient);
  box-shadow: 0 0 8px var(--p-primary);
  transition: width 0.2s linear;
  position: relative;
}
.mini-progress-fill::after {
  content: '';
  position: absolute;
  right: 0;
  top: -2px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 8px #fff;
}

.mini-body {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 10px 10px 11px;
  cursor: pointer;
  user-select: none;
  touch-action: pan-y;
}
.mini-cover {
  position: relative;
  flex: none;
  width: 46px;
  height: 46px;
  border-radius: 15px;
  transition: transform var(--dur-3) var(--ease-spring);
}
.mini.playing .mini-cover {
  animation: miniBob 3.2s var(--ease-in-out) infinite;
}
.mini-lyric-tag {
  position: absolute;
  right: -5px;
  bottom: -5px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 900;
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 3px 8px color-mix(in srgb, var(--p-primary) 44%, transparent), 0 0 0 2px var(--surface-solid);
  transition: transform var(--dur-2) var(--ease-spring);
}
.mini-lyric-tag:active {
  transform: scale(1.2) rotate(-10deg);
}
.mini-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mini-name {
  font-size: 14.5px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink);
}
.mini-sub {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--muted);
}
.mini-eq {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 14px;
  flex: none;
  color: var(--p-primary);
}
.mini-eq .eq {
  height: 11px;
  gap: 1.5px;
  width: 12px;
}
.mini-eq .eq i {
  width: 2px;
}
.mini-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.mini-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--p-primary) 42%, transparent);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.mini-btn .ico {
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.24));
}
.mini-btn:active {
  transform: scale(0.86);
  box-shadow: 0 3px 8px color-mix(in srgb, var(--p-primary) 36%, transparent);
}
.mini-btn.ghost {
  width: 38px;
  height: 38px;
  color: var(--ink-2);
  background: var(--surface-3);
  box-shadow: none;
}
.mini-btn.ghost:active {
  background: var(--surface-4);
  color: var(--p-primary);
}
.mini-spin {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.32);
  border-top-color: #fff;
  animation: spinSlow 0.8s linear infinite;
}

.mini-enter-active {
  transition: opacity var(--dur-3) var(--ease-out), transform var(--dur-4) var(--ease-spring);
}
.mini-leave-active {
  transition: opacity var(--dur-2) ease, transform var(--dur-2) ease;
}
.mini-enter-from,
.mini-leave-to {
  opacity: 0;
  transform: translateY(36px) scale(0.92);
}

@keyframes miniBob {
  0%,
  100% {
    transform: translateY(0) rotate(-1deg);
  }
  50% {
    transform: translateY(-2px) rotate(1deg);
  }
}
</style>
