<template>
  <section class="search-page page-scroll">
    <header class="simple-head"><div><p class="eyebrow">发现音乐</p><h1>搜索</h1></div></header>
    <form class="search-box" @submit.prevent="submitSearch(keyword)">
      <Icon name="search" :size="20" />
      <input v-model="keyword" placeholder="歌曲、歌单或歌手" enterkeyhint="search">
      <button v-if="keyword" type="button" aria-label="清空" @click="keyword = ''"><Icon name="close" :size="17" /></button>
      <button v-else type="submit" aria-label="搜索"><Icon name="arrowRight" :size="19" /></button>
    </form>

    <div class="segments" role="tablist">
      <button v-for="item in types" :key="item.value" :class="{ active: store.search.type === item.value }" @click="switchSearchType(item.value)">{{ item.label }}</button>
    </div>

    <template v-if="!store.search.submitted">
      <div v-if="store.library.recentSearches.length" class="block">
        <div class="block-head"><h2>最近搜索</h2><button class="text-btn" @click="clearRecent">清空</button></div>
        <div class="chips"><span v-for="word in store.library.recentSearches" :key="word" class="chip">{{ word }}<button :aria-label="`删除 ${word}`" @click="removeRecent(word)"><Icon name="close" :size="12" /></button></span></div>
      </div>
      <div class="block">
        <div class="block-head"><h2>热搜</h2><span class="live-dot">实时</span></div>
        <div class="hot-grid"><button v-for="(word, index) in store.home.hotWords.slice(0, 12)" :key="word" @click="submitSearch(word)"><span :class="{ hot: index < 3 }">{{ index + 1 }}</span><strong>{{ word }}</strong></button></div>
      </div>
      <div class="block">
        <div class="block-head"><h2>推荐歌单</h2></div>
        <div class="mini-playlists"><button v-for="item in store.home.recommend.slice(0, 4)" :key="item.id" @click="openPlaylist(item.id)"><img :src="item.cover" :alt="item.name" loading="lazy" referrerpolicy="no-referrer"><span>{{ item.name }}</span></button></div>
      </div>
    </template>

    <template v-else>
      <div v-if="store.search.loading" class="state"><span class="spinner"></span><p>正在搜索…</p></div>
      <div v-else-if="store.search.error" class="state"><Icon name="warning" :size="30" /><p>{{ store.search.error }}</p><button class="btn btn--soft" @click="submitSearch(store.search.submitted)">重试</button></div>
      <template v-else>
        <div v-if="store.search.type === 'song'" class="results-head"><span>歌曲 · {{ store.search.songs.length }} 首</span><button class="text-btn" @click="playAll"><Icon name="play" :size="14" />播放全部</button></div>
        <TrackRow v-for="(track, index) in store.search.songs" :key="track.id" :track="track" :index="index" :active="currentTrack()?.id === track.id" :favorite="isFavorite(track.id)" @play="playQueue(store.search.songs, index, true)" @favorite="toggleFavorite" @more="openTrackMenu" />
        <button v-if="store.search.hasMore" class="load-more" :disabled="store.search.loadingMore" @click="loadMoreSearch">{{ store.search.loadingMore ? '加载中…' : '加载更多' }}</button>
        <div v-else-if="!store.search.songs.length" class="state"><Icon name="search" :size="32" /><p>没有找到相关歌曲</p></div>

        <div v-else-if="store.search.type === 'playlist'" class="playlist-results"><button v-for="item in store.search.playlists" :key="item.id" @click="openPlaylist(item.id)"><img :src="item.cover" :alt="item.name" loading="lazy" referrerpolicy="no-referrer"><span><strong>{{ item.name }}</strong><small>{{ item.creator }} · {{ item.trackCount }} 首</small></span><Icon name="chevronRight" :size="18" /></button></div>
        <div v-else class="artist-results"><button v-for="item in store.search.artists" :key="item.id" @click="openArtist(item.id)"><img :src="item.cover" :alt="item.name" loading="lazy" referrerpolicy="no-referrer"><span><strong>{{ item.name }}</strong><small>{{ item.albumSize }} 张专辑</small></span><Icon name="chevronRight" :size="18" /></button></div>
      </template>
    </template>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Icon from '../shared/Icon.vue';
import TrackRow from './TrackRow.vue';
import { currentTrack, isFavorite, loadMoreSearch, notify, openArtist, openPlaylist, openTrackMenu, playQueue, store, submitSearch, switchSearchType, toggleFavorite } from '../lib/store';

const keyword = ref('');
const types = [{ label: '歌曲', value: 'song' as const }, { label: '歌单', value: 'playlist' as const }, { label: '歌手', value: 'artist' as const }];

async function playAll(): Promise<void> { if (store.search.songs.length) await playQueue(store.search.songs, 0, true); }
async function clearRecent(): Promise<void> { await aicode.invoke('library.clearSearches'); store.library.recentSearches = []; }
async function removeRecent(word: string): Promise<void> { const result = await aicode.invoke<{ recent: string[] }>('library.removeSearch', { keyword: word }); store.library.recentSearches = result.recent; }
</script>

<style scoped>
.search-page { padding: 22px 20px 0; }
.simple-head { margin-bottom: 18px; }
.eyebrow { margin: 0 0 4px; color: var(--text-2); font-size: 13px; }
h1 { margin: 0; font-size: 28px; letter-spacing: -.8px; }
.search-box { height: 50px; display: flex; align-items: center; gap: 10px; padding: 0 8px 0 16px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface-2); color: var(--text-2); }
.search-box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.search-box input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text-1); font-size: 15px; }
.search-box input::placeholder { color: var(--text-3); }
.search-box button { width: 34px; height: 34px; border: 0; border-radius: 50%; display: grid; place-items: center; color: var(--text-1); background: var(--surface-3); }
.segments { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px; margin: 16px 0 24px; border-radius: 14px; background: var(--surface-2); }
.segments button { height: 36px; border: 0; border-radius: 10px; background: transparent; color: var(--text-2); font-size: 13px; }
.segments button.active { color: var(--text-1); background: var(--surface-0); box-shadow: var(--shadow-1); font-weight: 600; }
.block { margin-bottom: 28px; }
.block-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 13px; }
.block-head h2 { margin: 0; font-size: 18px; }
.text-btn { border: 0; background: transparent; color: var(--text-2); font-size: 11px; display: inline-flex; align-items: center; gap: 4px; }
.live-dot { color: var(--accent); font-size: 10px; }
.live-dot::before { content: ''; display: inline-block; width: 5px; height: 5px; margin-right: 5px; border-radius: 50%; background: currentColor; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: inline-flex; align-items: center; gap: 5px; padding: 7px 11px; border-radius: 999px; background: var(--surface-2); color: var(--text-2); font-size: 12px; }
.chip button { border: 0; background: transparent; color: var(--text-3); display: grid; place-items: center; padding: 0; }
.hot-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; }
.hot-grid button { min-width: 0; display: flex; align-items: center; gap: 9px; border: 0; padding: 6px 0; background: transparent; color: var(--text-1); text-align: left; }
.hot-grid button span { width: 16px; color: var(--text-3); font-size: 12px; font-weight: 700; }
.hot-grid button span.hot { color: var(--accent); }
.hot-grid button strong { font-size: 13px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mini-playlists { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; }
.mini-playlists button { min-width: 0; border: 0; padding: 0; background: transparent; color: var(--text-1); text-align: left; }
.mini-playlists img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 13px; }
.mini-playlists span { display: block; margin-top: 6px; font-size: 10px; line-height: 1.35; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.results-head { display: flex; justify-content: space-between; align-items: center; margin: 0 4px 8px; color: var(--text-3); font-size: 11px; }
.playlist-results, .artist-results { display: flex; flex-direction: column; gap: 6px; }
.playlist-results button, .artist-results button { display: flex; align-items: center; gap: 12px; padding: 8px; border: 0; border-radius: 14px; background: transparent; color: var(--text-1); text-align: left; }
.playlist-results button:active, .artist-results button:active { background: var(--surface-2); }
.playlist-results img, .artist-results img { width: 54px; height: 54px; border-radius: 12px; object-fit: cover; }
.playlist-results span, .artist-results span { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.playlist-results strong, .artist-results strong { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.playlist-results small, .artist-results small { color: var(--text-3); font-size: 11px; }
.state { min-height: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--text-2); font-size: 13px; }
.spinner { width: 26px; height: 26px; border: 2px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin .8s linear infinite; }
.load-more { display: block; margin: 18px auto; padding: 9px 22px; border: 0; border-radius: 999px; background: var(--surface-2); color: var(--text-2); font-size: 12px; }
.page-tail { height: 160px; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
