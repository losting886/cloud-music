<template>
  <div class="spectrum-wrap" :style="{ height: height + 'px' }">
    <canvas ref="canvas" class="spectrum" :style="{ height: height + 'px' }"></canvas>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

/**
 * 音频频谱（Aurora Spectrum）。
 *
 * 依赖 Web Audio 的 AnalyserNode 做真实 FFT：网易云音频 CDN 返回
 * access-control-allow-origin: *，且 audio 元素设置了 crossOrigin=anonymous，
 * 所以音频数据可以进入分析图。若分析图创建失败（例如 CORS 被拒），
 * 退化为柔和的呼吸波形，不抛错、不阻塞播放。
 *
 * 视觉：胶囊柱 + 镜像倒影 + 峰值帽，颜色全部跟随 `--p-primary / --p-accent`，
 * 换歌时与整页配色一起平滑过渡。帧率控制在 60fps 内，页面不可见时自动停画。
 */
const props = withDefaults(
  defineProps<{
    /** 由 useAudioEngine 提供的 AnalyserNode 获取函数。 */
    analyser: () => AnalyserNode | null;
    height?: number;
    bars?: number;
    /** 圆角胶囊风格（悬浮窗）或细柱风格（主面板）。 */
    rounded?: boolean;
    playing?: boolean;
    /** 是否绘制倒影。 */
    mirror?: boolean;
    /** 峰值帽缓缓回落的阻尼（0~1，越大回落越慢）。 */
    decay?: number;
    /** 柱间距（px）。 */
    gap?: number;
    /** 强调色（缺省读取 CSS 变量 --p-primary）。 */
    color?: string;
    /** 次强调色（缺省读取 CSS 变量 --p-accent）。 */
    colorAlt?: string;
  }>(),
  {
    height: 56,
    bars: 48,
    rounded: false,
    playing: false,
    mirror: false,
    decay: 0.94,
    gap: 2,
    color: '',
    colorAlt: ''
  }
);

const canvas = ref<HTMLCanvasElement | null>(null);
let frame = 0;
let data: Uint8Array | null = null;
/** 每根柱子的缓动量与峰值帽。 */
let smooth: number[] = [];
let peaks: number[] = [];
let lastFrame = 0;
/** 静态模式（分析图不可用）时的时间相位。 */
let phase = 0;
let visible = true;
/* 性能：缓存 2D 上下文与配色，避免每帧 getComputedStyle / getContext 触发样式与布局计算。 */
let ctxCache: CanvasRenderingContext2D | null = null;
let palette = { primary: '#5b6cf9', alt: '#ff8a5b', glow: '#a5b0ff' };
let paletteAt = 0;
let gradientCache: CanvasGradient | null = null;
let gradientKey = '';

function readPalette(element: HTMLCanvasElement): void {
  const style = getComputedStyle(element);
  palette = {
    primary: props.color || cssVar(style, '--p-primary', '#5b6cf9'),
    alt: props.colorAlt || cssVar(style, '--p-accent', '#ff8a5b'),
    glow: cssVar(style, '--p-glow', props.color || '#5b6cf9')
  };
  paletteAt = performance.now();
  gradientCache = null;
}

function resize(): void {
  const element = canvas.value;
  if (!element) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = element.clientWidth || 240;
  element.width = Math.max(1, Math.floor(width * dpr));
  element.height = Math.max(1, Math.floor(props.height * dpr));
  ctxCache = element.getContext('2d');
  if (ctxCache) ctxCache.setTransform(dpr, 0, 0, dpr, 0, 0);
  gradientCache = null;
  if (smooth.length !== (Math.trunc(Number(props.bars)) || 48)) {
    smooth = new Array(Math.trunc(Number(props.bars)) || 48).fill(0);
    peaks = new Array(Math.trunc(Number(props.bars)) || 48).fill(0);
  }
}

function cssVar(style: CSSStyleDeclaration, name: string, fallback: string): string {
  const value = style.getPropertyValue(name).trim();
  return value || fallback;
}

function draw(now: number): void {
  frame = requestAnimationFrame(draw);
  if (!visible) return;
  // 节流：播放时 30fps（视觉上足够顺滑），静止时 12fps，显著降低常驻绘制开销。
  const interval = props.playing ? 32 : 84;
  if (now - lastFrame < interval) return;
  lastFrame = now;

  const element = canvas.value;
  if (!element) return;
  const ctx = ctxCache || (ctxCache = element.getContext('2d'));
  if (!ctx) return;
  // 配色最多每秒刷新一次（换歌换肤时随之过渡）。
  if (!paletteAt || now - paletteAt > 1000) readPalette(element);
  const width = element.clientWidth || 240;
  if (width <= 0) return;
  const height = props.height;
  ctx.clearRect(0, 0, width, height);

  const analyser = props.analyser();
  const primary = palette.primary;
  const alt = palette.alt;
  const idleColor = palette.glow;
  const usableHeight = props.mirror ? height * 0.66 : height;

  // props 可能以字符串传入（例如模板里写 gap="3"）：统一转成数字，避免「柱宽 + gap」变成字符串拼接，
  // 那样柱子会挤在一起只铺满半个画布（真机「频谱只显示一半」的根因）。
  const count = Math.max(4, Math.trunc(Number(props.bars)) || 48);
  const gap = Math.max(0, Number(props.gap) || 0);
  const barWidth = Math.max(1.6, (width - gap * (count - 1)) / count);

  // 分析图存在但还没有能量（AudioContext 被挂起 / 音频仍在缓冲）时也走呼吸波形，
  // 否则频谱只会是一条贴着底部的死线。
  let useFft = false;
  if (analyser && props.playing) {
    if (!data || data.length !== analyser.frequencyBinCount) {
      data = new Uint8Array(analyser.frequencyBinCount);
    }
    analyser.getByteFrequencyData(data as Uint8Array<ArrayBuffer>);
    let energy = 0;
    for (let k = 0; k < data.length; k += 1) energy += data[k];
    useFft = energy / Math.max(1, data.length) > 1.2;
  }

  const gKey = `${width}|${height}|${primary}|${alt}`;
  if (!gradientCache || gradientKey !== gKey) {
    gradientCache = ctx.createLinearGradient(0, usableHeight, 0, 0);
    gradientCache.addColorStop(0, primary);
    gradientCache.addColorStop(1, alt);
    gradientKey = gKey;
  }
  const gradient = gradientCache;
  ctx.fillStyle = gradient;

  phase += 0.045;

  for (let i = 0; i < count; i += 1) {
    let target = 0;
    if (data && props.playing && useFft) {
      // 对数分箱：低频段取更多桶，视觉上更接近听感。
      const from = Math.floor(Math.pow(i / count, 1.7) * data.length);
      const to = Math.max(from + 1, Math.floor(Math.pow((i + 1) / count, 1.7) * data.length));
      let sum = 0;
      for (let k = from; k < to && k < data.length; k += 1) sum += data[k];
      target = Math.pow(sum / Math.max(1, to - from) / 255, 1.35);
    } else {
      // 静默 / 未获得分析图：轻微呼吸，让界面保持「活着」。
      const wave = Math.sin(phase * 1.15 + i * 0.52) * 0.5 + 0.5;
      const wave2 = Math.sin(phase * 0.62 + i * 0.19 + 1.3) * 0.5 + 0.5;
      const centerLift = Math.sin((i / Math.max(1, count - 1)) * Math.PI);
      // 没有真实 FFT 时也给出「正在呼吸」的起伏：中间高、两侧低，避免变成一条死线。
      target = props.playing
        ? 0.12 + centerLift * (0.16 + wave * 0.36) + wave2 * 0.1
        : 0.05 + centerLift * 0.07 + wave * wave2 * 0.04;
    }
    const prev = smooth[i] ?? 0;
    // 上升快、回落慢，观感更 Q 弹。
    smooth[i] = target > prev ? prev + (target - prev) * 0.55 : prev + (target - prev) * 0.14;
    peaks[i] = Math.max(smooth[i], (peaks[i] ?? 0) * props.decay);

    const value = smooth[i];
    const barHeight = Math.max(2, value * usableHeight);
    const x = i * (barWidth + gap);
    const y = usableHeight - barHeight;
    const r = Math.min(props.rounded ? barWidth / 2 : 1.5, barWidth / 2, barHeight / 2);

    ctx.globalAlpha = props.playing ? 0.95 : 0.55;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + barWidth, y, x + barWidth, y + barHeight, r);
    ctx.arcTo(x + barWidth, y + barHeight, x, y + barHeight, r);
    ctx.arcTo(x, y + barHeight, x, y, r);
    ctx.arcTo(x, y, x + barWidth, y, r);
    ctx.closePath();
    ctx.fill();

    // 峰值帽：一根 1.6px 的小亮线悬在柱顶。
    const peakY = usableHeight - Math.max(2, (peaks[i] ?? 0) * usableHeight) - 2.4;
    if ((peaks[i] ?? 0) > 0.08) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = idleColor;
      ctx.beginPath();
      ctx.roundRect(x, Math.max(0, peakY), barWidth, 1.6, 0.8);
      ctx.fill();
      ctx.fillStyle = gradient;
    }

    if (props.mirror) {
      const mirrorHeight = barHeight * 0.42;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.roundRect(x, usableHeight + 1.2, barWidth, mirrorHeight, r);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

let observer: ResizeObserver | null = null;
function onVisibility(): void {
  visible = document.visibilityState !== 'hidden';
}

onMounted(() => {
  resize();
  readPalette(canvas.value as HTMLCanvasElement);
  frame = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', onVisibility);
  if (typeof ResizeObserver !== 'undefined' && canvas.value) {
    observer = new ResizeObserver(() => resize());
    observer.observe(canvas.value);
  }
});

onUnmounted(() => {
  cancelAnimationFrame(frame);
  observer?.disconnect();
  observer = null;
  document.removeEventListener('visibilitychange', onVisibility);
});
</script>

<style scoped>
.spectrum-wrap {
  position: relative;
  width: 100%;
  overflow: hidden;
}
.spectrum {
  display: block;
  width: 100%;
}
</style>
