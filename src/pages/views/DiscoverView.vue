<template>
  <div class="page discover">
    <header class="page-head">
      <div class="page-head-main">
        <div class="page-kicker"><Icon name="compass" :size="14" /> DISCOVER</div>
        <h1 class="page-title">发现好音乐</h1>
      </div>
      <button class="icon-btn filled" aria-label="搜索" @click="openSearch()">
        <Icon name="search" :size="21" />
      </button>
      <button class="icon-btn filled" aria-label="设置" @click="go('settings')">
        <Icon name="settings" :size="20" />
      </button>
    </header>

    <!-- 分类 -->
    <div class="cat-scroll">
      <button
        v-for="cat in categories"
        :key="cat"
        class="cat-chip"
        :class="{ active: cat === activeCat }"
        @click="selectCategory(cat)"
      >
        <Icon v-if="cat === activeCat" name="sparkles" :size="13" />
        {{ cat }}
      </button>
    </div>

    <!-- 歌单网格 -->
    <section class="pl-grid" :class="{ refreshing }">
      <template v-if="loadingPlaylists && !playlists.length">
        <div v-for="i in 4" :key="i" class="pl-item ghost">
          <div class="skeleton pl-sq"></div>
          <div class="skeleton" style="height: 13px; width: 80%; margin-top: 9px"></div>
          <div class="skeleton" style="height: 11px; width: 50%; margin-top: 6px"></div>
        </div>
      </template>
      <template v-else>
        <button
          v-for="(pl, i) in playlists"
          :key="pl.id"
          class="pl-item"
          :style="{ animationDelay: `${Math.min(i, 9) * 34}ms` }"
          @click="openDetail({ kind: 'playlist', id: pl.id, title: pl.name, cover: pl.cover, subtitle: pl.creator })"
        >
          <div class="pl-art">
            <Cover :src="pl.cover" :size="164" :radius="22" :shadow="true" :gloss="true" :request-size="512" />
            <span v-if="pl.playCount" class="pl-plays">
              <Icon name="headphones" :size="11" /> {{ formatCount(pl.playCount) }}
            </span>
            <span class="pl-go"><Icon name="play" :size="17" /></span>
          </div>
          <span class="pl-title clamp-2">{{ pl.name }}</span>
          <span class="pl-sub ellipsis">{{ pl.creator || pl.tags || '云音乐精选' }}</span>
        </button>
      </template>
    </section>
    <div v-if="!loadingPlaylists && !playlists.length" class="empty">
      <div class="empty-orb"><Icon name="album" :size="34" /></div>
      <p class="empty-title">这个分类暂时没有内容</p>
      <p class="t-muted">换个分类看看吧</p>
    </div>

    <!-- 排行榜 -->
    <section class="section">
      <div class="sec-head">
        <h2>排行榜</h2>
        <span class="sec-meta">{{ ranks.length }} 个官方榜单</span>
      </div>
      <div v-if="loadingRanks" class="stack gap-10">
        <div v-for="i in 3" :key="i" class="skeleton" style="height: 76px; border-radius: 22px"></div>
      </div>
      <div v-else class="rank-list stagger">
        <button
          v-for="(rank, index) in ranks"
          :key="rank.id"
          class="rank-row card"
          @click="openDetail({ kind: 'toplist', id: rank.id, title: rank.name, cover: rank.cover, subtitle: rank.updateFrequency })"
        >
          <span class="rank-order t-num">{{ String(index + 1).padStart(2, '0') }}</span>
          <Cover :src="rank.cover" :size="54" :radius="16" :shadow="true" />
          <span class="rank-main">
            <span class="rank-title ellipsis">{{ rank.name }}</span>
            <span class="rank-sub ellipsis">{{ rank.updateFrequency || '实时更新' }} · {{ formatCount(rank.playCount || 0) }} 次播放</span>
          </span>
          <span class="rank-go"><Icon name="chevronRight" :size="18" /></span>
        </button>
      </div>
    </section>

    <!-- 新碟上架 -->
    <section class="section">
      <div class="sec-head">
        <h2>新碟上架</h2>
        <span class="sec-meta">每周上新</span>
      </div>
      <div v-if="loadingAlbums" class="h-scroll">
        <div v-for="i in 3" :key="i" class="skeleton" style="width: 124px; height: 124px; border-radius: 22px"></div>
      </div>
      <div v-else class="h-scroll stagger">
        <button
          v-for="album in albums"
          :key="album.id"
          class="album-item"
          @click="openDetail({ kind: 'album', id: album.id, title: album.name, cover: album.cover, subtitle: album.creator })"
        >
          <div class="album-art">
            <Cover :src="album.cover" :size="124" :radius="22" :shadow="true" :gloss="true" :request-size="512" />
            <span class="album-dot"></span>
          </div>
          <span class="album-title ellipsis">{{ album.name }}</span>
          <span class="album-sub ellipsis">{{ album.creator }}</span>
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import { formatCount } from '../shared/format';
import type { PlaylistRef } from '../shared/types';
import { go, invoke, library, openDetail, openSearch, toast } from '../shared/store';

/**
 * 发现页（DiscoverView）。
 *
 * 分类歌单网格 + 官方排行榜 + 新碟上架。
 * 切分类时保留旧内容并叠加一层柔和的加载遮罩，避免整屏闪烁；
 * 卡片按索引依次入场，列表再长也只做 10 个的错峰，保证滚动流畅。
 */
const categories = ['推荐', '流行', '摇滚', '民谣', '电子', '说唱', '古风', '爵士', '轻音乐', '动漫', '影视原声', 'R&B'];

const activeCat = ref('推荐');
const playlists = ref<PlaylistRef[]>([]);
const ranks = ref<PlaylistRef[]>([]);
const albums = ref<PlaylistRef[]>([]);
const loadingPlaylists = ref(true);
const loadingRanks = ref(true);
const loadingAlbums = ref(true);
const refreshing = ref(false);

const recommendCache = ref<PlaylistRef[] | null>(null);
const categoryCache = new Map<string, PlaylistRef[]>();

function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

async function loadPlaylists(cat: string): Promise<void> {
  if (cat === '推荐' && recommendCache.value) {
    playlists.value = recommendCache.value;
    return;
  }
  if (cat !== '推荐' && categoryCache.has(cat)) {
    playlists.value = categoryCache.get(cat) as PlaylistRef[];
    return;
  }
  refreshing.value = true;
  try {
    if (cat === '推荐') {
      const result = await invoke<{ playlists: PlaylistRef[] }>('playlist.recommend', { limit: 12 });
      const data = list<PlaylistRef>(result?.playlists);
      recommendCache.value = data;
      if (activeCat.value === cat) playlists.value = data;
    } else {
      const result = await invoke<{ playlists: PlaylistRef[] }>('playlist.category', { category: cat, limit: 12 });
      const data = list<PlaylistRef>(result?.playlists);
      categoryCache.set(cat, data);
      if (activeCat.value === cat) playlists.value = data;
    }
  } catch (error) {
    if (activeCat.value === cat) playlists.value = [];
    toast(error instanceof Error ? error.message : '歌单加载失败', 'warning', 'error');
  } finally {
    loadingPlaylists.value = false;
    refreshing.value = false;
  }
}

function selectCategory(cat: string): void {
  if (cat === activeCat.value) return;
  activeCat.value = cat;
  void loadPlaylists(cat);
}

async function loadInitial(): Promise<void> {
  loadingRanks.value = true;
  loadingAlbums.value = true;
  const [rankRes, albumRes] = await Promise.allSettled([
    invoke<{ lists: PlaylistRef[] }>('playlist.toplists'),
    invoke<{ albums: PlaylistRef[] }>('playlist.newAlbums', { limit: 12 })
  ]);
  if (rankRes.status === 'fulfilled') ranks.value = list<PlaylistRef>(rankRes.value?.lists);
  if (albumRes.status === 'fulfilled') albums.value = list<PlaylistRef>(albumRes.value?.albums);
  loadingRanks.value = false;
  loadingAlbums.value = false;
  void loadPlaylists(activeCat.value);
}

onMounted(() => {
  void loadInitial();
  void library;
});
</script>

<style scoped>
.page-title {
  margin: 4px 0 0;
  font-size: 27px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: var(--ink);
}
.cat-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  margin: 0 -16px;
  padding: 2px 16px 4px;
  -webkit-overflow-scrolling: touch;
}
.cat-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  height: 38px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink-2);
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-xs);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease,
    box-shadow var(--dur-2) ease;
}
.cat-chip:active {
  transform: scale(0.93);
}
.cat-chip.active {
  color: #fff;
  background: var(--p-gradient);
  border-color: transparent;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--p-primary) 36%, transparent);
}
.cat-chip.active .ico {
  animation: starTwinkle 1.8s infinite;
}

.pl-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 12px;
  transition: opacity var(--dur-2) ease, transform var(--dur-2) ease;
}
.pl-grid.refreshing {
  opacity: 0.55;
  transform: scale(0.992);
}
.pl-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  animation: riseIn 0.42s var(--ease-out) both;
  transition: transform var(--dur-2) var(--ease-spring);
}
.pl-item:active {
  transform: scale(0.96);
}
.pl-item.ghost {
  pointer-events: none;
  animation: none;
}
.pl-art {
  position: relative;
  margin-bottom: 8px;
  transition: transform var(--dur-2) var(--ease-spring);
}
.pl-art :deep(.cover) {
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1 / 1;
}
.pl-plays {
  position: absolute;
  top: 9px;
  right: 9px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 23px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: #fff;
  background: rgba(10, 12, 28, 0.42);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.18);
}
.pl-go {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: var(--p-primary);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
  transform: translateY(8px) scale(0.72);
  opacity: 0;
  transition: all var(--dur-3) var(--ease-spring);
}
.pl-go .ico {
  margin-left: 2px;
}
.pl-item:active .pl-go,
.pl-item:hover .pl-go {
  opacity: 1;
  transform: translateY(0) scale(1);
}
.pl-title {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.36;
  color: var(--ink);
}
.pl-sub {
  font-size: 11.5px;
  color: var(--muted);
}

.section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stack.gap-10 {
  gap: 10px;
}
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rank-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 22px;
  text-align: left;
}
.rank-order {
  width: 24px;
  flex: none;
  text-align: center;
  font-size: 15px;
  font-weight: 900;
  font-style: italic;
  background: var(--p-gradient);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.rank-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.rank-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--ink);
}
.rank-sub {
  font-size: 12px;
  color: var(--muted);
}
.rank-go {
  color: var(--muted-2);
  transition: transform var(--dur-2) var(--ease-spring);
}
.rank-row:active .rank-go {
  transform: translateX(3px);
  color: var(--p-primary);
}

.album-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 124px;
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring);
}
.album-item:active {
  transform: scale(0.95) rotate(-1.5deg);
}
.album-art {
  position: relative;
  margin-bottom: 8px;
}
.album-dot {
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.24);
  animation: pulseSoft 2.2s infinite;
}
.album-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.album-sub {
  font-size: 11.5px;
  color: var(--muted);
}
</style>
