<template>
  <canvas ref="canvas" class="spectrum" :style="{ height: height + 'px' }"></canvas>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

/**
 * 音频频谱。
 *
 * 依赖 Web Audio 的 AnalyserNode 做真实 FFT：网易云音频 CDN 返回
 * access-control-allow-origin: *，且 audio 元素设置了 crossOrigin=anonymous，
 * 所以音频数据可以进入分析图。若分析图创建失败（例如 CORS 被拒），
 * 退化为静态波形占位，不抛错、不阻塞播放。
 */
const props = withDefaults(
  defineProps<{
    /** 由 useAudioEngine 提供的 AnalyserNode 获取函数。 */
    analyser: () => AnalyserNode | null;
    height?: number;
    bars?: number;
    /** 圆角胶囊风格（悬浮窗）或方柱风格（主面板）。 */
    rounded?: boolean;
    playing?: boolean;
  }>(),
  { height: 56, bars: 48, rounded: false, playing: false }
);

const canvas = ref<HTMLCanvasElement | null>(null);
let frame = 0;
let data: Uint8Array | null = null;

function resize(): void {
  const element = canvas.value;
  if (!element) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = element.clientWidth || 240;
  element.width = Math.max(1, Math.floor(width * dpr));
  element.height = Math.max(1, Math.floor(props.height * dpr));
  const ctx = element.getContext('2d');
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw(): void {
  const element = canvas.value;
  if (!element) return;
  const ctx = element.getContext('2d');
  if (!ctx) return;
  const width = element.clientWidth || 240;
  const height = props.height;
  ctx.clearRect(0, 0, width, height);

  const analyser = props.analyser();
  const style = getComputedStyle(element);
  const accent = style.getPropertyValue('--aicode-primary').trim() || '#4d6bfe';
  const idle = style.getPropertyValue('--aicode-on-surface').trim() || '#888';

  const count = props.bars;
  const gap = 2;
  const barWidth = Math.max(1.5, (width - gap * (count - 1)) / count);

  if (analyser && props.playing) {
    if (!data || data.length !== analyser.frequencyBinCount) {
      data = new Uint8Array(analyser.frequencyBinCount);
    }
    analyser.getByteFrequencyData(data as Uint8Array<ArrayBuffer>);
  }

  for (let i = 0; i < count; i += 1) {
    let value = 0;
    if (data && props.playing) {
      // 对数分箱：低频段取更多桶，视觉上更接近听感。
      const from = Math.floor(Math.pow(i / count, 1.7) * data.length);
      const to = Math.max(from + 1, Math.floor(Math.pow((i + 1) / count, 1.7) * data.length));
      let sum = 0;
      for (let k = from; k < to && k < data.length; k += 1) sum += data[k];
      value = sum / Math.max(1, to - from) / 255;
    }
    const eased = Math.pow(value, 1.4);
    const barHeight = Math.max(2, eased * height);
    const x = i * (barWidth + gap);
    const y = height - barHeight;
    ctx.fillStyle = value > 0.02 ? accent : idle;
    ctx.globalAlpha = value > 0.02 ? 0.95 : 0.16;
    if (props.rounded) {
      const radius = barWidth / 2;
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + barWidth - radius, y);
      ctx.arc(x + barWidth - radius, y + radius, radius, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x + radius, y + barWidth);
      ctx.arc(x + radius, y + radius, radius, Math.PI / 2, -Math.PI / 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(x, y, barWidth, barHeight);
    }
  }
  ctx.globalAlpha = 1;
  frame = requestAnimationFrame(draw);
}

let observer: ResizeObserver | null = null;

onMounted(() => {
  resize();
  frame = requestAnimationFrame(draw);
  if (typeof ResizeObserver !== 'undefined' && canvas.value) {
    observer = new ResizeObserver(() => resize());
    observer.observe(canvas.value);
  }
});

onUnmounted(() => {
  cancelAnimationFrame(frame);
  observer?.disconnect();
  observer = null;
});
</script>

<style scoped>
.spectrum {
  display: block;
  width: 100%;
  border-radius: 8px;
}
</style>
