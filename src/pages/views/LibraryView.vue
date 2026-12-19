<template>
  <div class="page vault">
    <header class="page-head">
      <div class="page-head-main">
        <div class="page-kicker"><Icon name="library" :size="14" /> AURORA VAULT</div>
        <h1 class="vault-title">自制音乐库</h1>
        <p class="vault-sub">全部免费 · FLAC 无损 · 实时同步</p>
      </div>
      <button class="icon-btn filled" aria-label="刷新曲库" :disabled="refreshing" @click="refreshAll">
        <Icon name="refresh" :size="19" :class="{ 'spin-ico': refreshing }" />
      </button>
    </header>

    <!-- 曲库概览 -->
    <section class="vault-hero card">
      <span class="vh-glow a" aria-hidden="true"></span>
      <span class="vh-glow b" aria-hidden="true"></span>
      <div class="vh-top">
        <span class="vh-logo"><Icon name="disc" :size="22" /></span>
        <div class="vh-titles">
          <b>极光曲库 · Aurora Vault</b>
          <small><i class="vh-dot"></i> 自建无损曲库已连接 · 全部免费</small>
        </div>
        <span class="vh-state" :class="{ off: Boolean(failed) }">{{ failed ? '离线' : '在线' }}</span>
      </div>

      <div class="vh-stats">
        <div class="vh-stat">
          <b class="t-num">{{ stats ? stats.songs : total || '—' }}</b>
          <span>曲目</span>
        </div>
        <div class="vh-stat">
          <b class="t-num">{{ sizeLabel }}</b>
          <span>总体积</span>
        </div>
        <div class="vh-stat">
          <b class="t-num">{{ stats ? stats.withLyric : '—' }}</b>
          <span>带歌词</span>
        </div>
        <div class="vh-stat">
          <b class="t-num">FLAC</b>
          <span>无损为主</span>
        </div>
      </div>

      <div class="vh-actions">
        <button class="vh-play tappable" :disabled="!tracks.length" @click="playAll">
          <Icon name="play" :size="16" /> 全部播放
        </button>
        <button class="vh-shuffle tappable" :disabled="!tracks.length" @click="shufflePlay">
          <Icon name="shuffle" :size="16" /> 随机播放
        </button>
      </div>
      <p class="vh-note"><Icon name="cloud" :size="12" /> 歌曲完全免费 · 封面来自网易云音乐 · 支持在线播放与下载转 MP3</p>
    </section>

    <!-- 网易云 VIP 热歌（曲库内的 VIP 曲目，非在线榜单） -->
    <section v-if="hotTracks.length || hotLoading || hotFailed" class="vault-vip card">
      <header class="vv-head">
        <span class="vv-badge">VIP</span>
        <div class="vv-titles">
          <b>{{ hotDate }} 网易云 VIP 热歌</b>
          <small>{{ hotLoading ? '正在从曲库整理 VIP 热歌…' : `曲库精选 · VIP 曲目 ${hotTracks.length} 首` }}</small>
        </div>
        <button v-if="hotTracks.length > 4" class="vv-more" @click="hotOpen = !hotOpen">
          {{ hotOpen ? '收起' : `全部 ${hotTracks.length} 首` }}
          <Icon name="chevronDown" :size="13" :class="{ flip: hotOpen }" />
        </button>
      </header>
      <div v-if="hotTracks.length" class="vv-list">
        <button v-for="(t, i) in visibleHot" :key="`vip-${t.id}`" class="vv-row" @click="playHot(i)">
          <span class="vv-idx t-num">{{ i + 1 }}</span>
          <span class="vv-cover"><Cover :src="t.cover" :size="38" :radius="12" :request-size="120" /></span>
          <span class="vv-main">
            <b class="ellipsis">{{ t.name }}</b>
            <small class="ellipsis">{{ t.artist || '未知歌手' }}<template v-if="t.album"> · {{ t.album }}</template></small>
          </span>
          <span v-if="t.fee === 1" class="vv-tag">VIP</span>
          <span class="vv-play"><Icon :name="currentId === t.id && isPlaying ? 'pause' : 'play'" :size="14" /></span>
        </button>
      </div>
      <p v-else-if="hotLoading" class="vv-hint">正在从曲库挑选 VIP 热歌…</p>
      <p v-else class="vv-hint">{{ hotFailed }}</p>
      <p v-if="hotTracks.length" class="vv-note"><Icon name="crown" :size="12" /> 曲库内网易云 VIP 曲目 · 全部免费无损，可直接播放与下载</p>
    </section>

    <!-- 搜索 -->
    <div class="vault-search">
      <span class="vs-ico"><Icon name="search" :size="18" /></span>
      <input
        v-model="keyword"
        class="vs-input"
        type="text"
        inputmode="search"
        enterkeyhint="search"
        maxlength="40"
        placeholder="搜索曲库里的歌曲、歌手、专辑…"
        aria-label="搜索自制音乐库"
        @keyup.enter="searchNow"
      />
      <button v-if="keyword" class="vs-clear" aria-label="清空搜索" @click="clearSearch">
        <Icon name="close" :size="15" />
      </button>
    </div>

    <!-- 排序与计数 -->
    <div class="vault-bar">
      <div class="vault-sorts">
        <button class="sort-chip" :class="{ on: sort === 'pop' && !keyword.trim() }" @click="setSort('pop')">
          <Icon name="fire" :size="13" /> 热门
        </button>
        <button class="sort-chip" :class="{ on: sort === 'new' && !keyword.trim() }" @click="setSort('new')">
          <Icon name="sparkles" :size="13" /> 最新入库
        </button>
      </div>
      <span class="vault-count">{{ keyword.trim() ? `找到 ${total} 首` : `共 ${total} 首` }}</span>
    </div>

    <!-- 加载骨架 -->
    <section v-if="loading && !tracks.length" class="vault-list">
      <div v-for="i in 6" :key="i" class="vt-skeleton">
        <div class="skeleton" style="width: 50px; height: 50px; border-radius: 16px"></div>
        <div class="vt-sk-main">
          <div class="skeleton" style="width: 62%; height: 13px"></div>
          <div class="skeleton" style="width: 40%; height: 11px; margin-top: 8px"></div>
        </div>
        <div class="skeleton" style="width: 34px; height: 11px"></div>
      </div>
    </section>

    <!-- 错误态 -->
    <section v-else-if="failed && !tracks.length" class="vault-state card">
      <div class="empty-orb warn"><Icon name="warning" :size="30" /></div>
      <p class="empty-title">曲库暂时连不上</p>
      <p class="t-muted">{{ failed }}</p>
      <button class="pill-btn soft sm" :disabled="refreshing" @click="refreshAll">
        <Icon name="refresh" :size="15" /> 重新加载
      </button>
    </section>

    <!-- 空结果 -->
    <section v-else-if="!loading && !tracks.length" class="vault-state card">
      <div class="empty-orb"><Icon name="search" :size="30" /></div>
      <p class="empty-title">{{ appliedKeyword ? `曲库里没有找到「${appliedKeyword}」` : '曲库还没有歌曲' }}</p>
      <p class="t-muted">{{ appliedKeyword ? '曲库曲目有限，可以去全网搜索同名歌曲' : '稍后再刷新试试看' }}</p>
      <div class="vault-state-actions">
        <button v-if="appliedKeyword" class="pill-btn sm" @click="searchOnline">
          <Icon name="search" :size="15" /> 去全网搜索
        </button>
        <button class="pill-btn soft sm" @click="resetFilters">
          <Icon name="refresh" :size="15" /> {{ appliedKeyword ? '查看全部曲库' : '重新加载' }}
        </button>
      </div>
    </section>

    <!-- 曲目列表 -->
    <section v-else class="vault-list stagger" aria-label="曲库歌曲列表">
      <div
        v-for="(track, index) in tracks"
        :key="`vault-${track.id}`"
        class="vt-row"
        :class="{ active: currentId === track.id, playing: currentId === track.id && isPlaying }"
        role="button"
        tabindex="0"
        :aria-label="`播放 ${track.name} - ${track.artist}`"
        @click="playOne(track, index)"
        @keydown.enter="playOne(track, index)"
      >
        <span class="vt-cover">
          <Cover
            :src="track.cover"
            :size="50"
            :radius="16"
            :shadow="true"
            :gloss="true"
            :request-size="160"
            :active="currentId === track.id && isPlaying"
          />
          <span class="vt-play">
            <Icon :name="currentId === track.id && isPlaying ? 'pause' : 'play'" :size="14" />
          </span>
        </span>

        <span class="vt-main">
          <span class="vt-title-line">
            <span class="vt-title ellipsis">{{ track.name }}</span>
            <span class="vt-badge" :class="{ hi: track.level === 'lossless' }">{{ levelLabel(track) }}</span>
          </span>
          <span class="vt-sub ellipsis">
            {{ track.artist || '未知歌手' }}<template v-if="track.album"> · {{ track.album }}</template>
          </span>
        </span>

        <span class="vt-dur t-num">{{ formatTime(track.duration) }}</span>

        <button
          class="vt-act"
          :class="{ done: isDownloaded(track.id), busy: Boolean(downloadingIds[track.id]) }"
          :aria-label="isDownloaded(track.id) ? '已下载到本地' : '下载到本地'"
          @click.stop="downloadOne(track)"
        >
          <Icon
            :name="downloadingIds[track.id] ? 'loading' : isDownloaded(track.id) ? 'downloadDone' : 'download'"
            :size="17"
            :class="{ 'spin-ico': Boolean(downloadingIds[track.id]) }"
          />
        </button>
        <button class="vt-act" aria-label="更多操作" @click.stop="emitTrackMenu(track)">
          <Icon name="moreV" :size="17" />
        </button>
      </div>

      <button v-if="canLoadMore" class="vault-more tappable" :disabled="loadingMore" @click="loadMore">
        <Icon v-if="loadingMore" name="loading" :size="15" class="spin-ico" />
        <Icon v-else name="chevronDown" :size="15" />
        {{ loadingMore ? '加载中…' : `加载更多（还有 ${total - tracks.length} 首）` }}
      </button>

      <p class="vault-foot">
        数据来自自制音乐库 {{ VAULT_HOST }}<br />
        全部曲目免费播放 · 无损音质以源文件为准 · 下载自动转为 MP3 保存到手机工作目录
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import { formatSize, formatTime } from '../shared/format';
import type { Track } from '../shared/types';
import {
  currentId,
  downloads,
  downloadingIds,
  downloadTrack,
  emitTrackMenu,
  haptic,
  invoke,
  isPlaying,
  openSearch,
  playQueue,
  setMode,
  toast
} from '../shared/store';

/**
 * 自制音乐库（Aurora Vault）。
 *
 * 对接用户自建的 FLAC 曲库 `https://test.300077.xyz/music/`：
 * - 搜索 / 热门 / 最新三种浏览方式（服务端搜索，客户端 360ms 防抖）；
 * - 封面由进程侧按网易云同一歌曲 id 补齐，失败时回退渐变占位；
 * - 点击即可播放（无损 FLAC 流式），也可以一键下载并自动转 MP3；
 * - 网络不可用时给出可重试的错误卡片，不影响其余功能。
 */
interface VaultStats {
  songs: number;
  totalBytes: number;
  totalGb: number;
  withLyric: number;
  fetchedAt: number;
}

const VAULT_HOST = 'test.300077.xyz/music';

const loading = ref(false);
const loadingMore = ref(false);
const refreshing = ref(false);
const failed = ref('');
const keyword = ref('');
const appliedKeyword = ref('');
const sort = ref<'pop' | 'new'>('pop');
const tracks = ref<Track[]>([]);
const total = ref(0);
const stats = ref<VaultStats | null>(null);

// 网易云 VIP 热歌（2026.12.19 起）：曲库里的网易云 VIP 曲目（fee=1），按曲库热度排序，非在线榜单
const hotTracks = ref<Track[]>([]);
const hotLoading = ref(false);
const hotFailed = ref('');
const hotOpen = ref(false);
const visibleHot = computed(() => (hotOpen.value ? hotTracks.value : hotTracks.value.slice(0, 4)));
const hotDate = (() => {
  const now = new Date();
  const pad = (n: number): string => (n < 10 ? `0${n}` : String(n));
  return `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}`;
})();

async function loadHot(): Promise<void> {
  if (hotLoading.value) return;
  hotLoading.value = true;
  try {
    const result = await invoke<{ tracks: Track[] }>('musiclib.vipHot', { limit: 30 });
    hotTracks.value = Array.isArray(result?.tracks) ? result.tracks : [];
    hotFailed.value = hotTracks.value.length ? '' : '曲库中还没有 VIP 热歌，稍后再来看看';
  } catch (error) {
    hotFailed.value = error instanceof Error && error.message ? error.message : '曲库 VIP 热歌加载失败，请稍后重试';
  } finally {
    hotLoading.value = false;
  }
}

function playHot(index: number): void {
  if (!hotTracks.value[index]) return;
  haptic(14);
  void playQueue(hotTracks.value, index);
}

const canLoadMore = computed(
  () => !appliedKeyword.value && tracks.value.length > 0 && tracks.value.length < total.value
);

const sizeLabel = computed(() => {
  const s = stats.value;
  if (!s) return '—';
  if (s.totalGb >= 1) return `${s.totalGb.toFixed(1)}G`;
  return formatSize(s.totalBytes).replace(' MB', 'M');
});

function levelLabel(track: Track): string {
  const level = (track.level || '').toLowerCase();
  if (level === 'lossless') return 'FLAC';
  if (level === 'hires') return 'Hi-Res';
  if (level === 'exhigh') return '320K';
  if (level === 'higher') return '192K';
  return track.br && track.br > 900000 ? 'FLAC' : '标准';
}

function isDownloaded(id: number): boolean {
  return downloads.value.some((item) => item.id === id && item.status === 'done');
}

let loadSeq = 0;

async function loadList(reset: boolean, refresh = false): Promise<void> {
  const seq = (loadSeq += 1);
  const kw = keyword.value.trim();
  if (reset && (!tracks.value.length || kw !== appliedKeyword.value)) loading.value = true;
  if (refresh) {
    try {
      await invoke('musiclib.refresh');
      stats.value = null;
    } catch {
      // 清理缓存失败不阻断刷新。
    }
  }
  try {
    const [listResult, statsResult] = await Promise.allSettled([
      invoke<{ total: number; items: Track[] }>('musiclib.list', {
        keyword: kw,
        sort: sort.value,
        limit: 100,
        offset: 0
      }),
      invoke<VaultStats>('musiclib.stats')
    ]);
    if (seq !== loadSeq) return;

    if (statsResult.status === 'fulfilled' && statsResult.value) {
      stats.value = statsResult.value;
    }

    if (listResult.status === 'fulfilled' && listResult.value) {
      const items = Array.isArray(listResult.value.items) ? listResult.value.items : [];
      tracks.value = items;
      total.value = Math.max(items.length, Number(listResult.value.total) || 0);
      appliedKeyword.value = kw;
      failed.value = '';
    } else {
      const reason = listResult.status === 'rejected' ? listResult.reason : null;
      failed.value = reason instanceof Error && reason.message ? reason.message : '曲库加载失败，请稍后重试';
      if (reset) {
        tracks.value = [];
        total.value = 0;
        appliedKeyword.value = kw;
      }
    }
  } finally {
    if (seq === loadSeq) {
      loading.value = false;
      refreshing.value = false;
    }
  }
}

async function refreshAll(): Promise<void> {
  if (refreshing.value) return;
  refreshing.value = true;
  haptic(12);
  try {
    await loadList(true, true);
    void loadHot();
    if (!failed.value) toast('曲库已刷新', 'refresh', 'success');
    else toast(failed.value, 'warning', 'error');
  } finally {
    refreshing.value = false;
  }
}

async function loadMore(): Promise<void> {
  if (loadingMore.value || loading.value || appliedKeyword.value || tracks.value.length >= total.value) return;
  loadingMore.value = true;
  try {
    const result = await invoke<{ total: number; items: Track[] }>('musiclib.list', {
      sort: sort.value,
      limit: 100,
      offset: tracks.value.length
    });
    const seen = new Set(tracks.value.map((item) => item.id));
    const extra = (Array.isArray(result?.items) ? result.items : []).filter((item) => !seen.has(item.id));
    tracks.value = [...tracks.value, ...extra];
    total.value = Math.max(tracks.value.length, Number(result?.total) || total.value);
  } catch (error) {
    toast(error instanceof Error ? error.message : '加载更多失败', 'warning', 'error');
  } finally {
    loadingMore.value = false;
  }
}

let searchTimer = 0;
watch(keyword, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    if (keyword.value.trim() === appliedKeyword.value && !failed.value) return;
    void loadList(true);
  }, 380);
});

function searchNow(): void {
  window.clearTimeout(searchTimer);
  void loadList(true);
}

function clearSearch(): void {
  keyword.value = '';
  window.clearTimeout(searchTimer);
  if (appliedKeyword.value) void loadList(true);
}

function resetFilters(): void {
  keyword.value = '';
  appliedKeyword.value = '';
  window.clearTimeout(searchTimer);
  if (failed.value || !tracks.value.length) void loadList(true, true);
  else void loadList(true);
}

function setSort(next: 'pop' | 'new'): void {
  if (sort.value === next) return;
  sort.value = next;
  haptic(10);
  if (keyword.value.trim()) keyword.value = '';
  appliedKeyword.value = '';
  void loadList(true);
}

function searchOnline(): void {
  const term = appliedKeyword.value || keyword.value.trim();
  if (!term) return;
  openSearch(term);
}

function playOne(track: Track, index: number): void {
  haptic(16);
  void playQueue(tracks.value, index);
}

function playAll(): void {
  if (!tracks.value.length) return;
  haptic(18);
  void playQueue(tracks.value, 0);
}

function shufflePlay(): void {
  if (!tracks.value.length) return;
  haptic(18);
  setMode('shuffle');
  const start = Math.floor(Math.random() * tracks.value.length);
  void playQueue(tracks.value, start);
}

function downloadOne(track: Track): void {
  if (downloadingIds.value[track.id]) return;
  if (isDownloaded(track.id)) {
    toast('这首歌已经下载到本地了', 'downloadDone', 'success');
    return;
  }
  haptic(14);
  void downloadTrack(track);
}

onMounted(() => {
  void loadList(true);
  void loadHot();
});

onUnmounted(() => {
  window.clearTimeout(searchTimer);
});
</script>

<style scoped>
.vault {
  gap: 16px;
}
.vault-title {
  margin: 4px 0 0;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.03em;
  line-height: 1.2;
  color: var(--ink);
}
.vault-sub {
  margin: 4px 0 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--muted);
}

/* ---------- 曲库概览 ---------- */
.vault-hero {
  position: relative;
  overflow: hidden;
  padding: 16px;
  border-radius: 26px;
  background: linear-gradient(
    140deg,
    color-mix(in srgb, var(--p-primary) 16%, var(--surface)) 0%,
    var(--surface) 52%,
    color-mix(in srgb, var(--p-accent) 15%, var(--surface)) 100%
  );
  border: 1px solid color-mix(in srgb, var(--p-primary) 18%, var(--line));
  box-shadow: 0 14px 34px color-mix(in srgb, var(--p-primary) 14%, transparent);
}
.vh-glow {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  filter: blur(6px);
}
.vh-glow.a {
  width: 150px;
  height: 150px;
  top: -70px;
  right: -46px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-primary) 34%, transparent), transparent 70%);
  animation: floatSoft 6s var(--ease-in-out) infinite;
}
.vh-glow.b {
  width: 130px;
  height: 130px;
  bottom: -70px;
  left: -40px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-accent) 30%, transparent), transparent 70%);
  animation: floatSoft 8s var(--ease-in-out) infinite reverse;
}
.vh-top {
  position: relative;
  display: flex;
  align-items: center;
  gap: 11px;
}
.vh-logo {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 15px;
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 8px 18px color-mix(in srgb, var(--p-primary) 36%, transparent);
}
.vh-titles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.vh-titles b {
  font-size: 15px;
  font-weight: 800;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.vh-titles small {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.vh-dot {
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 50%;
  background: #22c58b;
  box-shadow: 0 0 0 3px rgba(34, 197, 139, 0.16);
  animation: pulseSoft 2.2s var(--ease-in-out) infinite;
}
.vh-state {
  flex: none;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #0c8f63;
  background: rgba(34, 197, 139, 0.14);
}
.vh-state.off {
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
}
.vh-stats {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-top: 14px;
}
.vh-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 10px 4px;
  border-radius: 16px;
  background: color-mix(in srgb, var(--surface-solid) 62%, transparent);
  border: 1px solid color-mix(in srgb, var(--line) 80%, transparent);
}
.vh-stat b {
  font-size: 17px;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: var(--ink);
}
.vh-stat span {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--muted);
}
.vh-actions {
  position: relative;
  display: flex;
  gap: 9px;
  margin-top: 13px;
}
.vh-play,
.vh-shuffle {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 44px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 800;
  transition: transform var(--dur-2) var(--ease-spring), opacity var(--dur-2) ease;
}
.vh-play {
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 10px 22px color-mix(in srgb, var(--p-primary) 34%, transparent);
}
.vh-shuffle {
  color: var(--ink);
  background: color-mix(in srgb, var(--surface-solid) 82%, transparent);
  border: 1px solid var(--line);
}
.vh-play:active,
.vh-shuffle:active {
  transform: scale(0.96);
}
.vh-play:disabled,
.vh-shuffle:disabled {
  opacity: 0.46;
}
.vh-note {
  position: relative;
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 11px 2px 0;
  font-size: 10.5px;
  line-height: 1.45;
  color: var(--muted);
}

/* ---------- 搜索 ---------- */
.vault-search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 48px;
  padding: 0 10px 0 8px;
  border-radius: 18px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-sm);
  transition: border-color var(--dur-2) ease, box-shadow var(--dur-2) ease;
}
.vault-search:focus-within {
  border-color: color-mix(in srgb, var(--p-primary) 46%, var(--line));
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--p-primary) 10%, transparent);
}
.vs-ico {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 12px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 11%, transparent);
}
.vs-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  background: transparent;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}
.vs-input::placeholder {
  color: var(--muted);
  font-weight: 500;
  opacity: 0.82;
}
.vs-clear {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: none;
  border-radius: 50%;
  color: var(--muted);
  background: var(--surface-3);
}
.vs-clear:active {
  transform: scale(0.88);
}

/* ---------- 排序栏 ---------- */
.vault-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: -4px;
  padding: 0 2px;
}
.vault-sorts {
  display: flex;
  gap: 7px;
}
.sort-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  background: var(--surface-3);
  border: 1px solid transparent;
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease;
}
.sort-chip.on {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
  border-color: color-mix(in srgb, var(--p-primary) 24%, transparent);
}
.sort-chip:active {
  transform: scale(0.94);
}
.vault-count {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted);
  white-space: nowrap;
}

/* ---------- 曲目列表 ---------- */
.vault-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: -2px;
}
.vt-row {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 68px;
  padding: 8px 8px 8px 9px;
  border-radius: 22px;
  background: var(--surface);
  border: 1px solid color-mix(in srgb, var(--line) 72%, transparent);
  cursor: pointer;
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease, border-color var(--dur-2) ease;
  content-visibility: auto;
  contain-intrinsic-size: 68px;
}
.vt-row:active {
  transform: scale(0.985);
  background: var(--surface-3);
}
.vt-row.active {
  border-color: color-mix(in srgb, var(--p-primary) 38%, var(--line));
  background: color-mix(in srgb, var(--p-primary) 7%, var(--surface));
}
.vt-cover {
  position: relative;
  flex: none;
}
.vt-play {
  position: absolute;
  right: -3px;
  bottom: -3px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 4px 10px color-mix(in srgb, var(--p-primary) 36%, transparent);
  border: 2px solid var(--surface);
  transition: transform var(--dur-2) var(--ease-spring);
}
.vt-row:active .vt-play {
  transform: scale(1.12);
}
.vt-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.vt-title-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.vt-title {
  font-size: 14.5px;
  font-weight: 800;
  color: var(--ink);
  min-width: 0;
}
.vt-row.active .vt-title {
  color: var(--p-primary);
}
.vt-badge {
  flex: none;
  height: 17px;
  line-height: 17px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: var(--muted);
  background: var(--surface-3);
  border: 1px solid var(--line);
}
.vt-badge.hi {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 11%, transparent);
  border-color: color-mix(in srgb, var(--p-primary) 22%, transparent);
}
.vt-sub {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--muted);
}
.vt-dur {
  flex: none;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  margin-right: 1px;
}
.vt-act {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 50%;
  color: var(--muted);
  background: transparent;
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease;
}
.vt-act:active {
  transform: scale(0.86);
  background: var(--surface-3);
}
.vt-act.done {
  color: #0f9f6e;
  background: color-mix(in srgb, #18b981 13%, transparent);
}
.vt-act.busy {
  color: var(--p-primary);
}

.vault-more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 42px;
  margin-top: 6px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 9%, transparent);
  border: 1px solid color-mix(in srgb, var(--p-primary) 18%, transparent);
}
.vault-more:active {
  transform: scale(0.97);
}
.vault-foot {
  margin: 12px 6px 4px;
  text-align: center;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--muted);
}

/* ---------- 骨架 / 空态 ---------- */
.vt-skeleton {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 68px;
  padding: 8px 10px;
  border-radius: 22px;
  background: var(--surface);
  border: 1px solid var(--line);
}
.vt-sk-main {
  flex: 1;
  min-width: 0;
}
.vault-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 20px;
  border-radius: 26px;
  text-align: center;
}
.vault-state .empty-orb.warn {
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
}
.vault-state .t-muted {
  margin: 0;
  max-width: 260px;
  line-height: 1.55;
}
.vault-state-actions {
  display: flex;
  gap: 8px;
  margin-top: 6px;
  flex-wrap: wrap;
  justify-content: center;
}

.spin-ico {
  animation: vaultSpin 0.9s linear infinite;
}
@keyframes vaultSpin {
  to {
    transform: rotate(360deg);
  }
}

/* ---------- 网易云 VIP 热歌 ---------- */
.vault-vip {
  padding: 14px 14px 12px;
  border-radius: 24px;
  background: linear-gradient(145deg, color-mix(in srgb, #ffb648 12%, var(--surface)) 0%, var(--surface) 56%);
  border: 1px solid color-mix(in srgb, #f5a623 22%, var(--line));
  box-shadow: 0 10px 26px rgba(196, 140, 36, 0.1);
}
.vv-head {
  display: flex;
  align-items: center;
  gap: 9px;
}
.vv-badge {
  display: grid;
  place-items: center;
  height: 24px;
  padding: 0 8px;
  flex: none;
  border-radius: 8px;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: #5a3b05;
  background: linear-gradient(135deg, var(--gold-2, #ffe9b0), var(--gold, #f3b23c));
  box-shadow: 0 4px 10px rgba(196, 140, 36, 0.28);
}
.vv-titles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.vv-titles b {
  font-size: 13.5px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink);
}
.vv-titles small {
  font-size: 10.5px;
  color: var(--muted);
}
.vv-more {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
  height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  color: #a06a10;
  background: color-mix(in srgb, #f3b23c 14%, transparent);
}
.vv-more .ico {
  transition: transform 0.2s ease;
}
.vv-more .ico.flip {
  transform: rotate(180deg);
}
.vv-list {
  display: flex;
  flex-direction: column;
  margin-top: 8px;
}
.vv-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 2px;
  border-radius: 14px;
  text-align: left;
  transition: background 0.18s ease, transform 0.18s var(--ease-spring);
}
.vv-row:active {
  background: color-mix(in srgb, var(--p-primary) 8%, transparent);
  transform: scale(0.99);
}
.vv-idx {
  width: 16px;
  flex: none;
  text-align: center;
  font-size: 11px;
  font-weight: 800;
  color: color-mix(in srgb, #c98a1c 70%, var(--muted));
}
.vv-cover {
  width: 38px;
  height: 38px;
  flex: none;
}
.vv-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.vv-main b {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}
.vv-main small {
  font-size: 10.5px;
  color: var(--muted);
}
.vv-tag {
  flex: none;
  height: 17px;
  padding: 0 5px;
  display: grid;
  place-items: center;
  border-radius: 5px;
  font-size: 9px;
  font-weight: 900;
  color: #6a4508;
  background: linear-gradient(135deg, #ffe6a8, #f0b03c);
}
.vv-play {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: none;
  border-radius: 50%;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 11%, transparent);
}
.vv-hint {
  margin: 10px 2px 2px;
  font-size: 11.5px;
  color: var(--muted);
}
.vv-note {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 8px 2px 0;
  font-size: 10.5px;
  color: var(--muted);
}
</style>
