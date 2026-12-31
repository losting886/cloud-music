<template>
  <section class="lyrics-page" :style="pageStyle">
    <div class="lyrics-bg" aria-hidden="true"><img v-if="track?.cover" :src="track.cover" alt="" referrerpolicy="no-referrer"><span></span></div>
    <header class="lyrics-head">
      <button class="round-btn glass" aria-label="返回封面" @click="backPage"><Icon name="back" :size="21" /></button>
      <div><strong>{{ track?.name }}</strong><span>{{ track?.artist }}</span></div>
      <button class="round-btn glass" aria-label="更多" @click="openTrackMenu(track)"><Icon name="more" :size="21" /></button>
    </header>

    <div v-if="loading" class="lyrics-state"><span class="spinner"></span><p>正在加载歌词…</p></div>
    <div v-else-if="!lines.length" class="lyrics-state"><Icon name="lyric" :size="34" /><strong>这首歌暂无歌词</strong><p>闭上眼睛，也很好听。</p></div>
    <div v-else ref="viewport" class="lyrics-viewport" @click="onViewportClick">
      <div class="lyrics-spacer"></div>
      <button v-for="(line, index) in lines" :key="`${line.time}-${index}`" class="lyric-line" :class="{ active: index === activeIndex, near: Math.abs(index - activeIndex) === 1 }" :style="{ '--distance': Math.abs(index - activeIndex) }" @click.stop="seek(line.time + store.ui.lyricOffset)">
        <span class="lyric-line__text">{{ line.text }}</span>
        <span v-if="store.ui.showTranslation && line.translation" class="lyric-line__trans">{{ line.translation }}</span>
      </button>
      <div class="lyrics-spacer"></div>
    </div>

    <footer class="lyrics-footer">
      <DualSpectrum class="lyrics-track" :sampler="sampler" :playing="store.player.playing" :height="28" :show-labels="false" />
      <div class="lyrics-progress"><span>{{ fmtTime(store.player.position) }}</span><div class="line"><i :style="{ width: progress + '%' }"></i></div><span>{{ fmtTime(store.player.duration) }}</span></div>
      <div class="lyrics-controls">
        <button class="round-btn glass" aria-label="上一首" @click="prev"><Icon name="prev" :size="24" /></button>
        <button class="play-btn" :aria-label="store.player.playing ? '暂停' : '播放'" @click="togglePlay"><Icon :name="store.player.playing ? 'pause' : 'play'" :size="29" /></button>
        <button class="round-btn glass" aria-label="下一首" @click="next"><Icon name="next" :size="24" /></button>
      </div>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import DualSpectrum from '../shared/DualSpectrum.vue';
import { activeLyricIndex, parseLyric } from '../shared/lyric';
import { backPage, currentTrack, getSpectrumSampler, next, openTrackMenu, prev, progress, seek, store, togglePlay } from '../lib/store';
import { rgb } from '../lib/theme';
import { fmtTime } from '../lib/format';
import type { LyricLine, Track } from '../lib/types';

const lines = ref<LyricLine[]>([]);
const loading = ref(true);
const viewport = ref<HTMLElement | null>(null);
const track = computed(() => currentTrack());
const activeIndex = computed(() => activeLyricIndex(lines.value, store.player.position));
const sampler = (): { values: number[]; live: boolean } | null => getSpectrumSampler()?.() ?? null;
let userScrollUntil = 0;

const pageStyle = computed<Record<string, string>>(() => {
  const primary = store.palette?.primary || 'var(--accent)';
  const secondary = store.palette?.secondary || 'var(--accent-2)';
  return { '--ly-accent': primary, '--ly-accent-2': secondary, '--ly-accent-rgb': primary.startsWith('#') ? rgb(primary) : '255,107,107', '--ly-accent2-rgb': secondary.startsWith('#') ? rgb(secondary) : '255,209,102', '--lyric-size': `${store.ui.lyricSize}px` };
});

async function load(): Promise<void> {
  const current = track.value;
  if (!current) { lines.value = []; loading.value = false; return; }
  loading.value = true;
  try {
    const result = await aicode.invoke<{ lyric: string; translation: string }>('song.lyric', { id: current.id });
    lines.value = parseLyric(result.lyric, result.translation).slice(0, 500);
  } catch {
    lines.value = [];
  } finally {
    loading.value = false;
  }
}

async function centerActive(force = false): Promise<void> {
  await nextTick();
  const root = viewport.value;
  if (!root) return;
  if (!force && Date.now() < userScrollUntil) return;
  const active = root.querySelector<HTMLElement>('.lyric-line.active');
  if (!active) return;
  const top = active.offsetTop - root.clientHeight / 2 + active.clientHeight / 2;
  root.scrollTo({ top: Math.max(0, top), behavior: store.ui.reduceMotion ? 'auto' : 'smooth' });
}

function onViewportClick(): void { /* 点击空白处不触发操作，保留沉浸感 */ }

watch(activeIndex, () => { void centerActive(); });
watch(() => track.value?.id, () => { void load(); }, { immediate: true });
onMounted(() => { void centerActive(); });

let wheelTimer = 0;
function onWheel(): void { userScrollUntil = Date.now() + 1400; window.clearTimeout(wheelTimer); wheelTimer = window.setTimeout(() => { userScrollUntil = 0; void centerActive(true); }, 1900); }
function onTouchMove(): void { userScrollUntil = Date.now() + 2200; window.clearTimeout(wheelTimer); wheelTimer = window.setTimeout(() => { userScrollUntil = 0; void centerActive(true); }, 2600); }
onMounted(() => {
  const el = viewport.value;
  el?.addEventListener('wheel', onWheel, { passive: true });
  el?.addEventListener('touchmove', onTouchMove, { passive: true });
});
onUnmounted(() => {
  const el = viewport.value;
  el?.removeEventListener('wheel', onWheel);
  el?.removeEventListener('touchmove', onTouchMove);
  window.clearTimeout(wheelTimer);
});
</script>

<style scoped>
.lyrics-page { --text-1: #ffffff; --text-2: rgba(255,255,255,.74); --text-3: rgba(255,255,255,.52); --surface-2: rgba(255,255,255,.1); --surface-3: rgba(255,255,255,.08); --border: rgba(255,255,255,.12); --track: rgba(255,255,255,.18); --ly-accent: var(--accent); --ly-accent-2: var(--accent-2); position: absolute; top: 0; right: 0; bottom: 0; left: 0; z-index: 45; overflow: hidden; background: var(--bg); color: var(--text-1); }
.lyrics-bg { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow: hidden; opacity: .5; }
.lyrics-bg img { width: 100%; height: 100%; object-fit: cover; filter: blur(65px) saturate(1.3); transform: scale(1.25); }
.lyrics-bg span { position: absolute; top: 0; right: 0; bottom: 0; left: 0; background: linear-gradient(180deg, rgba(var(--ly-accent-rgb), .28), rgba(10,12,18,.18) 36%, var(--bg) 82%), radial-gradient(circle at 80% 20%, rgba(var(--ly-accent2-rgb), .24), transparent 55%); }
.lyrics-head { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; padding: calc(12px + env(safe-area-inset-top, 0px)) 18px 10px; }
.lyrics-head > div { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
.lyrics-head strong { max-width: 220px; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lyrics-head span { color: var(--text-2); font-size: 10px; }
.round-btn { width: 42px; height: 42px; border: 0; border-radius: 50%; display: grid; place-items: center; color: var(--text-1); }
.round-btn.glass { background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.1); }
.lyrics-viewport { position: absolute; top: 76px; bottom: 150px; left: 0; right: 0; overflow-y: auto; padding: 0 30px; scrollbar-width: none; mask-image: linear-gradient(180deg, transparent, #000 12%, #000 88%, transparent); }
.lyrics-spacer { height: 42%; }
.lyric-line { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 7px; padding: 12px 0; border: 0; background: transparent; color: var(--text-2); text-align: left; opacity: calc(.62 - var(--distance) * .1); transform: scale(calc(1 - var(--distance) * .025)); transition: opacity .3s ease, transform .3s ease, color .3s ease; }
.lyric-line__text { font-size: var(--lyric-size); line-height: 1.45; font-weight: 600; letter-spacing: -.2px; }
.lyric-line__trans { font-size: calc(var(--lyric-size) * .62); line-height: 1.45; color: var(--text-2); }
.lyric-line.active { color: var(--ly-accent); opacity: 1; transform: scale(1.02); }
.lyric-line.active .lyric-line__text { text-shadow: 0 0 28px rgba(var(--ly-accent-rgb), .35); }
.lyric-line.active .lyric-line__trans { color: var(--text-1); opacity: .78; }
.lyric-line.near { opacity: .72; }
.lyrics-state { position: absolute; top: 90px; right: 30px; bottom: 170px; left: 30px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--text-2); }
.lyrics-state strong { color: var(--text-1); font-size: 16px; }
.lyrics-state p { margin: 0; font-size: 12px; }
.spinner { width: 26px; height: 26px; border: 2px solid var(--border); border-top-color: var(--ly-accent); border-radius: 50%; animation: spin .8s linear infinite; }
.lyrics-footer { position: absolute; left: 24px; right: 24px; bottom: calc(16px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px))); z-index: 2; }
.lyrics-track { max-width: 380px; margin: 0 auto 6px; opacity: .95; }
.lyrics-progress { display: flex; align-items: center; gap: 10px; color: var(--text-3); font-size: 9px; font-variant-numeric: tabular-nums; }
.lyrics-progress .line { flex: 1; height: 3px; border-radius: 999px; background: var(--track); overflow: hidden; }
.lyrics-progress .line i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--ly-accent), var(--ly-accent-2)); }
.lyrics-controls { display: flex; align-items: center; justify-content: center; gap: 34px; margin-top: 14px; }
.play-btn { width: 60px; height: 60px; border: 0; border-radius: 50%; display: grid; place-items: center; color: var(--on-accent); background: linear-gradient(140deg, var(--ly-accent), var(--ly-accent-2)); box-shadow: 0 10px 24px rgba(var(--ly-accent-rgb), .3); }
.play-btn:active { transform: scale(.9); }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-height: 680px) { .lyrics-viewport { bottom: 128px; } .lyrics-footer { bottom: 12px; } .lyrics-controls { margin-top: 8px; } .play-btn { width: 52px; height: 52px; } }
</style>
