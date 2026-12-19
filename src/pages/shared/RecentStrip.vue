<template>
  <section v-if="items.length" class="section recent-sec">
    <div class="rs-head">
      <h2 class="rs-title">
        最近播放
        <span class="rs-badge">{{ items.length }} 首</span>
      </h2>
      <button class="rs-more" @click="openAll">
        全部<Icon name="chevronRight" :size="14" />
      </button>
    </div>
    <div class="rs-scroll">
      <button
        v-for="(item, index) in items"
        :key="item.track.id + '-' + index"
        class="rs-card"
        :class="{ playing: item.track.id === currentId && isPlaying }"
        :style="{ animationDelay: `${Math.min(index, 8) * 32}ms` }"
        @click="play(index)"
      >
        <span class="rs-cover">
          <Cover :src="item.track.cover" :size="104" :radius="20" :shadow="true" :gloss="true" :request-size="512" />
          <span class="rs-play">
            <span v-if="item.track.id === currentId && isPlaying" class="eq rs-eq"><i></i><i></i><i></i></span>
            <Icon v-else name="play" :size="15" />
          </span>
        </span>
        <span class="rs-name ellipsis">{{ item.track.name }}</span>
        <span class="rs-artist ellipsis">{{ item.track.artist || '未知歌手' }}</span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Icon from './Icon.vue';
import Cover from './Cover.vue';
import { currentId, isPlaying, library, openDetail, playQueue } from './store';

/**
 * 「最近播放」横滑卡片（首页 / 我的页共用，QQ 音乐同款位置）。
 * 直接读取本地播放历史（最多 12 条），点卡片即从该首开始续播整个历史队列。
 */
const items = computed(() => library.value.history.slice(0, 12));

function play(index: number): void {
  const tracks = library.value.history.map((item) => item.track);
  if (!tracks.length) return;
  void playQueue(tracks, Math.min(index, tracks.length - 1));
}

function openAll(): void {
  openDetail({ kind: 'history', id: 'history', title: '最近播放' });
}
</script>

<style scoped>
.recent-sec {
  margin-top: 22px;
}
.rs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 0 2px;
}
.rs-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink);
}
.rs-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.rs-more {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  height: 30px;
  padding: 0 8px 0 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.rs-more:active {
  transform: scale(0.93);
  color: var(--p-primary);
}
.rs-scroll {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding: 2px 2px 8px;
  margin: 0 -2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.rs-scroll::-webkit-scrollbar {
  display: none;
}
.rs-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  flex: none;
  width: 106px;
  text-align: left;
  animation: rsIn 0.5s var(--ease-out) both;
  transition: transform var(--dur-2) var(--ease-spring);
}
.rs-card:active {
  transform: scale(0.95);
}
.rs-cover {
  position: relative;
  display: block;
  width: 104px;
  height: 104px;
  margin-bottom: 8px;
}
.rs-cover :deep(.cover) {
  width: 100% !important;
  height: 100% !important;
}
.rs-play {
  position: absolute;
  right: 7px;
  bottom: 7px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: #fff;
  background: color-mix(in srgb, var(--p-primary) 88%, #000);
  box-shadow: 0 4px 12px color-mix(in srgb, var(--p-primary) 44%, transparent);
  backdrop-filter: blur(6px);
}
.rs-play .ico {
  margin-left: 1px;
}
.rs-eq {
  height: 11px;
  gap: 2px;
}
.rs-eq i {
  width: 2px;
  background: #fff;
}
.rs-card.playing .rs-play {
  animation: rsPulse 1.8s ease-in-out infinite;
}
.rs-name {
  max-width: 100%;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.3;
}
.rs-artist {
  max-width: 100%;
  margin-top: 2px;
  font-size: 10.5px;
  color: var(--muted);
  line-height: 1.3;
}
@keyframes rsIn {
  0% {
    opacity: 0;
    transform: translateY(12px) scale(0.96);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes rsPulse {
  0%,
  100% {
    box-shadow: 0 4px 12px color-mix(in srgb, var(--p-primary) 44%, transparent), 0 0 0 0 color-mix(in srgb, var(--p-primary) 40%, transparent);
  }
  50% {
    box-shadow: 0 4px 12px color-mix(in srgb, var(--p-primary) 44%, transparent), 0 0 0 6px transparent;
  }
}
</style>
