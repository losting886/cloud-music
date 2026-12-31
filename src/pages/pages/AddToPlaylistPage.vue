<template>
  <section class="add-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>加入歌单</span><button class="round-btn" aria-label="新建歌单" @click="openPage('playlistEdit')"><Icon name="add" :size="21" /></button></header>
    <div v-if="route.track" class="add-track"><img :src="route.track.cover" alt="" referrerpolicy="no-referrer"><div><strong>{{ route.track.name }}</strong><span>{{ route.track.artist }}</span></div></div>
    <p class="hint">选择要加入的歌单</p>
    <button v-for="item in store.library.playlists" :key="item.id" class="playlist-row" @click="add(item.id)"><span class="playlist-row__cover"><Icon name="folder" :size="26" /></span><span><strong>{{ item.name }}</strong><small>{{ item.tracks.length }} 首</small></span><Icon :name="contains(item.id) ? 'check' : 'add'" :size="20" /></button>
    <div v-if="!store.library.playlists.length" class="state"><Icon name="folder" :size="30" /><p>还没有自建歌单</p><button class="btn btn--soft" @click="openPage('playlistEdit')">新建歌单</button></div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import Icon from '../shared/Icon.vue';
import { addToPlaylist, backPage, notify, openPage, store } from '../lib/store';
import type { PageRoute } from '../lib/types';

const props = defineProps<{ route: PageRoute }>();
function contains(id: string): boolean { return Boolean(props.route.track && store.library.playlists.find((item) => item.id === id)?.tracks.some((track) => track.id === props.route.track?.id)); }
async function add(id: string): Promise<void> { if (!props.route.track) return; await addToPlaylist(props.route.track, id); backPage(); }
</script>

<style scoped>
.add-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.add-track { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 18px; background: var(--surface-2); }
.add-track img { width: 50px; height: 50px; border-radius: 12px; object-fit: cover; }
.add-track > div { display: flex; flex-direction: column; gap: 4px; }
.add-track strong { font-size: 14px; }
.add-track span { color: var(--text-3); font-size: 11px; }
.hint { margin: 22px 4px 10px; color: var(--text-3); font-size: 11px; }
.playlist-row { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 4px; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-1); text-align: left; }
.playlist-row__cover { width: 48px; height: 48px; border-radius: 13px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
.playlist-row > span:nth-child(2) { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.playlist-row strong { font-size: 14px; }
.playlist-row small { color: var(--text-3); font-size: 10px; }
.playlist-row > svg { color: var(--accent); }
.state { min-height: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-2); font-size: 12px; }
.btn { height: 38px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--surface-2); color: var(--text-1); }
.page-tail { height: 80px; }
</style>
