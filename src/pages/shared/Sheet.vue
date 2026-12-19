<template>
  <Teleport to="#sheet-layer">
    <div
      v-if="rendered"
      class="sheet-root"
      :class="{ 'is-open': active }"
      role="dialog"
      aria-modal="true"
      :aria-label="title || '面板'"
      :aria-hidden="!active ? 'true' : undefined"
    >
      <div class="sheet-backdrop" @click="requestClose"></div>
      <section class="sheet-panel" :class="{ bare }" :style="{ maxHeight }">
        <header class="sheet-grab" @pointerdown="onDown">
          <span class="sheet-bar"></span>
        </header>
        <header v-if="title || $slots.header" class="sheet-head" @pointerdown="onDown">
          <div class="sheet-heading">
            <h3 v-if="title" class="sheet-title">{{ title }}</h3>
            <p v-if="subtitle" class="sheet-sub">{{ subtitle }}</p>
          </div>
          <slot name="header" />
          <button v-if="closable" class="icon-btn sm" aria-label="关闭" @click="requestClose">
            <Icon name="close" :size="18" />
          </button>
        </header>
        <div class="sheet-body" :style="dragY ? { transform: `translate3d(0, ${dragY}px, 0)` } : undefined">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="sheet-foot">
          <slot name="footer" />
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue';
import Icon from './Icon.vue';

/**
 * 底部面板（Aurora Sheet / View）。
 *
 * 2.0.4 真机反馈「弹窗打开后背景变暗但内容不显示」，2.0.5 将其重写为页面内的「视图层」：
 * - 不再 Teleport 到 body，也不再使用 <Transition>；panel.html 里放了一个静态的
 *   #sheet-layer 节点（文档第一帧就存在，避免 Vue 首屏挂载时目标尚未入树导致 Teleport 失效），
 *   面板以固定定位铺满整个视口；
 * - 显隐完全由手动状态机 + 单个 class（is-open）驱动：遮罩只过渡 opacity，
 *   面板只过渡 transform（translate3d），不涉及 backdrop-filter / filter / animation，
 *   规避旧版 Android WebView 的合成层丢失问题；
 * - 关闭动画结束后才卸载内容（rendered=false），关闭状态不占布局、不拦截任何点击，
 *   不触碰音频引擎，打开面板期间音乐持续播放；
 * - 保留顶部拖拽条：跟手拖动超过阈值即关闭。
 */
const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title?: string;
    subtitle?: string;
    maxHeight?: string;
    closable?: boolean;
    /** 去掉默认内边距，交给内容自己排版（例如整块列表）。 */
    bare?: boolean;
  }>(),
  { title: '', subtitle: '', maxHeight: '86%', closable: true, bare: false }
);

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'close'): void }>();

/** 是否渲染内容（关闭动画结束后卸载）。 */
const rendered = ref(false);
/** 是否处于打开态（驱动过渡）。 */
const active = ref(false);
const dragY = ref(0);

let openFrame = 0;
let closeTimer = 0;
let startY = 0;
let tracking = false;

function clearTimers(): void {
  if (openFrame) {
    cancelAnimationFrame(openFrame);
    openFrame = 0;
  }
  window.clearTimeout(closeTimer);
  closeTimer = 0;
}

function syncOpen(open: boolean): void {
  clearTimers();
  if (open) {
    rendered.value = true;
    active.value = false;
    dragY.value = 0;
    // 等 Teleport 内容与初始样式（遮罩透明、面板在屏幕下方）先渲染一帧，再加 is-open 触发过渡。
    void nextTick(() => {
      if (openFrame) cancelAnimationFrame(openFrame);
      openFrame = requestAnimationFrame(() => {
        openFrame = requestAnimationFrame(() => {
          openFrame = 0;
          if (props.modelValue) active.value = true;
        });
      });
    });
    return;
  }
  active.value = false;
  dragY.value = 0;
  if (rendered.value) {
    // 关闭过渡 240ms，之后卸载节点，避免隐藏元素残留或拦截点击。
    closeTimer = window.setTimeout(() => {
      closeTimer = 0;
      rendered.value = false;
    }, 260);
  }
}

watch(() => props.modelValue, syncOpen, { immediate: true });

function requestClose(): void {
  emit('update:modelValue', false);
  emit('close');
}

function onMove(event: PointerEvent): void {
  if (!tracking) return;
  const delta = event.clientY - startY;
  dragY.value = Math.max(0, delta);
}

function onUp(): void {
  if (!tracking) return;
  tracking = false;
  window.removeEventListener('pointermove', onMove);
  if (dragY.value > 96) requestClose();
  dragY.value = 0;
}

function onDown(event: PointerEvent): void {
  // 拖拽区内的按钮/输入控件优先响应自身点击，不能启动下拉手势
  const origin = event.target as HTMLElement | null;
  if (origin?.closest('button, a, input, textarea, select, label, [data-no-drag]')) return;
  tracking = true;
  startY = event.clientY;
  dragY.value = 0;
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { once: true });
  window.addEventListener('pointercancel', onUp, { once: true });
}

onUnmounted(() => {
  clearTimers();
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onUp);
});
</script>

<style scoped>
/*
 * 视图层实现（规避旧版 WebView 合成 bug 的要点）：
 * - 面板/遮罩都挂在 panel.html 的静态 #sheet-layer 内（fixed 铺满视口，z-index 高于页面壳层），
 *   不依赖 fixed + Teleport to=body，也不在 Vue 模板树上寻找锚点；
 * - 不出现 backdrop-filter / filter / animation，遮罩与面板只做 opacity / translate3d 过渡；
 * - 关闭状态直接卸载节点，不会残留透明层挡住下面的播放控制。
 */
.sheet-root {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  pointer-events: auto;
}
.sheet-backdrop {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(6, 8, 20, 0.56);
  opacity: 0;
  transition: opacity 0.3s ease;
}
.sheet-root.is-open .sheet-backdrop {
  opacity: 1;
}
.sheet-panel {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: min(100%, 560px);
  border-radius: 28px 28px 0 0;
  background-color: var(--surface-solid, #ffffff);
  border: 1px solid var(--line, rgba(18, 20, 42, 0.08));
  border-bottom: 0;
  box-shadow: 0 -18px 60px rgba(8, 10, 30, 0.34);
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  transform: translate3d(0, 104%, 0);
  transition: transform 0.24s cubic-bezier(0.4, 0, 0.9, 0.55);
}
.sheet-root.is-open .sheet-panel {
  transform: translate3d(0, 0, 0);
  transition: transform 0.42s cubic-bezier(0.2, 0.92, 0.24, 1);
}
.sheet-grab {
  display: flex;
  justify-content: center;
  padding: 10px 0 4px;
  cursor: grab;
  touch-action: none;
  flex: none;
}
.sheet-bar {
  width: 42px;
  height: 5px;
  border-radius: 999px;
  background: var(--line-strong, rgba(18, 20, 42, 0.14));
  transition: width 0.24s ease, background 0.24s ease;
}
.sheet-grab:active .sheet-bar {
  width: 56px;
  background: var(--p-primary, #5b6cf9);
}
.sheet-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 18px 12px 20px;
  flex: none;
}
.sheet-heading {
  flex: 1;
  min-width: 0;
}
.sheet-title {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink, #12142a);
}
.sheet-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: var(--muted, #6d7392);
}
.sheet-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 0 16px 18px;
}
.sheet-panel.bare .sheet-body {
  padding: 0;
}
.sheet-foot {
  flex: none;
  padding: 12px 16px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--line, rgba(18, 20, 42, 0.08));
  background: var(--surface-solid, #ffffff);
}

@media (prefers-reduced-motion: reduce) {
  .sheet-backdrop,
  .sheet-panel,
  .sheet-root.is-open .sheet-panel {
    transition-duration: 0.01ms !important;
  }
}
</style>
