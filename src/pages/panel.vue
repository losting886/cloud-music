<template>
  <div class="shell" :class="[`is-${view}`, { 'no-tab': !showTab, 'has-mini': showMini }]">
    <!-- 环境光背景：只做氛围，不参与布局 -->
    <div class="shell-bg" aria-hidden="true">
      <div class="shell-blob blob-a"></div>
      <div class="shell-blob blob-b"></div>
      <div class="shell-blob blob-c"></div>
      <div class="shell-mesh"></div>
    </div>

    <!-- 视图舞台 -->
    <main ref="stageEl" class="stage" :class="{ locked: view === 'feed' }">
      <Transition
        :name="'view'"
        mode="out-in"
        :enter-from-class="'view-enter-from ' + navDirection"
        :leave-to-class="'view-leave-to ' + navDirection"
      >
        <component :is="activeView" :key="viewKey" />
      </Transition>
    </main>

    <!-- 迷你播放条 -->
    <MiniPlayer v-if="showMini" :with-tab="showTab" />

    <!-- 底部导航 -->
    <nav v-if="showTab" class="tabbar" aria-label="主导航">
      <span class="tab-indicator" :style="{ transform: `translateX(${tabIndex * 100}%)` }"></span>
      <button
        v-for="item in tabs"
        :key="item.id"
        class="tab"
        :class="{ active: tab === item.id }"
        :aria-current="tab === item.id ? 'page' : undefined"
        @click="switchTab(item.id)"
      >
        <span class="tab-ico">
          <Icon :name="tab === item.id ? item.fill : item.icon" :size="23" />
        </span>
        <span class="tab-label">{{ item.label }}</span>
        <span v-if="item.id === 'profile' && vipActive" class="tab-crown"><Icon name="crown" :size="9" /></span>
      </button>
    </nav>

    <!-- 全局轻提示 -->
    <div class="toast-host" aria-live="polite">
      <TransitionGroup name="toast">
        <button v-for="item in toasts" :key="item.id" class="toast" :class="item.tone" @click="dismissToast(item.id)">
          <span class="toast-ico"><Icon :name="item.icon || 'info'" :size="17" /></span>
          <span class="toast-text">{{ item.text }}</span>
        </button>
      </TransitionGroup>
    </div>

    <!-- 曲目操作菜单 -->
    <Sheet v-model="showMenu" :title="menuTrack?.name || '歌曲操作'" :subtitle="menuTrack ? `${menuTrack.artist} · ${menuTrack.album || '未知专辑'}` : ''">
      <div v-if="menuTrack" class="menu-list">
        <button class="menu-row" @click="menuAction('next')">
          <span class="menu-ico"><Icon name="queue" :size="18" /></span>
          <span class="menu-main"><b>下一首播放</b><small>插到当前歌曲后面立即播放</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <button class="menu-row" @click="menuAction('favorite')">
          <span class="menu-ico" :style="{ color: '#ff4d6d', background: 'color-mix(in srgb, #ff4d6d 12%, transparent)' }">
            <Icon :name="menuFav ? 'heartFill' : 'heart'" :size="18" />
          </span>
          <span class="menu-main"><b>{{ menuFav ? '取消喜欢' : '喜欢这首歌' }}</b><small>收藏到「我喜欢的音乐」</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <button class="menu-row" @click="menuAction('playlist')">
          <span class="menu-ico"><Icon name="folderPlus" :size="18" /></span>
          <span class="menu-main"><b>加入歌单</b><small>添加到自建歌单</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <button class="menu-row" @click="menuAction('download')">
          <span class="menu-ico"><Icon name="download" :size="18" /></span>
          <span class="menu-main"><b>{{ menuDownloaded ? '已下载到本地' : '下载到本地' }}</b><small>离线也能播放（免费曲目）</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <div class="menu-split"></div>
        <button v-if="menuTrack.albumId" class="menu-row" @click="menuAction('album')">
          <span class="menu-ico"><Icon name="album" :size="18" /></span>
          <span class="menu-main"><b>查看专辑</b><small>{{ menuTrack.album || '专辑' }}</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <button v-if="menuTrack.artistIds?.length" class="menu-row" @click="menuAction('artist')">
          <span class="menu-ico"><Icon name="mic" :size="18" /></span>
          <span class="menu-main"><b>查看歌手</b><small>{{ menuTrack.artist }}</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <button class="menu-row" @click="menuAction('search')">
          <span class="menu-ico"><Icon name="search" :size="18" /></span>
          <span class="menu-main"><b>搜索同名歌曲</b><small>看看其他版本与翻唱</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <button class="menu-row" @click="menuAction('copy')">
          <span class="menu-ico"><Icon name="link" :size="18" /></span>
          <span class="menu-main"><b>复制歌曲信息</b><small>歌名 - 歌手</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
      </div>
    </Sheet>

    <!-- 加入歌单 -->
    <Sheet v-model="showAddPl" title="加入歌单" :subtitle="plTrack?.name || ''">
      <div class="addpl">
        <div class="addpl-new">
          <input v-model="newPlName" class="addpl-input" maxlength="30" placeholder="新建歌单名称…" @keyup.enter="createAndAdd" />
          <button class="pill-btn soft sm" :disabled="!newPlName.trim() || adding" @click="createAndAdd">
            <Icon name="plus" :size="15" /> 新建并加入
          </button>
        </div>
        <div v-if="library.playlists.length" class="addpl-list">
          <button v-for="pl in library.playlists" :key="pl.id" class="addpl-row" :disabled="adding" @click="addToPlaylist(pl.id)">
            <span class="addpl-cover">
              <Cover v-if="pl.tracks[0]" :src="pl.tracks[0].cover" :size="42" :radius="13" />
              <span v-else class="addpl-empty"><Icon name="folder" :size="20" /></span>
            </span>
            <span class="addpl-main">
              <b class="ellipsis">{{ pl.name }}</b>
              <small>{{ pl.tracks.length }} 首</small>
            </span>
            <span class="addpl-add"><Icon name="plus" :size="17" /></span>
          </button>
        </div>
        <p v-else class="addpl-hint">还没有自建歌单，在上面输入名称直接创建一个吧</p>
      </div>
    </Sheet>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { hostBridge } from './shared/host';
import Icon from './shared/Icon.vue';
import Cover from './shared/Cover.vue';
import Sheet from './shared/Sheet.vue';
import MiniPlayer from './shared/MiniPlayer.vue';
import HomeView from './views/HomeView.vue';
import FeedView from './views/FeedView.vue';
import DiscoverView from './views/DiscoverView.vue';
import LibraryView from './views/LibraryView.vue';
import ProfileView from './views/ProfileView.vue';
import SearchView from './views/SearchView.vue';
import DetailView from './views/DetailView.vue';
import PlayerView from './views/PlayerView.vue';
import LyricsView from './views/LyricsView.vue';
import SettingsView from './views/SettingsView.vue';
import VipView from './views/VipView.vue';
import ReportView from './views/ReportView.vue';
import { useAudioEngine } from './shared/engine';
import type { MainTab, Track } from './shared/types';
import {
  appReady,
  currentTrack,
  detail,
  dismissToast,
  downloadTrack,
  downloads,
  emitAddToPlaylist,
  favoriteIds,
  initStore,
  invoke,
  library,
  lyricPrefs,
  navDirection,
  openDetail,
  openSearch,
  playNext,
  refreshLibrary,
  setAnalyserGetter,
  setCommandSink,
  switchTab,
  syncLastCommand,
  tab,
  toasts,
  toggleFavorite,
  toast,
  vip,
  view
} from './shared/store';

/**
 * 主面板外壳（Panel）。
 *
 * 职责只有五件事：
 * 1. 承载唯一的音频引擎，并把页面回报同步给插件进程；
 * 2. 根据当前视图切换主内容、迷你播放条与底部导航；
 * 3. 全局轻提示 Toast；
 * 4. 全局「曲目操作」「加入歌单」两个抽屉；
 * 5. 启动时恢复上次会话、订阅运行时事件。
 * 具体页面都在 views/*.vue 中，各自只关心自己的内容与数据。
 */
const tabs: Array<{ id: MainTab; label: string; icon: string; fill: string }> = [
  { id: 'home', label: '首页', icon: 'home', fill: 'homeFill' },
  { id: 'feed', label: '刷歌', icon: 'feed', fill: 'feedFill' },
  { id: 'library', label: '曲库', icon: 'disc', fill: 'disc' },
  { id: 'discover', label: '发现', icon: 'compass', fill: 'compassFill' },
  { id: 'profile', label: '我的', icon: 'user', fill: 'userFill' }
];

const viewMap = {
  home: HomeView,
  feed: FeedView,
  library: LibraryView,
  discover: DiscoverView,
  profile: ProfileView,
  search: SearchView,
  detail: DetailView,
  player: PlayerView,
  lyrics: LyricsView,
  settings: SettingsView,
  vip: VipView,
  report: ReportView
};

const stageEl = ref<HTMLElement | null>(null);
const activeView = computed(() => viewMap[view.value] ?? HomeView);
const viewKey = computed(() => (view.value === 'detail' ? `detail-${detail.value?.kind ?? ''}-${detail.value?.id ?? ''}` : view.value));
const showTab = computed(() => ['home', 'feed', 'library', 'discover', 'profile'].includes(view.value));
const showMini = computed(() => Boolean(currentTrack.value) && !['player', 'lyrics', 'feed'].includes(view.value));
const tabIndex = computed(() => Math.max(0, tabs.findIndex((item) => item.id === tab.value)));
const vipActive = computed(() => Boolean(vip.value?.active));

// ---------------------------------------------------------------------------
// 音频引擎
// ---------------------------------------------------------------------------
const engine = useAudioEngine((status) => {
  void invoke('player.status', { ...status, from: 'panel' }).catch(() => undefined);
});

// ---------------------------------------------------------------------------
// 曲目操作抽屉
// ---------------------------------------------------------------------------
const showMenu = ref(false);
const menuTrack = ref<Track | null>(null);
const menuFav = computed(() => (menuTrack.value ? favoriteIds.value.has(menuTrack.value.id) : false));
const menuDownloaded = computed(() => Boolean(menuTrack.value && downloads.value.some((item) => item.id === menuTrack.value?.id && item.status === 'done')));

function onTrackMenuEvent(event: Event): void {
  const track = (event as CustomEvent<Track>).detail;
  if (!track) return;
  menuTrack.value = track;
  showMenu.value = true;
}

function closeMenu(): void {
  showMenu.value = false;
}

async function menuAction(action: string): Promise<void> {
  const t = menuTrack.value;
  if (!t) return;
  closeMenu();
  if (action === 'next') {
    void playNext(t);
  } else if (action === 'favorite') {
    void toggleFavorite(t);
  } else if (action === 'playlist') {
    window.setTimeout(() => emitAddToPlaylist(t), 180);
  } else if (action === 'download') {
    if (menuDownloaded.value) toast('这首歌已经下载过了', 'downloadDone');
    else void downloadTrack(t);
  } else if (action === 'album') {
    if (t.albumId) openDetail({ kind: 'album', id: t.albumId, title: t.album || '专辑', cover: t.cover, subtitle: t.artist });
  } else if (action === 'artist') {
    const artistId = t.artistIds?.[0];
    if (artistId) openDetail({ kind: 'artist', id: artistId, title: t.artist || '歌手', cover: '' });
    else openSearch(t.artist);
  } else if (action === 'search') {
    openSearch(t.name);
  } else if (action === 'copy') {
    const text = `${t.name} - ${t.artist}`;
    try {
      const clipboard = hostBridge()?.clipboard;
      if (clipboard?.write) await clipboard.write(text);
      toast('已复制歌曲信息', 'copy', 'success');
    } catch {
      toast('复制失败，请重试', 'warning', 'error');
    }
  }
}

// ---------------------------------------------------------------------------
// 加入歌单抽屉
// ---------------------------------------------------------------------------
const showAddPl = ref(false);
const plTrack = ref<Track | null>(null);
const newPlName = ref('');
const adding = ref(false);

function onAddToPlaylistEvent(event: Event): void {
  const track = (event as CustomEvent<Track>).detail;
  if (!track) return;
  plTrack.value = track;
  newPlName.value = '';
  showAddPl.value = true;
}

async function addToPlaylist(playlistId: string): Promise<void> {
  const t = plTrack.value;
  if (!t || adding.value) return;
  adding.value = true;
  try {
    await invoke('library.addToPlaylist', { playlistId, track: t });
    await refreshLibrary();
    showAddPl.value = false;
    toast('已加入歌单', 'folderPlus', 'success');
  } catch (error) {
    toast(error instanceof Error ? error.message : '加入失败', 'warning', 'error');
  } finally {
    adding.value = false;
  }
}

async function createAndAdd(): Promise<void> {
  const name = newPlName.value.trim();
  const t = plTrack.value;
  if (!name || !t || adding.value) return;
  adding.value = true;
  try {
    const created = await invoke<{ id: string; name: string }>('library.createPlaylist', { name });
    await invoke('library.addToPlaylist', { playlistId: created.id, track: t });
    await refreshLibrary();
    showAddPl.value = false;
    toast(`已创建「${name}」并加入歌曲`, 'folderPlus', 'success');
  } catch (error) {
    toast(error instanceof Error ? error.message : '创建失败', 'warning', 'error');
  } finally {
    adding.value = false;
  }
}

// ---------------------------------------------------------------------------
// 视图切换时的滚动复位与焦点管理
// ---------------------------------------------------------------------------
watch(
  () => viewKey.value,
  () => {
    nextTick(() => {
      const el = stageEl.value;
      if (el) el.scrollTop = 0;
    });
  }
);

watch(
  () => lyricPrefs.value.reduceMotion,
  (reduce) => {
    document.documentElement.setAttribute('data-reduce-motion', reduce ? 'true' : 'false');
  },
  { immediate: true }
);

let unlockListener: (() => void) | null = null;

onMounted(async () => {
  // 任意一次点击都提前解锁音频上下文与自动播放权限。
  unlockListener = () => engine.unlock();
  document.addEventListener('pointerdown', unlockListener, { capture: true, passive: true });

  setCommandSink((cmd) => engine.apply(cmd));
  setAnalyserGetter(engine.analyser);

  window.addEventListener('aurora:track-menu', onTrackMenuEvent as EventListener);
  window.addEventListener('aurora:add-to-playlist', onAddToPlaylistEvent as EventListener);

  try {
    await initStore();
    await syncLastCommand();
  } catch (error) {
    // 首屏数据初始化失败时页面骨架仍可交互，记录日志便于定位而不是抛成未处理异常。
    console.error('[aurora] init failed:', error);
  }
});

onUnmounted(() => {
  if (unlockListener) document.removeEventListener('pointerdown', unlockListener, { capture: true });
  window.removeEventListener('aurora:track-menu', onTrackMenuEvent as EventListener);
  window.removeEventListener('aurora:add-to-playlist', onAddToPlaylistEvent as EventListener);
  if (appReady.value) showAddPl.value = false;
});
</script>

<style>
/* 页面壳层：占满整个 WebView，内容在 .stage 内滚动 */
html,
body,
#app {
  height: 100%;
  width: 100%;
  overflow: hidden;
  background: var(--bg);
}
#app {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}
/* 弹窗视图层：panel.html 里的静态节点，脱离 Vue 的 vnode 树统一承载所有 Sheet（不拦截点击，
   由 Sheet 内部 .sheet-root 接管；层级高于 .shell 内的舞台/迷你播放条/底栏/弹窗）。 */
#sheet-layer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 300;
  pointer-events: none;
}
</style>

<style scoped>
.shell {
  /* 固定定位到视口：不依赖祖先百分比高度，视口异常/宿主容器测量延迟时也能占满，
     避免 height:100% 解析成 0 后 overflow:hidden 把整个界面裁掉（真机白屏根因）。 */
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  overflow: hidden;
  color: var(--ink);
  background: var(--bg);
  isolation: isolate;
}
.shell-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  background: linear-gradient(180deg, color-mix(in srgb, var(--p-tint) 55%, var(--bg)) 0%, var(--bg) 42%);
  transition: background 0.6s ease;
}
[data-theme='dark'] .shell-bg {
  background: linear-gradient(180deg, color-mix(in srgb, var(--p-primary) 12%, var(--bg)) 0%, var(--bg) 46%);
}
.shell-blob {
  position: absolute;
  border-radius: 50%;
  opacity: 0.5;
  /* 性能：用径向渐变的自然消散代替 filter: blur(30px)（旧 WebView 上大图层实时模糊非常耗 GPU）。 */
}
.blob-a {
  width: 320px;
  height: 320px;
  top: -140px;
  left: -110px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-primary) 40%, transparent) 0%, color-mix(in srgb, var(--p-primary) 18%, transparent) 36%, transparent 70%);
  animation: floatSlow 18s ease-in-out infinite;
}
.blob-b {
  width: 280px;
  height: 280px;
  top: 17%;
  right: -140px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-accent) 28%, transparent) 0%, color-mix(in srgb, var(--p-accent) 12%, transparent) 38%, transparent 70%);
  animation: floatSlow 22s ease-in-out infinite reverse;
}
.blob-c {
  width: 300px;
  height: 300px;
  bottom: -140px;
  left: 10%;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-secondary) 28%, transparent) 0%, color-mix(in srgb, var(--p-secondary) 12%, transparent) 38%, transparent 72%);
  animation: floatSlow 26s ease-in-out infinite;
}
.shell-mesh {
  position: absolute;
  inset: 0;
  opacity: 0.5;
  background-image: radial-gradient(color-mix(in srgb, var(--p-primary) 16%, transparent) 0.7px, transparent 0.7px);
  background-size: 18px 18px;
  mask-image: linear-gradient(180deg, #000 0%, transparent 46%);
  -webkit-mask-image: linear-gradient(180deg, #000 0%, transparent 46%);
}

.stage {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  scrollbar-width: none;
}
.stage.locked {
  overflow: hidden;
}

/* ---------- 底部导航 ---------- */
.tabbar {
  position: relative;
  z-index: 45;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  flex: none;
  padding: 6px 8px calc(6px + var(--safe-bottom));
  background: color-mix(in srgb, var(--surface-solid) 80%, transparent);
  backdrop-filter: blur(26px) saturate(1.6);
  -webkit-backdrop-filter: blur(26px) saturate(1.6);
  border-top: 1px solid var(--line);
  box-shadow: 0 -8px 30px rgba(12, 16, 40, 0.08);
}
.tab-indicator {
  position: absolute;
  top: 8px;
  left: 8px;
  width: calc((100% - 16px) / 5);
  height: 40px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--p-primary) 11%, transparent);
  transition: transform var(--dur-3) var(--ease-spring);
  pointer-events: none;
}
.tab {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 46px;
  border-radius: 999px;
  color: var(--muted);
  transition: color var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
  -webkit-tap-highlight-color: transparent;
}
.tab:active {
  transform: scale(0.9);
}
.tab.active {
  color: var(--p-primary);
}
.tab-ico {
  display: grid;
  place-items: center;
  height: 24px;
  transition: transform var(--dur-3) var(--ease-spring);
}
.tab.active .tab-ico {
  animation: tabPop 0.46s var(--ease-spring) both;
}
.tab-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.tab.active .tab-label {
  font-weight: 800;
}
.tab-crown {
  position: absolute;
  top: 4px;
  right: calc(50% - 22px);
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  color: #6a4508;
  background: linear-gradient(120deg, var(--gold-2), var(--gold));
  box-shadow: 0 2px 6px rgba(196, 140, 36, 0.36);
  animation: badgeBounce 2.8s var(--ease-in-out) infinite;
}

/* ---------- Toast ---------- */
.toast-host {
  position: absolute;
  z-index: 400;
  top: calc(14px + var(--safe-top));
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 0 20px;
  pointer-events: none;
}
.toast {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  min-height: 44px;
  padding: 8px 16px 8px 8px;
  border-radius: 999px;
  color: var(--ink);
  background: color-mix(in srgb, var(--surface-solid) 92%, transparent);
  backdrop-filter: blur(22px) saturate(1.5);
  -webkit-backdrop-filter: blur(22px) saturate(1.5);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-lg);
  pointer-events: auto;
  text-align: left;
}
.toast-ico {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 50%;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 13%, transparent);
}
.toast.success .toast-ico {
  color: #0f9f6e;
  background: color-mix(in srgb, #18b981 15%, transparent);
}
.toast.error .toast-ico {
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 14%, transparent);
}
.toast-text {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--ink);
  word-break: break-word;
}
.toast-enter-active {
  transition: opacity var(--dur-2) ease, transform var(--dur-4) var(--ease-spring);
}
.toast-leave-active {
  transition: opacity var(--dur-2) ease, transform var(--dur-2) ease;
  position: absolute;
}
.toast-enter-from {
  opacity: 0;
  transform: translateY(-26px) scale(0.86);
}
.toast-leave-to {
  opacity: 0;
  transform: translateY(-14px) scale(0.92);
}
.toast-move {
  transition: transform var(--dur-3) var(--ease-spring);
}

/* ---------- 曲目菜单 ---------- */
.menu-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.menu-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 9px 10px;
  border-radius: 16px;
  text-align: left;
  transition: background var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
}
.menu-row:active {
  background: var(--surface-3);
  transform: scale(0.985);
}
.menu-ico {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 13px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
  transition: transform var(--dur-3) var(--ease-spring);
}
.menu-row:active .menu-ico {
  transform: rotate(-8deg) scale(1.06);
}
.menu-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.menu-main b {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.menu-main small {
  font-size: 11.5px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.menu-row > .ico {
  color: var(--muted-2);
  flex: none;
}
.menu-split {
  height: 1px;
  margin: 4px 10px;
  background: var(--line);
}

/* ---------- 加入歌单 ---------- */
.addpl {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.addpl-new {
  display: flex;
  align-items: center;
  gap: 8px;
}
.addpl-input {
  flex: 1;
  min-width: 0;
  height: 44px;
  padding: 0 14px;
  border-radius: 16px;
  border: 1.5px solid var(--line-strong);
  background: var(--surface-3);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  transition: border-color var(--dur-2) ease, box-shadow var(--dur-2) ease;
}
.addpl-input:focus {
  border-color: var(--p-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--p-primary) 13%, transparent);
}
.addpl-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.addpl-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px 8px 8px;
  border-radius: 18px;
  background: var(--surface-3);
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.addpl-row:active {
  transform: scale(0.975);
  background: var(--surface-4);
}
.addpl-cover {
  position: relative;
  flex: none;
}
.addpl-empty {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.addpl-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.addpl-main b {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.addpl-main small {
  font-size: 11.5px;
  color: var(--muted);
}
.addpl-add {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 50%;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 13%, transparent);
  transition: transform var(--dur-2) var(--ease-spring);
}
.addpl-row:active .addpl-add {
  transform: scale(1.12) rotate(90deg);
}
.addpl-hint {
  margin: 0;
  padding: 14px;
  text-align: center;
  font-size: 12.5px;
  color: var(--muted);
  border-radius: 16px;
  border: 1.5px dashed var(--line-strong);
}

@keyframes tabPop {
  0% {
    transform: scale(0.7) translateY(4px) rotate(-8deg);
  }
  60% {
    transform: scale(1.16) translateY(-2px) rotate(3deg);
  }
  100% {
    transform: scale(1) translateY(0) rotate(0);
  }
}
</style>
