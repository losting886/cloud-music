<template>
  <section class="desktop-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>桌面歌词</span><button class="round-btn" aria-label="关闭" @click="backPage"><Icon name="close" :size="20" /></button></header>
    <div class="status-card" :class="{ on: store.overlay.effective === 'overlay', warn: store.overlay.lastError }">
      <div class="status-card__icon"><Icon :name="store.overlay.effective === 'overlay' ? 'overlay' : 'lock'" :size="28" /></div>
      <div class="status-card__copy"><strong>{{ store.overlay.effective === 'overlay' ? '桌面歌词已开启' : '让歌词浮在其他应用上方' }}</strong><p>{{ store.overlay.lastError || '需要插件浮层授权与系统「显示在其他应用上层」权限。' }}</p></div>
      <button class="status-card__btn" @click="toggle">{{ store.overlay.effective === 'overlay' ? '关闭' : store.overlay.lastError ? '重新检测' : '开启' }}</button>
    </div>

    <div class="preview" :class="['preview--' + store.overlay.style, { dot: store.overlay.size === 'dot' }]">
      <div class="preview__drag"><i></i><i></i><i></i></div>
      <template v-if="store.overlay.size === 'compact'">
        <img v-if="store.overlay.showCover && currentTrack()?.cover" :src="currentTrack()?.cover" alt="" referrerpolicy="no-referrer">
        <div class="preview__lyric"><strong>{{ previewLine }}</strong><span v-if="store.overlay.showTranslation">{{ currentTrack()?.artist }}</span></div>
        <DualSpectrum class="preview-track" :sampler="sampler" :playing="store.player.playing" :height="20" compact :show-labels="false" />
        <button @click="togglePlay"><Icon :name="store.player.playing ? 'pause' : 'play'" :size="18" /></button>
      </template>
      <template v-else><Icon name="lyric" :size="22" /></template>
    </div>

    <div class="group">
      <div class="set-row"><span class="set-main"><strong>显示形态</strong><small>歌词点更省空间， 歌词条信息更完整</small></span><div class="inline-seg"><button :class="{ active: store.overlay.size === 'compact' }" @click="updateOverlay({ size: 'compact' })">歌词条</button><button :class="{ active: store.overlay.size === 'dot' }" @click="updateOverlay({ size: 'dot' })">歌词点</button></div></div>
      <div class="set-row"><span class="set-main"><strong>视觉风格</strong><small>只影响桌面歌词，不改变主界面</small></span></div>
      <div class="style-grid"><button v-for="style in styles" :key="style.id" :class="['style-card', 'style-card--' + style.id, { active: store.overlay.style === style.id }]" @click="updateOverlay({ style: style.id })"><span>Aa</span><small>{{ style.label }}</small></button></div>
      <div class="set-row"><span class="set-main"><strong>锁定位置</strong><small>开启后仅保留歌词点触摸操作</small></span><button class="toggle" :class="{ on: store.overlay.locked }" aria-label="锁定位置" @click="updateOverlay({ locked: !store.overlay.locked })"></button></div>
    </div>

    <div class="group">
      <div class="set-row"><span class="set-main"><strong>显示翻译</strong><small>有翻译时显示第二行</small></span><button class="toggle" :class="{ on: store.overlay.showTranslation }" aria-label="显示翻译" @click="updateOverlay({ showTranslation: !store.overlay.showTranslation })"></button></div>
      <div class="set-row"><span class="set-main"><strong>实时音轨</strong><small>左人声 · 右节奏双轨音轨</small></span><button class="toggle" :class="{ on: store.overlay.showSpectrum }" aria-label="实时音轨" @click="updateOverlay({ showSpectrum: !store.overlay.showSpectrum })"></button></div>
      <div class="set-row"><span class="set-main"><strong>歌曲封面</strong><small>在歌词条左侧显示封面</small></span><button class="toggle" :class="{ on: store.overlay.showCover }" aria-label="歌曲封面" @click="updateOverlay({ showCover: !store.overlay.showCover })"></button></div>
      <div class="set-row"><span class="set-main"><strong>播放进度</strong><small>底部显示细进度线</small></span><button class="toggle" :class="{ on: store.overlay.showProgress }" aria-label="播放进度" @click="updateOverlay({ showProgress: !store.overlay.showProgress })"></button></div>
      <label class="slider-row"><span>歌词大小</span><input type="range" min="13" max="22" :value="store.overlay.lyricSize" @input="onLyricSize"><strong>{{ store.overlay.lyricSize }}</strong></label>
      <label class="slider-row"><span>不透明度</span><input type="range" min="55" max="100" :value="Math.round(store.overlay.opacity * 100)" @input="onOpacity"><strong>{{ Math.round(store.overlay.opacity * 100) }}%</strong></label>
    </div>
    <p class="footnote">拖动顶部圆点区域可移动位置，靠近边缘会自动吸附；主面板退到后台时会由悬浮窗自动接管播放，保持声音不断。</p>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted } from 'vue';
import Icon from '../shared/Icon.vue';
import DualSpectrum from '../shared/DualSpectrum.vue';
import { backPage, closeDesktopLyric, currentTrack, getSpectrumSampler, openDesktopLyric, store, togglePlay, updateOverlay } from '../lib/store';

const styles = [{ id: 'glass' as const, label: '流光玻璃' }, { id: 'ink' as const, label: '墨色歌词' }, { id: 'minimal' as const, label: '极简纯文字' }];
const previewLine = computed(() => currentTrack()?.name || '让歌词随音乐浮现');
const sampler = (): { values: number[]; live: boolean } | null => getSpectrumSampler()?.() ?? null;
let sizeTimer = 0;
let opacityTimer = 0;
async function toggle(): Promise<void> { if (store.overlay.effective === 'overlay') await closeDesktopLyric(); else await openDesktopLyric(); }
function onLyricSize(event: Event): void { const value = Number((event.target as HTMLInputElement).value); window.clearTimeout(sizeTimer); sizeTimer = window.setTimeout(() => { void updateOverlay({ lyricSize: value }); }, 140); }
function onOpacity(event: Event): void { const value = Number((event.target as HTMLInputElement).value) / 100; window.clearTimeout(opacityTimer); opacityTimer = window.setTimeout(() => { void updateOverlay({ opacity: value }); }, 140); }
onUnmounted(() => { window.clearTimeout(sizeTimer); window.clearTimeout(opacityTimer); });
</script>

<style scoped>
.desktop-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.status-card { display: flex; align-items: center; gap: 12px; padding: 16px; border-radius: 20px; background: var(--surface-2); border: 1px solid var(--border); }
.status-card.on { border-color: rgba(36,180,126,.35); background: rgba(36,180,126,.08); }
.status-card.warn { border-color: rgba(229,72,77,.25); }
.status-card__icon { width: 48px; height: 48px; border-radius: 16px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
.status-card__copy { flex: 1; min-width: 0; }
.status-card__copy strong { font-size: 14px; }
.status-card__copy p { margin: 5px 0 0; color: var(--text-2); font-size: 10px; line-height: 1.45; }
.status-card__btn { height: 34px; padding: 0 13px; border: 0; border-radius: 999px; background: var(--accent); color: var(--on-accent); font-size: 11px; }
.preview { position: relative; display: flex; align-items: center; gap: 10px; height: 84px; margin: 18px 0; padding: 20px 14px 12px; border-radius: 22px; background: rgba(18,20,28,.88); color: #fff; overflow: hidden; box-shadow: var(--shadow-2); }
.preview--ink { background: #f4f1ea; color: #171717; }
.preview--minimal { background: transparent; color: var(--text-1); box-shadow: none; }
.preview.dot { width: 56px; height: 56px; margin: 22px auto; padding: 0; border-radius: 50%; display: grid; place-items: center; background: var(--accent); color: var(--on-accent); }
.preview__drag { position: absolute; top: 6px; left: 50%; transform: translateX(-50%); display: flex; gap: 3px; }
.preview__drag i { width: 3px; height: 3px; border-radius: 50%; background: currentColor; opacity: .35; }
.preview img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }
.preview__lyric { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.preview__lyric strong { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.preview__lyric span { font-size: 9px; opacity: .55; }
.preview .preview-track { width: 48px !important; flex: 0 0 48px !important; }
.preview > button { width: 32px; height: 32px; border: 0; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.12); color: inherit; }
.group { margin-bottom: 16px; border-radius: 18px; background: var(--surface-1); overflow: hidden; }
.set-row { width: 100%; min-height: 62px; display: flex; align-items: center; gap: 12px; padding: 11px 14px; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-1); text-align: left; }
.set-row:last-child { border-bottom: 0; }
.set-main { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.set-main strong { font-size: 14px; }
.set-main small { color: var(--text-3); font-size: 10px; }
.toggle { width: 42px; height: 24px; padding: 2px; border: 0; border-radius: 999px; background: var(--track); flex: none; }
.toggle::after { content: ''; display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.2); transition: transform .25s ease; }
.toggle.on { background: var(--accent); }
.toggle.on::after { transform: translateX(18px); }
.inline-seg { display: flex; padding: 3px; border-radius: 10px; background: var(--surface-2); }
.inline-seg button { height: 28px; padding: 0 9px; border: 0; border-radius: 8px; background: transparent; color: var(--text-2); font-size: 10px; }
.inline-seg button.active { background: var(--surface-0); color: var(--text-1); }
.style-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; padding: 0 14px 14px; }
.style-card { height: 74px; border: 2px solid transparent; border-radius: 15px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; color: #fff; background: rgba(18,20,28,.88); }
.style-card--ink { background: #f4f1ea; color: #171717; }
.style-card--minimal { background: var(--surface-2); color: var(--text-1); }
.style-card.active { border-color: var(--accent); }
.style-card span { font-size: 22px; font-weight: 700; }
.style-card small { font-size: 9px; }
.slider-row { display: flex; align-items: center; gap: 12px; padding: 14px; border-bottom: 1px solid var(--border); color: var(--text-2); font-size: 11px; }
.slider-row:last-child { border-bottom: 0; }
.slider-row span { width: 56px; }
.slider-row input { flex: 1; accent-color: var(--accent); }
.slider-row strong { width: 34px; text-align: right; color: var(--text-1); font-size: 11px; }
.footnote { margin: 18px 20px; text-align: center; color: var(--text-3); font-size: 10px; line-height: 1.6; }
.page-tail { height: 60px; }
</style>
