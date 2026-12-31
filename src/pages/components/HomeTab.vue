<template>
  <section class="home page-scroll">
    <header class="home__head">
      <div>
        <p class="eyebrow">{{ greeting }}，</p>
        <h1>听点喜欢的。</h1>
      </div>
      <button class="round-btn" aria-label="搜索" @click="setTab('search')"><Icon name="search" :size="21" /></button>
    </header>

    <button v-if="resume" class="resume-card" @click="onResume">
      <div class="resume-card__cover"><img v-if="resume.cover" :src="resume.cover" alt="" referrerpolicy="no-referrer"><Icon v-else name="disc" :size="28" /></div>
      <div class="resume-card__meta">
        <span>继续上次聆听</span>
        <strong>{{ resume.name }}</strong>
        <small>{{ resume.artist }}</small>
      </div>
      <span class="resume-card__play"><Icon :name="isCurrent && store.player.playing ? 'pause' : 'play'" :size="24" /></span>
    </button>

    <div class="quick-grid">
      <button class="quick-item" @click="daily"><span class="quick-item__icon coral"><Icon name="sun" :size="23" /></span><strong>每日推荐</strong><small>懂你的今天</small></button>
      <button class="quick-item" @click="setTab('search'); submitSearch('排行榜')"><span class="quick-item__icon mint"><Icon name="sparkles" :size="23" /></span><strong>排行榜</strong><small>热门风向</small></button>
      <button class="quick-item" @click="shuffle"><span class="quick-item__icon blue"><Icon name="shuffle" :size="23" /></span><strong>随心听</strong><small>发现惊喜</small></button>
      <button class="quick-item" @click="setTab('library')"><span class="quick-item__icon amber"><Icon name="heart" :size="23" /></span><strong>我喜欢</strong><small>{{ store.library.favorites.length }} 首</small></button>
    </div>

    <div class="section-head">
      <div><h2>为你推荐</h2><p>根据热度与口味挑选</p></div>
      <button class="text-btn" @click="loadHome"><Icon name="refresh" :size="15" />换一批</button>
    </div>
    <div v-if="store.home.loading && !store.home.loaded" class="card-skeleton"><i v-for="n in 3" :key="n"></i></div>
    <div v-else class="cover-row">
      <button v-for="item in store.home.recommend" :key="item.id" class="cover-card" @click="openPlaylist(item.id)">
        <span class="cover-card__image"><img :src="item.cover" :alt="item.name" loading="lazy" referrerpolicy="no-referrer"><span class="cover-card__play"><Icon name="play" :size="18" /></span></span>
        <strong>{{ item.name }}</strong>
        <small>{{ item.creator }} · {{ fmtCount(item.playCount || 0) }} 次播放</small>
      </button>
    </div>

    <div class="section-head">
      <div><h2>排行榜</h2><p>大家都在听</p></div>
    </div>
    <div class="rank-list">
      <button v-for="(item, index) in store.home.topLists.slice(0, 6)" :key="item.id" class="rank-row" @click="openPlaylist(item.id)">
        <span class="rank-row__no" :class="{ top: index < 3 }">{{ String(index + 1).padStart(2, '0') }}</span>
        <img :src="item.cover" :alt="item.name" loading="lazy" referrerpolicy="no-referrer">
        <span class="rank-row__meta"><strong>{{ item.name }}</strong><small>{{ item.description || '网易云音乐官方榜' }}</small></span>
        <Icon name="chevronRight" :size="18" />
      </button>
    </div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../shared/Icon.vue';
import { currentTrack, loadHome, notify, openPage, openPlaylist, playQueue, setTab, store, submitSearch, togglePlay } from '../lib/store';
import { fmtCount } from '../lib/format';
import type { Track } from '../lib/types';

const resume = computed<Track | null>(() => currentTrack() ?? store.library.history[0]?.track ?? null);
const isCurrent = computed(() => Boolean(resume.value && currentTrack()?.id === resume.value?.id));
const greeting = computed(() => { const h = new Date().getHours(); return h < 6 ? '夜深了' : h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好'; });

async function onResume(): Promise<void> {
  if (!resume.value) return;
  if (isCurrent.value) await togglePlay();
  else await playQueue([resume.value], 0, true);
}

async function daily(): Promise<void> {
  if (!store.account.loggedIn) { openPage('login'); return; }
  try {
    const result = await aicode.invoke<{ tracks: Track[] }>('account.daily');
    await playQueue(result.tracks, 0, true);
  } catch (error) { notify((error as Error).message, 'warn'); }
}

async function shuffle(): Promise<void> {
  const list = store.library.favorites.length ? store.library.favorites : store.library.history.map((item) => item.track);
  if (!list.length) { notify('先收藏或播放几首歌，再来随心听', 'info'); return; }
  await playQueue([...list].sort(() => Math.random() - 0.5), 0, true);
}
</script>

<style scoped>
.home { padding: 22px 20px 0; }
.home__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 22px; }
.eyebrow { margin: 0 0 4px; color: var(--text-2); font-size: 13px; }
h1 { margin: 0; font-size: 28px; letter-spacing: -.8px; }
.round-btn { width: 42px; height: 42px; border: 0; border-radius: 50%; display: grid; place-items: center; color: var(--text-1); background: var(--surface-2); }
.resume-card { width: 100%; display: flex; align-items: center; gap: 14px; padding: 14px; border: 1px solid var(--border); border-radius: 22px; background: linear-gradient(135deg, var(--accent-soft), var(--surface-2)); color: var(--text-1); text-align: left; box-shadow: var(--shadow-1); }
.resume-card__cover { width: 66px; height: 66px; border-radius: 16px; overflow: hidden; flex: none; display: grid; place-items: center; background: var(--surface-3); }
.resume-card__cover img { width: 100%; height: 100%; object-fit: cover; }
.resume-card__meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.resume-card__meta span { color: var(--accent); font-size: 10px; font-weight: 700; letter-spacing: .8px; }
.resume-card__meta strong { font-size: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.resume-card__meta small { color: var(--text-2); font-size: 12px; }
.resume-card__play { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; color: var(--on-accent); background: var(--accent); }
.quick-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 20px 0 30px; }
.quick-item { border: 0; background: transparent; color: var(--text-1); display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 0; }
.quick-item__icon { width: 50px; height: 50px; border-radius: 17px; display: grid; place-items: center; margin-bottom: 2px; }
.quick-item__icon.coral { color: #e95b4f; background: rgba(233,91,79,.12); }
.quick-item__icon.mint { color: #159b78; background: rgba(21,155,120,.12); }
.quick-item__icon.blue { color: #4779d8; background: rgba(71,121,216,.12); }
.quick-item__icon.amber { color: #bd7b16; background: rgba(189,123,22,.12); }
.quick-item strong { font-size: 12px; font-weight: 600; }
.quick-item small { color: var(--text-3); font-size: 9px; }
.section-head { display: flex; align-items: flex-end; justify-content: space-between; margin: 0 0 14px; }
.section-head h2 { margin: 0; font-size: 20px; letter-spacing: -.3px; }
.section-head p { margin: 4px 0 0; color: var(--text-3); font-size: 11px; }
.text-btn { border: 0; background: transparent; color: var(--text-2); display: flex; align-items: center; gap: 4px; font-size: 11px; }
.cover-row { display: grid; grid-auto-flow: column; grid-auto-columns: 136px; gap: 12px; overflow-x: auto; margin: 0 -20px; padding: 0 20px 6px; scrollbar-width: none; }
.cover-card { border: 0; padding: 0; background: transparent; color: var(--text-1); text-align: left; min-width: 0; }
.cover-card__image { position: relative; display: block; width: 136px; height: 136px; border-radius: 18px; overflow: hidden; background: var(--surface-3); box-shadow: var(--shadow-1); }
.cover-card__image img { width: 100%; height: 100%; object-fit: cover; transition: transform .35s ease; }
.cover-card:active .cover-card__image img { transform: scale(1.06); }
.cover-card__play { position: absolute; right: 9px; bottom: 9px; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: #0b1020; background: rgba(255,255,255,.9); opacity: 0; transform: translateY(5px); transition: .2s ease; }
.cover-card:active .cover-card__play { opacity: 1; transform: none; }
.cover-card strong { display: block; margin-top: 9px; font-size: 13px; line-height: 1.35; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.cover-card small { display: block; margin-top: 4px; color: var(--text-3); font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rank-list { display: flex; flex-direction: column; gap: 4px; }
.rank-row { display: flex; align-items: center; gap: 12px; width: 100%; padding: 9px 4px; border: 0; border-radius: 14px; background: transparent; color: var(--text-1); text-align: left; }
.rank-row:active { background: var(--surface-2); }
.rank-row__no { width: 24px; color: var(--text-3); font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
.rank-row__no.top { color: var(--accent); }
.rank-row img { width: 46px; height: 46px; border-radius: 11px; object-fit: cover; }
.rank-row__meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.rank-row__meta strong { font-size: 14px; }
.rank-row__meta small { color: var(--text-3); font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rank-row > svg { color: var(--text-3); }
.card-skeleton { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.card-skeleton i { height: 160px; border-radius: 18px; background: var(--surface-2); animation: pulse 1.4s ease-in-out infinite; }
.page-tail { height: 160px; }
@keyframes pulse { 50% { opacity: .5; } }
</style>
