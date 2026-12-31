<template>
  <div class="dual-track" :class="{ 'is-compact': compact, 'is-playing': playing }" :style="{ height: height + 'px' }" role="img" :aria-label="ariaLabel">
    <canvas ref="canvasRef" class="dual-track__canvas"></canvas>
    <template v-if="showLabels">
      <span class="dual-track__tag dual-track__tag--vocal"><i aria-hidden="true"></i>VOCAL · 人声</span>
      <span class="dual-track__tag dual-track__tag--beat">节奏 · BEAT<i aria-hidden="true"></i></span>
      <span class="dual-track__split" aria-hidden="true"></span>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

/**
 * 双轨音轨：左声道区域可视化「人声」（中频 250Hz–4.6kHz 波形带），
 * 右半区可视化「节奏」（低频鼓点 42–185Hz + 高频打击 3.6k–12kHz 节拍柱）。
 * Canvas + requestAnimationFrame 直接绘制，不经过 Vue 响应式重渲染；
 * 没有真实 FFT（原生直出 / 未接入分析器）时自动降级为节拍律动模拟。
 */
const props = withDefaults(defineProps<{
  sampler?: (() => { values: number[]; live: boolean } | null) | null;
  values?: number[];
  playing?: boolean;
  height?: number;
  compact?: boolean;
  showLabels?: boolean;
}>(), {
  sampler: null,
  values: () => [],
  playing: false,
  height: 48,
  compact: false,
  showLabels: true
});

const canvasRef = ref<HTMLCanvasElement | null>(null);
const ariaLabel = computed(() => `双轨音轨：左侧人声，右侧节奏${props.playing ? '，播放中' : ''}`);

interface Palette { vocal: string; beat: string; glow: string }
let colors: Palette = { vocal: '#7fb8ff', beat: '#ff8a6b', glow: '#ffffff' };
let raf = 0;
let lastFrame = 0;
let lastColorAt = 0;
let width = 0;
let heightPx = 0;
let dpr = 1;
let resizeObs: ResizeObserver | null = null;
let alive = true;
const smooth = new Array<number>(32).fill(0.05);
const smoothB = new Array<number>(32).fill(0.05);

function readColor(name: string, fallback: string): string {
  try {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  } catch {
    return fallback;
  }
}

function refreshColors(now: number): void {
  if (now - lastColorAt < 500) return;
  lastColorAt = now;
  colors = {
    vocal: readColor('--cover-glow', '#7fb8ff'),
    beat: readColor('--cover-accent', '#ff8a6b'),
    glow: readColor('--cover-secondary', '#ffd166')
  };
}

function resize(): void {
  const canvas = canvasRef.value;
  const host = canvas?.parentElement;
  if (!canvas || !host) return;
  const rect = host.getBoundingClientRect();
  width = Math.max(80, Math.floor(rect.width));
  heightPx = Math.max(18, Math.floor(rect.height));
  dpr = Math.min(2.5, window.devicePixelRatio || 1);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(heightPx * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${heightPx}px`;
}

function targetValues(nowSec: number): { vocal: number[]; beat: number[]; live: boolean } {
  const vocal = new Array<number>(16).fill(0);
  const beat = new Array<number>(16).fill(0);
  let live = false;
  let raw: { values: number[]; live: boolean } | null = null;
  try {
    if (props.sampler) raw = props.sampler();
  } catch { raw = null; }
  if (!raw && props.values.length >= 32) raw = { values: props.values, live: true };
  if (raw && raw.live && raw.values.length >= 32) {
    live = true;
    for (let i = 0; i < 16; i += 1) {
      vocal[i] = Math.min(1, Math.max(0, raw.values[i] || 0));
      beat[i] = Math.min(1, Math.max(0, raw.values[16 + i] || 0));
    }
  } else if (props.playing) {
    // 节拍模拟：96 BPM 鼓点脉冲 + 人声缓慢呼吸波；仅作视觉律动，不冒充真实频谱
    const bpm = 96;
    const phase = (nowSec * bpm) / 60;
    const beatPhase = phase % 1;
    const pulse = Math.exp(-beatPhase * 5.2);
    const half = Math.exp(-((beatPhase + 0.5) % 1) * 6.4);
    for (let i = 0; i < 16; i += 1) {
      const center = 1 - Math.abs(i - 7.5) / 9;
      const wave = 0.5 + 0.5 * Math.sin(nowSec * 1.6 + i * 0.62);
      const drift = 0.5 + 0.5 * Math.sin(nowSec * 0.55 + i * 0.3 + 1.2);
      vocal[i] = Math.min(0.96, (0.24 + center * 0.56) * (0.42 + 0.58 * wave) * (0.62 + 0.38 * drift));
      const low = i % 2 === 0 ? pulse : half;
      const high = Math.pow(Math.max(0, Math.sin(nowSec * 5.2 + i * 1.7)), 6) * 0.45;
      beat[i] = Math.min(0.98, 0.16 + low * (0.72 + 0.24 * Math.sin(i * 1.1 + 0.4)) + high * 1.25);
    }
  }
  if (!props.playing) {
    for (let i = 0; i < 16; i += 1) {
      vocal[i] = 0.06 + 0.04 * Math.sin(nowSec * 0.8 + i * 0.5);
      beat[i] = 0.05;
    }
  }
  return { vocal, beat, live };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function draw(now: number): void {
  if (!alive) return;
  raf = window.requestAnimationFrame(draw);
  const canvas = canvasRef.value;
  if (!canvas) return;
  if (document.hidden) { lastFrame = now; return; }
  const delta = Math.min(48, lastFrame ? now - lastFrame : 16);
  lastFrame = now;
  refreshColors(now);
  const ctx = canvas.getContext('2d');
  if (!ctx || width <= 0 || heightPx <= 0) return;
  const nowSec = now / 1000;
  const target = targetValues(nowSec);
  // 缓动跟随，播放暂停/切换时波形自然收敛
  const ease = Math.min(1, delta / 132);
  for (let i = 0; i < 16; i += 1) {
    smooth[i] += (target.vocal[i] - smooth[i]) * (0.14 + 0.24 * ease);
    smoothB[i] += (target.beat[i] - smoothB[i]) * (0.2 + 0.32 * ease);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, heightPx);

  const compact = props.compact;
  const padX = compact ? 3 : 6;
  const padTop = compact ? 2 : (props.showLabels ? 16 : 3);
  const padBottom = compact ? 2 : 4;
  const usableH = Math.max(8, heightPx - padTop - padBottom);
  const midY = padTop + usableH / 2;
  const gap = compact ? 4 : 10;
  const halfW = (width - padX * 2 - gap) / 2;
  const leftX = padX;
  const rightX = padX + halfW + gap;

  // 中线分隔（极淡）
  ctx.save();
  ctx.globalAlpha = compact ? 0.16 : 0.28;
  ctx.strokeStyle = colors.glow;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + halfW + gap / 2, padTop + 2);
  ctx.lineTo(padX + halfW + gap / 2, padTop + usableH - 2);
  ctx.stroke();
  ctx.restore();

  // ── 左侧：人声波形带（上下对称的多层平滑波形） ──
  const leftCenterY = midY;
  const stepX = halfW / 16;
  const drawWave = (offset: number, gain: number, alpha: number, lineWidth: number, fill: boolean): void => {
    const points: Array<[number, number]> = [];
    for (let i = 0; i < 16; i += 1) {
      const x = leftX + i * stepX + stepX / 2;
      const v = smooth[Math.min(15, Math.max(0, i + offset))] || 0;
      points.push([x, v]);
    }
    const ampMax = usableH * 0.56 * gain;
    ctx.beginPath();
    ctx.moveTo(leftX, leftCenterY);
    for (let i = 0; i < points.length - 1; i += 1) {
      const [x1, v1] = points[i];
      const [x2, v2] = points[i + 1];
      const cx = (x1 + x2) / 2;
      const y1 = leftCenterY - (0.08 + v1 * 0.92) * ampMax;
      const y2 = leftCenterY - (0.08 + v2 * 0.92) * ampMax;
      if (i === 0) ctx.quadraticCurveTo((leftX + x1) / 2, y1, x1, y1);
      ctx.quadraticCurveTo(cx, (y1 + y2) / 2, x2, y2);
    }
    const last = points[points.length - 1];
    const lastY = leftCenterY - (0.08 + last[1] * 0.92) * ampMax;
    ctx.quadraticCurveTo((last[0] + leftX + halfW) / 2, lastY, leftX + halfW, leftCenterY);
    // 下半镜像
    for (let i = points.length - 1; i >= 1; i -= 1) {
      const [x1, v1] = points[i];
      const [x2, v2] = points[i - 1];
      const cx = (x1 + x2) / 2;
      const y1 = leftCenterY + (0.08 + v1 * 0.92) * ampMax;
      const y2 = leftCenterY + (0.08 + v2 * 0.92) * ampMax;
      if (i === points.length - 1) ctx.quadraticCurveTo((x1 + leftX + halfW) / 2, y1, x1, y1);
      ctx.quadraticCurveTo(cx, (y1 + y2) / 2, x2, y2);
    }
    ctx.quadraticCurveTo((leftX + points[0][0]) / 2, leftCenterY + (0.08 + points[0][1] * 0.92) * ampMax, leftX, leftCenterY);
    ctx.closePath();
    if (fill) {
      const grad = ctx.createLinearGradient(leftX, 0, leftX + halfW, 0);
      grad.addColorStop(0, colors.vocal + '00');
      grad.addColorStop(0.18, colors.vocal + '55');
      grad.addColorStop(0.5, colors.vocal + 'aa');
      grad.addColorStop(0.82, colors.vocal + '55');
      grad.addColorStop(1, colors.vocal + '00');
      ctx.fillStyle = grad;
      ctx.globalAlpha = alpha;
      ctx.fill();
    } else {
      ctx.strokeStyle = colors.glow;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  drawWave(0, 1, 0.26, 1, true);
  drawWave(0, 0.74, 0.62, 1.3, false);
  drawWave(1, 0.48, 0.9, 1.7, false);

  // ── 右侧：节奏节拍柱（低鼓点 + 高频镲片交替的圆角脉冲柱） ──
  const rightMidY = midY;
  const gapBars = compact ? 1.5 : 2.4;
  const barW = Math.max(2, (halfW - gapBars * 15) / 16);
  for (let i = 0; i < 16; i += 1) {
    const v = smoothB[i] || 0;
    const hMax = usableH * 0.98;
    const h = Math.max(2, Math.min(hMax, hMax * (0.1 + v * 0.9)));
    const x = rightX + i * (barW + gapBars);
    const y = rightMidY - h / 2;
    const isHigh = i % 2 === 1;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    if (isHigh) {
      grad.addColorStop(0, colors.beat);
      grad.addColorStop(1, colors.glow);
    } else {
      grad.addColorStop(0, colors.glow);
      grad.addColorStop(1, colors.beat);
    }
    ctx.fillStyle = grad;
    ctx.globalAlpha = props.playing ? 0.5 + Math.min(0.5, v * 0.6) : 0.28;
    roundRect(ctx, x, y, barW, h, Math.min(barW / 2, 3));
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 真实频谱指示点：有真实分析数据时在右上角亮起一颗微光（不干扰构图）
  if (target.live && !compact) {
    ctx.fillStyle = colors.vocal;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(nowSec * 4);
    ctx.beginPath();
    ctx.arc(width - 5, 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
onMounted(() => {
  resize();
  const host = canvasRef.value?.parentElement;
  if (host && ro) ro.observe(host);
  raf = window.requestAnimationFrame(draw);
});
onUnmounted(() => {
  alive = false;
  window.cancelAnimationFrame(raf);
  resizeObs?.disconnect();
  ro?.disconnect();
});
</script>

<style scoped>
.dual-track {
  position: relative;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  user-select: none;
}
.dual-track__canvas { display: block; width: 100%; height: 100%; }
.dual-track__tag {
  position: absolute;
  top: 1px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .09em;
  color: rgba(255, 255, 255, .56);
  pointer-events: none;
  white-space: nowrap;
}
.dual-track__tag i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--cover-glow, #7fb8ff);
  box-shadow: 0 0 8px var(--cover-glow, #7fb8ff);
}
.dual-track__tag--vocal { left: 4px; }
.dual-track__tag--beat { right: 4px; }
.dual-track__tag--beat i { background: var(--cover-accent, #ff8a6b); box-shadow: 0 0 8px var(--cover-accent, #ff8a6b); }
.dual-track.is-compact .dual-track__tag { display: none; }
.dual-track__split {
  position: absolute;
  left: 50%;
  bottom: 2px;
  width: 6px;
  height: 2px;
  margin-left: -3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, .25);
  pointer-events: none;
}
</style>
