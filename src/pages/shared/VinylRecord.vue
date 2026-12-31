<template>
  <div ref="rootRef" class="vin" :class="[`mode-${shape}`, { 'is-playing': playing, 'is-still': reduceMotion }]" @click="toggleShape" role="button" :aria-label="shape === 'vinyl' ? '切换为封面视图' : '切换为唱机视图'">
    <div class="vin__halo" aria-hidden="true"></div>
    <div class="vin__glow" aria-hidden="true"></div>
    <div ref="discRef" class="vin__disc">
      <div class="vin__grooves" aria-hidden="true"></div>
      <div class="vin__sheen" aria-hidden="true"></div>
      <div class="vin__label">
        <img v-if="cover" :src="cover" :alt="coverAlt" referrerpolicy="no-referrer" draggable="false">
        <span v-else class="vin__empty">♪</span>
        <i class="vin__spindle" aria-hidden="true"></i>
      </div>
      <div class="vin__ring" aria-hidden="true"></div>
    </div>
    <div class="vin__arm" aria-hidden="true">
      <span class="vin__arm-base"></span>
      <span class="vin__arm-rod"></span>
      <span class="vin__arm-head"></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';

/**
 * 重构后的黑胶唱机。
 * - 黑胶唱片：沟槽纹理 + 高光反光 + 中心封面标签 + 唱针（播放落针、暂停抬针）
 * - 点击唱片在「黑胶」与「方形封面」之间切换
 * - 旋转用 rAF 累积角度（暂停平滑减速并停在当前角度，不跳回原点）
 * - ResizeObserver 按容器实时计算尺寸，竖屏 / 小屏 / 横屏自动适应
 */
const props = withDefaults(defineProps<{
  cover?: string;
  coverAlt?: string;
  playing?: boolean;
  reduceMotion?: boolean;
}>(), {
  cover: '',
  coverAlt: '专辑封面',
  playing: false,
  reduceMotion: false
});

const rootRef = ref<HTMLElement | null>(null);
const discRef = ref<HTMLElement | null>(null);
const shape = ref<'vinyl' | 'cover'>('vinyl');

let angle = 0;
let speed = 0;
let lastTs = 0;
let raf = 0;
let alive = true;
let ro: ResizeObserver | null = null;
const TARGET_SPEED = 28; // 度/秒：克制优雅的转速

function toggleShape(): void {
  shape.value = shape.value === 'vinyl' ? 'cover' : 'vinyl';
  if (shape.value === 'cover') {
    // 封面视图是静态卡片，停下转盘并回正，避免出现歪斜的方块
    angle = 0;
    speed = 0;
    if (discRef.value) discRef.value.style.transform = 'rotate(0deg)';
  }
}

function measure(): void {
  const root = rootRef.value;
  if (!root) return;
  const rect = root.getBoundingClientRect();
  const base = Math.min(rect.width, rect.height);
  if (base <= 0) return;
  const size = Math.round(Math.min(340, Math.max(132, base * 0.86)));
  root.style.setProperty('--disc', `${size}px`);
}

function loop(ts: number): void {
  if (!alive) return;
  raf = window.requestAnimationFrame(loop);
  if (document.hidden) { lastTs = 0; return; }
  const dt = Math.min(64, lastTs ? ts - lastTs : 16);
  lastTs = ts;
  const target = props.playing && !props.reduceMotion && shape.value === 'vinyl' ? TARGET_SPEED : 0;
  // 加速快、减速带惯性，像真实转盘
  const k = target > speed ? 0.08 : 0.045;
  speed += (target - speed) * k;
  if (Math.abs(speed) < 0.01 && target === 0) speed = 0;
  if (shape.value === 'vinyl' && speed > 0.01 && discRef.value) {
    angle = (angle + (speed * dt) / 1000) % 360;
    discRef.value.style.transform = `rotate(${angle.toFixed(2)}deg)`;
  }
}

watch(() => props.reduceMotion, (still) => {
  if (still) {
    speed = 0;
    if (discRef.value) discRef.value.style.transform = `rotate(${angle.toFixed(2)}deg)`;
  }
});

onMounted(() => {
  measure();
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => measure());
    if (rootRef.value) ro.observe(rootRef.value.parentElement || rootRef.value);
  }
  raf = window.requestAnimationFrame(loop);
});

onUnmounted(() => {
  alive = false;
  window.cancelAnimationFrame(raf);
  ro?.disconnect();
});
</script>

<style scoped>
.vin {
  --disc: 240px;
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  perspective: 900px;
}
.vin__halo {
  position: absolute;
  width: calc(var(--disc) * 1.42);
  height: calc(var(--disc) * 1.42);
  border-radius: 50%;
  background:
    conic-gradient(from 140deg, rgba(var(--cover-primary-rgb, 255, 107, 107), .34), rgba(var(--cover-accent-rgb, 255, 209, 102), .22), rgba(var(--cover-secondary-rgb, 167, 139, 250), .3), rgba(var(--cover-primary-rgb, 255, 107, 107), .34));
  filter: blur(34px);
  opacity: .72;
  transition: opacity .6s ease;
  animation: vin-halo 12s ease-in-out infinite;
  pointer-events: none;
}
.vin:not(.is-playing) .vin__halo { opacity: .42; animation-play-state: paused; }
.vin__glow {
  position: absolute;
  width: calc(var(--disc) * 1.05);
  height: calc(var(--disc) * 1.05);
  border-radius: 50%;
  background: radial-gradient(circle, transparent 58%, rgba(0, 0, 0, .32) 78%, transparent 82%);
  pointer-events: none;
}
.vin__disc {
  position: relative;
  width: var(--disc);
  height: var(--disc);
  border-radius: 50%;
  background:
    radial-gradient(circle at 50% 50%, transparent 0 30.5%, rgba(0, 0, 0, .5) 31% 31.6%, transparent 32.2%),
    repeating-radial-gradient(circle at 50% 50%, #101116 0 1.2px, #1d1f28 2px 3px, #12131a 4px 5px);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, .09),
    inset 0 0 34px rgba(0, 0, 0, .55),
    0 30px 64px rgba(0, 0, 0, .48),
    0 8px 18px rgba(0, 0, 0, .4);
  transform: rotate(0deg);
  will-change: transform;
  transition: border-radius .55s var(--ease, cubic-bezier(.22, 1, .36, 1)), box-shadow .5s ease, background-color .4s ease;
}
.vin__grooves {
  position: absolute;
  top: 4%;
  right: 4%;
  bottom: 4%;
  left: 4%;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, rgba(255, 255, 255, .055) 0 1px, transparent 1px 4px);
  -webkit-mask-image: radial-gradient(circle, transparent 0 38%, #000 41%);
  mask-image: radial-gradient(circle, transparent 0 38%, #000 41%);
  transition: opacity .4s ease;
}
.vin__sheen {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: inherit;
  background: conic-gradient(from 205deg, transparent 0 10%, rgba(255, 255, 255, .17) 14%, transparent 21% 46%, rgba(255, 255, 255, .1) 51%, transparent 57% 100%);
  mix-blend-mode: screen;
  transition: opacity .4s ease;
  pointer-events: none;
}
.vin__label {
  position: absolute;
  top: 31%;
  right: 31%;
  bottom: 31%;
  left: 31%;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--cover-gradient, linear-gradient(135deg, #3a3f5c, #141722));
  box-shadow: 0 0 0 3px rgba(255, 255, 255, .1), inset 0 0 26px rgba(0, 0, 0, .32);
  transition: top .55s var(--ease, cubic-bezier(.22, 1, .36, 1)), right .55s var(--ease, cubic-bezier(.22, 1, .36, 1)), bottom .55s var(--ease, cubic-bezier(.22, 1, .36, 1)), left .55s var(--ease, cubic-bezier(.22, 1, .36, 1)), border-radius .55s var(--ease, cubic-bezier(.22, 1, .36, 1));
}
.vin__label img { width: 100%; height: 100%; object-fit: cover; display: block; }
.vin__empty { font-size: calc(var(--disc) * .16); color: rgba(255, 255, 255, .8); }
.vin__spindle {
  position: absolute;
  width: 9%;
  height: 9%;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ffffff, #b9bcc6 45%, #555a68);
  box-shadow: 0 1px 3px rgba(0, 0, 0, .65), 0 0 0 2px rgba(0, 0, 0, .25);
  transition: opacity .3s ease;
}
.vin__ring {
  position: absolute;
  top: -6%;
  right: -6%;
  bottom: -6%;
  left: -6%;
  border-radius: 50%;
  border: 1px solid rgba(var(--cover-primary-rgb, 255, 255, 255), .32);
  opacity: 0;
  transition: opacity .5s ease;
  pointer-events: none;
}
.vin.is-playing .vin__ring { opacity: 1; animation: vin-ring 3.8s ease-in-out infinite; }

/* 唱针：右上角底座 + 斜向臂杆 + 唱头；播放落针，暂停抬起 */
.vin__arm {
  position: absolute;
  top: 4%;
  right: 2%;
  width: calc(var(--disc) * .46);
  height: calc(var(--disc) * .46);
  transform-origin: 86% 14%;
  transform: rotate(-16deg);
  transition: transform .75s cubic-bezier(.34, 1.56, .64, 1), opacity .4s ease;
  pointer-events: none;
}
.vin.is-playing .vin__arm { transform: rotate(8deg); }
.vin__arm-base {
  position: absolute;
  top: 0;
  right: 0;
  width: 26%;
  height: 26%;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #f4f5fa, #9da3b5 52%, #3d4152);
  box-shadow: 0 6px 14px rgba(0, 0, 0, .4), inset 0 0 0 1.5px rgba(255, 255, 255, .25);
}
.vin__arm-rod {
  position: absolute;
  top: 6%;
  right: 10.5%;
  width: 5.5%;
  height: 82%;
  border-radius: 999px;
  background: linear-gradient(90deg, #d9dce7, #8d93a6 45%, #eceef6 70%, #6a7083);
  transform-origin: top center;
  transform: rotate(34deg);
  box-shadow: 0 4px 10px rgba(0, 0, 0, .32);
}
.vin__arm-head {
  position: absolute;
  right: 38%;
  bottom: 7%;
  width: 22%;
  height: 11%;
  border-radius: 5px 9px 9px 5px;
  background: linear-gradient(135deg, #2c2f3c, #171923 65%, #3c4052);
  transform: rotate(36deg);
  box-shadow: 0 5px 12px rgba(0, 0, 0, .45), inset 0 0 0 1px rgba(255, 255, 255, .12);
}
.vin__arm-head::after {
  content: '';
  position: absolute;
  left: 8%;
  top: 46%;
  width: 16%;
  height: 22%;
  border-radius: 2px;
  background: var(--cover-glow, #fff);
  opacity: .85;
}

/* 封面视图：唱片变为圆角方形封面卡片，隐藏沟槽/唱针 */
.vin.mode-cover .vin__disc {
  border-radius: 24%;
  background: #14161f;
  box-shadow: 0 28px 64px rgba(0, 0, 0, .45), 0 0 0 1px rgba(255, 255, 255, .14), inset 0 0 0 1px rgba(255, 255, 255, .06);
}
.vin.mode-cover .vin__grooves,
.vin.mode-cover .vin__sheen,
.vin.mode-cover .vin__spindle,
.vin.mode-cover .vin__ring { opacity: 0; }
.vin.mode-cover .vin__label { top: 0; right: 0; bottom: 0; left: 0; border-radius: 24%; box-shadow: none; }
.vin.mode-cover .vin__arm { opacity: 0; transform: translate(26px, -26px) rotate(-30deg); }
.vin.mode-cover .vin__halo { border-radius: 28%; filter: blur(30px); opacity: .55; }

.vin.is-still .vin__halo,
.vin.is-still .vin__ring { animation: none !important; }

@keyframes vin-halo { 50% { transform: scale(1.06) rotate(12deg); opacity: .86; } }
@keyframes vin-ring { 50% { transform: scale(1.035); opacity: .55; } }
@media (prefers-reduced-motion: reduce) {
  .vin__halo, .vin__ring { animation: none !important; }
  .vin__arm { transition-duration: .01ms !important; }
}
</style>
