<template>
  <section class="detail-page page-scroll">
    <div class="detail-hero" :style="{ '--hero': cover }">
      <header class="page-head"><button class="round-btn glass" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>{{ route.kind === 'album' ? '专辑' : '歌单' }}</span><button class="round-btn glass" aria-label="更多" @click="share"><Icon name="share" :size="20" /></button></header>
      <div class="detail-hero__body">
        <img class="detail-hero__cover" :src="cover" :alt="store.detail.playlist?.name" referrerpolicy="no-referrer">
        <div class="detail-hero__meta"><h1>{{ store.detail.playlist?.name || route.title }}</h1><p><Icon name="user" :size="14" />{{ store.detail.playlist?.creator }}</p><small>{{ store.detail.playlist?.trackCount }} 首 · {{ fmtCount(store.detail.playlist?.playCount || 0) }} 次播放</small></div>
      </div>
    </div>
    <div class="detail-content">
      <p v-if="store.detail.playlist?.description" class="description">{{ store.detail.playlist.description }}</p>
      <div class="detail-actions"><button class="btn btn--primary" :disabled="!store.detail.tracks.length" @click="playAll"><Icon name="play" :size="18" />播放全部</button><button class="btn btn--soft" :disabled="!store.detail.tracks.length" @click="shuffle"><Icon name="shuffle" :size="18" />随机听</button><button class="round-btn" aria-label="收藏歌单" @click="save"><Icon :name="saved ? 'heartFill' : 'heart'" :size="20" /></button></div>
      <div v-if="store.detail.loading" class="state"><span class="spinner"></span></div>
      <div v-else-if="store.detail.error" class="state"><Icon name="warning" :size="30" /><p>{{ store.detail.error }}</p><button class="btn btn--soft" @click="load">重试</button></div>
      <template v-else><TrackRow v-for="(track, index) in store.detail.tracks" :key="track.id" :track="track" :index="index" :active="currentTrack()?.id === track.id" :favorite="isFavorite(track.id)" @play="playQueue(store.detail.tracks, index, true)" @favorite="toggleFavorite" @more="openTrackMenu" /></template>
      <div class="page-tail"></div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import Icon from '../shared/Icon.vue';
import TrackRow from '../components/TrackRow.vue';
import { backPage, currentTrack, isFavorite, loadDetail, notify, openTrackMenu, playQueue, refreshLibrary, store, toggleFavorite } from '../lib/store';
import { fmtCount } from '../lib/format';
import type { PageRoute } from '../lib/types';

const props = defineProps<{ route: PageRoute }>();
const cover = computed(() => store.detail.playlist?.cover || '');
const saved = computed(() => store.library.savedPlaylists.some((item) => item.id === Number(props.route.id)));
async function load(): Promise<void> { await loadDetail(String(props.route.id), props.route.kind || 'playlist'); }
async function playAll(): Promise<void> { await playQueue(store.detail.tracks, 0, true); }
async function shuffle(): Promise<void> { await playQueue([...store.detail.tracks].sort(() => Math.random() - .5), 0, true); }
async function save(): Promise<void> {
  if (!store.detail.playlist) return;
  await aicode.invoke(saved.value ? 'library.removePlaylistRef' : 'library.savePlaylistRef', saved.value ? { id: store.detail.playlist.id } : { playlist: store.detail.playlist });
  await refreshLibrary();
  notify(saved.value ? '已取消收藏' : '已收藏歌单', 'ok');
}
async function share(): Promise<void> { try { await navigator.clipboard.writeText(`https://music.163.com/#/playlist?id=${props.route.id}`); notify('歌单链接已复制', 'ok'); } catch { notify('复制失败', 'warn'); } }
onMounted(load);
</script>

<style scoped>
.detail-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; background: var(--bg); }
.detail-hero { padding-bottom: 22px; background: linear-gradient(180deg, rgba(0,0,0,.12), var(--bg)); }
.detail-hero::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 330px; background-image: var(--hero); background-size: cover; background-position: center; filter: blur(45px); opacity: .28; transform: scale(1.2); }
.page-head { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 18px 8px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.round-btn.glass { background: rgba(255,255,255,.1); }
.detail-hero__body { position: relative; z-index: 1; display: flex; align-items: flex-end; gap: 18px; padding: 18px 22px 0; }
.detail-hero__cover { width: 126px; height: 126px; border-radius: 20px; object-fit: cover; box-shadow: 0 18px 36px rgba(0,0,0,.28); flex: none; }
.detail-hero__meta { min-width: 0; padding-bottom: 4px; }
.detail-hero__meta h1 { margin: 0 0 12px; font-size: 22px; line-height: 1.25; letter-spacing: -.5px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.detail-hero__meta p { display: flex; align-items: center; gap: 5px; margin: 0 0 6px; color: var(--text-2); font-size: 11px; }
.detail-hero__meta small { color: var(--text-3); font-size: 10px; }
.detail-content { padding: 0 20px; }
.description { margin: 0 0 16px; color: var(--text-2); font-size: 11px; line-height: 1.65; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.detail-actions { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }
.btn { height: 42px; padding: 0 18px; border: 0; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; font-size: 13px; font-weight: 600; }
.btn--primary { color: var(--on-accent); background: var(--accent); }
.btn--soft { color: var(--text-1); background: var(--surface-2); }
.btn:disabled { opacity: .45; }
.state { min-height: 200px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-2); font-size: 12px; }
.spinner { width: 24px; height: 24px; border: 2px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin .8s linear infinite; }
.page-tail { height: 100px; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
