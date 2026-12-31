<template>
  <button v-if="track" class="mini-player" @click="openPlayer">
    <div class="mini-player__cover" :class="{ spinning: store.player.playing }">
      <img v-if="track.cover" :src="track.cover" alt="" referrerpolicy="no-referrer">
      <Icon v-else name="disc" :size="22" />
    </div>
    <div class="mini-player__meta">
      <strong>{{ track.name }}</strong>
      <span>{{ track.artist }}</span>
    </div>
    <DualSpectrum class="mini-track" :sampler="sampler" :playing="store.player.playing" :height="18" compact :show-labels="false" />
    <span class="mini-player__control" role="button" :aria-label="store.player.playing ? '暂停' : '播放'" @click.stop="togglePlay">
      <Icon :name="store.player.playing ? 'pause' : 'play'" :size="22" />
    </span>
    <span class="mini-player__control" role="button" aria-label="播放队列" @click.stop="openPage('queue')"><Icon name="queue" :size="21" /></span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../shared/Icon.vue';
import DualSpectrum from '../shared/DualSpectrum.vue';
import { currentTrack, getSpectrumSampler, openPage, openPlayer, store, togglePlay } from '../lib/store';

const track = computed(() => currentTrack());
const sampler = (): { values: number[]; live: boolean } | null => getSpectrumSampler()?.() ?? null;
</script>

<style scoped>
.mini-player { position: absolute; left: 12px; right: 12px; bottom: calc(70px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px))); z-index: 18; width: calc(100% - 24px); height: 60px; display: flex; align-items: center; gap: 11px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 18px; background: var(--mini-bg); color: var(--text-1); box-shadow: 0 12px 30px rgba(0,0,0,.18); text-align: left; }
.mini-player__cover { width: 42px; height: 42px; flex: none; border-radius: 12px; overflow: hidden; display: grid; place-items: center; background: var(--surface-3); color: var(--text-3); }
.mini-player__cover img { width: 100%; height: 100%; object-fit: cover; }
.mini-player__cover.spinning { box-shadow: 0 0 0 2px rgba(var(--accent-rgb), .55); }
.mini-player__meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mini-player__meta strong { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mini-player__meta span { font-size: 11px; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mini-player .mini-track { width: 46px !important; flex: 0 0 46px !important; }
.mini-player__control { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; flex: none; }
.mini-player__control:active { transform: scale(.86); background: var(--accent-soft); color: var(--accent); }
@keyframes breathe { 50% { transform: scale(1.05); } }
</style>
