<template>
  <section class="player-page" :style="playerStyle" :class="{ 'is-landscape': landscape, 'has-issue': Boolean(issueText) }">
    <div class="player-ambient" aria-hidden="true">
      <img v-if="track?.cover && store.ui.coverAmbient" :src="track.cover" alt="" referrerpolicy="no-referrer">
      <span class="ambient__grad"></span>
      <i class="ambient__orb ambient__orb--a"></i>
      <i class="ambient__orb ambient__orb--b"></i>
    </div>

    <header class="page-head player-head">
      <button class="round-btn glass" aria-label="返回" @click="backPage"><Icon name="chevronDown" :size="22" /></button>
      <div class="player-head__title">
        <span>正在播放</span>
        <button class="quality-chip" aria-label="音质与音效设置" @click="openSound">
          <Icon name="equalizer" :size="11" />{{ qualityLabel }} · {{ speedLabel }}<template v-if="store.player.muted"> · 静音</template>
        </button>
      </div>
      <button class="round-btn glass" aria-label="更多" @click="openTrackMenu(track)"><Icon name="more" :size="22" /></button>
    </header>

    <div v-if="issueText" class="issue-bar" role="status">
      <span class="issue-bar__dot"></span>
      <p>{{ issueText }}</p>
      <button class="issue-bar__btn" @click="handleIssueAction">{{ issueAction }}</button>
    </div>

    <div class="player-body">
      <div class="stage-col">
        <div class="record-stage">
          <div class="record">
            <VinylRecord :cover="track?.cover" :cover-alt="track?.name || '专辑封面'" :playing="store.player.playing" :reduce-motion="store.ui.reduceMotion" />
          </div>
        </div>
        <DualSpectrum class="track-spectrum" :sampler="sampler" :playing="store.player.playing" :height="landscape ? 42 : 60" :show-labels="true" />
      </div>

      <div class="info-col">
        <div class="track-info">
          <div class="track-info__main">
            <h1>{{ track?.name || '暂无播放' }}</h1>
            <p>{{ track?.artist || '选择一首歌开始聆听' }}</p>
          </div>
          <button class="round-btn soft" :class="{ liked: favorite }" :aria-label="favorite ? '取消喜欢' : '喜欢'" @click="track && toggleFavorite(track)">
            <Icon :name="favorite ? 'heartFill' : 'heart'" :size="22" />
          </button>
        </div>
        <p class="album-line">{{ track?.album || '网易云音乐' }}</p>

        <div class="progress-block">
          <div class="scrub" :style="{ '--progress': progressPercent + '%' }" role="slider" tabindex="0" aria-label="播放进度" :aria-valuenow="Math.round(progressPercent)" aria-valuemin="0" aria-valuemax="100" @pointerdown="onScrubStart" @pointermove="onScrubMove" @pointerup="onScrubEnd" @pointercancel="onScrubEnd" @keydown.left.prevent="seek(store.player.position - 5)" @keydown.right.prevent="seek(store.player.position + 5)">
            <span class="scrub__track"><span class="scrub__fill"></span><span class="scrub__thumb"></span></span>
          </div>
          <div class="time-row"><span>{{ fmtTime(displayPosition) }}</span><span>-{{ fmtTime(Math.max(0, (store.player.duration || 0) - displayPosition)) }}</span></div>
        </div>

        <div class="main-controls">
          <button class="control-btn" :aria-label="modeLabel" @click="cycleMode"><Icon :name="modeIcon" :size="22" /></button>
          <button class="control-btn" aria-label="上一首" @click="prev"><Icon name="prev" :size="27" /></button>
          <button class="play-btn" :class="{ loading: store.player.loading, blocked: store.player.soundIssue === 'blocked' }" :aria-label="store.player.playing ? '暂停' : '播放'" @click="togglePlay">
            <span v-if="store.player.loading" class="play-btn__spinner"></span>
            <Icon v-else :name="store.player.playing ? 'pause' : 'play'" :size="31" />
          </button>
          <button class="control-btn" aria-label="下一首" @click="next"><Icon name="next" :size="27" /></button>
          <button class="control-btn" aria-label="播放队列" @click="openPage('queue')"><Icon name="queue" :size="22" /></button>
        </div>

        <div class="tool-row">
          <button @click="openLyrics"><Icon name="lyric" :size="19" /><span>歌词</span></button>
          <button @click="track && openComments(track)"><Icon name="comment" :size="19" /><span>评论</span></button>
          <button class="tool-row__fx" @click="openSound"><Icon name="equalizer" :size="19" /><span>音效</span></button>
          <button @click="openDesktopLyric"><Icon name="overlay" :size="19" /><span>悬浮歌词</span></button>
          <button @click="track && openTrackMenu(track)"><Icon name="more" :size="19" /><span>更多</span></button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import DualSpectrum from '../shared/DualSpectrum.vue';
import VinylRecord from '../shared/VinylRecord.vue';
import {
  backPage, command, currentTrack, getSpectrumSampler, isFavorite, modeLabel, next,
  openComments, openDesktopLyric, openLyrics, openPage, openSound, openTrackMenu, prev,
  seek, store, toggleFavorite, togglePlay
} from '../lib/store';
import { fmtQuality, fmtTime } from '../lib/format';

const dragging = ref(false);
const dragValue = ref(0);
const clock = ref(Date.now());
const syncAt = ref(Date.now());
const syncPos = ref(0);
let clockTimer = 0;

const track = computed(() => currentTrack());
const favorite = computed(() => Boolean(track.value && isFavorite(track.value.id)));
const speedLabel = computed(() => `${Number(store.player.speed || 1).toFixed(2).replace(/0$/, '')}×`);
const qualityLabel = computed(() => fmtQuality(store.player.quality));
const modeIcon = computed(() => ({ order: 'list', 'repeat-all': 'repeat', 'repeat-one': 'repeatOne', shuffle: 'shuffle' }[store.player.mode]));
const landscape = ref(false);
const sampler = (): { values: number[]; live: boolean } | null => getSpectrumSampler()?.() ?? null;

const playerStyle = computed<Record<string, string>>(() => ({
  '--pl-accent': store.palette?.primary || 'var(--cover-primary, #ff6b6b)',
  '--pl-accent-2': store.palette?.secondary || 'var(--cover-secondary, #ffd166)',
  '--pl-accent-3': store.palette?.accent || 'var(--cover-accent, #ff8a6b)',
  '--pl-accent-rgb': store.palette?.primaryRgb || 'var(--cover-primary-rgb, 255, 107, 107)',
  '--pl-accent2-rgb': store.palette?.secondaryRgb || 'var(--cover-secondary-rgb, 255, 209, 102)'
}));

const displayPosition = computed(() => {
  if (dragging.value) return dragValue.value;
  const duration = store.player.duration || 0;
  const live = store.player.playing ? Math.min(1.1, (clock.value - syncAt.value) / 1000) : 0;
  const value = syncPos.value + live;
  return duration > 0 ? Math.min(duration, value) : Math.max(0, value);
});
const progressPercent = computed(() => {
  const duration = store.player.duration || 0;
  return duration > 0 ? Math.min(100, Math.max(0, (displayPosition.value / duration) * 100)) : 0;
});

const issueText = computed(() => {
  if (store.player.soundIssue === 'blocked') return '自动播放被浏览器拦截，点一下播放键或页面空白处即可恢复声音';
  if (store.player.soundIssue === 'silent') return '检测到声音没有输出，正在自动切换音质并恢复…';
  if (store.player.error) return store.player.error;
  return '';
});
const issueAction = computed(() => (store.player.soundIssue === 'blocked' ? '恢复播放' : '重试'));

function handleIssueAction(): void {
  if (store.player.soundIssue === 'blocked') void command({ action: 'play' });
  else void command({ action: 'recover', reason: store.player.soundIssue || 'error' });
}

watch(() => store.player.position, (value) => {
  syncPos.value = value;
  syncAt.value = Date.now();
});
watch(() => store.player.playing, () => {
  syncPos.value = store.player.position;
  syncAt.value = Date.now();
});

function positionFrom(event: PointerEvent): number {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  return ratio * (store.player.duration || 0);
}
function onScrubStart(event: PointerEvent): void {
  dragging.value = true;
  dragValue.value = positionFrom(event);
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
}
function onScrubMove(event: PointerEvent): void { if (dragging.value) dragValue.value = positionFrom(event); }
function onScrubEnd(event: PointerEvent): void {
  if (!dragging.value) return;
  dragging.value = false;
  void seek(positionFrom(event));
}
async function cycleMode(): Promise<void> { await command({ action: 'mode' }); }

function updateOrientation(): void {
  landscape.value = window.innerWidth > window.innerHeight * 1.15;
}

onMounted(() => {
  updateOrientation();
  window.addEventListener('resize', updateOrientation);
  window.addEventListener('orientationchange', updateOrientation);
  clockTimer = window.setInterval(() => { clock.value = Date.now(); }, 250);
});
onUnmounted(() => {
  window.removeEventListener('resize', updateOrientation);
  window.removeEventListener('orientationchange', updateOrientation);
  window.clearInterval(clockTimer);
});
</script>

<style scoped>
.player-page {
  --text-1: #ffffff;
  --text-2: rgba(255, 255, 255, .76);
  --text-3: rgba(255, 255, 255, .52);
  --surface-2: rgba(255, 255, 255, .1);
  --surface-3: rgba(255, 255, 255, .08);
  --border: rgba(255, 255, 255, .12);
  --track: rgba(255, 255, 255, .18);
  --pl-accent: var(--accent);
  --pl-accent-2: var(--accent-2);
  position: absolute;
  inset: 0;
  z-index: 40;
  overflow: hidden;
  background:
    radial-gradient(120% 70% at 50% -10%, rgba(var(--pl-accent-rgb), .32), transparent 62%),
    linear-gradient(180deg, #12141d 0%, #0b0c12 100%);
  color: var(--text-1);
  display: flex;
  flex-direction: column;
}
.player-ambient { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.player-ambient img { position: absolute; inset: -12%; width: 124%; height: 124%; object-fit: cover; filter: blur(76px) saturate(1.35); opacity: .5; transform: scale(1.12); animation: ambient-drift 18s ease-in-out infinite; }
.ambient__grad { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(var(--pl-accent-rgb), .16) 0%, rgba(10, 12, 18, .55) 46%, rgba(9, 10, 15, .94) 100%); }
.ambient__orb { position: absolute; width: 46vmax; height: 46vmax; border-radius: 50%; filter: blur(70px); opacity: .32; mix-blend-mode: screen; }
.ambient__orb--a { top: -16vmax; left: -14vmax; background: radial-gradient(circle, rgba(var(--pl-accent-rgb), .9), transparent 68%); animation: orb-a 16s ease-in-out infinite; }
.ambient__orb--b { right: -16vmax; bottom: -8vmax; background: radial-gradient(circle, rgba(var(--pl-accent2-rgb), .8), transparent 66%); animation: orb-b 20s ease-in-out infinite; }

.page-head { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; padding: calc(12px + env(safe-area-inset-top, 0px)) 16px 6px; flex: none; }
.round-btn { width: 42px; height: 42px; border: 0; border-radius: 50%; display: grid; place-items: center; color: var(--text-1); background: var(--surface-2); flex: none; }
.round-btn.glass { background: rgba(255, 255, 255, .08); border: 1px solid rgba(255, 255, 255, .1); }
.round-btn.soft { background: rgba(var(--pl-accent-rgb), .18); color: var(--pl-accent); }
.round-btn.liked { color: #ff5c7a; background: rgba(255, 92, 122, .16); }
.player-head__title { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
.player-head__title > span { font-size: 10px; color: var(--text-2); letter-spacing: 1.6px; }
.quality-chip { height: 22px; display: inline-flex; align-items: center; gap: 4px; padding: 0 10px; border: 1px solid rgba(255, 255, 255, .14); border-radius: 999px; background: rgba(255, 255, 255, .08); color: var(--text-2); font-size: 10px; font-weight: 600; letter-spacing: .3px; }
.quality-chip:active { transform: scale(.95); background: rgba(var(--pl-accent-rgb), .22); color: #fff; }

.issue-bar { position: relative; z-index: 3; margin: 4px 16px 0; display: flex; align-items: center; gap: 8px; padding: 8px 10px 8px 12px; border-radius: 14px; background: rgba(255, 138, 96, .14); border: 1px solid rgba(255, 138, 96, .28); flex: none; }
.issue-bar__dot { width: 7px; height: 7px; border-radius: 50%; background: #ffb26b; box-shadow: 0 0 10px #ffb26b; flex: none; animation: soft-blink 1.6s ease-in-out infinite; }
.issue-bar p { flex: 1; min-width: 0; margin: 0; font-size: 11px; line-height: 1.45; color: #ffe1cf; }
.issue-bar__btn { flex: none; height: 28px; padding: 0 11px; border: 0; border-radius: 999px; background: #ffb26b; color: #221409; font-size: 11px; font-weight: 700; }

.player-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 22px calc(14px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px)));
}
.stage-col { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
.record-stage { flex: 1; min-height: 0; width: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.record { width: min(69vw, 33vh, 314px); aspect-ratio: 1; flex: none; }
.track-spectrum { max-width: 520px; margin-top: -2px; }

.info-col { flex: none; display: flex; flex-direction: column; }
.track-info { display: flex; align-items: center; gap: 12px; }
.track-info__main { flex: 1; min-width: 0; }
.track-info h1 { margin: 0; font-size: clamp(19px, 5.4vw, 25px); line-height: 1.22; letter-spacing: -.4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.track-info p { margin: 5px 0 0; color: var(--text-2); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.album-line { margin: 4px 0 0; color: var(--text-3); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.progress-block { margin-top: 14px; }
.scrub { height: 26px; display: flex; align-items: center; cursor: pointer; touch-action: none; }
.scrub__track { position: relative; width: 100%; height: 4px; border-radius: 999px; background: var(--track); }
.scrub__fill { position: absolute; top: 0; bottom: 0; left: 0; width: var(--progress); border-radius: 999px; background: linear-gradient(90deg, var(--pl-accent), var(--pl-accent-2)); }
.scrub__thumb { position: absolute; top: 50%; left: var(--progress); width: 12px; height: 12px; border-radius: 50%; background: #fff; box-shadow: 0 2px 8px rgba(0, 0, 0, .3); transform: translate(-50%, -50%) scale(.82); transition: transform .15s ease; }
.scrub:active .scrub__thumb { transform: translate(-50%, -50%) scale(1.25); }
.time-row { display: flex; justify-content: space-between; margin-top: 1px; color: var(--text-3); font-size: 10px; font-variant-numeric: tabular-nums; }

.main-controls { display: flex; align-items: center; justify-content: space-between; margin: 8px 0 10px; }
.control-btn { width: 46px; height: 46px; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--text-1); }
.control-btn:active { transform: scale(.86); color: var(--pl-accent); }
.play-btn { position: relative; width: 68px; height: 68px; border: 0; border-radius: 50%; display: grid; place-items: center; color: #171017; color: var(--cover-on-primary, #171017); background: linear-gradient(140deg, var(--pl-accent), var(--pl-accent-2)); box-shadow: 0 12px 30px rgba(var(--pl-accent-rgb), .38), inset 0 1px 0 rgba(255, 255, 255, .35); transition: transform .2s var(--spring), box-shadow .3s ease; }
.play-btn:active { transform: scale(.9); }
.play-btn.blocked { animation: btn-attract 1.9s ease-in-out infinite; }
.play-btn.loading { opacity: .92; }
.play-btn__spinner { width: 24px; height: 24px; border-radius: 50%; border: 2.5px solid rgba(0, 0, 0, .18); border-top-color: rgba(0, 0, 0, .72); animation: spin .8s linear infinite; }

.tool-row { display: grid; grid-template-columns: repeat(5, 1fr); padding-top: 10px; border-top: 1px solid var(--border); }
.tool-row button { border: 0; background: transparent; color: var(--text-2); display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 10px; padding: 2px 0; }
.tool-row button:active { color: var(--pl-accent); transform: scale(.94); }
.tool-row__fx { color: var(--pl-accent) !important; }

/* 横屏（手机横放 / 小高度）：左右双栏，唱片居左、信息控制居右 */
.player-page.is-landscape .player-body { flex-direction: row; align-items: center; gap: 26px; padding: 2px 28px calc(10px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px))); }
.player-page.is-landscape .stage-col { flex: 1.15; height: 100%; }
.player-page.is-landscape .record-stage { min-height: 0; height: 100%; }
.player-page.is-landscape .record { width: min(34vw, 46vh, 280px); }
.player-page.is-landscape .track-spectrum { max-width: 420px; }
.player-page.is-landscape .info-col { flex: 1; min-width: 0; }
.player-page.is-landscape .progress-block { margin-top: 10px; }
.player-page.is-landscape .main-controls { margin: 6px 0 8px; }

@media (max-height: 700px) {
  .player-body { padding-top: 0; gap: 4px; }
  .record { width: min(60vw, 31vh, 250px); }
  .main-controls { margin: 4px 0 6px; }
  .play-btn { width: 58px; height: 58px; }
  .progress-block { margin-top: 8px; }
}
@media (max-width: 340px) {
  .player-body { padding-left: 16px; padding-right: 16px; }
  .tool-row button { font-size: 9px; }
  .control-btn { width: 40px; }
}

@keyframes ambient-drift { 50% { transform: scale(1.2) translate3d(0, 2%, 0); } }
@keyframes orb-a { 50% { transform: translate(6%, 8%) scale(1.12); } }
@keyframes orb-b { 50% { transform: translate(-7%, -6%) scale(1.08); } }
@keyframes soft-blink { 50% { opacity: .35; } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes btn-attract { 0%, 100% { box-shadow: 0 12px 30px rgba(var(--pl-accent-rgb), .38), 0 0 0 0 rgba(var(--pl-accent-rgb), .5); } 50% { box-shadow: 0 12px 30px rgba(var(--pl-accent-rgb), .38), 0 0 0 14px rgba(var(--pl-accent-rgb), 0); } }
@media (prefers-reduced-motion: reduce) {
  .player-ambient img, .ambient__orb, .issue-bar__dot, .play-btn.blocked { animation: none !important; }
}
</style>
