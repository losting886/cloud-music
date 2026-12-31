<template>
  <section class="appearance-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>外观与歌词</span><button class="round-btn" aria-label="关闭" @click="backPage"><Icon name="close" :size="20" /></button></header>
    <div class="appearance-preview" :style="previewStyle"><img v-if="currentTrack()?.cover" :src="currentTrack()?.cover" alt="" referrerpolicy="no-referrer"><div><span>歌词预览</span><strong>让旋律留在这一刻</strong><small>The melody stays with you</small></div></div>
    <div class="palette-card">
      <div class="palette-card__head"><strong>封面色盘</strong><span>{{ store.palette ? '根据当前封面实时提取 7 色' : '播放歌曲后自动从封面取色' }}</span></div>
      <template v-if="store.palette">
        <div class="palette-swatches">
          <span v-for="(color, index) in store.palette.swatches" :key="index" class="palette-swatch" :style="{ background: color }" :title="color"></span>
        </div>
        <div class="palette-bar" :style="{ background: store.palette.gradient.length === 3 ? `linear-gradient(90deg, ${store.palette.gradient[0]}, ${store.palette.gradient[1]}, ${store.palette.gradient[2]})` : '' }"></div>
        <div class="palette-tags"><span>主色 {{ store.palette.primary }}</span><span>次色 {{ store.palette.secondary }}</span><span>点缀 {{ store.palette.accent }}</span><span>深底 {{ store.palette.deep }}</span></div>
      </template>
      <div v-else class="palette-empty">主色 · 次色 · 第三色 · 点缀 · 光晕 · 深底 · 表面共 7 色，自动驱动播放页、唱片与悬浮歌词。</div>
    </div>
    <div class="group"><div class="set-row"><span class="set-main"><strong>主题</strong><small>原生融合会跟随 AiCode 深浅色</small></span></div><div class="theme-grid"><button v-for="theme in themes" :key="theme.value" :class="{ active: store.ui.theme === theme.value }" @click="updateUi({ theme: theme.value })"><Icon :name="theme.icon" :size="20" /><span>{{ theme.label }}</span></button></div></div>
    <div class="group"><div class="set-row"><span class="set-main"><strong>强调色</strong><small>自动模式跟随当前歌曲封面取色（更丰富的 7 色色盘）</small></span></div><div class="accent-grid"><button v-for="accent in accents" :key="accent.value" :class="{ active: store.ui.accent === accent.value }" :style="{ background: accent.color }" :aria-label="accent.label" @click="updateUi({ accent: accent.value })"><Icon v-if="store.ui.accent === accent.value" name="check" :size="17" /></button></div></div>
    <div class="group">
      <div class="set-row"><span class="set-main"><strong>显示翻译</strong><small>歌词页显示第二语言</small></span><button class="toggle" :class="{ on: store.ui.showTranslation }" aria-label="显示翻译" @click="updateUi({ showTranslation: !store.ui.showTranslation })"></button></div>
      <div class="set-row"><span class="set-main"><strong>封面氛围背景</strong><small>从封面提取多色渲染播放页与唱片氛围</small></span><button class="toggle" :class="{ on: store.ui.coverAmbient }" aria-label="封面氛围背景" @click="updateUi({ coverAmbient: !store.ui.coverAmbient })"></button></div>
      <div class="set-row"><span class="set-main"><strong>减弱动效</strong><small>关闭装饰性循环动画</small></span><button class="toggle" :class="{ on: store.ui.reduceMotion }" aria-label="减弱动效" @click="updateUi({ reduceMotion: !store.ui.reduceMotion })"></button></div>
      <label class="slider-row"><span>歌词字号</span><input type="range" min="16" max="30" :value="store.ui.lyricSize" @input="onLyricSize"><strong>{{ store.ui.lyricSize }}px</strong></label>
      <label class="slider-row"><span>歌词偏移</span><input type="range" min="-2" max="2" step="0.1" :value="store.ui.lyricOffset" @input="onOffset"><strong>{{ store.ui.lyricOffset > 0 ? '+' : '' }}{{ store.ui.lyricOffset.toFixed(1) }}s</strong></label>
    </div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import { backPage, currentTrack, store, updateUi } from '../lib/store';
import { rgb } from '../lib/theme';

const themes = [{ value: 'native' as const, label: '原生融合', icon: 'sparkles' }, { value: 'dark' as const, label: '深色', icon: 'moon' }, { value: 'light' as const, label: '浅色', icon: 'sun' }];
const accents = [{ value: 'auto' as const, label: '自动', color: 'linear-gradient(135deg,#ff6b6b,#ffd166)' }, { value: 'coral' as const, label: '珊瑚', color: '#ff6b6b' }, { value: 'mint' as const, label: '薄荷', color: '#20b486' }, { value: 'blue' as const, label: '海蓝', color: '#4f7df3' }];
const localSize = ref(store.ui.lyricSize);
const localOffset = ref(store.ui.lyricOffset);
let sizeTimer = 0;
let offsetTimer = 0;
const previewStyle = computed(() => { const color = store.palette?.primary || 'var(--accent)'; return { '--preview-accent': color, '--preview-rgb': color.startsWith('#') ? rgb(color) : '255,107,107' }; });
function onLyricSize(event: Event): void { localSize.value = Number((event.target as HTMLInputElement).value); window.clearTimeout(sizeTimer); sizeTimer = window.setTimeout(() => { void updateUi({ lyricSize: localSize.value }); }, 130); }
function onOffset(event: Event): void { localOffset.value = Number((event.target as HTMLInputElement).value); window.clearTimeout(offsetTimer); offsetTimer = window.setTimeout(() => { void updateUi({ lyricOffset: localOffset.value }); }, 130); }
onUnmounted(() => { window.clearTimeout(sizeTimer); window.clearTimeout(offsetTimer); });
</script>

<style scoped>
.appearance-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.appearance-preview { position: relative; height: 170px; margin-bottom: 18px; border-radius: 24px; overflow: hidden; display: flex; align-items: flex-end; padding: 20px; color: #fff; background: #171923; }
.appearance-preview > img { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; object-fit: cover; filter: blur(25px); transform: scale(1.15); opacity: .7; }
.appearance-preview::after { content: ''; position: absolute; top: 0; right: 0; bottom: 0; left: 0; background: linear-gradient(180deg, rgba(var(--preview-rgb),.2), rgba(10,12,18,.8)); }
.appearance-preview > div { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 5px; }
.appearance-preview span { font-size: 9px; letter-spacing: 1px; opacity: .7; }
.appearance-preview strong { font-size: 20px; }
.appearance-preview small { font-size: 11px; color: var(--preview-accent); }
.group { margin-bottom: 16px; border-radius: 18px; background: var(--surface-1); overflow: hidden; }
.set-row { width: 100%; min-height: 62px; display: flex; align-items: center; gap: 12px; padding: 11px 14px; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-1); text-align: left; }
.set-main { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.set-main strong { font-size: 14px; }
.set-main small { color: var(--text-3); font-size: 10px; }
.toggle { width: 42px; height: 24px; padding: 2px; border: 0; border-radius: 999px; background: var(--track); }
.toggle::after { content: ''; display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform .25s ease; }
.toggle.on { background: var(--accent); }
.toggle.on::after { transform: translateX(18px); }
.theme-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 0 14px 14px; }
.theme-grid button { height: 64px; border: 1px solid var(--border); border-radius: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: var(--surface-2); color: var(--text-2); font-size: 10px; }
.theme-grid button.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
.accent-grid { display: flex; gap: 14px; padding: 0 16px 16px; }
.accent-grid button { width: 36px; height: 36px; border: 3px solid var(--surface-1); border-radius: 50%; display: grid; place-items: center; color: #fff; box-shadow: 0 0 0 1px var(--border); }
.accent-grid button.active { box-shadow: 0 0 0 2px var(--accent); }
.slider-row { display: flex; align-items: center; gap: 12px; padding: 14px; border-bottom: 1px solid var(--border); color: var(--text-2); font-size: 11px; }
.slider-row:last-child { border-bottom: 0; }
.slider-row span { width: 56px; }
.slider-row input { flex: 1; accent-color: var(--accent); }
.slider-row strong { width: 44px; text-align: right; color: var(--text-1); font-size: 11px; }
.page-tail { height: 80px; }
.palette-card { margin-bottom: 16px; padding: 14px; border-radius: 18px; background: var(--surface-1); border: 1px solid var(--border); }
.palette-card__head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.palette-card__head strong { font-size: 13px; color: var(--text-1); }
.palette-card__head span { font-size: 10px; color: var(--text-3); }
.palette-swatches { display: flex; gap: 6px; }
.palette-swatch { flex: 1; height: 30px; border-radius: 9px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .14), 0 3px 8px rgba(0, 0, 0, .18); }
.palette-bar { height: 10px; margin-top: 9px; border-radius: 999px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .12); }
.palette-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.palette-tags span { padding: 2px 7px; border-radius: 6px; background: var(--surface-2); color: var(--text-3); font-size: 9px; font-family: ui-monospace, monospace; }
.palette-empty { color: var(--text-3); font-size: 10.5px; line-height: 1.6; }
</style>
