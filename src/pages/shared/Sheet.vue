<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="modelValue" class="sheet-root" role="dialog" aria-modal="true" :aria-label="title">
        <div class="sheet-backdrop" @click="requestClose"></div>
        <section class="sheet-panel" :style="{ maxHeight }" :class="{ bare }">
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
          <div class="sheet-body" :style="{ transform: dragY ? `translateY(${dragY}px)` : '' }">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="sheet-foot">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Icon from './Icon.vue';

/**
 * 底部抽屉（Aurora Sheet）。
 *
 * 统一的浮层容器：高斯模糊背景、顶部拖拽条、跟手下拉关闭。
 * 所有二级面板（歌单操作、评论、队列、授权引导）都基于它，交互手感一致。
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
  { title: '', subtitle: '', maxHeight: '84vh', closable: true, bare: false }
);

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'close'): void }>();

const dragY = ref(0);
let startY = 0;
let tracking = false;

function requestClose(): void {
  emit('update:modelValue', false);
  emit('close');
}

function onDown(event: PointerEvent): void {
  // 拖拽区内的按钮/输入控件优先响应自身点击，不能启动下拉手势
  const origin = event.target as HTMLElement | null;
  if (origin?.closest('button, a, input, textarea, select, label, [data-no-drag]')) return;
  tracking = true;
  startY = event.clientY;
  dragY.value = 0;
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp, { once: true });
  window.addEventListener('pointercancel', onUp, { once: true });
}

function onMove(event: PointerEvent): void {
  if (!tracking) return;
  const delta = event.clientY - startY;
  dragY.value = Math.max(0, delta);
}

function onUp(): void {
  tracking = false;
  window.removeEventListener('pointermove', onMove);
  if (dragY.value > 96) requestClose();
  dragY.value = 0;
}
</script>

<style scoped>
/*
 * 兼容性要点（真机 bug 修复）：
 * 旧版 Android WebView（Chrome 114 及以下）在「遮罩 + 面板」同时使用 backdrop-filter，
 * 或面板本身带持久 transform（animation-fill-mode: both）时，会出现只绘制模糊背景、
 * 面板内容整层消失的合成 bug。这里彻底不依赖 backdrop-filter：
 * - 遮罩用纯色半透明；面板用不透明实色 + 顶部高光；
 * - 进出场只用 opacity / transform 过渡，动画结束不保留 transform。
 */
.sheet-root {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 80;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.sheet-backdrop {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(6, 8, 20, 0.58);
}
.sheet-panel {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: min(100%, 560px);
  max-height: 84vh;
  border-radius: 28px 28px 0 0;
  background: var(--surface-solid, #ffffff);
  background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0) 120px);
  border: 1px solid var(--line);
  border-bottom: 0;
  box-shadow: 0 -18px 60px rgba(8, 10, 30, 0.34);
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom, 0px);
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
  background: var(--line-strong);
  transition: width var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.sheet-grab:active .sheet-bar {
  width: 56px;
  background: var(--p-primary);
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
  color: var(--ink);
}
.sheet-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: var(--muted);
}
.sheet-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 0 16px 18px;
  transition: transform 0.12s ease-out;
}
.sheet-panel.bare .sheet-body {
  padding: 0;
}
.sheet-foot {
  flex: none;
  padding: 12px 16px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--line);
  background: var(--surface-solid, #ffffff);
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.22s ease;
}
.sheet-enter-active .sheet-panel {
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}
.sheet-leave-active .sheet-panel {
  transition: transform 0.22s ease-in;
}
.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}
.sheet-enter-from .sheet-panel,
.sheet-leave-to .sheet-panel {
  transform: translateY(100%);
}
</style>
