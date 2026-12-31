<template>
  <section class="storage-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>下载与存储</span><button class="round-btn" aria-label="关闭" @click="backPage"><Icon name="close" :size="20" /></button></header>
    <div class="storage-stats"><div><strong>{{ store.downloads.length }}</strong><span>下载歌曲</span></div><div><strong>{{ formatSize(totalSize) }}</strong><span>占用空间</span></div><div><strong>{{ store.library.history.length }}</strong><span>播放历史</span></div></div>
    <div class="group"><div class="set-row"><span class="set-main"><strong>存储位置</strong><small>data://downloads · 卸载插件时清理</small></span><Icon name="folder" :size="20" /></div><button class="set-row" @click="clearHistory"><span class="set-ico"><Icon name="history" :size="20" /></span><span class="set-main"><strong>清空播放历史</strong><small>不影响收藏与下载</small></span></button><button class="set-row" @click="clearSearches"><span class="set-ico"><Icon name="search" :size="20" /></span><span class="set-main"><strong>清空搜索历史</strong><small>移除本机搜索关键词</small></span></button></div>
    <h2 class="section-title">已下载</h2>
    <div v-for="item in store.downloads" :key="item.id" class="download-row"><img v-if="coverFor(item.id)" :src="coverFor(item.id)" alt="" referrerpolicy="no-referrer"><span class="download-row__fallback"><Icon name="download" :size="20" /></span><div><strong>{{ item.name }}</strong><small>{{ item.artist }} · {{ formatSize(item.size) }}</small></div><button aria-label="播放" @click="playDownload(item.id)"><Icon name="play" :size="18" /></button><button aria-label="删除下载" @click="remove(item.id)"><Icon name="trash" :size="18" /></button></div>
    <div v-if="!store.downloads.length" class="state"><Icon name="download" :size="30" /><p>还没有下载音乐</p></div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../shared/Icon.vue';
import { backPage, notify, playQueue, refreshDownloads, refreshLibrary, store } from '../lib/store';
import type { Track } from '../lib/types';

const totalSize = computed(() => store.downloads.reduce((sum, item) => sum + item.size, 0));
function formatSize(bytes: number): string { if (!bytes) return '0 MB'; return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`; }
function coverFor(id: number): string { return store.library.history.find((item) => item.track.id === id)?.track.cover || store.library.favorites.find((item) => item.id === id)?.cover || ''; }
async function remove(id: number): Promise<void> { await aicode.invoke('download.remove', { id }); await refreshDownloads(); notify('下载已删除', 'ok'); }
async function clearHistory(): Promise<void> { await aicode.invoke('library.clearHistory'); await refreshLibrary(); notify('播放历史已清空', 'ok'); }
async function clearSearches(): Promise<void> { await aicode.invoke('library.clearSearches'); store.library.recentSearches = []; notify('搜索历史已清空', 'ok'); }
async function playDownload(id: number): Promise<void> { const track = store.library.history.find((item) => item.track.id === id)?.track ?? store.library.favorites.find((item) => item.id === id); if (!track) { notify('请先在线播放一次这首歌，再播放下载文件', 'info'); return; } await playQueue([track], 0, true); }
</script>

<style scoped>
.storage-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.storage-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 18px; }
.storage-stats > div { padding: 16px 8px; border-radius: 17px; display: flex; flex-direction: column; align-items: center; gap: 5px; background: var(--surface-2); }
.storage-stats strong { font-size: 18px; }
.storage-stats span { color: var(--text-3); font-size: 9px; }
.group { margin-bottom: 18px; border-radius: 18px; background: var(--surface-1); overflow: hidden; }
.set-row { width: 100%; min-height: 62px; display: flex; align-items: center; gap: 12px; padding: 11px 14px; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-1); text-align: left; }
.set-row:last-child { border-bottom: 0; }
.set-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
.set-main { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.set-main strong { font-size: 14px; }
.set-main small { color: var(--text-3); font-size: 10px; }
.section-title { margin: 20px 0 10px; font-size: 18px; }
.download-row { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--border); }
.download-row img, .download-row__fallback { width: 44px; height: 44px; border-radius: 11px; object-fit: cover; }
.download-row__fallback { display: grid; place-items: center; color: var(--text-3); background: var(--surface-2); }
.download-row > div { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.download-row strong { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.download-row small { color: var(--text-3); font-size: 10px; }
.download-row button { width: 32px; height: 32px; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--text-2); }
.state { min-height: 200px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-2); font-size: 12px; }
.page-tail { height: 80px; }
</style>
