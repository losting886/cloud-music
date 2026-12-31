<template>
  <div class="app" :data-scheme="themeScheme" @pointerdown.capture="unlockAudio">
    <div class="app-bg" aria-hidden="true"></div>
    <main class="tab-shell">
      <div class="tab-body">
        <div v-show="store.tab === 'home'" class="tab-panel"><HomeTab /></div>
        <div v-show="store.tab === 'search'" class="tab-panel"><SearchTab /></div>
        <div v-show="store.tab === 'library'" class="tab-panel"><LibraryTab /></div>
        <div v-show="store.tab === 'me'" class="tab-panel"><MeTab /></div>
      </div>
      <MiniPlayer v-if="current" />
      <TabBar />
    </main>

    <div v-for="(page, index) in store.pages" :key="page.key" v-show="index === store.pages.length - 1" class="page-host" :data-page="page.name">
      <component :is="pageComponent(page.name)" :route="page" :active="index === store.pages.length - 1" />
    </div>

    <Transition name="notice">
      <div v-if="store.notice" :key="store.notice.id" class="notice" :class="`notice--${store.notice.kind}`" role="status">
        <span class="notice__dot"></span>
        <p class="notice__text">{{ store.notice.text }}</p>
        <button v-if="store.notice.action" class="notice__btn" @click="onNoticeAction">{{ noticeActionLabel }}</button>
        <button class="notice__close" aria-label="关闭提示" @click="dismissNotice"><Icon name="close" :size="13" /></button>
      </div>
    </Transition>

    <Transition name="toast">
      <div v-if="store.toast" :key="store.toast.id" class="toast" :class="`toast--${store.toast.kind}`" role="status"><Icon :name="store.toast.kind === 'warn' ? 'warning' : store.toast.kind === 'ok' ? 'check' : 'info'" :size="16" /><span>{{ store.toast.text }}</span></div>
    </Transition>

    <Transition name="boot">
      <div v-if="!store.booted && !store.bootError" class="boot"><span class="boot__logo"><Icon name="disc" :size="38" /></span><strong>云音乐</strong><p>正在唤醒你的音乐空间…</p><div class="boot__bars"><i></i><i></i><i></i><i></i><i></i></div></div>
    </Transition>
    <div v-if="store.bootError" class="boot boot--error">
      <span class="boot__logo boot__logo--error"><Icon name="warning" :size="34" /></span>
      <strong>加载遇到问题</strong>
      <p>{{ store.bootError }}</p>
      <small>常见原因：插件运行时还没就绪、网络异常或宿主版本过旧。</small>
      <button class="btn btn--primary" :disabled="retrying" @click="retryBoot">{{ retrying ? '正在重试…' : '重新加载' }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, type Component } from 'vue';
import HomeTab from './components/HomeTab.vue';
import SearchTab from './components/SearchTab.vue';
import LibraryTab from './components/LibraryTab.vue';
import MeTab from './components/MeTab.vue';
import MiniPlayer from './components/MiniPlayer.vue';
import TabBar from './components/TabBar.vue';
import Icon from './shared/Icon.vue';
import PlayerPage from './pages/PlayerPage.vue';
import LyricsPage from './pages/LyricsPage.vue';
import PlaylistPage from './pages/PlaylistPage.vue';
import ArtistPage from './pages/ArtistPage.vue';
import CommentsPage from './pages/CommentsPage.vue';
import QueuePage from './pages/QueuePage.vue';
import TrackMenuPage from './pages/TrackMenuPage.vue';
import AddToPlaylistPage from './pages/AddToPlaylistPage.vue';
import PlaylistEditPage from './pages/PlaylistEditPage.vue';
import LocalPlaylistPage from './pages/LocalPlaylistPage.vue';
import LoginPage from './pages/LoginPage.vue';
import DesktopLyricPage from './pages/DesktopLyricPage.vue';
import AppearancePage from './pages/AppearancePage.vue';
import StoragePage from './pages/StoragePage.vue';
import AboutPage from './pages/AboutPage.vue';
import SoundPage from './pages/SoundPage.vue';
import { useAudioEngine, type EngineCommand, type EngineStatus } from './shared/engine';
import {
  backPage, boot, command, currentTrack, dismissNotice, openPage, openSound, pushNotice, refreshLibrary,
  refreshPalette, refreshPlayer, rpc, setSpectrumSampler, setTab, store
} from './lib/store';
import type { PageName } from './lib/types';

const PAGES: Record<PageName, Component> = {
  player: PlayerPage, lyrics: LyricsPage, playlist: PlaylistPage, artist: ArtistPage,
  comments: CommentsPage, login: LoginPage, queue: QueuePage, trackMenu: TrackMenuPage,
  addToPlaylist: AddToPlaylistPage, playlistEdit: PlaylistEditPage, localPlaylist: LocalPlaylistPage,
  desktopLyric: DesktopLyricPage, appearance: AppearancePage, storage: StoragePage, about: AboutPage, sound: SoundPage
};
function pageComponent(name: PageName): Component { return PAGES[name] ?? HomeTab; }
const current = computed(() => currentTrack());
const themeScheme = computed(() => document.documentElement.dataset.scheme || 'dark');
const retrying = ref(false);
const noticeActionLabel = computed(() => {
  switch (store.notice?.action) {
    case 'resume': return '恢复声音';
    case 'retry': return '重试';
    case 'login': return '去登录';
    case 'sound': return '音效设置';
    default: return '';
  }
});

const engine = useAudioEngine({
  onStatus: (status: EngineStatus) => {
    void rpc('player.status', { ...status, from: 'panel' }).catch(() => undefined);
  },
  getFx: () => store.ui.audioFx
});

function unlockAudio(): void { engine.unlock(); }

let offEvents: (() => void) | null = null;
let offBack: (() => void) | null = null;
let alive = true;
let appliedSeq = -1;
let lastCover = '';
let pingTimer = 0;
let visibilityBusy = false;

async function reportVisibility(): Promise<void> {
  if (visibilityBusy) return;
  visibilityBusy = true;
  try {
    let visible = typeof document === 'undefined' ? true : document.visibilityState === 'visible';
    if (visible) {
      try {
        const appApi = (window as unknown as { aicode?: { app?: { isForeground?: () => Promise<unknown> } } }).aicode?.app;
        if (appApi?.isForeground) {
          const value = await appApi.isForeground();
          if (typeof value === 'boolean') visible = value;
          else if (value && typeof value === 'object' && 'foreground' in (value as Record<string, unknown>)) {
            visible = Boolean((value as { foreground?: boolean }).foreground);
          }
        }
      } catch { /* 旧宿主没有 isForeground 时按页面可见性判断 */ }
    }
    await rpc('player.visibility', { visible, dataDir: store.dataDir }).catch(() => undefined);
  } finally {
    visibilityBusy = false;
  }
}

function onVisibilityChange(): void { void reportVisibility(); }
function onPageGone(): void {
  // 页面被宿主销毁/卸载前把播放移交浮窗（浮窗在线时）
  void rpc('player.visibility', { visible: false, gone: true, dataDir: store.dataDir }).catch(() => undefined);
}

async function syncCommand(): Promise<void> {
  const last = await rpc<{ command: (EngineCommand & { target?: string; seq?: number }) | null; seq: number }>('player.lastCommand').catch(() => null);
  if (!last?.command || last.command.target !== 'panel') return;
  if (typeof last.command.seq === 'number' && last.command.seq <= appliedSeq) return;
  appliedSeq = typeof last.command.seq === 'number' ? last.command.seq : appliedSeq;
  engine.apply(last.command);
}

async function retryBoot(): Promise<void> {
  if (retrying.value) return;
  retrying.value = true;
  try {
    await boot();
    if (store.booted && !store.bootError) {
      await rpc('player.panelReady', { dataDir: store.dataDir }).catch(() => undefined);
      await syncCommand();
    }
  } finally {
    retrying.value = false;
  }
}

function onNoticeAction(): void {
  const notice = store.notice;
  if (!notice) return;
  if (notice.action === 'resume') {
    engine.unlock();
    dismissNotice();
    void command({ action: 'play' });
  } else if (notice.action === 'retry') {
    dismissNotice();
    void command({ action: 'recover', reason: store.player.soundIssue === 'silent' ? 'silent' : 'error' });
  } else if (notice.action === 'login') {
    dismissNotice();
    openPage('login', { title: '登录' });
  } else if (notice.action === 'sound') {
    dismissNotice();
    openSound();
  }
}

onMounted(async () => {
  setSpectrumSampler(() => engine.sampler());
  (window as unknown as { __musicEngine?: unknown }).__musicEngine = engine;
  offEvents = aicode.events.on((event) => {
    if (event.name === 'ui.lifecycle') {
      const payload = event.payload as { state?: string };
      if (payload?.state === 'visible') { void refreshPlayer(); void refreshLibrary(); void reportVisibility(); }
      return;
    }
    if (event.name === 'player.state') {
      const next = event.payload as typeof store.player;
      const nextCover = next?.queue?.[next.index]?.cover || '';
      Object.assign(store.player, next);
      if (nextCover !== lastCover) {
        lastCover = nextCover;
        void refreshPalette();
      }
      return;
    }
    if (event.name === 'player.notice') {
      const payload = event.payload as { kind?: 'info' | 'warn' | 'error' | 'ok'; text?: string; action?: string };
      if (payload && payload.text) {
        const action = payload.action === 'resume' || payload.action === 'retry' || payload.action === 'login' || payload.action === 'sound' ? payload.action : '';
        pushNotice(payload.kind || 'info', payload.text, action, payload.kind === 'error' ? 6000 : 3800);
      }
      return;
    }
    if (event.name === 'audio.command') {
      const payload = event.payload as EngineCommand & { target?: string; seq?: number };
      if (!payload || payload.target !== 'panel') return;
      if (typeof payload.seq === 'number') {
        if (payload.seq <= appliedSeq) return;
        appliedSeq = payload.seq;
      }
      engine.apply(payload);
    }
  });
  try {
    offBack = await aicode.ui.onBack(() => {
      if (store.pages.length) { backPage(); return true; }
      if (store.tab !== 'home') { setTab('home'); return true; }
      return false;
    });
  } catch { /* 宿主未提供返回拦截 */ }

  await boot();
  if (alive) {
    await rpc('player.panelReady', { dataDir: store.dataDir }).catch(() => undefined);
    await syncCommand();
    await reportVisibility();
    pingTimer = window.setInterval(() => { void reportVisibility(); }, 4500);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageGone);
    window.addEventListener('beforeunload', onPageGone);
  }
});

onUnmounted(() => {
  alive = false;
  window.clearInterval(pingTimer);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('pagehide', onPageGone);
  window.removeEventListener('beforeunload', onPageGone);
  setSpectrumSampler(null);
  offEvents?.();
  offBack?.();
});
</script>

<style scoped>
.app { position: fixed; top: 0; right: 0; bottom: 0; left: 0; overflow: hidden; background: var(--bg); color: var(--text-1); }
.app-bg { position: absolute; top: 0; right: 0; bottom: 0; left: 0; background: radial-gradient(circle at 12% 0%, var(--accent-soft), transparent 38%), radial-gradient(circle at 90% 8%, rgba(var(--cover-accent-rgb, 255, 209, 102), .08), transparent 34%), var(--bg); pointer-events: none; transition: background .5s ease; }
.tab-shell { position: absolute; top: 0; right: 0; bottom: 0; left: 0; }
.tab-body, .tab-panel { position: absolute; top: 0; right: 0; bottom: 0; left: 0; }
.page-scroll { height: 100%; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
.page-host { position: absolute; top: 0; right: 0; bottom: 0; left: 0; z-index: 40; }

.notice { position: absolute; top: calc(10px + env(safe-area-inset-top, 0px)); left: 12px; right: 12px; z-index: 150; display: flex; align-items: center; gap: 8px; padding: 9px 10px 9px 12px; border-radius: 16px; background: rgba(22, 24, 34, .94); color: #f4f6fb; border: 1px solid rgba(255, 255, 255, .14); box-shadow: 0 14px 34px rgba(0, 0, 0, .34); backdrop-filter: blur(18px); }
.notice__dot { width: 8px; height: 8px; border-radius: 50%; background: #7dd3fc; box-shadow: 0 0 10px #7dd3fc; flex: none; }
.notice--warn .notice__dot { background: #ffb26b; box-shadow: 0 0 10px #ffb26b; }
.notice--error .notice__dot { background: #ff6b7d; box-shadow: 0 0 10px #ff6b7d; }
.notice--ok .notice__dot { background: #4ade9a; box-shadow: 0 0 10px #4ade9a; }
.notice__text { flex: 1; min-width: 0; margin: 0; font-size: 11.5px; line-height: 1.45; color: #f4f6fb; }
.notice__btn { flex: none; height: 28px; padding: 0 11px; border: 0; border-radius: 999px; background: #fff; color: #141620; font-size: 11px; font-weight: 700; }
.notice__close { width: 26px; height: 26px; border: 0; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .1); color: #e8ebf5; flex: none; }
.notice-enter-active, .notice-leave-active { transition: opacity .25s ease, transform .3s var(--spring); }
.notice-enter-from, .notice-leave-to { opacity: 0; transform: translateY(-14px) scale(.98); }

.toast { position: absolute; left: 50%; bottom: calc(150px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px))); z-index: 200; max-width: calc(100% - 48px); display: flex; align-items: center; gap: 8px; padding: 11px 16px; border-radius: 999px; background: var(--toast-bg); color: var(--toast-text); box-shadow: var(--shadow-2); font-size: 12px; transform: translateX(-50%); }
.toast--warn { color: #ffb4b8; }
.toast--ok { color: #9ce8c8; }
.toast-enter-active, .toast-leave-active { transition: opacity .2s ease, transform .28s cubic-bezier(.34, 1.56, .64, 1); }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translate(-50%, 10px) scale(.96); }

.boot { position: absolute; top: 0; right: 0; bottom: 0; left: 0; z-index: 300; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 28px; text-align: center; background: radial-gradient(90% 60% at 50% 0%, rgba(var(--cover-primary-rgb, 255, 107, 107), .2), transparent 64%), var(--bg); }
.boot__logo { width: 82px; height: 82px; border-radius: 28px; display: grid; place-items: center; color: var(--cover-on-primary, #fff); background: var(--cover-gradient, linear-gradient(145deg, #ff6b6b, #ffd166)); box-shadow: var(--shadow-2); animation: float 2.8s ease-in-out infinite; }
.boot__logo--error { background: rgba(255, 107, 107, .14); color: #ff8a8a; box-shadow: none; animation: none; }
.boot strong { font-size: 20px; color: var(--text-1); }
.boot p { margin: 0; max-width: 300px; color: var(--text-2); font-size: 12.5px; line-height: 1.6; }
.boot small { max-width: 300px; color: var(--text-3); font-size: 10.5px; line-height: 1.55; }
.boot__bars { display: flex; align-items: flex-end; gap: 4px; height: 22px; margin-top: 8px; }
.boot__bars i { width: 4px; height: 100%; border-radius: 4px; background: var(--accent); transform-origin: bottom; animation: eq .9s ease-in-out infinite; }
.boot__bars i:nth-child(2) { animation-delay: .12s; }
.boot__bars i:nth-child(3) { animation-delay: .24s; }
.boot__bars i:nth-child(4) { animation-delay: .36s; }
.boot__bars i:nth-child(5) { animation-delay: .48s; }
.boot--error { gap: 8px; }
.btn { height: 40px; padding: 0 22px; border: 0; border-radius: 999px; font-size: 13px; font-weight: 600; margin-top: 6px; }
.btn--primary { background: var(--accent); color: var(--on-accent); }
.btn:disabled { opacity: .6; }
.boot-enter-active, .boot-leave-active { transition: opacity .25s ease; }
.boot-enter-from, .boot-leave-to { opacity: 0; }
@keyframes float { 50% { transform: translateY(-6px); } }
@keyframes eq { 0%, 100% { transform: scaleY(.4); } 50% { transform: scaleY(1); } }
@media (max-height: 520px) {
  .boot { flex-direction: row; flex-wrap: wrap; gap: 12px 16px; }
  .boot__logo { width: 58px; height: 58px; border-radius: 20px; }
}
</style>
