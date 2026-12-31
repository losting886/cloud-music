<template>
  <section class="library-page page-scroll">
    <header class="simple-head"><div><p class="eyebrow">你的音乐</p><h1>音乐库</h1></div><button class="round-btn" aria-label="新建歌单" @click="openPage('playlistEdit')"><Icon name="add" :size="22" /></button></header>
    <div class="segments library-segments"><button v-for="item in tabs" :key="item.value" :class="{ active: segment === item.value }" @click="segment = item.value">{{ item.label }}</button></div>

    <template v-if="segment === 'favorites'">
      <div class="list-head"><span>{{ store.library.favorites.length }} 首喜欢的音乐</span><button v-if="store.library.favorites.length" class="text-btn" @click="playFavorites"><Icon name="play" :size="14" />播放全部</button></div>
      <TrackRow v-for="(track, index) in store.library.favorites" :key="track.id" :track="track" :index="index" :active="currentTrack()?.id === track.id" favorite @play="playQueue(store.library.favorites, index, true)" @favorite="toggleFavorite" @more="openTrackMenu" />
      <Empty v-if="!store.library.favorites.length" icon="heart" title="还没有喜欢的音乐" text="点击歌曲旁的心形，把喜欢的歌收在这里。" @action="setTab('home')" action-label="去发现" />
    </template>

    <template v-else-if="segment === 'playlists'">
      <div class="list-head"><span>自建与收藏歌单</span><button class="text-btn" @click="openPage('playlistEdit')"><Icon name="add" :size="14" />新建</button></div>
      <div class="local-grid"><button v-for="item in store.library.playlists" :key="item.id" class="local-card" @click="openLocal(item.id)"><span class="local-card__cover"><Icon name="folder" :size="30" /><small>{{ item.tracks.length }}</small></span><strong>{{ item.name }}</strong><small>自建歌单</small></button></div>
      <div class="saved-list"><button v-for="item in store.library.savedPlaylists" :key="`p-${item.id}`" @click="openPlaylist(item.id)"><img :src="item.cover" :alt="item.name" loading="lazy" referrerpolicy="no-referrer"><span><strong>{{ item.name }}</strong><small>{{ item.creator }} · {{ item.trackCount }} 首</small></span><Icon name="chevronRight" :size="18" /></button></div>
      <Empty v-if="!store.library.playlists.length && !store.library.savedPlaylists.length" icon="folder" title="创建第一张歌单" text="按场景、心情或歌手整理你的音乐。" @action="openPage('playlistEdit')" action-label="新建歌单" />
    </template>

    <template v-else-if="segment === 'history'">
      <div class="list-head"><span>最近播放</span><button v-if="store.library.history.length" class="text-btn" @click="clearHistory"><Icon name="trash" :size="14" />清空</button></div>
      <TrackRow v-for="(item, index) in store.library.history" :key="`${item.track.id}-${item.playedAt}`" :track="item.track" :index="index" :active="currentTrack()?.id === item.track.id" :favorite="isFavorite(item.track.id)" @play="playQueue(store.library.history.map((h) => h.track), index, true)" @favorite="toggleFavorite" @more="openTrackMenu" />
      <Empty v-if="!store.library.history.length" icon="history" title="播放记录会出现在这里" text="继续聆听，随时回到上次的旋律。" />
    </template>

    <template v-else>
      <div class="list-head"><span>已下载 {{ store.downloads.length }} 首</span><button class="text-btn" @click="openPage('storage')"><Icon name="settings" :size="14" />管理</button></div>
      <TrackRow v-for="(item, index) in downloadableTracks" :key="item.id" :track="item" :index="index" :active="currentTrack()?.id === item.id" @play="playQueue(downloadableTracks, index, true)" @favorite="toggleFavorite" @more="openTrackMenu" />
      <Empty v-if="!store.downloads.length" icon="download" title="还没有下载音乐" text="免费歌曲可以下载后离线播放。" />
    </template>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import TrackRow from './TrackRow.vue';
import Empty from './Empty.vue';
import { currentTrack, isFavorite, notify, openPage, openPlaylist, openTrackMenu, playQueue, setTab, store, toggleFavorite } from '../lib/store';
import type { Track } from '../lib/types';

const segment = ref(store.librarySegment);
watch(() => store.librarySegment, (value) => { segment.value = value; });
watch(segment, (value) => { store.librarySegment = value; });
const tabs = [{ label: '喜欢', value: 'favorites' }, { label: '歌单', value: 'playlists' }, { label: '历史', value: 'history' }, { label: '下载', value: 'downloads' }];
const downloadableTracks = computed<Track[]>(() => store.downloads.filter((item) => item.status === 'done').map((item) => ({ id: item.id, name: item.name, artist: item.artist, album: '', duration: 0, cover: '', fee: 0, artistIds: [], albumId: 0 })));

async function playFavorites(): Promise<void> { await playQueue(store.library.favorites, 0, true); }
function openLocal(id: string): void { openPage('localPlaylist', { id: id as unknown as number, title: '自建歌单' }); }
async function clearHistory(): Promise<void> { await aicode.invoke('library.clearHistory'); store.library.history = []; notify('播放历史已清空', 'ok'); }
</script>

<style scoped>
.library-page { padding: 22px 20px 0; }
.simple-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
.eyebrow { margin: 0 0 4px; color: var(--text-2); font-size: 13px; }
h1 { margin: 0; font-size: 28px; letter-spacing: -.8px; }
.round-btn { width: 42px; height: 42px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.segments { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; border-radius: 14px; background: var(--surface-2); }
.segments button { height: 36px; border: 0; border-radius: 10px; background: transparent; color: var(--text-2); font-size: 12px; }
.segments button.active { color: var(--text-1); background: var(--surface-0); box-shadow: var(--shadow-1); font-weight: 600; }
.list-head { display: flex; align-items: center; justify-content: space-between; margin: 22px 4px 8px; color: var(--text-3); font-size: 11px; }
.text-btn { border: 0; background: transparent; color: var(--text-2); font-size: 11px; display: inline-flex; align-items: center; gap: 4px; }
.local-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px 10px; }
.local-card { border: 0; padding: 0; background: transparent; color: var(--text-1); text-align: left; min-width: 0; }
.local-card__cover { position: relative; width: 100%; aspect-ratio: 1; border-radius: 17px; display: grid; place-items: center; color: var(--accent); background: linear-gradient(145deg, var(--accent-soft), var(--surface-2)); }
.local-card__cover small { position: absolute; right: 8px; bottom: 8px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 999px; display: grid; place-items: center; background: rgba(0,0,0,.45); color: #fff; font-size: 10px; }
.local-card strong { display: block; margin-top: 8px; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.local-card > small { color: var(--text-3); font-size: 10px; }
.saved-list { margin-top: 18px; display: flex; flex-direction: column; gap: 4px; }
.saved-list button { display: flex; align-items: center; gap: 12px; padding: 8px 4px; border: 0; border-radius: 14px; background: transparent; color: var(--text-1); text-align: left; }
.saved-list img { width: 50px; height: 50px; border-radius: 12px; object-fit: cover; }
.saved-list span { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.saved-list strong { font-size: 14px; }
.saved-list small { color: var(--text-3); font-size: 11px; }
.page-tail { height: 160px; }
</style>
