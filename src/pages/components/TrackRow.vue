<template>
  <div class="track-row" :class="{ active }" :style="{ '--i': Math.min(index, 12) }" role="button" tabindex="0" @click="$emit('play')" @keydown.enter.prevent="$emit('play')">
    <div class="track-row__cover">
      <img v-if="track.cover" :src="track.cover" :alt="track.name" loading="lazy" referrerpolicy="no-referrer">
      <div v-else class="track-row__fallback"><Icon name="mic" :size="18" /></div>
      <span v-if="active" class="track-row__playing"><i></i><i></i><i></i></span>
    </div>
    <div class="track-row__meta">
      <strong :class="{ accent: active }">{{ track.name }}</strong>
      <span>{{ track.artist }}<template v-if="track.album"> · {{ track.album }}</template></span>
    </div>
    <span v-if="track.fee === 1" class="track-row__badge">VIP</span>
    <time>{{ fmtTime(track.duration) }}</time>
    <button class="row-btn" :class="{ liked: favorite }" :aria-label="favorite ? '取消喜欢' : '喜欢'" @click.stop="$emit('favorite', track)">
      <Icon :name="favorite ? 'heartFill' : 'heart'" :size="18" />
    </button>
    <button class="row-btn" aria-label="更多操作" @click.stop="$emit('more', track)"><Icon name="more" :size="19" /></button>
  </div>
</template>

<script setup lang="ts">
import Icon from '../shared/Icon.vue';
import { fmtTime } from '../lib/format';
import type { Track } from '../lib/types';

defineProps<{ track: Track; index?: number; active?: boolean; favorite?: boolean }>();
defineEmits<{ (event: 'play'): void; (event: 'favorite', track: Track): void; (event: 'more', track: Track): void }>();
</script>

<style scoped>
.track-row { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 8px 20px; border-radius: 14px; transition: background .18s ease, transform .2s ease; animation: row-in .38s ease both; animation-delay: calc(var(--i) * 24ms); }
.track-row:active { transform: scale(.985); background: var(--surface-2); }
.track-row.active { background: var(--accent-soft); }
.track-row__cover { position: relative; width: 44px; height: 44px; flex: none; border-radius: 11px; overflow: hidden; background: var(--surface-3); box-shadow: 0 4px 12px rgba(0,0,0,.12); }
.track-row__cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.track-row__fallback { width: 100%; height: 100%; display: grid; place-items: center; color: var(--text-3); }
.track-row__playing { position: absolute; top: 0; right: 0; bottom: 0; left: 0; display: flex; align-items: flex-end; justify-content: center; gap: 3px; padding-bottom: 7px; background: rgba(0,0,0,.42); }
.track-row__playing i { width: 3px; height: 12px; border-radius: 3px; background: #fff; transform-origin: bottom; animation: eq .8s ease-in-out infinite; }
.track-row__playing i:nth-child(2) { animation-delay: .16s; height: 17px; }
.track-row__playing i:nth-child(3) { animation-delay: .32s; height: 9px; }
.track-row__meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.track-row__meta strong { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.track-row__meta strong.accent { color: var(--accent); }
.track-row__meta span { color: var(--text-2); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.track-row__badge { color: var(--accent); border: 1px solid currentColor; border-radius: 4px; padding: 1px 4px; font-size: 9px; font-weight: 700; }
.track-row time { color: var(--text-3); font-size: 11px; font-variant-numeric: tabular-nums; }
.row-btn { width: 34px; height: 34px; border: 0; border-radius: 50%; display: grid; place-items: center; color: var(--text-3); background: transparent; flex: none; }
.row-btn:active { transform: scale(.84); color: var(--accent); background: var(--accent-soft); }
.row-btn.liked { color: #ff5c7a; }
@keyframes row-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes eq { 0%,100% { transform: scaleY(.45); } 50% { transform: scaleY(1); } }
@media (max-width: 370px) { .track-row { gap: 8px; padding-inline: 14px; } .track-row time { display: none; } }
</style>
