<template>
  <section class="local-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>自建歌单</span><button class="round-btn" aria-label="编辑歌单" @click="openPage('playlistEdit', { id: route.id, title: '编辑歌单' })"><Icon name="edit" :size="19" /></button></header>
    <div class="local-hero"><span class="local-hero__cover"><Icon name="folder" :size="46" /></span><div><h1>{{ playlist?.name }}</h1><p>{{ playlist?.tracks.length }} 首歌曲 · 保存在本机</p></div></div>
    <div class="local-actions"><button class="btn btn--primary" :disabled="!playlist?.tracks.length" @click="playAll"><Icon name="play" :size="18" />播放全部</button><button class="btn btn--soft" :disabled="!playlist?.tracks.length" @click="shuffle"><Icon name="shuffle" :size="18" />随机听</button></div>
    <TrackRow v-for="(track, index) in playlist?.tracks || []" :key="track.id" :track="track" :index="index" :active="currentTrack()?.id === track.id" :favorite="isFavorite(track.id)" @play="playQueue(playlist!.tracks, index, true)" @favorite="toggleFavorite" @more="openTrackMenu" />
    <div v-if="!playlist?.tracks.length" class="state"><Icon name="folder" :size="30" /><p>歌单还是空的，去添加几首歌吧</p></div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../shared/Icon.vue';
import TrackRow from '../components/TrackRow.vue';
import { backPage, currentTrack, isFavorite, openPage, openTrackMenu, playQueue, store, toggleFavorite } from '../lib/store';
import type { PageRoute } from '../lib/types';

const props = defineProps<{ route: PageRoute }>();
const playlist = computed(() => store.library.playlists.find((item) => item.id === props.route.id));
async function playAll(): Promise<void> { if (playlist.value) await playQueue(playlist.value.tracks, 0, true); }
async function shuffle(): Promise<void> { if (playlist.value) await playQueue([...playlist.value.tracks].sort(() => Math.random() - .5), 0, true); }
</script>

<style scoped>
.local-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.local-hero { display: flex; align-items: center; gap: 18px; padding: 18px 0; }
.local-hero__cover { width: 96px; height: 96px; border-radius: 24px; display: grid; place-items: center; color: var(--accent); background: linear-gradient(145deg, var(--accent-soft), var(--surface-2)); }
.local-hero h1 { margin: 0 0 8px; font-size: 23px; }
.local-hero p { margin: 0; color: var(--text-3); font-size: 11px; }
.local-actions { display: flex; gap: 10px; margin-bottom: 14px; }
.btn { height: 42px; padding: 0 18px; border: 0; border-radius: 999px; display: inline-flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; }
.btn--primary { color: var(--on-accent); background: var(--accent); }
.btn--soft { color: var(--text-1); background: var(--surface-2); }
.state { min-height: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-2); font-size: 12px; }
.page-tail { height: 80px; }
</style>
