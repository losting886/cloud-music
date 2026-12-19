<template>
  <div class="feed">
    <!-- 顶部浮层标题 -->
    <header class="feed-top">
      <div class="feed-brand">
        <span class="feed-live-dot"></span>
        <span>沉浸刷歌</span>
        <span class="feed-count t-num">{{ pool.length ? `${activeIndex + 1} / ${pool.length}` : '—' }}</span>
      </div>
      <div class="feed-top-actions">
        <button class="feed-chip" :class="{ on: autoplay }" @click="toggleAutoplay">
          <Icon :name="autoplay ? 'zap' : 'pause'" :size="14" />
          <span>滑到即播</span>
        </button>
        <button class="icon-btn" aria-label="搜索" @click="openSearch()">
          <Icon name="search" :size="20" />
        </button>
      </div>
    </header>

    <!-- 空状态 -->
    <div v-if="!pool.length && !loading" class="feed-empty">
      <div class="feed-empty-orb"><Icon name="feed" :size="40" /></div>
      <p class="empty-title">还没有可以刷的歌</p>
      <p class="t-muted">先去首页收藏几首歌，或从推荐歌单里发现喜欢的旋律</p>
      <button class="pill-btn primary" @click="switchTab('home')">
        <Icon name="home" :size="17" /> 去首页逛逛
      </button>
    </div>

    <!-- 竖向滑动卡片流 -->
    <div v-else ref="scroller" class="feed-scroll" @scroll.passive="onScroll">
      <section
        v-for="(track, index) in pool"
        :key="track.id"
        class="feed-card"
        :class="{ active: index === activeIndex }"
        :style="cardStyle(track)"
      >
        <div class="fc-bg">
          <img v-if="track.cover" :src="sized(track.cover, 256)" alt="" class="fc-bg-img" draggable="false" />
          <div class="fc-bg-veil"></div>
          <div class="fc-bg-aura"></div>
          <div class="fc-noise"></div>
        </div>

        <div class="fc-body" :class="{ current: track.id === currentId }">
          <div class="fc-meta-top">
            <span class="fc-index t-num">{{ String(index + 1).padStart(2, '0') }}</span>
            <span class="fc-tag" v-if="track.fee === 1"><Icon name="crown" :size="12" /> VIP 专享</span>
            <span class="fc-tag" v-else><Icon name="sparkles" :size="12" /> 每日精选</span>
          </div>

          <div class="fc-cover-stage">
            <div class="fc-ring fc-ring-1"></div>
            <div class="fc-ring fc-ring-2"></div>
            <Cover
              :src="track.cover"
              :size="232"
              :radius="34"
              :gloss="true"
              :active="track.id === currentId && isPlaying"
              :request-size="1024"
              class="fc-cover"
            >
              <div class="fc-cover-sheen"></div>
            </Cover>
            <span v-if="track.id === currentId" class="fc-now">
              <span class="eq" :class="{ paused: !isPlaying }"><i></i><i></i><i></i></span>
              正在播放
            </span>
          </div>

          <div class="fc-info">
            <h2 class="fc-title">{{ track.name }}</h2>
            <div class="fc-sub">
              <span class="fc-artist ellipsis">{{ track.artist || '未知歌手' }}</span>
              <span class="fc-dot">·</span>
              <span class="ellipsis">{{ track.album || '未知专辑' }}</span>
            </div>
          </div>

          <div class="fc-lyric" v-if="lyricFor(track.id).length">
            <div
              v-for="line in lyricSnippet(track.id)"
              :key="line.key"
              class="fc-line"
              :class="{ hot: track.id === currentId && line.hot }"
            >
              <span class="fc-line-text">{{ line.text }}</span>
              <span v-if="line.trans" class="fc-line-trans">{{ line.trans }}</span>
            </div>
          </div>
          <div class="fc-lyric placeholder" v-else>
            <span class="t-muted">{{ track.id === currentId ? '歌词加载中…' : '点击播放，查看随旋律滚动的歌词' }}</span>
          </div>

          <div class="fc-spectrum" v-if="track.id === currentId">
            <Spectrum :analyser="analyserRef" :playing="isPlaying" :height="30" :bars="40" rounded :mirror="true" />
          </div>

          <div class="fc-actions">
            <button class="fc-play" :aria-label="track.id === currentId && isPlaying ? '暂停' : '播放'" @click="playCard(index)">
              <span v-if="track.id === currentId && player.loading" class="fc-spin"></span>
              <Icon v-else :name="track.id === currentId && isPlaying ? 'pause' : 'play'" :size="28" />
            </button>
            <button class="fc-act" :class="{ liked: favoriteIds.has(track.id) }" aria-label="喜欢" @click="like(track)">
              <Icon :name="favoriteIds.has(track.id) ? 'heartFill' : 'heart'" :size="21" />
            </button>
            <button class="fc-act" aria-label="下一首播放" @click="queueNext(track)">
              <Icon name="queue" :size="21" />
            </button>
            <button class="fc-act" aria-label="下载" @click="downloadTrack(track)">
              <Icon name="download" :size="21" />
            </button>
            <button class="fc-act" aria-label="加入歌单" @click="emitAddToPlaylist(track)">
              <Icon name="folderPlus" :size="21" />
            </button>
          </div>

          <div class="fc-swipe-hint" v-if="index < pool.length - 1">
            <Icon name="chevronUp" :size="18" />
            <span>上滑，下一首心动</span>
          </div>
        </div>
      </section>

      <div v-if="loading" class="feed-card feed-loading">
        <div class="skeleton" style="width: 220px; height: 220px; border-radius: 34px"></div>
        <div class="skeleton" style="width: 70%; height: 24px; margin-top: 26px"></div>
        <div class="skeleton" style="width: 46%; height: 14px; margin-top: 12px"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import Spectrum from '../shared/Spectrum.vue';
import { formatTime, hashString, sized } from '../shared/format';
import { fallbackPalette } from '../shared/palette';
import type { LyricLine, Palette, Track } from '../shared/types';
import type { AudioStatusSnapshot } from '../shared/engine';
import {
  analyzeStore,
  currentId,
  downloadTrack,
  emitAddToPlaylist,
  emitTrackMenu,
  favoriteIds,
  invoke,
  isPlaying,
  library,
  openSearch,
  playNext,
  playQueue,
  player,
  switchTab,
  toggleFavorite,
  togglePlay,
  toast
} from '../shared/store';

/**
 * 沉浸刷歌（FeedView）。
 *
 * 一整屏一首歌：全屏模糊封面 + 极光渐变、超大封面、歌词摘要与一键操作。
 * 竖向 scroll-snap 滑动，一次只激活一张卡片；打开「滑到即播」后，
 * 停在某张卡片超过 0.5 秒就会自动播放，像刷短视频一样听歌。
 * 每张卡片的配色按曲目哈希各自生成，滑过时颜色自然过渡，不会撞色。
 */
const scroller = ref<HTMLElement | null>(null);
const pool = ref<Track[]>([]);
const loading = ref(true);
const autoplay = ref(false);
const activeIndex = ref(0);
const lyricCache = ref<Record<number, LyricLine[]>>({});

const paletteCache = new Map<string, Palette & { a: string; b: string }>();

function cardStyle(track: Track): Record<string, string> {
  const key = `${track.id}:${track.name}`;
  let p = paletteCache.get(key);
  if (!p) {
    const base = fallbackPalette(key);
    p = { ...base, a: base.primary, b: base.accent };
    paletteCache.set(key, p);
  }
  return {
    '--fc-a': p.a,
    '--fc-b': p.b,
    '--fc-tint': p.tint,
    '--fc-ink': p.ink,
    '--fc-angle': `${hashString(key) % 360}deg`
  };
}

// 频谱：由主面板把引擎的 analyser 注入，避免这里再创建第二个音频引擎。
const analyserRef = () => analyzeStore.analyser?.() ?? null;

function lyricFor(id: number): LyricLine[] {
  return lyricCache.value[id] ?? [];
}

function lyricSnippet(id: number): Array<{ key: string; text: string; trans: string; hot: boolean }> {
  const lines = lyricFor(id).filter((line) => line.text && line.text.trim());
  if (!lines.length) return [];
  let start = 0;
  if (id === currentId.value) {
    const position = player.value.position;
    const idx = lines.findIndex((line, i) => {
      const next = lines[i + 1];
      return position >= line.time && (!next || position < next.time);
    });
    if (idx >= 0) start = Math.max(0, idx - 1);
  }
  return lines.slice(start, start + 3).map((line) => ({
    key: `${id}-${line.time}`,
    text: line.text,
    trans: line.trans || '',
    hot: id === currentId.value && line.time <= player.value.position && player.value.position < line.time + Math.max(1.5, line.duration)
  }));
}

async function loadFeedLyric(track: Track): Promise<void> {
  if (!track || lyricCache.value[track.id]) return;
  try {
    const result = await invoke<{ lines: LyricLine[] }>('song.lyric', { id: track.id });
    if (Array.isArray(result?.lines)) {
      lyricCache.value = { ...lyricCache.value, [track.id]: result.lines };
    }
  } catch {
    lyricCache.value = { ...lyricCache.value, [track.id]: [] };
  }
}

let scrollFrame = 0;
let settleTimer = 0;

function onScroll(): void {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const el = scroller.value;
    if (!el || !el.clientHeight) return;
    const index = Math.min(pool.value.length - 1, Math.max(0, Math.round(el.scrollTop / el.clientHeight)));
    if (index !== activeIndex.value) {
      activeIndex.value = index;
      if (autoplay.value) {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => playCard(index), 420);
      }
    }
    const track = pool.value[index];
    if (track) void loadFeedLyric(track);
  });
}

let debounceTimer = 0;
function onSettle(): void {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    const track = pool.value[activeIndex.value];
    if (track) void loadFeedLyric(track);
  }, 180);
}

function playCard(index: number): void {
  const track = pool.value[index];
  if (!track) return;
  if (track.id === currentId.value) {
    togglePlay();
    return;
  }
  void playQueue(pool.value, index);
}

function like(track: Track): void {
  void toggleFavorite(track);
}

function queueNext(track: Track): void {
  void playNext(track);
}

function toggleAutoplay(): void {
  autoplay.value = !autoplay.value;
  toast(autoplay.value ? '已开启：滑到哪首播哪首' : '已关闭滑到即播', autoplay.value ? 'zap' : 'pause');
  if (autoplay.value) playCard(activeIndex.value);
}

function sanitize(list: unknown): Track[] {
  return (Array.isArray(list) ? list : []).filter((t: Track) => t && typeof t.id === 'number' && t.id > 0);
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    const seen = new Set<number>();
    const collected: Track[] = [];
    const push = (list: Track[]): void => {
      for (const track of list) {
        if (!track || seen.has(track.id)) continue;
        seen.add(track.id);
        collected.push(track);
      }
    };
    const feed = await invoke<{ picks: Track[] }>('home.feed', { limit: 6 }).catch(() => ({ picks: [] }));
    push(sanitize(feed.picks));
    push(library.value.favorites);
    push(library.value.history.map((item) => item.track));
    if (collected.length < 8) {
      // 收藏池不够时，拿推荐歌单里的第一张补足，保证有得刷。
      const rec = await invoke<{ playlists: Array<{ id: number }> }>('playlist.recommend', { limit: 3 }).catch(() => ({ playlists: [] }));
      const target = rec.playlists?.[0];
      if (target) {
        const detail = await invoke<{ tracks: Track[] }>('playlist.detail', { id: target.id }).catch(() => ({ tracks: [] }));
        push(sanitize(detail.tracks).slice(0, 16));
      }
    }
    pool.value = collected.slice(0, 24);
    if (pool.value[0]) void loadFeedLyric(pool.value[0]);
    // 如果当前正在播放的歌就在池子里，直接定位到它。
    const currentAt = pool.value.findIndex((t) => t.id === currentId.value);
    if (currentAt > 0) {
      activeIndex.value = currentAt;
      requestAnimationFrame(() => {
        const el = scroller.value;
        if (el) el.scrollTop = currentAt * el.clientHeight;
      });
    }
  } catch (error) {
    toast(error instanceof Error ? error.message : '刷歌加载失败', 'warning', 'error');
  } finally {
    loading.value = false;
  }
}

watch(
  [activeIndex, pool],
  ([index]) => {
    // 预取当前与前后各一首的歌词，滑动时歌词卡片不再出现等待。
    for (const offset of [0, 1, -1]) {
      const item = pool.value[index + offset];
      if (item) void loadFeedLyric(item);
    }
  },
  { immediate: true }
);

onMounted(() => {
  void load();
  const el = scroller.value;
  el?.addEventListener('scroll', onSettle, { passive: true });
});

onUnmounted(() => {
  scroller.value?.removeEventListener('scroll', onSettle);
  window.clearTimeout(settleTimer);
  window.clearTimeout(debounceTimer);
  cancelAnimationFrame(scrollFrame);
});

// 避免某些构建把未使用的导入摇掉时报错：显式引用一次。
void formatTime;
void emitTrackMenu;
export type { AudioStatusSnapshot };
</script>

<style scoped>
.feed {
  position: relative;
  height: 100%;
  min-height: 100%;
  overflow: hidden;
}
.feed-top {
  position: absolute;
  z-index: 5;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: calc(12px + var(--safe-top)) 16px 10px;
  pointer-events: none;
}
.feed-top > * {
  pointer-events: auto;
}
.feed-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: #fff;
  background: rgba(12, 14, 30, 0.36);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(16px);
}
.feed-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 0 4px rgba(74, 222, 128, 0.22);
  animation: pulseSoft 1.8s infinite;
}
.feed-count {
  font-size: 12px;
  opacity: 0.8;
}
.feed-top-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.feed-top .icon-btn {
  color: #fff;
  background: rgba(12, 14, 30, 0.36);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(16px);
}
.feed-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 38px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.86);
  background: rgba(12, 14, 30, 0.36);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(16px);
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.feed-chip:active {
  transform: scale(0.92);
}
.feed-chip.on {
  color: #1b1300;
  background: linear-gradient(120deg, #ffe08a, #f5b83d);
  border-color: transparent;
}

.feed-scroll {
  height: 100%;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  -webkit-overflow-scrolling: touch;
  scroll-behavior: smooth;
}
.feed-card {
  position: relative;
  height: 100%;
  min-height: 560px;
  scroll-snap-align: start;
  scroll-snap-stop: always;
  overflow: hidden;
  color: #fff;
  isolation: isolate;
}
.fc-bg {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: #0c0e1c;
}
.fc-bg-img {
  position: absolute;
  inset: -12%;
  width: 124%;
  height: 124%;
  object-fit: cover;
  filter: blur(46px) saturate(1.7) brightness(0.62);
  transform: scale(1.25) rotate(var(--fc-angle, 0deg));
  opacity: 0.86;
  transition: transform 1.2s var(--ease-out);
}
.feed-card.active .fc-bg-img {
  transform: scale(1.4) rotate(calc(var(--fc-angle, 0deg) + 14deg));
}
.fc-bg-veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(6, 8, 20, 0.5) 0%, rgba(6, 8, 20, 0.34) 34%, rgba(6, 8, 20, 0.86) 100%),
    linear-gradient(140deg, color-mix(in srgb, var(--fc-a) 38%, transparent), transparent 54%),
    linear-gradient(320deg, color-mix(in srgb, var(--fc-b) 34%, transparent), transparent 56%);
}
.fc-bg-aura {
  position: absolute;
  inset: -20%;
  background: radial-gradient(circle at 22% 18%, color-mix(in srgb, var(--fc-a) 55%, transparent), transparent 52%),
    radial-gradient(circle at 82% 62%, color-mix(in srgb, var(--fc-b) 46%, transparent), transparent 52%);
  filter: blur(10px);
  opacity: 0.6;
  animation: auraDrift 16s ease-in-out infinite;
  transition: opacity var(--dur-4) ease;
}
.feed-card.active .fc-bg-aura {
  opacity: 0.86;
}
.fc-noise {
  position: absolute;
  inset: 0;
  opacity: 0.06;
  background-image: radial-gradient(rgba(255, 255, 255, 0.9) 0.6px, transparent 0.6px);
  background-size: 5px 5px;
  mix-blend-mode: overlay;
}

.fc-body {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: calc(60px + var(--safe-top)) 22px 12px;
  overflow-y: auto;
  scrollbar-width: none;
}
.fc-meta-top {
  display: flex;
  align-items: center;
  gap: 8px;
}
.fc-index {
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.1em;
  opacity: 0.82;
}
.fc-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
}
.fc-cover-stage {
  position: relative;
  display: grid;
  place-items: center;
  margin: 10px 0 14px;
  padding: 4px 0;
}
.fc-ring {
  position: absolute;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.18);
  pointer-events: none;
}
.fc-ring-1 {
  width: 300px;
  height: 300px;
  animation: spinSlow 26s linear infinite;
  border-style: dashed;
}
.fc-ring-2 {
  width: 340px;
  height: 340px;
  border-color: rgba(255, 255, 255, 0.08);
  animation: spinReverse 40s linear infinite;
}
.fc-cover {
  animation: coverFloat 5.6s var(--ease-in-out) infinite;
  transition: transform 0.6s var(--ease-spring);
}
.feed-card:not(.active) .fc-cover {
  transform: scale(0.93);
}
.fc-cover-sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, transparent 30%, rgba(255, 255, 255, 0.32) 48%, transparent 62%);
  transform: translateX(-120%);
  animation: sheenMove 5.2s ease-in-out infinite;
  pointer-events: none;
}
.fc-now {
  position: absolute;
  left: 50%;
  bottom: -4px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
  color: #101223;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
}
.fc-now .eq {
  height: 12px;
  color: var(--fc-a);
}
.fc-now .eq i {
  width: 2.5px;
}
.fc-info {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fc-title {
  margin: 0;
  font-size: 26px;
  font-weight: 900;
  letter-spacing: -0.02em;
  line-height: 1.2;
  text-shadow: 0 3px 18px rgba(0, 0, 0, 0.4);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.fc-sub {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 13.5px;
  color: rgba(255, 255, 255, 0.8);
  max-width: 100%;
  padding: 0 14px;
}
.fc-artist {
  max-width: 46%;
  font-weight: 700;
  color: #fff;
}
.fc-dot {
  opacity: 0.6;
}
.fc-lyric {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 104px;
  margin: 10px 4px 8px;
  padding: 11px 16px;
  gap: 6px;
  border-radius: 22px;
  background: rgba(10, 12, 28, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(14px);
}
.fc-lyric.placeholder {
  align-items: center;
  justify-content: center;
  min-height: 76px;
}
.fc-lyric.placeholder .t-muted {
  color: rgba(255, 255, 255, 0.62);
}
.fc-line {
  display: flex;
  flex-direction: column;
  gap: 2px;
  opacity: 0.66;
  transition: opacity var(--dur-3) ease, transform var(--dur-3) var(--ease-spring);
}
.fc-line.hot {
  opacity: 1;
  transform: translateX(3px);
}
.fc-line-text {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  color: rgba(255, 255, 255, 0.92);
}
.fc-line.hot .fc-line-text {
  font-size: 17px;
  background: linear-gradient(100deg, #fff 0%, #fff 40%, color-mix(in srgb, var(--fc-b) 40%, #fff) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.fc-line-trans {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}
.fc-spectrum {
  margin: 0 6px 4px;
  height: 30px;
}
.fc-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: auto;
  padding-top: 4px;
}
.fc-play {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  margin-right: 6px;
  border-radius: 50%;
  color: #161a33;
  background: #fff;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.34), 0 0 0 8px rgba(255, 255, 255, 0.14);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.fc-play .ico {
  margin-left: 2px;
}
.fc-play:active {
  transform: scale(0.9);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3), 0 0 0 12px rgba(255, 255, 255, 0.1);
}
.fc-spin {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 3px solid rgba(22, 26, 51, 0.2);
  border-top-color: #161a33;
  animation: spinSlow 0.8s linear infinite;
}
.fc-act {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.92);
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(12px);
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.fc-act:active {
  transform: scale(0.86);
  background: rgba(255, 255, 255, 0.24);
}
.fc-act.liked {
  color: #ff6b81;
  background: rgba(255, 107, 129, 0.2);
  border-color: rgba(255, 107, 129, 0.4);
  animation: heartbeat 0.6s var(--ease-bounce);
}
.fc-swipe-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  margin-top: 18px;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.58);
  animation: swipeHint 2.4s ease-in-out infinite;
}
.feed-card:not(.active) .fc-swipe-hint {
  opacity: 0;
}
.feed-empty {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 0 36px 100px;
  text-align: center;
}
.feed-empty-orb {
  display: grid;
  place-items: center;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
  animation: floatSoft 4s var(--ease-in-out) infinite;
  margin-bottom: 6px;
}
.feed-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--bg);
  padding-top: 120px;
}

@keyframes coverFloat {
  0%,
  100% {
    transform: translateY(0) rotate(-1.5deg);
  }
  50% {
    transform: translateY(-10px) rotate(1.5deg);
  }
}
@keyframes sheenMove {
  0%,
  55% {
    transform: translateX(-130%) skewX(-16deg);
  }
  85%,
  100% {
    transform: translateX(130%) skewX(-16deg);
  }
}
</style>
