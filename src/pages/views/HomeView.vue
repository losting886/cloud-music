<template>
  <div class="page home">
    <!-- 顶部问候 -->
    <header class="page-head">
      <div class="page-head-main">
        <div class="page-kicker">
          <span class="kicker-dot"></span>
          {{ dateLine }}
        </div>
        <h1 class="home-title">{{ hello }}<span class="wave"><Icon name="sparkles" :size="19" /></span></h1>
      </div>
      <button class="icon-btn filled" aria-label="搜索" @click="openSearch()">
        <Icon name="search" :size="21" />
      </button>
      <button class="vip-chip" aria-label="会员中心" @click="go('vip')">
        <Icon name="crown" :size="16" />
        <span>{{ vipShort }}</span>
      </button>
    </header>

    <!-- 搜索条（QQ 音乐首页式） -->
    <button class="home-search" aria-label="搜索歌曲、歌手、专辑" @click="openSearch()">
      <span class="home-search-ico"><Icon name="search" :size="18" :stroke-width="2.4" /></span>
      <span class="home-search-text">搜索歌曲、歌手、专辑</span>
      <span class="home-search-hot"><Icon name="fire" :size="13" /> 热搜</span>
    </button>

    <!-- 会员横幅（QQ 音乐首页同款会员促销条） -->
    <button class="vip-strip" :class="{ active: vip?.active }" @click="go('vip')">
      <span class="vip-strip-ico"><Icon name="crown" :size="18" /></span>
      <span class="vip-strip-copy">
        <b class="ellipsis">{{ vipStripTitle }}</b>
        <small class="ellipsis">{{ vipStripSub }}</small>
      </span>
      <span class="vip-strip-go">{{ vip?.active ? '查看权益' : '立即开通' }}<Icon name="chevronRight" :size="13" /></span>
    </button>

    <!-- Hero：每日推荐 -->
    <section class="hero" :class="{ 'is-loading': loading }">
      <div class="hero-blob hero-blob-a"></div>
      <div class="hero-blob hero-blob-b"></div>
      <div class="hero-grid"></div>
      <div class="hero-copy">
        <span class="hero-kicker">
          <Icon name="sparkles" :size="14" />
          AURORA DAILY · {{ hasTaste ? '懂你的偏好' : '为你精选' }}
        </span>
        <h2 class="hero-title">{{ heroTitle }}</h2>
        <p class="hero-sub">{{ heroSub }}</p>
        <div class="hero-actions">
          <button class="hero-play" :disabled="!heroTracks.length" @click="playHero">
            <Icon :name="playingHero ? 'pause' : 'play'" :size="20" />
            <span>{{ playingHero ? '暂停' : '立即播放' }}</span>
          </button>
          <button class="hero-refresh" aria-label="换一批" @click="reload(true)">
            <Icon name="refresh" :size="18" :class="{ spinning: loading }" />
          </button>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <template v-if="heroTracks.length">
          <div v-for="(item, i) in heroTracks.slice(0, 3)" :key="item.id" class="hero-disc" :class="'d' + i">
            <Cover :src="item.cover" :size="i === 0 ? 112 : 86" :radius="26" :shadow="true" :gloss="true" />
          </div>
        </template>
        <div v-else class="hero-empty">
          <Icon name="disc" :size="64" :stroke-width="1.6" />
        </div>
      </div>
    </section>

    <!-- 快捷入口 -->
    <section class="quick stagger">
      <button v-for="item in quickEntries" :key="item.kind" class="quick-tile card" @click="openDetail({ kind: item.kind, id: item.kind, title: item.label, cover: '' })">
        <span class="quick-icon" :style="{ color: item.color, background: item.bg }">
          <Icon :name="item.icon" :size="22" />
        </span>
        <span class="quick-main">
          <span class="quick-label">{{ item.label }}</span>
          <span class="quick-count t-num">{{ item.count }}</span>
        </span>
        <Icon name="chevronRight" :size="16" class="quick-arrow" />
      </button>
    </section>

    <!-- 最近播放（QQ 音乐同款横滑卡片） -->
    <RecentStrip />

    <!-- 常用功能宫格（QQ 音乐式八宫格） -->
    <section class="fn-grid">
      <button
        v-for="(fn, i) in features"
        :key="fn.id"
        class="fn-item"
        :style="{ '--fn-color': fn.color, '--fn-bg': fn.bg, '--i': i }"
        @click="runFeature(fn.id)"
      >
        <span class="fn-ico"><Icon :name="fn.icon" :size="21" /></span>
        <span class="fn-label">{{ fn.label }}</span>
        <span v-if="fn.badge" class="fn-badge">{{ fn.badge }}</span>
      </button>
    </section>

    <!-- 推荐歌单 -->
    <section class="section">
      <div class="sec-head">
        <h2>推荐歌单 <span class="sec-badge">每日更新</span></h2>
        <button class="sec-more" @click="switchTab('discover')">全部<Icon name="chevronRight" :size="14" /></button>
      </div>
      <div v-if="loading && !feed.recommend.length" class="h-scroll">
        <div v-for="i in 3" :key="i" class="pl-card ghost">
          <div class="skeleton pl-cover"></div>
          <div class="skeleton" style="height: 14px; width: 82%; margin-top: 10px"></div>
          <div class="skeleton" style="height: 11px; width: 54%; margin-top: 6px"></div>
        </div>
      </div>
      <div v-else class="h-scroll stagger">
        <button
          v-for="pl in feed.recommend"
          :key="pl.id"
          class="pl-card"
          @click="openDetail({ kind: 'playlist', id: pl.id, title: pl.name, cover: pl.cover, subtitle: pl.creator })"
        >
          <div class="pl-cover-wrap">
            <Cover :src="pl.cover" :size="142" :radius="22" :shadow="true" :gloss="true" :request-size="512" />
            <span v-if="pl.playCount" class="pl-count">
              <Icon name="headphones" :size="11" />
              {{ formatCount(pl.playCount) }}
            </span>
            <span class="pl-play"><Icon name="play" :size="18" /></span>
          </div>
          <span class="pl-name clamp-2">{{ pl.name }}</span>
          <span class="pl-creator ellipsis">{{ pl.creator || '云音乐精选' }}</span>
        </button>
      </div>
    </section>

    <!-- 排行榜 -->
    <section v-if="feed.ranks.length" class="section">
      <div class="sec-head">
        <h2>排行榜 <span class="sec-badge">实时</span></h2>
        <span class="sec-meta">{{ feed.ranks.length }} 个榜单</span>
      </div>
      <div class="h-scroll stagger">
        <button
          v-for="(rank, index) in feed.ranks"
          :key="rank.id"
          class="rank-card card"
          @click="openDetail({ kind: 'toplist', id: rank.id, title: rank.name, cover: rank.cover, subtitle: rank.updateFrequency })"
        >
          <div class="rank-top">
            <Cover :src="rank.cover" :size="76" :radius="18" :shadow="true" />
            <span class="rank-no t-num">TOP {{ index + 1 }}</span>
          </div>
          <span class="rank-name ellipsis">{{ rank.name }}</span>
          <span class="rank-meta ellipsis">{{ rank.updateFrequency || '实时更新' }}</span>
          <span class="rank-play">{{ formatCount(rank.playCount || 0) }} 次播放</span>
        </button>
      </div>
    </section>

    <!-- 猜你喜欢（基于偏好与收藏池） -->
    <section v-if="feed.picks.length" class="section">
      <div class="sec-head">
        <h2>{{ feed.hasTaste ? '猜你喜欢' : '继续聆听' }}</h2>
        <button class="sec-more" @click="playPicks">
          <Icon name="play" :size="13" /> 播放全部
        </button>
      </div>
      <div class="picks card stagger">
        <TrackRow
          v-for="(item, index) in feed.picks.slice(0, 6)"
          :key="item.id"
          :track="item"
          :index="index"
          :active="item.id === currentId"
          :playing="isPlaying"
          @play="(t) => playFromPicks(t)"
          @more="emitMenu"
        />
      </div>
    </section>

    <!-- 新碟上架 -->
    <section v-if="feed.albums.length" class="section">
      <div class="sec-head">
        <h2>新碟上架</h2>
        <span class="sec-meta">本周 {{ feed.albums.length }} 张</span>
      </div>
      <div class="h-scroll stagger">
        <button
          v-for="album in feed.albums"
          :key="album.id"
          class="album-card"
          @click="openDetail({ kind: 'album', id: album.id, title: album.name, cover: album.cover, subtitle: album.creator })"
        >
          <div class="album-cover">
            <Cover :src="album.cover" :size="118" :radius="20" :shadow="true" :gloss="true" :request-size="512" />
            <span class="album-badge">NEW</span>
          </div>
          <span class="album-name ellipsis">{{ album.name }}</span>
          <span class="album-artist ellipsis">{{ album.creator }}</span>
        </button>
      </div>
    </section>

    <!-- 热搜词 -->
    <section v-if="feed.hot.length" class="section">
      <div class="sec-head">
        <h2>大家都在搜</h2>
        <span class="sec-meta">点击直达</span>
      </div>
      <div class="hot-wrap">
        <button v-for="(word, i) in feed.hot" :key="word" class="hot-chip" :class="{ top: i < 3 }" @click="openSearch(word)">
          <span class="hot-no t-num">{{ i + 1 }}</span>
          <span class="ellipsis">{{ word }}</span>
          <Icon v-if="i === 0" name="fire" :size="13" />
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import TrackRow from '../shared/TrackRow.vue';
import RecentStrip from '../shared/RecentStrip.vue';
import { formatCount, formatFullDate, formatMonthDay, greeting, weekdayCN } from '../shared/format';
import type { PlaylistRef, Track } from '../shared/types';
import {
  currentId,
  downloads,
  emitTrackMenu as emitMenu,
  favoriteIds,
  go,
  invoke,
  isPlaying,
  library,
  openDetail,
  openSearch,
  playQueue,
  player,
  setSleepTimer,
  sleepMinutes,
  switchTab,
  toast,
  togglePlay,
  vip
} from '../shared/store';

/**
 * 首页（HomeView）。
 *
 * 问候 + 每日推荐 Hero + 四个快捷入口 + 推荐歌单 / 排行榜 / 猜你喜欢 / 新碟 / 热搜。
 * 所有内容一次 `home.feed` 并行拉齐，减少首屏往返；加载过程有骨架屏，不跳动。
 */
interface HomeFeed {
  recommend: PlaylistRef[];
  ranks: PlaylistRef[];
  albums: PlaylistRef[];
  hot: string[];
  picks: Track[];
  hasTaste: boolean;
}

const feed = ref<HomeFeed>({ recommend: [], ranks: [], albums: [], hot: [], picks: [], hasTaste: false });
const loading = ref(false);

const dateLine = computed(() => `${formatMonthDay(Date.now())} · ${weekdayCN(Date.now())} · 云音乐极光`);
const hello = computed(() => {
  const h = greeting();
  const tail: Record<string, string> = { 早上好: '，元气满满', 上午好: '，听点好的', 中午好: '，午间小憩', 下午好: '，充充电', 晚上好: '，放松一下', 夜深了: '，轻声慢听' };
  return (h + (tail[h] ?? '')) as string;
}).value;

const heroTracks = computed(() => {
  const favs = library.value.favorites.slice(0, 3);
  if (favs.length >= 2) return favs;
  return feed.value.picks.slice(0, 3);
});
const hasTaste = computed(() => feed.value.hasTaste);
const heroTitle = computed(() => (heroTracks.value.length ? '此刻，听点对的' : '把喜欢的歌收集起来'));
const heroSub = computed(() =>
  heroTracks.value.length
    ? hasTaste.value
      ? '按你的收藏与听歌偏好重新排序，每一首都很合拍。'
      : '从你的收藏和最近播放里挑了几首，先听为快。'
    : '点亮歌曲右侧的小红心，这里就会长成你的专属电台。'
);
const playingHero = computed(() => {
  const first = heroTracks.value[0];
  return Boolean(first && currentId.value === first.id && isPlaying.value);
});

const quickEntries = computed(() => [
  { kind: 'local' as const, label: '我喜欢的音乐', icon: 'heartFill', color: '#ff4d6d', bg: 'color-mix(in srgb, #ff4d6d 14%, transparent)', count: favoriteIds.value.size },
  { kind: 'history' as const, label: '最近播放', icon: 'history', color: 'var(--p-primary)', bg: 'color-mix(in srgb, var(--p-primary) 14%, transparent)', count: library.value.history.length },
  { kind: 'downloads' as const, label: '本地下载', icon: 'downloadDone', color: '#18b981', bg: 'color-mix(in srgb, #18b981 14%, transparent)', count: downloads.value.length },
  { kind: 'saved' as const, label: '我的收藏', icon: 'bookmark', color: '#f5a524', bg: 'color-mix(in srgb, #f5a524 16%, transparent)', count: library.value.savedPlaylists.length + library.value.savedAlbums.length + library.value.savedArtists.length }
]);

/** 八宫格功能入口：图标、渐变底与一枚可选角标，全部走既有能力，不新增常驻负担。 */
const features = computed(() => {
  const sleep = sleepMinutes.value;
  return [
    { id: 'daily', label: '每日推荐', icon: 'calendar', color: '#ff5e7a', bg: 'linear-gradient(135deg, #ff8fa3, #ff4d6d)' },
    { id: 'radio', label: '随心听', icon: 'shuffle', color: '#7c5cff', bg: 'linear-gradient(135deg, #a78bfa, #6d5cff)' },
    { id: 'ranks', label: '排行榜', icon: 'chart', color: '#ff8a3d', bg: 'linear-gradient(135deg, #ffb36b, #ff7a45)' },
    { id: 'overlay', label: '悬浮歌词', icon: 'overlay', color: '#2f95ff', bg: 'linear-gradient(135deg, #6fc3ff, #2f80ff)' },
    { id: 'vip', label: '会员中心', icon: 'crown', color: '#d99a1e', bg: 'linear-gradient(135deg, #ffe08a, #e0a93b)' },
    { id: 'report', label: '听歌报告', icon: 'stats', color: '#12b886', bg: 'linear-gradient(135deg, #5ee6b0, #12b886)' },
    { id: 'skin', label: '主题装扮', icon: 'palette', color: '#e64980', bg: 'linear-gradient(135deg, #ff9ac1, #e64980)' },
    { id: 'sleep', label: sleep ? `定时 ${sleep} 分` : '定时关闭', icon: 'moonStar', color: '#5c6ac4', bg: 'linear-gradient(135deg, #93a0ff, #5c6ac4)', badge: sleep ? 'on' : '' }
  ];
});

function runFeature(id: string): void {
  if (id === 'daily') {
    if (feed.value.picks.length) void playQueue(feed.value.picks, 0);
    else toast('每日推荐还在路上，稍后再试', 'calendar');
  } else if (id === 'radio') {
    const pool = [...feed.value.picks, ...library.value.favorites].slice(0, 40);
    if (!pool.length) return;
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    void playQueue(shuffled, 0);
    toast('随心听：已为你打乱播放队列', 'shuffle', 'success');
  } else if (id === 'ranks') {
    const first = feed.value.ranks[0];
    if (first) openDetail({ kind: 'toplist', id: first.id, title: first.name, cover: first.cover, subtitle: first.updateFrequency || '每日更新' });
    else switchTab('discover');
  } else if (id === 'overlay') {
    go('settings');
    toast('在「设置 → 悬浮歌词窗」开启跨应用歌词', 'overlay');
  } else if (id === 'vip') {
    go('vip');
  } else if (id === 'report') {
    go('report');
  } else if (id === 'skin') {
    go('settings');
  } else if (id === 'sleep') {
    const cur = sleepMinutes.value;
    const next = cur === 0 ? 15 : cur === 15 ? 30 : cur === 30 ? 60 : 0;
    setSleepTimer(next);
  }
}

const vipShort = computed(() => {
  const v = vip.value;
  if (!v) return '会员';
  if (!v.active) return '开通会员';
  if (v.plan === 'plus') return 'Plus';
  if (v.plan === 'trial') return '体验中';
  return '黑胶';
});

const vipStripTitle = computed(() =>
  vip.value?.active ? `${vip.value.planLabel} · 极光畅听生效中` : '黑胶会员 · 畅听无损与 VIP 专享'
);
const vipStripSub = computed(() => {
  const v = vip.value;
  if (!v) return '每日签到攒积分 · 成长等级与专属权益';
  if (v.active) return `有效期至 ${formatFullDate(v.expiresAt)} · 剩余 ${v.daysLeft} 天 · ${v.levelLabel}`;
  return `新用户可领 ${v.trialDays} 天畅听体验 · 签到攒积分`;
});

let feedCache: HomeFeed | null = null;

async function reload(force = false): Promise<void> {
  if (loading.value && !force) return;
  if (!force && feedCache) {
    feed.value = feedCache;
    return;
  }
  loading.value = true;
  try {
    const data = await invoke<HomeFeed>('home.feed', { limit: 10 });
    feedCache = data;
    feed.value = {
      recommend: Array.isArray(data.recommend) ? data.recommend : [],
      ranks: Array.isArray(data.ranks) ? data.ranks : [],
      albums: Array.isArray(data.albums) ? data.albums : [],
      hot: Array.isArray(data.hot) ? data.hot : [],
      picks: Array.isArray(data.picks) ? data.picks : [],
      hasTaste: Boolean(data.hasTaste)
    };
    if (force) toast('已为你换一批推荐', 'sparkles');
  } catch (error) {
    toast(error instanceof Error ? error.message : '首页加载失败', 'warning', 'error');
  } finally {
    loading.value = false;
  }
}

function playHero(): void {
  const first = heroTracks.value[0];
  if (!first) return;
  if (playingHero.value) {
    togglePlay();
    return;
  }
  void playQueue(heroTracks.value, 0);
}

function playPicks(): void {
  if (feed.value.picks.length) void playQueue(feed.value.picks, 0);
}

function playFromPicks(track: Track): void {
  const index = feed.value.picks.findIndex((item) => item.id === track.id);
  void playQueue(feed.value.picks, Math.max(0, index));
}

onMounted(() => {
  void reload();
});

// 首页再次被激活时若数据为空（例如首次加载失败）自动重试一次。
defineExpose({ reload, player });
</script>

<style scoped>
.home-title {
  margin: 4px 0 0;
  font-size: 23px;
  font-weight: 900;
  letter-spacing: -0.035em;
  line-height: 1.22;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.home-title .wave {
  display: inline-block;
  margin-left: 4px;
  animation: wiggle 2.4s var(--ease-in-out) infinite;
  transform-origin: 70% 70%;
}
.kicker-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--p-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--p-primary) 18%, transparent);
  animation: pulseSoft 2s infinite;
}
.vip-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 38px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  color: #5b3a06;
  background: linear-gradient(120deg, var(--gold-2), var(--gold));
  box-shadow: 0 4px 14px rgba(196, 140, 36, 0.3);
  transition: transform var(--dur-2) var(--ease-spring);
  flex: none;
}
.vip-chip:active {
  transform: scale(0.92) rotate(-2deg);
}

/* 搜索条：胶囊玻璃质感，左侧放大镜 + 占位文案 + 右侧热搜入口 */
.home-search {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 46px;
  padding: 0 8px 0 10px;
  border-radius: 17px;
  text-align: left;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-xs);
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
  transition: transform var(--dur-2) var(--ease-spring), border-color var(--dur-2) ease, box-shadow var(--dur-2) ease;
}
.home-search:active {
  transform: scale(0.985);
  border-color: color-mix(in srgb, var(--p-primary) 34%, var(--line));
}
.home-search-ico {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 11px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.home-search-text {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.home-search-hot {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
  height: 30px;
  padding: 0 11px;
  border-radius: 12px;
  font-size: 11.5px;
  font-weight: 800;
  color: #c2410c;
  background: linear-gradient(120deg, rgba(255, 138, 91, 0.2), rgba(255, 94, 122, 0.16));
}

/* Hero */
.hero {
  position: relative;
  display: flex;
  align-items: stretch;
  gap: 8px;
  min-height: 178px;
  padding: 20px 18px;
  border-radius: 30px;
  color: #fff;
  background: var(--p-gradient);
  background-size: 180% 180%;
  box-shadow: 0 18px 40px color-mix(in srgb, var(--p-primary) 36%, transparent);
  overflow: hidden;
  isolation: isolate;
  animation: gradientFlow 9s ease infinite;
}
.hero.is-loading {
  opacity: 0.92;
}
.hero-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(4px);
  pointer-events: none;
  z-index: -1;
}
.hero-blob-a {
  width: 210px;
  height: 210px;
  right: -60px;
  top: -80px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.36), transparent 66%);
  animation: floatSlow 11s ease-in-out infinite;
}
.hero-blob-b {
  width: 170px;
  height: 170px;
  left: -50px;
  bottom: -90px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.2), transparent 68%);
  animation: floatSlow 14s ease-in-out infinite reverse;
}
.hero-grid {
  position: absolute;
  inset: 0;
  z-index: -1;
  opacity: 0.16;
  background-image: linear-gradient(rgba(255, 255, 255, 0.6) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.6) 1px, transparent 1px);
  background-size: 26px 26px;
  mask-image: linear-gradient(120deg, transparent 20%, #000 100%);
  -webkit-mask-image: linear-gradient(120deg, transparent 20%, #000 100%);
}
.hero-copy {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
}
.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
  opacity: 0.9;
}
.hero-kicker .ico {
  animation: starTwinkle 2.2s infinite;
}
.hero-title {
  margin: 0;
  font-size: 25px;
  font-weight: 900;
  letter-spacing: -0.02em;
  line-height: 1.16;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
}
.hero-sub {
  margin: 0;
  max-width: 200px;
  font-size: 12px;
  line-height: 1.5;
  opacity: 0.88;
}
.hero-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}
.hero-play {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 42px;
  padding: 0 18px 0 14px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 800;
  color: var(--p-primary);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.16);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.hero-play:active {
  transform: scale(0.93);
}
.hero-play:disabled {
  opacity: 0.6;
}
.hero-refresh {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  color: #fff;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(8px);
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.hero-refresh:active {
  transform: scale(0.88) rotate(40deg);
  background: rgba(255, 255, 255, 0.3);
}
.hero-refresh .spinning {
  animation: spinSlow 0.8s linear infinite;
}
.hero-art {
  position: relative;
  width: 128px;
  flex: none;
  display: grid;
  place-items: center;
}
.hero-disc {
  position: absolute;
  transition: transform var(--dur-4) var(--ease-spring);
}
.hero-disc.d0 {
  z-index: 3;
  transform: translate(-10px, 2px) rotate(-6deg);
  animation: bob 4.2s var(--ease-in-out) infinite;
}
.hero-disc.d1 {
  z-index: 2;
  transform: translate(36px, -26px) rotate(9deg) scale(0.9);
  opacity: 0.9;
}
.hero-disc.d2 {
  z-index: 1;
  transform: translate(30px, 34px) rotate(-12deg) scale(0.86);
  opacity: 0.82;
}
.hero-empty {
  display: grid;
  place-items: center;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.85);
  background: rgba(255, 255, 255, 0.14);
  border: 2px dashed rgba(255, 255, 255, 0.36);
  animation: spinSlow 18s linear infinite;
}

/* 快捷入口 */
.quick {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.quick-tile {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 10px 12px 12px;
  border-radius: 20px;
  text-align: left;
}
.quick-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 14px;
  flex: none;
  transition: transform var(--dur-3) var(--ease-spring);
}
.quick-tile:active .quick-icon {
  transform: scale(1.08) rotate(-6deg);
}
.quick-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.quick-label {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.quick-count {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}
.quick-arrow {
  color: var(--muted-2);
  transition: transform var(--dur-2) var(--ease-spring);
}
.quick-tile:active .quick-arrow {
  transform: translateX(3px);
}

.section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sec-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  margin-left: 6px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
  vertical-align: 2px;
}
.sec-meta {
  font-size: 12px;
  color: var(--muted);
}

/* 歌单卡 */
.pl-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 142px;
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring);
}
.pl-card:active {
  transform: scale(0.96);
}
.pl-card.ghost {
  pointer-events: none;
}
.pl-cover-wrap {
  position: relative;
  width: 142px;
  height: 142px;
  margin-bottom: 6px;
}
.pl-cover {
  width: 142px;
  height: 142px;
  border-radius: 22px;
}
.pl-count {
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: #fff;
  background: rgba(10, 12, 28, 0.42);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.18);
}
.pl-play {
  position: absolute;
  right: 9px;
  bottom: 9px;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  color: var(--p-primary);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  transform: scale(0.7) translateY(6px);
  opacity: 0;
  transition: transform var(--dur-3) var(--ease-spring), opacity var(--dur-2) ease;
}
.pl-play .ico {
  margin-left: 2px;
}
.pl-card:active .pl-play,
.pl-card:hover .pl-play {
  opacity: 1;
  transform: scale(1) translateY(0);
}
.pl-name {
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.34;
  color: var(--ink);
}
.pl-creator {
  font-size: 11.5px;
  color: var(--muted);
}

/* 排行榜卡 */
.rank-card {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 172px;
  padding: 12px;
  text-align: left;
  border-radius: 24px;
}
.rank-top {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 8px;
}
.rank-no {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: #fff;
  padding: 3px 7px;
  border-radius: 999px;
  background: var(--p-gradient);
  box-shadow: 0 3px 8px color-mix(in srgb, var(--p-primary) 36%, transparent);
}
.rank-name {
  font-size: 14px;
  font-weight: 800;
  color: var(--ink);
}
.rank-meta {
  font-size: 11.5px;
  color: var(--muted);
}
.rank-play {
  margin-top: 4px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--p-primary);
}

/* 猜你喜欢 */
.picks {
  padding: 6px 12px;
  border-radius: 26px;
}

/* 新碟 */
.album-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 118px;
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring);
}
.album-card:active {
  transform: scale(0.95) rotate(-1deg);
}
.album-cover {
  position: relative;
  margin-bottom: 6px;
}
.album-badge {
  position: absolute;
  left: 8px;
  top: 8px;
  height: 20px;
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: #fff;
  background: linear-gradient(120deg, #ff5a6e, #ff8a5b);
  box-shadow: 0 3px 8px rgba(255, 90, 110, 0.36);
}
.album-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}
.album-artist {
  font-size: 11.5px;
  color: var(--muted);
}

/* 热搜 */
.hot-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.hot-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  max-width: 100%;
  padding: 0 14px 0 8px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-2);
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-xs);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, border-color var(--dur-2) ease;
}
.hot-chip:active {
  transform: scale(0.94);
  color: var(--p-primary);
  border-color: color-mix(in srgb, var(--p-primary) 36%, transparent);
}
.hot-no {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 900;
  color: var(--muted);
  background: var(--surface-3);
  flex: none;
}
.hot-chip.top {
  color: var(--ink);
  font-weight: 800;
}
.hot-chip.top .hot-no {
  color: #fff;
  background: linear-gradient(135deg, #ff6a5b, #ff3d7f);
  box-shadow: 0 3px 8px rgba(255, 70, 100, 0.3);
}
.hot-chip .ico {
  color: #ff5a3c;
  animation: heartbeat 1.8s infinite;
}

/* ---------- 八宫格功能 ---------- */
.fn-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px 4px;
  padding: 4px 2px 2px;
}
.fn-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 2px 4px;
  border-radius: 18px;
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.fn-item:active {
  transform: scale(0.9);
  background: var(--surface-3);
}
.fn-ico {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 17px;
  color: #fff;
  background: var(--fn-bg);
  box-shadow: 0 8px 18px color-mix(in srgb, var(--fn-color) 30%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.4);
  animation: fnFloat 4.8s var(--ease-in-out) infinite;
  animation-delay: calc(var(--i, 0) * -0.42s);
  transition: transform var(--dur-3) var(--ease-spring);
}
.fn-item:active .fn-ico {
  transform: scale(1.08) rotate(-4deg);
}
.fn-label {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-2);
  white-space: nowrap;
  letter-spacing: 0.01em;
}
.fn-badge {
  position: absolute;
  top: 5px;
  right: 50%;
  margin-right: -30px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 800;
  color: #fff;
  background: var(--p-primary);
  box-shadow: 0 2px 6px color-mix(in srgb, var(--p-primary) 40%, transparent);
}
@keyframes fnFloat {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-3px);
  }
}

/* ---------- 会员促销条 ---------- */
.vip-strip {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 56px;
  margin-top: 12px;
  padding: 0 10px 0 12px;
  border-radius: 18px;
  text-align: left;
  overflow: hidden;
  color: #5a3a06;
  background: linear-gradient(112deg, #fff4d6 0%, #ffe3a6 48%, #ffd0c2 100%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 0 8px 22px rgba(224, 164, 48, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.75);
  transition: transform var(--dur-2) var(--ease-spring);
}
.vip-strip::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, 0.55) 46%, transparent 62%);
  background-size: 240% 100%;
  animation: vipStripShine 5.2s ease-in-out infinite;
  pointer-events: none;
}
.vip-strip:active {
  transform: scale(0.985);
}
.vip-strip.active {
  color: #4a2f05;
  background: linear-gradient(112deg, #ffe9b0 0%, #ffd27a 52%, #ffbe9c 100%);
}
.vip-strip-ico {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 12px;
  color: #fff;
  background: linear-gradient(135deg, #ffcb5c, #e8961f);
  box-shadow: 0 4px 12px rgba(216, 144, 26, 0.42);
}
.vip-strip-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  position: relative;
  z-index: 1;
}
.vip-strip-copy b {
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.01em;
}
.vip-strip-copy small {
  font-size: 10.5px;
  font-weight: 600;
  opacity: 0.72;
}
.vip-strip-go {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 1px;
  flex: none;
  height: 28px;
  padding: 0 6px 0 11px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(120deg, #f0a629, #e07d1a);
  box-shadow: 0 4px 10px rgba(214, 128, 22, 0.36);
}
@keyframes vipStripShine {
  0%,
  62% {
    background-position: 120% 0;
  }
  100% {
    background-position: -120% 0;
  }
}
</style>
