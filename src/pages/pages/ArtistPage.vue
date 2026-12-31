<template>
  <section class="artist-page page-scroll">
    <header class="page-head"><button class="round-btn glass" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>歌手</span><button class="round-btn glass" aria-label="收藏歌手" @click="save"><Icon :name="saved ? 'heartFill' : 'heart'" :size="20" /></button></header>
    <div class="artist-hero"><img :src="store.artist.artist?.cover" :alt="store.artist.artist?.name" referrerpolicy="no-referrer"><div><p class="eyebrow">音乐人</p><h1>{{ store.artist.artist?.name }}</h1><span>{{ store.artist.artist?.albumSize }} 张专辑</span><p v-if="store.artist.artist?.briefDesc" class="brief">{{ store.artist.artist.briefDesc }}</p></div></div>
    <div class="artist-actions"><button class="btn btn--primary" :disabled="!store.artist.tracks.length" @click="playAll"><Icon name="play" :size="18" />播放热门</button><button class="btn btn--soft" :disabled="!store.artist.tracks.length" @click="shuffle"><Icon name="shuffle" :size="18" />随机听</button></div>
    <div v-if="store.artist.loading" class="state"><span class="spinner"></span></div>
    <div v-else-if="store.artist.error" class="state"><Icon name="warning" :size="30" /><p>{{ store.artist.error }}</p></div>
    <template v-else>
      <h2 class="section-title">热门歌曲</h2>
      <TrackRow v-for="(track, index) in store.artist.tracks" :key="track.id" :track="track" :index="index" :active="currentTrack()?.id === track.id" :favorite="isFavorite(track.id)" @play="playQueue(store.artist.tracks, index, true)" @favorite="toggleFavorite" @more="openTrackMenu" />
      <h2 class="section-title">专辑</h2>
      <div class="albums"><button v-for="album in store.artist.albums" :key="album.id" @click="openPlaylist(album.id, 'album')"><img :src="album.cover" :alt="album.name" loading="lazy" referrerpolicy="no-referrer"><strong>{{ album.name }}</strong><small>{{ fmtDate(album.updateTime || 0) }}</small></button></div>
    </template>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import Icon from '../shared/Icon.vue';
import TrackRow from '../components/TrackRow.vue';
import { backPage, currentTrack, isFavorite, loadArtist, notify, openPlaylist, openTrackMenu, playQueue, refreshLibrary, store, toggleFavorite } from '../lib/store';
import { fmtDate } from '../lib/format';
import type { PageRoute } from '../lib/types';

const props = defineProps<{ route: PageRoute }>();
const saved = computed(() => store.library.savedArtists.some((item) => item.id === Number(props.route.id)));
async function playAll(): Promise<void> { await playQueue(store.artist.tracks, 0, true); }
async function shuffle(): Promise<void> { await playQueue([...store.artist.tracks].sort(() => Math.random() - .5), 0, true); }
async function save(): Promise<void> {
  const artist = store.artist.artist;
  if (!artist) return;
  await aicode.invoke(saved.value ? 'library.removeArtistRef' : 'library.saveArtistRef', saved.value ? { id: artist.id } : { artist });
  await refreshLibrary();
  notify(saved.value ? '已取消收藏' : '已收藏歌手', 'ok');
}
onMounted(() => loadArtist(String(props.route.id)));
</script>

<style scoped>
.artist-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 8px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.round-btn.glass { background: rgba(255,255,255,.08); }
.artist-hero { display: flex; align-items: center; gap: 20px; padding: 22px 0; }
.artist-hero > img { width: 118px; height: 118px; border-radius: 50%; object-fit: cover; box-shadow: var(--shadow-2); }
.artist-hero > div { min-width: 0; flex: 1; }
.eyebrow { margin: 0 0 4px; color: var(--accent); font-size: 10px; letter-spacing: 1px; }
.artist-hero h1 { margin: 0 0 6px; font-size: 26px; }
.artist-hero span { color: var(--text-3); font-size: 11px; }
.brief { margin: 10px 0 0; color: var(--text-2); font-size: 10px; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.artist-actions { display: flex; gap: 10px; margin-bottom: 18px; }
.btn { height: 42px; padding: 0 18px; border: 0; border-radius: 999px; display: inline-flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; }
.btn--primary { color: var(--on-accent); background: var(--accent); }
.btn--soft { color: var(--text-1); background: var(--surface-2); }
.section-title { margin: 24px 0 8px; font-size: 18px; }
.albums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.albums button { border: 0; padding: 0; background: transparent; color: var(--text-1); text-align: left; min-width: 0; }
.albums img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 15px; }
.albums strong { display: block; margin-top: 7px; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.albums small { color: var(--text-3); font-size: 9px; }
.state { min-height: 200px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-2); font-size: 12px; }
.spinner { width: 24px; height: 24px; border: 2px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin .8s linear infinite; }
.page-tail { height: 100px; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
