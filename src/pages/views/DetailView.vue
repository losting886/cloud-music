<template>
  <div class="detail" :class="{ 'no-banner': isLocalKind }">
    <!-- 顶部模糊封面横幅 -->
    <header class="d-hero" v-if="!isLocalKind">
      <div class="d-hero-bg">
        <img v-if="cover" :src="sized(cover, 256)" alt="" class="d-hero-img" draggable="false" />
        <div class="d-hero-veil"></div>
        <div class="d-hero-aura"></div>
      </div>
      <div class="d-topbar">
        <button class="d-round" aria-label="返回" @click="back">
          <Icon name="back" :size="22" />
        </button>
        <span class="d-topbar-title ellipsis">{{ kindLabel }}</span>
        <button class="d-round" aria-label="搜索" @click="openSearch()">
          <Icon name="search" :size="20" />
        </button>
      </div>

      <div class="d-head">
        <Cover :src="cover" :size="136" :radius="30" :shadow="true" :gloss="true" :request-size="512" class="d-cover" :round="target.kind === 'artist'" />
        <div class="d-head-info">
          <span class="d-badge"><Icon :name="kindIcon" :size="12" /> {{ kindLabel }}</span>
          <h1 class="d-title clamp-2">{{ title }}</h1>
          <div class="d-meta">
            <span v-if="creator" class="d-creator ellipsis">{{ creator }}</span>
            <span v-if="metaLine" class="d-meta-dot">·</span>
            <span v-if="metaLine" class="d-meta-line ellipsis">{{ metaLine }}</span>
          </div>
          <div v-if="tags.length" class="d-tags">
            <span v-for="tag in tags.slice(0, 4)" :key="tag" class="chip glass">{{ tag }}</span>
          </div>
        </div>
      </div>
    </header>

    <!-- 本地类页面用简洁顶栏 -->
    <header v-else class="d-simple-bar">
      <button class="icon-btn filled" aria-label="返回" @click="back">
        <Icon name="back" :size="21" />
      </button>
      <div class="grow">
        <div class="page-kicker">{{ kindLabel }}</div>
        <h1 class="d-simple-title ellipsis">{{ title }}</h1>
      </div>
      <span class="chip sq">{{ tracks.length }} 首</span>
    </header>

    <main class="d-body">
      <!-- 操作栏 -->
      <div v-if="showPlayBar" class="d-actions">
        <button class="d-play-all" :disabled="!tracks.length" @click="playAll">
          <span class="d-play-icon"><Icon :name="playingAll ? 'pause' : 'play'" :size="20" /></span>
          <span class="d-play-text">
            <b>{{ playingAll ? '暂停播放' : '播放全部' }}</b>
            <small>{{ tracks.length }} 首歌曲</small>
          </span>
        </button>
        <button class="d-act" :disabled="!tracks.length" @click="shuffleAll">
          <Icon name="shuffle" :size="20" />
          <span>随机</span>
        </button>
        <button v-if="canCollect" class="d-act" :class="{ on: collected }" @click="toggleCollect">
          <Icon :name="collected ? 'check' : 'plus'" :size="20" />
          <span>{{ collected ? '已收藏' : '收藏' }}</span>
        </button>
        <button v-if="canBatchDownload" class="d-act" :class="{ on: batchBusy }" :disabled="batchBusy || !tracks.length" @click="downloadAll">
          <Icon :name="batchBusy ? 'loading' : 'download'" :size="20" :class="{ spinning: batchBusy }" />
          <span>{{ batchBusy ? `${batchDone}/${batchTotal}` : '下载' }}</span>
        </button>
      </div>

      <!-- 简介（可展开） -->
      <p v-if="description" class="d-desc" :class="{ open: descOpen }" @click="descOpen = !descOpen">
        {{ description }}
        <span class="d-desc-toggle">{{ descOpen ? '收起' : '展开' }}</span>
      </p>

      <!-- 加载中 -->
      <div v-if="loading" class="d-loading">
        <div v-for="i in 6" :key="i" class="skeleton" style="height: 66px; border-radius: 20px"></div>
      </div>

      <!-- 歌手页：专辑 + 热门单曲 -->
      <template v-else-if="target?.kind === 'artist'">
        <section v-if="userAlbums.length" class="d-section">
          <div class="sec-head"><h2>专辑 <span class="sec-meta">{{ userAlbums.length }}</span></h2></div>
          <div class="h-scroll">
            <button
              v-for="album in userAlbums"
              :key="album.id"
              class="d-album"
              @click="openDetail({ kind: 'album', id: album.id, title: album.name, cover: album.cover, subtitle: artistName })"
            >
              <Cover :src="album.cover" :size="122" :radius="22" :shadow="true" :gloss="true" :request-size="512" />
              <span class="d-album-name ellipsis">{{ album.name }}</span>
              <span class="d-album-meta ellipsis">{{ album.publishTime ? formatMonthDay(album.publishTime) : '专辑' }}</span>
            </button>
          </div>
        </section>
        <section class="d-section">
          <div class="sec-head"><h2>热门单曲 <span class="sec-meta">{{ tracks.length }}</span></h2></div>
          <div v-if="tracks.length" class="d-list card">
            <TrackRow
              v-for="(item, index) in tracks.slice(0, 50)"
              :key="item.id"
              :track="item"
              :index="index"
              :active="item.id === currentId"
              :playing="isPlaying"
              @play="(t) => playAt(t)"
              @more="emitTrackMenu"
            />
          </div>
          <div v-else class="empty">
            <div class="empty-orb"><Icon name="music" :size="32" /></div>
            <p class="empty-title">暂时拿不到这位歌手的歌曲</p>
            <p class="t-muted">可能是版权限制或网络波动，稍后再试</p>
          </div>
        </section>
      </template>

      <!-- 收藏页：歌单/专辑/歌手 -->
      <template v-else-if="target?.kind === 'saved'">
        <section v-if="library.savedPlaylists.length" class="d-section">
          <div class="sec-head"><h2>收藏的歌单 <span class="sec-meta">{{ library.savedPlaylists.length }}</span></h2></div>
          <div class="h-scroll">
            <button
              v-for="pl in library.savedPlaylists"
              :key="pl.id"
              class="d-album"
              @click="openDetail({ kind: 'playlist', id: pl.id, title: pl.name, cover: pl.cover, subtitle: pl.creator })"
            >
              <Cover :src="pl.cover" :size="122" :radius="22" :shadow="true" :gloss="true" :request-size="512" />
              <span class="d-album-name clamp-2">{{ pl.name }}</span>
              <span class="d-album-meta ellipsis">{{ pl.creator || '歌单' }}</span>
            </button>
          </div>
        </section>
        <section v-if="library.savedAlbums.length" class="d-section">
          <div class="sec-head"><h2>收藏的专辑 <span class="sec-meta">{{ library.savedAlbums.length }}</span></h2></div>
          <div class="h-scroll">
            <button
              v-for="album in library.savedAlbums"
              :key="album.id"
              class="d-album"
              @click="openDetail({ kind: 'album', id: album.id, title: album.name, cover: album.cover, subtitle: album.creator })"
            >
              <Cover :src="album.cover" :size="122" :radius="22" :shadow="true" :gloss="true" :request-size="512" />
              <span class="d-album-name ellipsis">{{ album.name }}</span>
              <span class="d-album-meta ellipsis">{{ album.creator || '专辑' }}</span>
            </button>
          </div>
        </section>
        <section v-if="library.savedArtists.length" class="d-section">
          <div class="sec-head"><h2>关注的歌手 <span class="sec-meta">{{ library.savedArtists.length }}</span></h2></div>
          <div class="d-artist-row">
            <button
              v-for="ar in library.savedArtists"
              :key="ar.id"
              class="d-artist"
              @click="openDetail({ kind: 'artist', id: ar.id, title: ar.name, cover: ar.cover })"
            >
              <Cover :src="ar.cover" :size="76" round :shadow="true" :bordered="true" />
              <span class="ellipsis">{{ ar.name }}</span>
            </button>
          </div>
        </section>
        <div v-if="!library.savedPlaylists.length && !library.savedAlbums.length && !library.savedArtists.length" class="empty">
          <div class="empty-orb"><Icon name="bookmark" :size="34" /></div>
          <p class="empty-title">还没有收藏内容</p>
          <p class="t-muted">在歌单、专辑或歌手页点「收藏」，就会出现在这里</p>
        </div>
      </template>

      <!-- 曲目列表（歌单 / 榜单 / 专辑 / 本地类） -->
      <template v-else>
        <div v-if="tracks.length" class="d-list card stagger">
          <TrackRow
            v-for="(item, index) in tracks"
            :key="item.id + '-' + index"
            :track="item"
            :index="index"
            :active="item.id === currentId"
            :playing="isPlaying"
            :show-album="target?.kind !== 'album'"
            @play="(t) => playAt(t)"
            @more="emitTrackMenu"
          />
        </div>
        <div v-else-if="!loading" class="empty">
          <div class="empty-orb"><Icon :name="kindIcon" :size="34" /></div>
          <p class="empty-title">{{ emptyTitle }}</p>
          <p class="t-muted">{{ emptyHint }}</p>
        </div>
      </template>

      <!-- 下载管理（仅「本地下载」） -->
      <section v-if="target?.kind === 'downloads' && downloads.length" class="d-section">
        <div class="sec-head"><h2>下载文件 <span class="sec-meta">{{ downloads.length }} 个</span></h2></div>
        <p class="d-save-hint">
          <Icon name="info" :size="14" />
          <span>下载会自动转为 MP3 并存入工作目录 <b>{{ workDirLabel }}</b>，可直接在手机文件管理器里播放或分享。</span>
        </p>
        <div class="d-files">
          <div v-for="file in downloads" :key="file.id" class="d-file card">
            <span class="d-file-ico"><Icon name="downloadDone" :size="18" /></span>
            <div class="grow">
              <div class="d-file-name ellipsis">{{ file.name }}</div>
              <div class="d-file-meta">
                {{ file.artist }} · {{ formatSize(file.size) }} ·
                <span class="d-fmt" :class="{ mp3: (file.format || 'mp3') === 'mp3' }">{{ (file.format || 'mp3').toUpperCase() }}</span>
                · {{ formatDateTime(file.createdAt) }}
              </div>
              <div v-if="file.exportPath" class="d-file-path ellipsis" :title="file.exportPath">
                <Icon name="folder" :size="12" /> {{ workDirLabel }}{{ file.exportPath.split('/').pop() }}
              </div>
            </div>
            <button class="icon-btn sm danger" aria-label="删除下载" @click="removeDownload(file.id)">
              <Icon name="trash" :size="17" />
            </button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import TrackRow from '../shared/TrackRow.vue';
import { formatDateTime, formatMonthDay, formatSize, sized } from '../shared/format';
import type { ArtistRef, PlaylistRef, Track } from '../shared/types';
import {
  back,
  currentId,
  detail,
  downloadingIds,
  downloads,
  downloadTrack,
  emitTrackMenu,
  favoriteIds,
  invoke,
  isPlaying,
  library,
  openDetail,
  openSearch,
  playQueue,
  refreshDownloads,
  refreshLibrary,
  removeDownload,
  setMode,
  toast,
  togglePlay,
  workspaceDir
} from '../shared/store';

/**
 * 内容详情页（DetailView）。
 *
 * 一个组件承载 8 种内容：歌单、榜单、专辑、歌手、我的喜欢、最近播放、本地下载、我的收藏。
 * 顶部是封面驱动的沉浸横幅（模糊背景 + 极光渐变），下面是统一的操作栏与曲目列表；
 * 歌单/专辑/歌手支持收藏，状态与「我的收藏」实时联动。
 */
const target = detail;
const loading = ref(false);
const title = ref('');
const subtitle = ref('');
const cover = ref('');
const creator = ref('');
const description = ref('');
const tags = ref<string[]>([]);
const playCount = ref(0);
const trackCount = ref(0);
const updateFrequency = ref('');
const tracks = ref<Track[]>([]);
const userAlbums = ref<PlaylistRef[]>([]);
const artistName = ref('');
const descOpen = ref(false);

const isLocalKind = computed(() => {
  const kind = target.value?.kind;
  return kind === 'local' || kind === 'history' || kind === 'downloads' || kind === 'saved';
});

const kindLabel = computed(() => {
  const map: Record<string, string> = { playlist: '歌单', toplist: '排行榜', album: '专辑', artist: '歌手', local: '我喜欢的音乐', history: '最近播放', downloads: '本地下载', saved: '我的收藏' };
  return map[target.value?.kind ?? 'playlist'] ?? '详情';
});
const kindIcon = computed(() => {
  const map: Record<string, string> = { playlist: 'album', toplist: 'chart', album: 'disc', artist: 'mic', local: 'heartFill', history: 'history', downloads: 'downloadDone', saved: 'bookmark' };
  return map[target.value?.kind ?? 'playlist'] ?? 'music';
});

const metaLine = computed(() => {
  const parts: string[] = [];
  if (target.value?.kind === 'artist') {
    const size = trackCount.value || 0;
    if (size) parts.push(`${size} 首单曲`);
  } else if (trackCount.value) {
    parts.push(`${trackCount.value} 首`);
  }
  if (playCount.value) parts.push(`${formatPlayCount(playCount.value)} 次播放`);
  if (updateFrequency.value) parts.push(updateFrequency.value);
  return parts.join(' · ');
});

const showPlayBar = computed(() => target.value?.kind !== 'saved' && (tracks.value.length > 0 || loading.value === false) && target.value?.kind !== 'downloads');
const emptyTitle = computed(() => {
  const kind = target.value?.kind;
  if (kind === 'local') return '还没有喜欢的歌曲';
  if (kind === 'history') return '还没有播放记录';
  if (kind === 'downloads') return '还没有下载歌曲';
  if (kind === 'artist') return '暂时没有歌曲';
  return '这里暂时没有歌曲';
});
const emptyHint = computed(() => {
  const kind = target.value?.kind;
  if (kind === 'local') return '在歌曲行右侧点小红心，收藏的歌会出现在这里';
  if (kind === 'history') return '播放任意歌曲后，这里会自动记录足迹';
  if (kind === 'downloads') return '在歌曲的更多菜单里选择「下载」，离线也能听';
  return '可能是版权限制或网络波动，稍后再来看看';
});

const collected = computed(() => {
  const t = target.value;
  if (!t) return false;
  if (t.kind === 'playlist' || t.kind === 'toplist') {
    return library.value.savedPlaylists.some((item) => item.id === t.id);
  }
  if (t.kind === 'album') return library.value.savedAlbums.some((item) => item.id === t.id);
  if (t.kind === 'artist') return library.value.savedArtists.some((item) => item.id === t.id);
  return false;
});
const canCollect = computed(() => {
  const kind = target.value?.kind;
  return kind === 'playlist' || kind === 'toplist' || kind === 'album' || kind === 'artist';
});

const canBatchDownload = computed(() => {
  const kind = target.value?.kind;
  return kind === 'playlist' || kind === 'toplist' || kind === 'album';
});
const batchBusy = ref(false);
const batchTotal = ref(0);
const batchDone = ref(0);
/** 工作目录的名称（取最后一段），用于下载页提示。 */
const workDirLabel = computed(() => {
  const dir = workspaceDir.value || '';
  const parts = dir.split('/').filter(Boolean);
  const tail = parts.length ? parts[parts.length - 1] : '';
  return tail ? `${tail}/CloudMusic/` : 'CloudMusic/';
});

/** 批量下载：串行把当前列表前 30 首转为 MP3 并存进手机工作目录，逐首展示进度。 */
async function downloadAll(): Promise<void> {
  if (batchBusy.value) return;
  const list = tracks.value.slice(0, 30);
  if (!list.length) return;
  batchBusy.value = true;
  batchTotal.value = list.length;
  batchDone.value = 0;
  toast(`开始下载 ${list.length} 首，自动转为 MP3`, 'download');
  let ok = 0;
  for (const item of list) {
    try {
      if (!downloadingIds.value[item.id]) {
        await downloadTrack(item);
        ok += 1;
      } else {
        ok += 1;
      }
    } catch {
      // 单曲失败不打断整批，最后统一汇报。
    }
    batchDone.value += 1;
  }
  batchBusy.value = false;
  toast(`下载完成 ${ok} / ${list.length} 首 · 已保存为 MP3`, 'downloadDone', ok ? 'success' : 'error');
}

const playingAll = computed(() => {
  if (!tracks.value.length) return false;
  const firstId = tracks.value[0].id;
  const anyInQueue = tracks.value.some((t) => t.id === currentId.value);
  return anyInQueue && isPlaying.value && currentId.value === firstId;
});

function formatPlayCount(n: number): string {
  if (n >= 100000000) return `${(n / 100000000).toFixed(1)} 亿`;
  if (n >= 10000) return `${(n / 10000).toFixed(1)} 万`;
  return String(n);
}

function reset(): void {
  loading.value = false;
  title.value = target.value?.title ?? '';
  cover.value = target.value?.cover ?? '';
  creator.value = target.value?.subtitle ?? '';
  description.value = '';
  tags.value = [];
  playCount.value = 0;
  trackCount.value = 0;
  updateFrequency.value = '';
  tracks.value = [];
  userAlbums.value = [];
  artistName.value = '';
  descOpen.value = false;
}

function dedupTracks(list: Track[]): Track[] {
  const seen = new Set<number>();
  const out: Track[] = [];
  for (const item of list) {
    if (!item || typeof item.id !== 'number' || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

async function load(): Promise<void> {
  const t = target.value;
  if (!t) return;
  reset();
  loading.value = true;
  try {
    if (t.kind === 'local') {
      tracks.value = library.value.favorites.slice();
    } else if (t.kind === 'history') {
      tracks.value = dedupTracks(library.value.history.map((item) => item.track));
    } else if (t.kind === 'downloads') {
      await refreshDownloads();
      tracks.value = downloads.value
        .filter((item) => item.status === 'done')
        .map((item) => ({
          id: item.id,
          name: item.name,
          artist: item.artist,
          album: item.album || '本地下载',
          duration: 0,
          cover: '',
          fee: 0,
          artistIds: [],
          albumId: 0
        }));
    } else if (t.kind === 'saved') {
      // 由模板直接读取 store 中的收藏列表。
    } else if (t.kind === 'playlist' || t.kind === 'toplist') {
      const result = await invoke<{ playlist: PlaylistRef; tracks: Track[] }>('playlist.detail', { id: Number(t.id) });
      const pl = result.playlist;
      title.value = pl.name || t.title;
      cover.value = pl.cover || t.cover || '';
      creator.value = pl.creator || '';
      description.value = pl.description || '';
      tags.value = pl.tags ? pl.tags.split(/[,，/]/).map((s) => s.trim()).filter(Boolean) : [];
      playCount.value = pl.playCount || 0;
      trackCount.value = pl.trackCount || (result.tracks?.length ?? 0);
      updateFrequency.value = pl.updateFrequency || '';
      tracks.value = Array.isArray(result.tracks) ? result.tracks : [];
    } else if (t.kind === 'album') {
      const result = await invoke<{ album: PlaylistRef; tracks: Track[] }>('album.detail', { id: Number(t.id) });
      const album = result.album;
      title.value = album.name || t.title;
      cover.value = album.cover || t.cover || '';
      creator.value = album.creator || '';
      description.value = album.description || '';
      tags.value = album.tags ? album.tags.split(/[,，/]/).map((s) => s.trim()).filter(Boolean) : [];
      trackCount.value = result.tracks?.length ?? 0;
      tracks.value = Array.isArray(result.tracks) ? result.tracks : [];
    } else if (t.kind === 'artist') {
      const [infoRes, songsRes, albumsRes] = await Promise.allSettled([
        invoke<{ artist: ArtistRef }>('artist.detail', { id: Number(t.id) }),
        invoke<{ tracks: Track[] }>('artist.songs', { id: Number(t.id) }),
        invoke<{ albums: PlaylistRef[] }>('artist.albums', { id: Number(t.id) })
      ]);
      if (infoRes.status === 'fulfilled' && infoRes.value?.artist) {
        const info = infoRes.value.artist;
        title.value = info.name || t.title;
        cover.value = info.cover || t.cover || '';
        creator.value = info.alias || '';
        description.value = info.briefDesc || '';
        trackCount.value = info.musicSize || 0;
        artistName.value = info.name || t.title;
      } else {
        artistName.value = t.title;
      }
      if (songsRes.status === 'fulfilled') tracks.value = Array.isArray(songsRes.value?.tracks) ? songsRes.value.tracks : [];
      if (albumsRes.status === 'fulfilled') userAlbums.value = Array.isArray(albumsRes.value?.albums) ? albumsRes.value.albums : [];
    }
  } catch (error) {
    toast(error instanceof Error ? error.message : '内容加载失败', 'warning', 'error');
  } finally {
    loading.value = false;
  }
}

function playAll(): void {
  if (!tracks.value.length) return;
  if (playingAll.value) {
    togglePlay();
    return;
  }
  void playQueue(tracks.value.slice(), 0);
}

function shuffleAll(): void {
  if (!tracks.value.length) return;
  const start = Math.floor(Math.random() * tracks.value.length);
  void setMode('shuffle');
  void playQueue(tracks.value.slice(), start);
  toast('随机播放已开启', 'shuffle');
}

function playAt(track: Track): void {
  const index = tracks.value.findIndex((item) => item.id === track.id);
  if (index < 0) {
    void playQueue([track], 0);
    return;
  }
  void playQueue(tracks.value.slice(), index);
}

async function toggleCollect(): Promise<void> {
  const t = target.value;
  if (!t) return;
  try {
    if (t.kind === 'playlist' || t.kind === 'toplist') {
      if (collected.value) {
        await invoke('library.removePlaylistRef', { id: Number(t.id) });
        toast('已取消收藏歌单', 'bookmark');
      } else {
        await invoke('library.savePlaylistRef', {
          playlist: { id: Number(t.id), name: title.value || t.title, cover: cover.value, trackCount: trackCount.value, creator: creator.value, playCount: playCount.value, updateFrequency: updateFrequency.value }
        });
        toast('已收藏到「我的收藏」', 'bookmark', 'success');
      }
    } else if (t.kind === 'album') {
      if (collected.value) {
        await invoke('library.removeAlbumRef', { id: Number(t.id) });
        toast('已取消收藏专辑', 'disc');
      } else {
        await invoke('library.saveAlbumRef', {
          album: { id: Number(t.id), name: title.value || t.title, cover: cover.value, trackCount: trackCount.value, creator: creator.value }
        });
        toast('已收藏到「我的收藏」', 'disc', 'success');
      }
    } else if (t.kind === 'artist') {
      if (collected.value) {
        await invoke('library.removeArtistRef', { id: Number(t.id) });
        toast('已取消关注歌手', 'mic');
      } else {
        await invoke('library.saveArtistRef', { artist: { id: Number(t.id), name: title.value || t.title, cover: cover.value } });
        toast('已关注这位歌手', 'mic', 'success');
      }
    }
    await refreshLibrary();
  } catch (error) {
    toast(error instanceof Error ? error.message : '操作失败', 'warning', 'error');
  }
}

watch(
  () => [target.value?.kind, target.value?.id],
  () => {
    void load();
  },
  { immediate: true }
);

void subtitle;
void favoriteIds;
</script>

<style scoped>
.detail {
  position: relative;
  min-height: 100%;
  padding-bottom: 132px;
}
.d-hero {
  position: relative;
  padding: calc(10px + var(--safe-top)) 16px 18px;
  overflow: hidden;
  color: #fff;
  isolation: isolate;
  background: #0e1122;
}
.d-hero-bg {
  position: absolute;
  inset: 0;
  z-index: -1;
}
.d-hero-img {
  position: absolute;
  inset: -20%;
  width: 140%;
  height: 140%;
  object-fit: cover;
  filter: blur(38px) saturate(1.6) brightness(0.62);
  transform: scale(1.3);
  animation: zoomOutIn 1.2s var(--ease-out) both;
}
.d-hero-veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(8, 10, 22, 0.5) 0%, rgba(8, 10, 22, 0.36) 40%, rgba(10, 12, 26, 0.92) 100%);
}
.d-hero-aura {
  position: absolute;
  inset: -20%;
  background: radial-gradient(circle at 14% 36%, color-mix(in srgb, var(--p-primary) 50%, transparent), transparent 52%),
    radial-gradient(circle at 86% 20%, color-mix(in srgb, var(--p-accent) 36%, transparent), transparent 48%);
  filter: blur(12px);
  opacity: 0.75;
  animation: auraDrift 14s ease-in-out infinite;
}
.d-topbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.d-round {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  color: #fff;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px);
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.d-round:active {
  transform: scale(0.86);
  background: rgba(255, 255, 255, 0.26);
}
.d-topbar-title {
  flex: 1;
  text-align: center;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.04em;
  opacity: 0.9;
}
.d-head {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  padding-top: 4px;
}
.d-cover {
  animation: riseIn 0.5s var(--ease-out) both;
}
.d-head-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 2px;
}
.d-badge {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(8px);
}
.d-title {
  margin: 0;
  font-size: 22px;
  font-weight: 900;
  line-height: 1.22;
  letter-spacing: -0.02em;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.32);
}
.d-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.76);
  min-width: 0;
}
.d-creator {
  font-weight: 700;
  color: rgba(255, 255, 255, 0.92);
  max-width: 46%;
}
.d-meta-dot {
  opacity: 0.6;
}
.d-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 2px;
}
.d-tags .chip {
  color: #fff;
  height: 22px;
  font-size: 10.5px;
}

.d-simple-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: calc(14px + var(--safe-top)) 16px 6px;
}
.d-simple-title {
  margin: 2px 0 0;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: var(--ink);
}

.d-body {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 0 16px;
  margin-top: -4px;
}
.detail:not(.no-banner) .d-body {
  margin-top: 0;
  padding-top: 16px;
}

.d-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.d-play-all {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 58px;
  padding: 0 16px 0 8px;
  border-radius: 999px;
  color: #fff;
  background: var(--p-gradient);
  box-shadow: var(--shadow-primary);
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.d-play-all:active {
  transform: scale(0.96);
}
.d-play-all:disabled {
  opacity: 0.5;
}
.d-play-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 50%;
  color: var(--p-primary);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
}
.d-play-icon .ico {
  margin-left: 2px;
}
.d-play-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.d-play-text b {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.01em;
}
.d-play-text small {
  font-size: 11px;
  opacity: 0.86;
}
.d-act {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 56px;
  height: 58px;
  flex: none;
  border-radius: 22px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-2);
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-xs);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease;
}
.d-act:active {
  transform: scale(0.9);
}
.d-act:disabled {
  opacity: 0.45;
}
.d-act.on {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
  border-color: color-mix(in srgb, var(--p-primary) 28%, transparent);
}
.d-act.on .ico {
  animation: popIn 0.4s var(--ease-spring) both;
}

.d-desc {
  position: relative;
  margin: 0;
  padding: 12px 14px;
  border-radius: 18px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--muted);
  background: var(--surface-3);
  cursor: pointer;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: background var(--dur-2) ease;
}
.d-desc.open {
  -webkit-line-clamp: unset;
  display: block;
  color: var(--ink-2);
}
.d-desc-toggle {
  position: absolute;
  right: 12px;
  bottom: 10px;
  padding-left: 14px;
  font-weight: 700;
  color: var(--p-primary);
  background: linear-gradient(90deg, transparent, var(--bg) 34%);
}
.d-desc.open .d-desc-toggle {
  position: static;
  display: inline-block;
  margin-left: 8px;
  padding-left: 0;
  background: none;
}

.d-loading {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.d-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.d-list {
  padding: 6px 12px;
  border-radius: 26px;
}
.d-album {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 122px;
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring);
}
.d-album:active {
  transform: scale(0.95) rotate(-1.5deg);
}
.d-album .cover {
  margin-bottom: 6px;
}
.d-album-name {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--ink);
}
.d-album-meta {
  font-size: 11px;
  color: var(--muted);
}
.d-artist-row {
  display: flex;
  gap: 14px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.d-artist {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 82px;
  flex: none;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink);
  transition: transform var(--dur-2) var(--ease-spring);
}
.d-artist:active {
  transform: scale(0.92);
}

.d-files {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.d-file {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 12px;
  border-radius: 18px;
}
.d-file-ico {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 13px;
  color: #18b981;
  background: color-mix(in srgb, #18b981 14%, transparent);
}
.d-file-name {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.d-file-meta {
  font-size: 11px;
  color: var(--muted);
}

.d-fmt {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 5px;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--muted);
  background: var(--surface-3);
}
.d-fmt.mp3 {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.d-file-path {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  font-size: 10.5px;
  color: var(--muted-2);
}
.d-save-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 2px 10px;
  padding: 9px 12px;
  border-radius: 14px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--muted);
  background: color-mix(in srgb, var(--p-primary) 8%, var(--surface-2));
  border: 1px solid color-mix(in srgb, var(--p-primary) 16%, transparent);
}
.d-save-hint b {
  color: var(--ink);
  font-weight: 700;
}
</style>
