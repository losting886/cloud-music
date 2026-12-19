<template>
  <div
    class="cover"
    :class="{ round, shadow, glow, bordered, breathing: active }"
    :style="rootStyle"
  >
    <img
      v-if="src && !failed"
      class="cover-img"
      :src="resolvedSrc"
      alt=""
      loading="lazy"
      decoding="async"
      draggable="false"
      @error="onError"
    />
    <div v-else class="cover-fallback" aria-hidden="true">
      <Icon :name="fallbackIcon" :size="Math.max(14, Math.round(size * 0.36))" :stroke-width="2.4" />
    </div>
    <div v-if="gloss" class="cover-gloss"></div>
    <div v-if="active" class="cover-live"><span class="eq"><i></i><i></i><i></i></span></div>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Icon from './Icon.vue';
import { hashString, sized } from './format';

/**
 * 封面组件（Aurora Cover）。
 *
 * - 统一走网易云图片缩放参数，列表用小图、播放页用 1024 大图，节省流量；
 * - 加载失败回退到按歌名哈希生成的渐变色 + 音符图标，不出现破图；
 * - 支持黑胶旋转（vinyl）、正在播放律动描边、柔光投影与高光扫过。
 */
const props = withDefaults(
  defineProps<{
    src?: string;
    /** 显示边长（px）。 */
    size?: number;
    /** 圆形（歌手头像）还是圆角方形（专辑/封面）。 */
    round?: boolean;
    /** 圆角大小（px），缺省按尺寸自动推导。 */
    radius?: number;
    shadow?: boolean;
    /** 播放页使用的彩色柔光。 */
    glow?: boolean;
    bordered?: boolean;
    /** 是否叠加正在播放的均衡器角标。 */
    active?: boolean;
    /** 高光扫过层。 */
    gloss?: boolean;
    /** 取图尺寸（px），缺省按显示尺寸的 2 倍。 */
    requestSize?: number;
    alt?: string;
  }>(),
  {
    src: '',
    size: 48,
    round: false,
    shadow: false,
    glow: false,
    bordered: false,
    active: false,
    gloss: false,
    requestSize: 0,
    alt: ''
  }
);

const failed = ref(false);
watch(
  () => props.src,
  () => {
    failed.value = false;
  }
);

function onError(): void {
  failed.value = true;
}

const px = computed(() => {
  if (props.requestSize > 0) return props.requestSize;
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 2;
  const raw = Math.round(props.size * dpr * 1.2);
  // 网易云 CDN 支持的尺寸档位：64 / 128 / 256 / 512 / 1024。
  if (raw <= 96) return 128;
  if (raw <= 200) return 256;
  if (raw <= 420) return 512;
  return 1024;
});

const resolvedSrc = computed(() => sized(props.src, px.value));

const fallbackIcon = computed(() => (props.round ? 'userFill' : 'music'));

const fallbackHue = computed(() => hashString(props.src || 'aurora') % 360);

const rootStyle = computed(() => {
  const r = props.round ? '50%' : props.radius !== undefined ? `${props.radius}px` : `${Math.max(8, Math.round(props.size * 0.26))}px`;
  return {
    width: `${props.size}px`,
    height: `${props.size}px`,
    borderRadius: r,
    '--fallback-a': `hsl(${fallbackHue.value} 72% 62%)`,
    '--fallback-b': `hsl(${(fallbackHue.value + 48) % 360} 76% 54%)`
  };
});
</script>

<style scoped>
.cover {
  position: relative;
  flex: none;
  overflow: hidden;
  background: linear-gradient(135deg, var(--fallback-a), var(--fallback-b));
  isolation: isolate;
  transform: translateZ(0);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-3) ease;
}
.cover.shadow {
  box-shadow: var(--shadow-md);
}
.cover.bordered {
  box-shadow: 0 0 0 1.5px var(--line), var(--shadow-sm);
}
.cover.glow {
  box-shadow: 0 18px 44px color-mix(in srgb, var(--p-primary) 38%, transparent), 0 2px 10px rgba(0, 0, 0, 0.16);
}
.cover.breathing {
  animation: coverBreath 3.6s var(--ease-in-out) infinite;
}
.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
  animation: blurIn 0.5s var(--ease-out) both;
}
.cover-fallback {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: rgba(255, 255, 255, 0.92);
  background: linear-gradient(135deg, var(--fallback-a), var(--fallback-b));
}
.cover-gloss {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0) 42%);
  mix-blend-mode: soft-light;
}
.cover-live {
  position: absolute;
  right: 5px;
  bottom: 5px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: #fff;
  background: color-mix(in srgb, var(--p-primary) 88%, #000 6%);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
}
.cover-live .eq {
  height: 11px;
  gap: 2px;
}
.cover-live .eq i {
  width: 2px;
}

@keyframes coverBreath {
  0%,
  100% {
    box-shadow: 0 12px 34px color-mix(in srgb, var(--p-primary) 30%, transparent);
  }
  50% {
    box-shadow: 0 18px 52px color-mix(in srgb, var(--p-primary) 52%, transparent);
  }
}
</style>
