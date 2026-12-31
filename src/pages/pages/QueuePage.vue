<template>
  <section class="queue-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><div><strong>播放队列</strong><span>{{ store.player.queue.length }} 首 · {{ totalTime }}</span></div><button class="round-btn" aria-label="清空队列" @click="clear"><Icon name="trash" :size="19" /></button></header>
    <div class="queue-tools"><button @click="shuffle"><Icon name="shuffle" :size="16" />打乱队列</button><button @click="dedupe"><Icon name="check" :size="16" />去除重复</button><button @click="cycleMode"><Icon :name="modeIcon" :size="16" />{{ modeLabel }}</button></div>
    <div v-if="!store.player.queue.length" class="state"><Icon name="queue" :size="32" /><p>队列还是空的</p></div>
    <div v-for="(track, index) in store.player.queue" :key="`${track.id}-${index}`" class="queue-row" :class="{ current: index === store.player.index }">
      <button class="queue-row__main" @click="jump(index)"><span class="queue-row__index">{{ index === store.player.index ? '正在播放' : String(index + 1).padStart(2, '0') }}</span><img :src="track.cover" :alt="track.name" loading="lazy" referrerpolicy="no-referrer"><span class="queue-row__meta"><strong>{{ track.name }}</strong><small>{{ track.artist }}</small></span><time>{{ fmtTime(track.duration) }}</time></button>
      <div class="queue-row__actions"><button :disabled="index === 0" aria-label="上移" @click="move(index, index - 1)"><Icon name="chevronDown" :size="16" class="up" /></button><button :disabled="index === store.player.queue.length - 1" aria-label="下移" @click="move(index, index + 1)"><Icon name="chevronDown" :size="16" /></button><button aria-label="移除" @click="remove(index)"><Icon name="close" :size="16" /></button></div>
    </div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../shared/Icon.vue';
import { backPage, command, modeLabel, notify, playQueue, store } from '../lib/store';
import { fmtTime } from '../lib/format';

const totalTime = computed(() => { const seconds = store.player.queue.reduce((sum, track) => sum + track.duration, 0); return `${Math.floor(seconds / 60)} 分钟`; });
const modeIcon = computed(() => ({ order: 'list', 'repeat-all': 'repeat', 'repeat-one': 'repeatOne', shuffle: 'shuffle' }[store.player.mode]));
async function jump(index: number): Promise<void> { if (index === store.player.index) return; await playQueue(store.player.queue.slice(), index); }
async function move(from: number, to: number): Promise<void> { await command({ action: 'reorder', index: from, position: to }); }
async function remove(index: number): Promise<void> { await command({ action: 'removeFromQueue', index }); }
async function clear(): Promise<void> { if (!store.player.queue.length) return; await command({ action: 'clearQueue' }); notify('队列已清空', 'ok'); }
async function shuffle(): Promise<void> { await command({ action: 'shuffleQueue' }); }
async function dedupe(): Promise<void> { const result = await command({ action: 'dedupeQueue' }); if (result.message) notify(result.message, 'ok'); }
async function cycleMode(): Promise<void> { await command({ action: 'mode' }); }
</script>

<style scoped>
.queue-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > div { display: flex; flex-direction: column; align-items: center; gap: 3px; }
.page-head strong { font-size: 14px; }
.page-head span { color: var(--text-3); font-size: 10px; }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.queue-tools { display: flex; gap: 7px; overflow-x: auto; margin-bottom: 14px; }
.queue-tools button { height: 34px; padding: 0 12px; border: 0; border-radius: 999px; display: flex; align-items: center; gap: 5px; background: var(--surface-2); color: var(--text-2); font-size: 11px; white-space: nowrap; }
.queue-row { display: flex; align-items: center; border-bottom: 1px solid var(--border); }
.queue-row.current { background: var(--accent-soft); border-radius: 14px; }
.queue-row__main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 10px 6px; border: 0; background: transparent; color: var(--text-1); text-align: left; }
.queue-row__index { width: 38px; color: var(--text-3); font-size: 9px; }
.queue-row.current .queue-row__index { color: var(--accent); }
.queue-row__main img { width: 42px; height: 42px; border-radius: 10px; object-fit: cover; }
.queue-row__meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.queue-row__meta strong { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.queue-row__meta small { color: var(--text-3); font-size: 10px; }
.queue-row time { color: var(--text-3); font-size: 10px; }
.queue-row__actions { display: flex; }
.queue-row__actions button { width: 28px; height: 34px; border: 0; display: grid; place-items: center; background: transparent; color: var(--text-3); }
.queue-row__actions button:disabled { opacity: .25; }
.queue-row__actions .up { transform: rotate(180deg); }
.state { min-height: 240px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-2); font-size: 12px; }
.page-tail { height: 80px; }
</style>
