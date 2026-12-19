<template>
  <div
    class="ly"
    :class="{ drifting: userDrifting, dragging, 'reduce-motion': lyricPrefs.reduceMotion, 'no-trans': !lyricPrefs.showTrans }"
    :style="rootStyle"
  >
    <!-- 沉浸背景：模糊封面 + 主色极光 + 暗角 -->
    <div class="ly-bg" aria-hidden="true">
      <img v-if="track?.cover" :key="track.id" class="ly-bg-img" :src="sized(track.cover, 160)" alt="" />
      <div class="ly-bg-tint"></div>
      <div class="ly-orb ly-orb-1"></div>
      <div class="ly-orb ly-orb-2"></div>
      <div class="ly-orb ly-orb-3"></div>
      <div class="ly-veil"></div>
      <div class="ly-grain"></div>
    </div>

    <!-- 顶栏 -->
    <header class="ly-top">
      <button class="ly-round" aria-label="返回" @click="back">
        <Icon name="chevronDown" :size="24" />
      </button>
      <div class="ly-now" @click="go('player')">
        <span class="ly-now-cover" :class="{ spin: isPlaying }">
          <Cover v-if="track" :src="track.cover" :size="36" round :request-size="128" />
        </span>
        <span class="ly-now-text">
          <span class="ly-now-name ellipsis">{{ track?.name || '未在播放' }}</span>
          <span class="ly-now-artist ellipsis">{{ track?.artist || '云音乐 · 极光' }}</span>
        </span>
        <span v-if="isPlaying" class="ly-now-eq"><span class="eq"><i></i><i></i><i></i></span></span>
      </div>
      <button class="ly-round" :class="{ liked }" aria-label="喜欢" @click="track && toggleFavorite(track)">
        <Icon :name="liked ? 'heartFill' : 'heart'" :size="21" />
      </button>
      <button class="ly-round" aria-label="歌词设置" @click="showSettings = true">
        <Icon name="tune" :size="21" />
      </button>
    </header>

    <!-- 快捷开关 -->
    <div class="ly-chips">
      <button class="ly-chip" :class="{ on: lyricPrefs.showTrans }" @click="toggleTrans">
        <Icon name="translate" :size="14" /> 翻译
      </button>
      <button class="ly-chip" :class="{ on: lyricPrefs.showRoman }" @click="toggleRoman">
        <Icon name="globe" :size="14" /> 罗马音
      </button>
      <button class="ly-chip" :class="{ on: showSpectrum }" @click="showSpectrum = !showSpectrum">
        <Icon name="waveform" :size="14" /> 频谱
      </button>
      <button class="ly-chip" :class="{ on: offsetValue !== 0 }" @click="cycleOffset">
        <Icon name="clock" :size="14" /> 偏移 {{ offsetLabel }}
      </button>
    </div>

    <!-- 歌词舞台 -->
    <div
      ref="stageEl"
      class="ly-stage"
      :class="{ 'is-pure': pure, empty: !displayLines.length }"
      @pointerdown="onStageDown"
      @pointermove="onStageMove"
      @pointerup="onStageUp"
      @pointercancel="onStageUp"
      @wheel.prevent="onWheel"
    >
      <!-- 纯音乐 / 无歌词 -->
      <div v-if="pure" class="ly-pure">
        <div class="ly-pure-orb">
          <span class="ly-pure-ring"></span>
          <span class="ly-pure-ring r2"></span>
          <Icon name="music" :size="40" />
        </div>
        <p class="ly-pure-title">{{ lyricLoading ? '歌词加载中…' : lyricLines.length ? '纯音乐，请欣赏' : '暂无歌词，请欣赏旋律' }}</p>
        <p class="ly-pure-sub">{{ track?.name }} · {{ track?.artist }}</p>
        <div class="ly-pure-wave">
          <Spectrum :analyser="analyserRef" :playing="isPlaying" :height="44" :bars="44" rounded :mirror="true" />
        </div>
      </div>

      <!-- 歌词滚动轨道 -->
      <div v-else ref="trackEl" class="ly-track" :style="trackStyle">
        <div class="ly-pad" :style="{ height: focusTop + 'px' }"></div>
        <div
          v-for="(line, index) in displayLines"
          :key="index + '-' + line.time"
          :ref="(el) => setLineEl(el, index)"
          class="ly-line"
          :class="lineClass(index)"
          @click="onLineClick(line)"
        >
          <span v-if="line.roman && lyricPrefs.showRoman" class="ly-roman">{{ line.roman }}</span>

          <!-- 当前行：逐字扫光 -->
          <span v-if="index === activeIndex && line.words.length" class="ly-text ly-karaoke" :style="{ '--ly-fit': fitSize(line.text) + 'px' }">
            <span
              v-for="(word, wi) in line.words"
              :key="wi"
              class="ly-word"
              :class="{ sung: wordFill(line, wi) >= 100 }"
              :style="{ '--fill': wordFill(line, wi) + '%' }"
            >{{ word.text }}</span>
          </span>
          <span v-else class="ly-text" :style="index === activeIndex ? { '--ly-fit': fitSize(line.text) + 'px' } : undefined">{{ line.text }}</span>

          <span v-if="line.trans && lyricPrefs.showTrans" class="ly-trans">{{ line.trans }}</span>
        </div>
        <div class="ly-pad" :style="{ height: padBottom + 'px' }"></div>
      </div>

      <!-- 加载骨架 -->
      <div v-if="lyricLoading && !displayLines.length && !pure" class="ly-skeleton">
        <div class="skeleton" style="width: 72%; height: 26px"></div>
        <div class="skeleton" style="width: 54%; height: 26px"></div>
        <div class="skeleton" style="width: 64%; height: 26px"></div>
        <span class="t-muted">正在获取逐字歌词…</span>
      </div>

      <!-- 回到当前 -->
      <Transition name="pop">
        <button v-if="userDrifting && displayLines.length" class="ly-recenter" @click="recenter">
          <Icon name="target" :size="15" /> 回到当前
        </button>
      </Transition>

      <!-- 上下渐隐遮罩 -->
      <div class="ly-fade ly-fade-top"></div>
      <div class="ly-fade ly-fade-bottom"></div>
    </div>

    <!-- 底部：频谱 + 进度 + 控制 -->
    <footer class="ly-bottom">
      <div v-if="showSpectrum && !pure" class="ly-spectrum">
        <Spectrum :analyser="analyserRef" :playing="isPlaying" :height="34" :bars="52" :gap="3" :mirror="false" />
      </div>

      <div
        ref="barEl"
        class="ly-bar"
        :class="{ dragging: barDragging }"
        @pointerdown="onBarDown"
        @pointermove="onBarMove"
        @pointerup="onBarUp"
        @pointercancel="onBarUp"
      >
        <div class="ly-bar-track">
          <div class="ly-bar-fill" :style="{ width: barPercent + '%' }">
            <span class="ly-bar-glow"></span>
          </div>
          <div class="ly-bar-thumb" :style="{ left: barPercent + '%' }">
            <span class="ly-bar-thumb-core"></span>
          </div>
        </div>
      </div>
      <div class="ly-times t-num">
        <span>{{ formatTime(barPosition) }}</span>
        <span class="ly-album ellipsis">{{ track?.album || '云音乐 · 极光' }}</span>
        <span>-{{ formatTime(Math.max(0, duration - barPosition)) }}</span>
      </div>

      <div class="ly-controls">
        <button class="ly-ctl" :aria-label="modeLabel" @click="cycleMode">
          <span :key="player.mode" class="ly-ctl-pop"><Icon :name="modeIcon" :size="22" /></span>
          <span class="ly-ctl-tag">{{ modeShort }}</span>
        </button>
        <button class="ly-ctl" aria-label="上一首" @click="prevTrack">
          <Icon name="prev" :size="30" />
        </button>
        <button class="ly-play" :class="{ playing: isPlaying, loading: player.loading }" :aria-label="isPlaying ? '暂停' : '播放'" @click="togglePlay">
          <span v-if="player.loading" class="ly-play-spin"></span>
          <Icon v-else :name="isPlaying ? 'pause' : 'play'" :size="34" />
        </button>
        <button class="ly-ctl" aria-label="下一首" @click="nextTrack">
          <Icon name="next" :size="30" />
        </button>
        <button class="ly-ctl" aria-label="加入歌单" @click="track && emitAddToPlaylist(track)">
          <Icon name="folderPlus" :size="22" />
          <span class="ly-ctl-tag">歌单</span>
        </button>
      </div>
    </footer>

    <!-- 歌词设置抽屉 -->
    <Sheet v-model="showSettings" title="歌词设置" subtitle="调到最舒服的阅读节奏">
      <div class="ly-settings">
        <div class="set-row">
          <span class="set-label"><Icon name="lyrics" :size="16" /> 字号</span>
          <div class="set-stepper">
            <button class="set-step" aria-label="减小字号" @click="stepPref('size', -2)"><Icon name="minus" :size="16" /></button>
            <span class="set-value t-num">{{ lyricPrefs.size }}<small>px</small></span>
            <button class="set-step" aria-label="增大字号" @click="stepPref('size', 2)"><Icon name="plus" :size="16" /></button>
          </div>
        </div>
        <div class="set-row">
          <span class="set-label"><Icon name="list" :size="16" /> 行距</span>
          <div class="set-stepper">
            <button class="set-step" aria-label="减小行距" @click="stepPref('gap', -4)"><Icon name="minus" :size="16" /></button>
            <span class="set-value t-num">{{ lyricPrefs.gap }}<small>px</small></span>
            <button class="set-step" aria-label="增大行距" @click="stepPref('gap', 4)"><Icon name="plus" :size="16" /></button>
          </div>
        </div>
        <div class="set-row">
          <span class="set-label"><Icon name="filter" :size="16" /> 对齐</span>
          <div class="set-seg">
            <button class="set-seg-item" :class="{ on: lyricPrefs.align === 'left' }" @click="setLyricPrefs({ align: 'left' })">左对齐</button>
            <button class="set-seg-item" :class="{ on: lyricPrefs.align === 'center' }" @click="setLyricPrefs({ align: 'center' })">居中</button>
          </div>
        </div>
        <div class="set-row">
          <span class="set-label"><Icon name="clock" :size="16" /> 歌词偏移</span>
          <div class="set-stepper">
            <button class="set-step" aria-label="提前 0.25 秒" @click="nudgeOffset(-0.25)"><Icon name="minus" :size="16" /></button>
            <span class="set-value t-num">{{ offsetLabel }}</span>
            <button class="set-step" aria-label="延后 0.25 秒" @click="nudgeOffset(0.25)"><Icon name="plus" :size="16" /></button>
          </div>
        </div>
        <button class="set-toggle" @click="toggleTrans">
          <span class="set-toggle-text"><b>显示翻译</b><small>双语对照，学习外语歌词</small></span>
          <span class="switch" :class="{ on: lyricPrefs.showTrans }"><i></i></span>
        </button>
        <button class="set-toggle" @click="toggleRoman">
          <span class="set-toggle-text"><b>显示罗马音</b><small>日韩歌曲的发音辅助</small></span>
          <span class="switch" :class="{ on: lyricPrefs.showRoman }"><i></i></span>
        </button>
        <button class="set-toggle" @click="toggleReduce">
          <span class="set-toggle-text"><b>减少动效</b><small>关闭扫光与位移，只保留高亮</small></span>
          <span class="switch" :class="{ on: lyricPrefs.reduceMotion }"><i></i></span>
        </button>
        <button class="pill-btn ghost block" @click="resetLyric">
          <Icon name="refresh" :size="16" /> 恢复默认歌词设置
        </button>
      </div>
    </Sheet>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import Sheet from '../shared/Sheet.vue';
import Spectrum from '../shared/Spectrum.vue';
import { clamp, formatTime, sized } from '../shared/format';
import { findActiveLine, isPureMusic } from '../../shared/lyrics';
import type { LyricLine } from '../shared/types';
import { useSmoothPosition } from '../shared/useSmoothPosition';
import {
  analyzeStore,
  back,
  cycleMode,
  emitAddToPlaylist,
  favoriteIds,
  go,
  isPlaying,
  lyricLines,
  lyricLoading,
  lyricPrefs,
  nextTrack,
  player,
  prevTrack,
  seekTo,
  setLyricPrefs,
  toggleFavorite,
  togglePlay
} from '../shared/store';

/**
 * 歌词舞台（LyricsView）—— 本轮重构的核心页面。
 *
 * 设计要点：
 * 1. 整页只有一个视觉重心：居中的歌词流。没有多余卡片、没有按钮堆叠；
 *    背景是模糊封面 + 封面主色极光，文字浮在其上，留白充足。
 * 2. 当前行逐字扫光：每个字按自己的起止时间填充渐变，由 60fps 平滑时钟驱动，
 *    不依赖 200ms 一次的进度推送，所以扫光像流水一样连续。
 * 3. 当前行自动停在屏幕约 1/3 处；手动拖动歌词后出现「回到当前」，
 *    4 秒无操作自动归位，既不打断阅读也不错过进度。
 * 4. 进度条、播放键、扫光、光晕全部取封面色板变量，换歌即换肤。
 */
const track = computed(() => {
  const s = player.value;
  if (s.index < 0 || s.index >= s.queue.length) return null;
  return s.queue[s.index] ?? null;
});
const { position: smoothPosition, seeking } = useSmoothPosition();

const stageEl = ref<HTMLElement | null>(null);
const barEl = ref<HTMLElement | null>(null);
const stageH = ref(420);
const focusTop = computed(() => Math.round(stageH.value * 0.34));
const padBottom = computed(() => Math.max(120, Math.round(stageH.value * 0.5)));
const FOCUS_RATIO = 0.34;

const showSettings = ref(false);
const showSpectrum = ref(true);

const liked = computed(() => (track.value ? favoriteIds.value.has(track.value.id) : false));

// ---------------------------------------------------------------------------
// 歌词数据
// ---------------------------------------------------------------------------

/** 去掉完全没有内容的空行，保留纯翻译行。 */
const displayLines = computed<LyricLine[]>(() =>
  lyricLines.value.filter((line) => (line.text && line.text.trim()) || (lyricPrefs.value.showTrans && line.trans && line.trans.trim()))
);

const pure = computed(() => {
  if (lyricLoading.value) return false;
  if (!displayLines.value.length) return true;
  return displayLines.value.length <= 1 && isPureMusic(displayLines.value);
});

const offsetValue = computed(() => lyricPrefs.value.offset);
const offsetLabel = computed(() => {
  const v = offsetValue.value;
  if (!v) return '0.0s';
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}s`;
});

const effectivePosition = computed(() => smoothPosition.value + offsetValue.value);

const activeIndex = computed(() => {
  if (!displayLines.value.length) return 0;
  return Math.max(0, findActiveLine(displayLines.value, Math.max(0, effectivePosition.value), 0));
});

/**
 * 当前行自适应字号：按「视觉宽度单位」估算（中文 1、西文 0.56），
 * 长句自动缩一号，尽量保持一行显示、避免把「各自」这类词拆到两行；
 * 只有超长句（>20 个汉字）才会换行。
 */
function fitSize(text: string): number {
  const units = Array.from(text || '').reduce((sum, ch) => {
    if (/\s/.test(ch)) return sum + 0.32;
    return sum + (/[\u2e80-\uffef]/.test(ch) ? 1 : 0.56);
  }, 0);
  const base = lyricPrefs.value.size || 24;
  if (units <= 0) return base;
  // 舞台左右各 22px 内边距，留 6px 余量。
  const max = Math.floor((346 - 6) / units);
  return Math.max(16, Math.min(base, max));
}

function wordFill(line: LyricLine, wordIndex: number): number {
  if (!line.words.length) return 0;
  const word = line.words[wordIndex];
  if (!word) return 0;
  // word.start / word.duration 是「相对行首」的秒数，当前播放时间要先减去行时间，
  // 否则每行的每个字都会在行亮起的第一帧就被算成 100%，退化成整句高亮。
  const pos = effectivePosition.value - line.time;
  if (word.duration <= 0) return pos >= word.start ? 100 : 0;
  return clamp(((pos - word.start) / word.duration) * 100, 0, 100);
}

function lineClass(index: number): Record<string, boolean> {
  const active = index === activeIndex.value;
  const distance = Math.abs(index - activeIndex.value);
  return {
    active,
    passed: index < activeIndex.value,
    near: distance === 1,
    far: distance >= 3,
    'has-roman': Boolean(displayLines.value[index]?.roman && lyricPrefs.value.showRoman)
  };
}

function lineDuration(line: LyricLine): number {
  if (line.duration && line.duration > 0) return line.duration;
  const idx = displayLines.value.indexOf(line);
  const next = displayLines.value[idx + 1];
  if (next) return Math.max(1.2, (next.time - line.time) / 1000);
  return 4;
}

function onLineClick(line: LyricLine): void {
  if (suppressClick) return;
  // line.time 的单位是「秒」（解析时已从毫秒 / LRC 时间换算），不能再次除以 1000，
  // 否则每次点击都会跳到 0 秒从头重播。点哪行就跳到哪行的起点，并考虑歌词偏移。
  const target = Math.max(0, line.time - offsetValue.value);
  seekTo(target + 0.01);
  recenter();
}

// ---------------------------------------------------------------------------
// 自动滚动 + 手动拖动
// ---------------------------------------------------------------------------

const lineEls: Array<HTMLElement | null> = [];
const trackEl = ref<HTMLElement | null>(null);
const contentHeight = ref(0);
const autoScroll = ref(0);
/** 用户手动浏览时的绝对滚动位置（px，从轨道顶部算起）。 */
const manualScroll = ref(0);
const userDrifting = ref(false);
const dragging = ref(false);
let dragStartY = 0;
let dragStartScroll = 0;
let movedDistance = 0;
let suppressClick = false;
let driftTimer = 0;

function setLineEl(el: unknown, index: number): void {
  lineEls[index] = (el as HTMLElement | null) ?? null;
}

/**
 * 滚动上限：轨道总高 - 舞台高度的大部分。
 * 轨道底部自带半屏留白，上限保证最后一行也能滚到焦点区域，
 * 同时向下最多滚到 0（第一行停在焦点位），所以向下拖动时歌词永远不会被推出屏幕。
 */
function maxScrollValue(): number {
  const h = contentHeight.value || trackEl.value?.offsetHeight || 0;
  if (!h) return 0;
  return Math.max(0, Math.round(h - stageH.value * 0.56));
}

/** 当前实际滚动量：自动跟随当前行，或用户手动浏览的绝对位置（始终夹在 [0, max] 内）。 */
const scrollValue = computed(() => {
  if (!userDrifting.value) return autoScroll.value;
  return clamp(manualScroll.value, 0, maxScrollValue());
});

function measureScroll(): void {
  const h = trackEl.value?.offsetHeight ?? 0;
  if (h) contentHeight.value = h;
  const el = lineEls[activeIndex.value];
  if (!el) return;
  const top = el.offsetTop;
  const target = Math.max(0, top - stageH.value * FOCUS_RATIO);
  autoScroll.value = Math.min(target, maxScrollValue());
}

const trackStyle = computed(() => {
  const y = -scrollValue.value;
  return {
    transform: `translate3d(0, ${y}px, 0)`,
    transition: dragging.value || lyricPrefs.value.reduceMotion || userDrifting.value ? 'none' : 'transform 0.62s cubic-bezier(0.22, 1, 0.36, 1)'
  };
});

function markDrift(): void {
  userDrifting.value = true;
  window.clearTimeout(driftTimer);
  driftTimer = window.setTimeout(() => recenter(), 4200);
}

function recenter(): void {
  window.clearTimeout(driftTimer);
  userDrifting.value = false;
  manualScroll.value = 0;
}

function onStageDown(event: PointerEvent): void {
  // 点在行内按钮或滚动条上不拦截。
  if ((event.target as HTMLElement).closest('button')) return;
  dragging.value = true;
  movedDistance = 0;
  dragStartY = event.clientY;
  dragStartScroll = scrollValue.value;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
}

function onStageMove(event: PointerEvent): void {
  if (!dragging.value) return;
  const dy = event.clientY - dragStartY;
  if (Math.abs(dy) > movedDistance) movedDistance = Math.abs(dy);
  if (movedDistance < 6) return;
  if (!userDrifting.value) {
    // 先取当前（自动跟随时）的滚动量作为手动浏览起点，再切换到手动模式。
    manualScroll.value = scrollValue.value;
    userDrifting.value = true;
  }
  // 手指下滑（dy>0）→ 滚动量减小 → 轨道下移，显示更早的歌词；到 0 为底，不会继续把歌词推走。
  manualScroll.value = clamp(dragStartScroll - dy, 0, maxScrollValue());
  window.clearTimeout(driftTimer);
}

function onStageUp(): void {
  if (!dragging.value) return;
  dragging.value = false;
  suppressClick = movedDistance > 8;
  if (suppressClick) {
    window.setTimeout(() => (suppressClick = false), 80);
    markDrift();
  }
}

function onWheel(event: WheelEvent): void {
  if (!displayLines.value.length) return;
  if (!userDrifting.value) {
    manualScroll.value = scrollValue.value;
    userDrifting.value = true;
  }
  manualScroll.value = clamp(manualScroll.value + event.deltaY * 0.9, 0, maxScrollValue());
  markDrift();
}

// ---------------------------------------------------------------------------
// 进度条
// ---------------------------------------------------------------------------

const barDragging = ref(false);
const barRatio = ref(0);
const duration = computed(() => {
  const p = player.value;
  if (p.duration && p.duration > 0) return p.duration;
  return track.value?.duration || 0;
});
const barPercent = computed(() => {
  if (barDragging.value) return barRatio.value * 100;
  if (!duration.value) return 0;
  return clamp((smoothPosition.value / duration.value) * 100, 0, 100);
});
const barPosition = computed(() => (barDragging.value ? barRatio.value * duration.value : smoothPosition.value));

function barRatioFrom(event: PointerEvent): number {
  const el = barEl.value;
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return 0;
  return clamp((event.clientX - rect.left) / rect.width, 0, 1);
}
function onBarDown(event: PointerEvent): void {
  if (!duration.value) return;
  barDragging.value = true;
  seeking.value = true;
  barRatio.value = barRatioFrom(event);
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
}
function onBarMove(event: PointerEvent): void {
  if (barDragging.value) barRatio.value = barRatioFrom(event);
}
function onBarUp(event: PointerEvent): void {
  if (!barDragging.value) return;
  barDragging.value = false;
  const ratio = barRatioFrom(event);
  barRatio.value = ratio;
  seeking.value = false;
  if (duration.value) seekTo(ratio * duration.value);
}

// ---------------------------------------------------------------------------
// 设置动作
// ---------------------------------------------------------------------------

async function stepPref(key: 'size' | 'gap', delta: number): Promise<void> {
  const next = key === 'size' ? clamp(lyricPrefs.value.size + delta, 18, 40) : clamp(lyricPrefs.value.gap + delta, 10, 56);
  await setLyricPrefs({ [key]: next });
  requestAnimationFrame(() => measureScroll());
}
async function toggleTrans(): Promise<void> {
  await setLyricPrefs({ showTrans: !lyricPrefs.value.showTrans });
  nextTick(() => measureScroll());
}
async function toggleRoman(): Promise<void> {
  await setLyricPrefs({ showRoman: !lyricPrefs.value.showRoman });
  nextTick(() => measureScroll());
}
async function toggleReduce(): Promise<void> {
  await setLyricPrefs({ reduceMotion: !lyricPrefs.value.reduceMotion });
}
async function nudgeOffset(delta: number): Promise<void> {
  const next = clamp(Math.round((offsetValue.value + delta) * 4) / 4, -5, 5);
  await setLyricPrefs({ offset: next });
}
function cycleOffset(): void {
  const steps = [0, 0.25, 0.5, -0.25, -0.5];
  const current = offsetValue.value;
  const next = steps[(steps.findIndex((v) => Math.abs(v - current) < 0.001) + 1) % steps.length] ?? 0;
  void setLyricPrefs({ offset: next });
}
async function resetLyric(): Promise<void> {
  await setLyricPrefs({
    size: 24,
    gap: 30,
    align: 'left',
    offset: 0,
    showTrans: true,
    showRoman: false,
    reduceMotion: false
  });
  await nextTick();
  measureScroll();
  recenter();
}

// ---------------------------------------------------------------------------
// 引擎 / 图标映射
// ---------------------------------------------------------------------------

const analyserRef = () => analyzeStore.analyser?.() ?? null;
const modeLabel = computed(() => {
  const map: Record<string, string> = { order: '顺序播放', 'repeat-all': '列表循环', 'repeat-one': '单曲循环', shuffle: '随机播放' };
  return map[player.value.mode] ?? '列表循环';
});
const modeShort = computed(() => {
  const map: Record<string, string> = { order: '顺序', 'repeat-all': '循环', 'repeat-one': '单曲', shuffle: '随机' };
  return map[player.value.mode] ?? '循环';
});
const modeIcon = computed(() => {
  const map: Record<string, string> = { order: 'order', 'repeat-all': 'repeat', 'repeat-one': 'repeatOne', shuffle: 'shuffle' };
  return map[player.value.mode] ?? 'repeat';
});

const rootStyle = computed(() => ({
  '--ly-size': `${lyricPrefs.value.size}px`,
  '--ly-gap': `${lyricPrefs.value.gap}px`,
  '--ly-align': lyricPrefs.value.align === 'center' ? 'center' : 'flex-start'
}));

// ---------------------------------------------------------------------------
// 生命周期
// ---------------------------------------------------------------------------

let resizeObserver: ResizeObserver | null = null;
let measureTimer = 0;

function scheduleMeasure(delay = 0): void {
  window.clearTimeout(measureTimer);
  measureTimer = window.setTimeout(() => {
    measureScroll();
  }, delay);
}

watch(
  () => activeIndex.value,
  () => {
    // 切换当前行时：先渲染激活态字重导致的行高变化，下一帧再量位置更稳。
    void nextTick(() => scheduleMeasure(0));
  }
);

watch(
  () => [displayLines.value.length, lyricPrefs.value.size, lyricPrefs.value.gap, lyricPrefs.value.showTrans, lyricPrefs.value.showRoman, showSpectrum.value],
  () => {
    void nextTick(() => scheduleMeasure(60));
  }
);

watch(
  () => player.value.index,
  () => {
    recenter();
    scheduleMeasure(120);
  }
);

onMounted(() => {
  const el = stageEl.value;
  if (el) {
    stageH.value = el.clientHeight || 420;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        stageH.value = el.clientHeight || 420;
        scheduleMeasure(0);
      });
      resizeObserver.observe(el);
    }
  }
  scheduleMeasure(80);
  scheduleMeasure(320);
  // 内置字库加载完成后行高会变化，补一次测量，保证滚动上限与当前行定位准确。
  if (document.fonts && document.fonts.ready) {
    void document.fonts.ready.then(() => scheduleMeasure(0)).catch(() => undefined);
  }
});

onUnmounted(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  window.clearTimeout(measureTimer);
  window.clearTimeout(driftTimer);
});

void lineDuration;
</script>

<style scoped>
.ly {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 100%;
  overflow: hidden;
  color: #fff;
  isolation: isolate;
  padding: calc(10px + var(--safe-top)) 0 calc(14px + var(--safe-bottom));
}

/* ---------- 背景 ---------- */
.ly-bg {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  background: #070914;
}
.ly-bg-img {
  position: absolute;
  inset: -18%;
  width: 136%;
  height: 136%;
  object-fit: cover;
  filter: blur(42px) saturate(1.8) brightness(0.7);
  transform: scale(1.26);
  opacity: 0.86;
  animation: lyBgIn 1.1s var(--ease-out) both;
}
.ly-bg-tint {
  position: absolute;
  inset: 0;
  background: linear-gradient(150deg, color-mix(in srgb, var(--p-primary) 44%, transparent), transparent 52%),
    linear-gradient(330deg, color-mix(in srgb, var(--p-accent) 34%, transparent), transparent 54%),
    linear-gradient(220deg, color-mix(in srgb, var(--p-secondary) 36%, transparent), transparent 50%);
  mix-blend-mode: soft-light;
}
.ly-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(8px);
  pointer-events: none;
}
.ly-orb-1 {
  width: 320px;
  height: 320px;
  top: -110px;
  left: -90px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-primary) 82%, transparent), transparent 66%);
  opacity: 0.6;
  animation: floatSlow 15s ease-in-out infinite;
}
.ly-orb-2 {
  width: 300px;
  height: 300px;
  right: -120px;
  top: 34%;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-accent) 66%, transparent), transparent 66%);
  opacity: 0.45;
  animation: floatSlow 19s ease-in-out infinite reverse;
}
.ly-orb-3 {
  width: 340px;
  height: 340px;
  bottom: -150px;
  left: 6%;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-secondary) 62%, transparent), transparent 68%);
  opacity: 0.5;
  animation: floatSlow 22s ease-in-out infinite;
}
.ly-veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(5, 7, 16, 0.6) 0%, rgba(5, 7, 16, 0.34) 26%, rgba(5, 7, 16, 0.46) 62%, rgba(5, 7, 16, 0.9) 100%);
}
.ly-grain {
  position: absolute;
  inset: 0;
  opacity: 0.07;
  background-image: radial-gradient(rgba(255, 255, 255, 0.9) 0.6px, transparent 0.6px);
  background-size: 5px 5px;
  mix-blend-mode: overlay;
}

/* ---------- 顶栏 ---------- */
.ly-top {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  padding: 0 14px;
}
.ly-round {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  color: #fff;
  background: rgba(10, 12, 26, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(14px);
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease, color var(--dur-2) ease;
}
.ly-round:active {
  transform: scale(0.86);
  background: rgba(255, 255, 255, 0.2);
}
.ly-round.liked {
  color: #ff6b81;
}
.ly-round.liked .ico {
  animation: heartbeat 0.6s var(--ease-bounce);
  filter: drop-shadow(0 0 8px rgba(255, 107, 129, 0.5));
}
.ly-now {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  height: 46px;
  padding: 0 12px 0 5px;
  border-radius: 999px;
  background: rgba(10, 12, 26, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(14px);
  cursor: pointer;
  transition: transform var(--dur-2) var(--ease-spring);
}
.ly-now:active {
  transform: scale(0.97);
}
.ly-now-cover {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.36);
}
.ly-now-cover.spin {
  animation: vinylSpin 14s linear infinite;
}
.ly-now-cover :deep(.cover) {
  width: 100% !important;
  height: 100% !important;
}
.ly-now-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  line-height: 1.25;
}
.ly-now-name {
  font-size: 13px;
  font-weight: 800;
  color: #fff;
}
.ly-now-artist {
  font-size: 10.5px;
  color: rgba(255, 255, 255, 0.64);
}
.ly-now-eq {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
}
.ly-now-eq .eq {
  height: 11px;
  gap: 2px;
}
.ly-now-eq .eq i {
  width: 2px;
}

/* ---------- 快捷开关 ---------- */
.ly-chips {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  margin-top: 12px;
  padding: 0 20px 4px;
  overflow-x: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.ly-chips::-webkit-scrollbar {
  display: none;
}
.ly-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: rgba(255, 255, 255, 0.72);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(12px);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease, border-color var(--dur-2) ease;
}
.ly-chip:active {
  transform: scale(0.92);
}
.ly-chip.on {
  color: #16182b;
  background: linear-gradient(120deg, #ffffff, color-mix(in srgb, var(--p-glow) 70%, #fff));
  border-color: transparent;
  box-shadow: 0 4px 14px color-mix(in srgb, var(--p-primary) 34%, transparent);
}

/* ---------- 歌词舞台 ---------- */
.ly-stage {
  position: relative;
  z-index: 2;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  touch-action: none;
  cursor: grab;
  -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 9%, #000 86%, transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0, #000 9%, #000 86%, transparent 100%);
}
.ly-stage:active {
  cursor: grabbing;
}
.ly-track {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 0 22px;
  transition: transform 0.62s cubic-bezier(0.22, 1, 0.36, 1);
}
.ly-line {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: var(--ly-align, flex-start);
  text-align: var(--ly-align, left);
  gap: 4px;
  padding: calc(var(--ly-gap, 30px) / 2) 0;
  transform-origin: var(--ly-align, left) center;
  cursor: pointer;
  transition: opacity 0.42s ease, transform 0.5s var(--ease-out);
  opacity: 0.38;
}
.ly-line.near {
  opacity: 0.62;
}
.ly-line.far {
  opacity: 0.26;
}
.ly-line.passed {
  opacity: 0.3;
}
/* 手动滑动浏览时，所有行都保持可读；避免滑到远处时因沿用「非当前行」淡化而看不清。 */
.ly.drifting .ly-line {
  opacity: 0.66;
}
.ly.drifting .ly-line.near {
  opacity: 0.78;
}
.ly.drifting .ly-line.far,
.ly.drifting .ly-line.passed {
  opacity: 0.6;
}
.ly.drifting .ly-line.active {
  opacity: 1;
}
.ly-line.active {
  opacity: 1;
  transform: scale(1.02);
  padding-top: calc(var(--ly-gap, 30px) / 2 + 4px);
  padding-bottom: calc(var(--ly-gap, 30px) / 2 + 6px);
}
.ly-text {
  display: block;
  max-width: 100%;
  font-size: calc(var(--ly-size, 24px) - 6px);
  font-weight: 700;
  line-height: 1.42;
  letter-spacing: -0.005em;
  color: rgba(255, 255, 255, 0.86);
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
  transition: font-size 0.42s var(--ease-out), color 0.42s ease, text-shadow 0.42s ease, letter-spacing 0.42s ease;
  word-break: break-word;
}
.ly-line.active .ly-text {
  font-size: var(--ly-fit, var(--ly-size, 24px));
  font-weight: 900;
  letter-spacing: 0;
  text-wrap: balance;
  color: #fff;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.42), 0 0 26px color-mix(in srgb, var(--p-glow) 55%, transparent);
  animation: lyLineIn 0.5s var(--ease-out) both;
}
.ly-line.active .ly-text:not(.ly-karaoke) {
  background: linear-gradient(100deg, #ffffff 0%, #ffffff 46%, color-mix(in srgb, var(--p-glow) 76%, #fff) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.ly-karaoke {
  display: inline;
  line-height: 1.5;
}
.ly-word {
  --fill: 0%;
  display: inline;
  background: linear-gradient(
    90deg,
    #ffffff 0%,
    color-mix(in srgb, var(--p-glow) 66%, #ffffff) calc(var(--fill) - 8%),
    #ffffff var(--fill),
    rgba(255, 255, 255, 0.3) var(--fill),
    rgba(255, 255, 255, 0.3) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  text-shadow: none;
  transition: filter 0.2s ease;
}
.ly-word.sung {
  filter: drop-shadow(0 0 10px color-mix(in srgb, var(--p-glow) 42%, transparent));
}
.reduce-motion .ly-line.active .ly-text {
  animation: none;
}
.reduce-motion .ly-word {
  transition: none;
}
.ly-trans {
  display: block;
  max-width: 100%;
  font-size: calc((var(--ly-size, 24px)) * 0.56);
  font-weight: 600;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.56);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.4);
  transition: color 0.42s ease, font-size 0.42s ease;
}
.ly-line.active .ly-trans {
  font-size: calc((var(--ly-size, 24px)) * 0.6);
  color: color-mix(in srgb, var(--p-glow) 34%, #ffffff);
  animation: lyTransIn 0.6s var(--ease-out) both;
}
.ly-roman {
  display: block;
  max-width: 100%;
  font-size: calc((var(--ly-size, 24px)) * 0.46);
  font-weight: 600;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.46);
}

/* 纯音乐 */
.ly-pure {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 32px 20px;
  text-align: center;
}
.ly-pure-orb {
  position: relative;
  display: grid;
  place-items: center;
  width: 108px;
  height: 108px;
  margin-bottom: 12px;
  border-radius: 50%;
  color: #fff;
  background: radial-gradient(circle at 32% 30%, color-mix(in srgb, var(--p-glow) 70%, transparent), color-mix(in srgb, var(--p-primary) 60%, #0a0c1c));
  box-shadow: 0 0 60px color-mix(in srgb, var(--p-primary) 46%, transparent), inset 0 2px 10px rgba(255, 255, 255, 0.3);
  animation: bob 4.4s ease-in-out infinite;
}
.ly-pure-ring {
  position: absolute;
  inset: -14px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.24);
  animation: breathe 3s ease-out infinite;
}
.ly-pure-ring.r2 {
  inset: -30px;
  border-color: rgba(255, 255, 255, 0.12);
  animation-delay: 1.1s;
}
.ly-pure-title {
  margin: 0;
  font-size: 21px;
  font-weight: 900;
  letter-spacing: 0.01em;
  background: linear-gradient(100deg, #fff, color-mix(in srgb, var(--p-glow) 72%, #fff), #fff);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: textShine 4.6s linear infinite;
}
.ly-pure-sub {
  margin: 0;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.56);
}
.ly-pure-wave {
  width: min(72vw, 280px);
  margin-top: 18px;
}
.ly-recenter {
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 8px 22px color-mix(in srgb, var(--p-primary) 46%, transparent);
  z-index: 4;
  cursor: pointer;
}
.ly-fade {
  position: absolute;
  left: 0;
  right: 0;
  height: 34px;
  pointer-events: none;
}
.ly-fade-top {
  top: 0;
  background: linear-gradient(180deg, rgba(5, 7, 16, 0.34), transparent);
}
.ly-fade-bottom {
  bottom: 0;
  background: linear-gradient(0deg, rgba(5, 7, 16, 0.42), transparent);
}

.ly-skeleton {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 22px;
  padding: 0 28px;
}
.ly-skeleton .skeleton {
  background: rgba(255, 255, 255, 0.14);
  border-radius: 999px;
}
.ly-skeleton .t-muted {
  color: rgba(255, 255, 255, 0.56);
}

/* ---------- 底部 ---------- */
.ly-bottom {
  position: relative;
  z-index: 3;
  flex: none;
  display: flex;
  flex-direction: column;
  padding: 0 22px;
}
.ly-spectrum {
  height: 34px;
  margin: 0 -4px 6px;
  opacity: 0.92;
}
.ly-bar {
  padding: 12px 0;
  margin: -12px 0;
  cursor: pointer;
  touch-action: none;
}
.ly-bar-track {
  position: relative;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  transition: height var(--dur-2) var(--ease-spring);
}
.ly-bar.dragging .ly-bar-track {
  height: 6px;
}
.ly-bar-fill {
  position: relative;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, color-mix(in srgb, var(--p-glow) 74%, #fff), #fff);
  box-shadow: 0 0 14px color-mix(in srgb, var(--p-primary) 76%, transparent);
  transition: width 0.16s linear;
}
.ly-bar.dragging .ly-bar-fill {
  transition: none;
}
.ly-bar-glow {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(110deg, transparent 20%, rgba(255, 255, 255, 0.7) 48%, transparent 72%);
  background-size: 140px 100%;
  animation: progressStripe 1.4s linear infinite;
  opacity: 0.55;
}
.ly-bar-thumb {
  position: absolute;
  top: 50%;
  width: 26px;
  height: 26px;
  margin-left: -13px;
  display: grid;
  place-items: center;
  transform: translateY(-50%) scale(0.62);
  transition: transform var(--dur-2) var(--ease-spring), left 0.16s linear;
}
.ly-bar.dragging .ly-bar-thumb {
  transform: translateY(-50%) scale(1.05);
  transition: transform var(--dur-2) var(--ease-spring);
}
.ly-bar-thumb-core {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--p-primary) 40%, transparent), 0 2px 10px rgba(0, 0, 0, 0.4);
}
.ly-times {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.66);
}
.ly-album {
  flex: 1;
  min-width: 0;
  text-align: center;
  font-size: 10.5px;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.48);
}
.ly-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding: 0 2px;
}
.ly-ctl {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 54px;
  height: 58px;
  flex: none;
  color: rgba(255, 255, 255, 0.9);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.ly-ctl:active {
  transform: scale(0.86);
  color: var(--p-glow);
}
.ly-ctl-pop {
  display: grid;
  place-items: center;
  animation: popIn 0.32s var(--ease-spring) both;
}
.ly-ctl-tag {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.52);
}
.ly-play {
  position: relative;
  display: grid;
  place-items: center;
  width: 74px;
  height: 74px;
  flex: none;
  border-radius: 50%;
  color: #fff;
  background: var(--p-gradient);
  background-size: 180% 180%;
  box-shadow: 0 12px 34px color-mix(in srgb, var(--p-primary) 58%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.42);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
  animation: gradientFlow 6s ease infinite;
}
.ly-play:active {
  transform: scale(0.9);
}
.ly-play .ico {
  margin-left: 0;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.26));
}
.ly-play.playing::after {
  content: '';
  position: absolute;
  inset: -7px;
  border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, var(--p-glow) 72%, transparent);
  animation: breathe 2.4s ease-out infinite;
  pointer-events: none;
}
.ly-play-spin {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  animation: spinSlow 0.8s linear infinite;
}

/* ---------- 设置抽屉 ---------- */
.ly-settings {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--surface-3);
}
.set-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.set-label .ico {
  color: var(--p-primary);
}
.set-stepper {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.set-step {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  color: var(--ink);
  background: var(--surface-solid);
  box-shadow: var(--shadow-xs);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.set-step:active {
  transform: scale(0.86);
  color: var(--p-primary);
}
.set-value {
  min-width: 52px;
  text-align: center;
  font-size: 15px;
  font-weight: 800;
  color: var(--ink);
}
.set-value small {
  margin-left: 2px;
  font-size: 10px;
  font-weight: 600;
  color: var(--muted);
}
.set-seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--surface-4);
}
.set-seg-item {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--muted);
  transition: color var(--dur-2) ease, background var(--dur-2) ease, box-shadow var(--dur-2) ease;
}
.set-seg-item.on {
  color: var(--ink);
  background: var(--surface-solid);
  box-shadow: var(--shadow-xs);
}
.set-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--surface-3);
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring);
}
.set-toggle:active {
  transform: scale(0.985);
}
.set-toggle-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.set-toggle-text b {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.set-toggle-text small {
  font-size: 11.5px;
  color: var(--muted);
}
.switch {
  position: relative;
  display: block;
  width: 48px;
  height: 28px;
  flex: none;
  border-radius: 999px;
  background: var(--surface-4);
  transition: background var(--dur-2) ease;
}
.switch i {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.24);
  transition: transform var(--dur-3) var(--ease-spring);
}
.switch.on {
  background: var(--p-gradient);
}
.switch.on i {
  transform: translateX(20px);
}
.pill-btn.block {
  width: 100%;
}

/* ---------- 关键帧 ---------- */
@keyframes lyBgIn {
  0% {
    opacity: 0;
    transform: scale(1.5) rotate(2deg);
    filter: blur(70px) brightness(0.4);
  }
  100% {
    opacity: 0.86;
    transform: scale(1.34) rotate(0deg);
    filter: blur(52px) saturate(1.8) brightness(0.7);
  }
}
@keyframes lyLineIn {
  0% {
    opacity: 0.4;
    transform: translateY(10px) scale(0.96);
    filter: blur(4px);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
    filter: blur(0);
  }
}
@keyframes lyTransIn {
  0% {
    opacity: 0;
    transform: translateY(6px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
