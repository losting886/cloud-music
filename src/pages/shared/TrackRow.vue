<template>
  <div
    class="row"
    :class="{ active, compact, dim: active && !playing }"
    role="button"
    tabindex="0"
    @click="$emit('play', track)"
    @keydown.enter="$emit('play', track)"
  >
    <span v-if="index !== undefined" class="row-index t-num" :class="{ live: active }">
      <span v-if="active && playing" class="eq"><i></i><i></i><i></i></span>
      <template v-else>{{ String(index + 1).padStart(2, '0') }}</template>
    </span>

    <Cover
      v-if="showCover"
      class="row-cover"
      :src="track.cover"
      :size="compact ? 40 : 46"
      :radius="compact ? 12 : 14"
      :shadow="active"
      :gloss="true"
      :active="false"
    >
      <span v-if="active && playing" class="row-cover-live"><span class="eq"><i></i><i></i><i></i></span></span>
    </Cover>

    <div class="row-main">
      <div class="row-title-line">
        <span class="row-title ellipsis">{{ track.name }}</span>
        <span v-if="track.fee === 1" class="chip vip row-flag">VIP</span>
        <span v-else-if="track.fee === 4" class="chip gold row-flag">专辑</span>
      </div>
      <div class="row-sub ellipsis">
        <span class="row-artist">{{ track.artist || '未知歌手' }}</span>
        <template v-if="showAlbum && track.album">
          <span class="row-dot">·</span>
          <span class="row-album">{{ track.album }}</span>
        </template>
      </div>
    </div>

    <span v-if="track.duration" class="row-dur t-num">{{ formatTime(track.duration) }}</span>

    <button
      v-if="showLike"
      class="row-like"
      :class="{ on: liked, beat: pulsing }"
      :aria-label="liked ? '取消喜欢' : '喜欢'"
      @click.stop="onLike"
    >
      <Icon :name="liked ? 'heartFill' : 'heart'" :size="19" :stroke-width="2.4" />
    </button>
    <button v-if="showMore" class="row-more" aria-label="更多操作" @click.stop="$emit('more', track)">
      <Icon name="moreV" :size="18" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from './Icon.vue';
import Cover from './Cover.vue';
import { formatTime } from './format';
import type { Track } from './types';
import { favoriteIds, haptic, toggleFavorite } from './store';

/**
 * 歌曲行（Aurora Track Row）。
 *
 * 「选歌页面封面在前方」——每一行最醒目的是居左的圆角封面，
 * 正在播放时封面之上叠加律动均衡器，标题用主色高亮；
 * 喜欢按钮自带心跳动效，点击即时反馈、不打断整行点击播放。
 */
const props = withDefaults(
  defineProps<{
    track: Track;
    active?: boolean;
    playing?: boolean;
    showCover?: boolean;
    showAlbum?: boolean;
    showLike?: boolean;
    showMore?: boolean;
    index?: number;
    compact?: boolean;
  }>(),
  {
    active: false,
    playing: false,
    showCover: true,
    showAlbum: true,
    showLike: true,
    showMore: true,
    compact: false
  }
);

defineEmits<{ (e: 'play', track: Track): void; (e: 'more', track: Track): void }>();

const liked = computed(() => favoriteIds.value.has(props.track.id));
const pulsing = ref(false);

function onLike(): void {
  haptic(16);
  pulsing.value = false;
  requestAnimationFrame(() => {
    pulsing.value = true;
    window.setTimeout(() => (pulsing.value = false), 620);
  });
  void toggleFavorite(props.track);
}
</script>

<style scoped>
.row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 66px;
  padding: 7px 6px 7px 4px;
  margin: 0 -6px;
  border-radius: 20px;
  cursor: pointer;
  transition: background var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
  content-visibility: auto;
  contain-intrinsic-size: 66px;
}
.row.compact {
  min-height: 58px;
  padding: 6px;
}
.row:active {
  transform: scale(0.982);
  background: var(--surface-3);
}
.row.active {
  background: color-mix(in srgb, var(--p-primary) 9%, transparent);
}
.row.active::before {
  content: '';
  position: absolute;
  left: -2px;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 3px;
  background: var(--p-gradient);
  animation: popIn 0.3s var(--ease-spring) both;
}
.row-index {
  width: 21px;
  flex: none;
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted-2);
}
.row-index.live {
  color: var(--p-primary);
}
.row-index .eq {
  height: 13px;
  color: var(--p-primary);
}
.row-cover {
  transition: transform var(--dur-2) var(--ease-spring);
}
.row:active .row-cover {
  transform: scale(0.94) rotate(-2deg);
}
.row-cover-live {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #fff;
  background: rgba(8, 10, 24, 0.36);
  backdrop-filter: blur(1px);
}
.row-cover-live .eq {
  height: 16px;
  gap: 2.5px;
}
.row-cover-live .eq i {
  width: 3px;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.4);
}
.row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.row-title-line {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.row-title {
  flex: 0 1 auto;
  min-width: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: -0.005em;
}
.row.active .row-title {
  color: var(--p-primary);
}
.row-flag {
  height: 18px;
  padding: 0 6px;
  font-size: 9.5px;
}
.row-sub {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--muted);
}
.row-dot {
  opacity: 0.6;
}
.row-dur {
  flex: none;
  font-size: 11.5px;
  color: var(--muted-2);
  padding-right: 2px;
}
.row-like,
.row-more {
  flex: none;
  display: grid;
  place-items: center;
  width: 31px;
  height: 31px;
  border-radius: 50%;
  color: var(--muted);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease,
    background var(--dur-2) ease;
}
.row-like:active,
.row-more:active {
  transform: scale(0.82);
  background: var(--surface-4);
}
.row-like.on {
  color: #ff4d6d;
}
.row-like.beat .ico {
  animation: heartbeat 0.6s var(--ease-bounce);
}
.row-like.on .ico {
  filter: drop-shadow(0 2px 8px rgba(255, 77, 109, 0.42));
}
</style>
