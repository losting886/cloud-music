<template>
  <div
    ref="rootEl"
    class="ov"
    :class="[`m-${mode}`, { locked: settings.locked, playing: isPlaying, pulse: beat }]"
    :style="rootStyle"
    @pointerdown="onCardDown"
    @pointermove="onCardMove"
    @pointerup="onCardUp"
    @pointercancel="onCardUp"
    @click.capture="onCardClickCapture"
  >
    <!-- ============ 锁定形态：迷你胶囊 + 只留一个解锁点 ============ -->
    <div v-if="settings.locked" class="ov-lock">
      <div class="lock-cover" :class="{ spin: isPlaying }">
        <Cover v-if="track" :src="track.cover" :size="40" round />
        <span v-else class="lock-cover-empty"><Icon name="music" :size="18" /></span>
      </div>
      <div class="lock-text">
        <span class="lock-lyric ellipsis">{{ activeLine ? activeLine.text : track ? track.name : '云音乐 · 极光' }}</span>
        <span class="lock-sub ellipsis">{{ track ? `${track.name} · ${track.artist}` : '锁定了，不挡视野' }}</span>
      </div>
      <div class="lock-dots" aria-hidden="true"><i></i><i></i><i></i></div>
      <button class="lock-btn" aria-label="解锁悬浮歌词窗" @click="toggleLock">
        <Icon name="unlock" :size="18" />
      </button>
      <button class="lock-btn close-btn" aria-label="关闭悬浮歌词" @click="closeWindow">
        <Icon name="close" :size="16" />
      </button>
    </div>

    <template v-else>
      <!-- ============ 迷你形态 336×84 ============ -->
      <div v-if="mode === 'mini'" class="card mini">
        <div ref="dragEl" class="mini-drag">
          <div class="mini-cover" :class="{ spin: isPlaying }">
            <Cover v-if="track" :src="track.cover" :size="46" round :request-size="128" />
            <span v-else class="mini-cover-empty"><Icon name="music" :size="20" /></span>
          </div>
          <div class="mini-text">
            <Transition name="line" mode="out-in">
              <span :key="lineKey" class="mini-lyric ellipsis" :class="{ 'is-empty': !activeLine }">{{ miniLine }}</span>
            </Transition>
            <span class="mini-sub ellipsis">{{ track ? `${track.name} — ${track.artist}` : '暂未播放' }}</span>
          </div>
        </div>
        <div class="mini-actions">
          <button class="mini-ctl" aria-label="上一首" @click="send({ action: 'prev' })"><Icon name="prev" :size="20" /></button>
          <button class="mini-play" :aria-label="isPlaying ? '暂停' : '播放'" @click="send({ action: 'toggle' })">
            <Icon :name="isPlaying ? 'pause' : 'play'" :size="19" />
          </button>
          <button class="mini-ctl" aria-label="下一首" @click="send({ action: 'next' })"><Icon name="next" :size="20" /></button>
          <button class="mini-ctl grow-btn" aria-label="展开" @click="requestMode('standard')"><Icon name="expand" :size="18" /></button>
          <button class="mini-ctl close-btn" aria-label="关闭悬浮歌词" @click="closeWindow"><Icon name="close" :size="17" /></button>
        </div>
      </div>

      <!-- ============ 标准形态 356×148 ============ -->
      <div v-else-if="mode === 'standard'" class="card std">
        <div class="card-tint"></div>
        <header class="std-top">
          <div ref="dragEl" class="std-id">
            <div class="std-cover" :class="{ spin: isPlaying }">
              <Cover v-if="track" :src="track.cover" :size="44" round :request-size="128" />
              <span v-else class="mini-cover-empty"><Icon name="music" :size="19" /></span>
            </div>
            <div class="std-meta">
              <span class="std-name ellipsis">{{ track ? track.name : '云音乐 · 极光' }}</span>
              <span class="std-artist ellipsis">{{ track ? track.artist : '等待播放' }}</span>
            </div>
          </div>
          <div class="std-spectrum" v-if="settings.showSpectrum">
            <Spectrum :analyser="nullAnalyser" :playing="isPlaying" :height="22" :bars="14" rounded :gap="2" :decay="0.9" />
          </div>
          <button class="round-btn sm" aria-label="锁定" @click="toggleLock"><Icon name="lock" :size="16" /></button>
          <button class="round-btn sm" aria-label="收起" @click="requestMode('mini')"><Icon name="minimize" :size="16" /></button>
          <button class="round-btn sm close-btn" aria-label="关闭悬浮歌词" @click="closeWindow"><Icon name="close" :size="15" /></button>
        </header>

        <main class="std-lyric" @click="openLyricsPage">
          <template v-if="activeLine">
            <div class="std-line">
              <span v-if="activeLine.words.length" class="karaoke">
                <span
                  v-for="(w, wi) in activeLine.words"
                  :key="wi"
                  class="k-word"
                  :style="{ '--fill': wordFill(activeLine, wi) + '%' }"
                >{{ w.text }}</span>
              </span>
              <span v-else class="std-line-text">{{ activeLine.text }}</span>
            </div>
            <p v-if="settings.showTranslation && activeLine.trans" class="std-trans ellipsis">{{ activeLine.trans }}</p>
            <p v-else class="std-next ellipsis">{{ nextLineText }}</p>
          </template>
          <div v-else class="std-empty">
            <span class="std-empty-orb"><span class="eq" :class="{ paused: !isPlaying }"><i></i><i></i><i></i></span></span>
            <span>{{ track ? '纯音乐，请欣赏' : '在云音乐里点一首歌开始播放' }}</span>
          </div>
        </main>

        <footer class="std-bottom">
          <span class="t-time t-num">{{ fmt(pos) }}</span>
          <div ref="barEl" class="bar" @pointerdown="onBarDown" @pointermove="onBarMove" @pointerup="onBarUp" @pointercancel="onBarUp">
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: percent + '%' }"></div>
              <div class="bar-thumb" :style="{ left: percent + '%' }"></div>
            </div>
          </div>
          <span class="t-time t-num">-{{ fmt(Math.max(0, duration - pos)) }}</span>
          <div class="std-btns">
            <button class="round-btn" aria-label="上一首" @click="send({ action: 'prev' })"><Icon name="prev" :size="17" /></button>
            <button class="std-play" :aria-label="isPlaying ? '暂停' : '播放'" @click="send({ action: 'toggle' })">
              <Icon :name="isPlaying ? 'pause' : 'play'" :size="19" />
            </button>
            <button class="round-btn" aria-label="下一首" @click="send({ action: 'next' })"><Icon name="next" :size="17" /></button>
            <button class="round-btn" aria-label="完整面板" @click="requestMode('full')"><Icon name="maximize" :size="16" /></button>
          </div>
        </footer>
      </div>

      <!-- ============ 完整形态 368×500 ============ -->
      <div v-else class="card full">
        <div class="card-tint"></div>
        <div class="full-blob b1"></div>
        <div class="full-blob b2"></div>

        <header class="full-top">
          <div ref="dragEl" class="full-id">
            <div class="full-cover" :class="{ spin: isPlaying }">
              <Cover v-if="track" :src="track.cover" :size="46" round :request-size="128" />
              <span v-else class="mini-cover-empty"><Icon name="music" :size="20" /></span>
            </div>
            <div class="full-meta">
              <span class="full-name ellipsis">{{ track ? track.name : '云音乐 · 极光' }}</span>
              <span class="full-artist ellipsis">{{ track ? `${track.artist} · ${track.album || ''}` : '等待播放' }}</span>
            </div>
          </div>
          <button class="round-btn" aria-label="锁定" @click="toggleLock"><Icon name="lock" :size="17" /></button>
          <button class="round-btn" aria-label="收起" @click="requestMode('standard')"><Icon name="minimize" :size="17" /></button>
          <button class="round-btn close-btn" aria-label="关闭悬浮歌词" @click="closeWindow"><Icon name="close" :size="16" /></button>
        </header>

        <div class="full-progress">
          <div ref="bar2El" class="bar" @pointerdown="onBarDown2" @pointermove="onBarMove2" @pointerup="onBarUp2" @pointercancel="onBarUp2">
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: percent + '%' }"></div>
              <div class="bar-thumb" :style="{ left: percent + '%' }"></div>
            </div>
          </div>
          <div class="full-times t-num"><span>{{ fmt(pos) }}</span><span>{{ fmt(duration) }}</span></div>
        </div>

        <main class="full-lyric" @click="openLyricsPage">
          <TransitionGroup name="fl" tag="div" class="fl-list">
            <div v-for="item in windowLines" :key="item.index + '-' + item.line.time" class="fl-row" :class="{ active: item.index === activeIndex, near: Math.abs(item.index - activeIndex) === 1 }">
              <span v-if="item.index === activeIndex && item.line.words.length" class="karaoke">
                <span v-for="(w, wi) in item.line.words" :key="wi" class="k-word" :style="{ '--fill': wordFill(item.line, wi) + '%' }">{{ w.text }}</span>
              </span>
              <span v-else class="fl-text">{{ item.line.text || '· · ·' }}</span>
              <span v-if="item.index === activeIndex && settings.showTranslation && item.line.trans" class="fl-trans">{{ item.line.trans }}</span>
            </div>
          </TransitionGroup>
          <div v-if="!lines.length" class="std-empty">
            <span class="std-empty-orb"><span class="eq" :class="{ paused: !isPlaying }"><i></i><i></i><i></i></span></span>
            <span>{{ track ? '纯音乐，请欣赏' : '在云音乐里点一首歌开始播放' }}</span>
          </div>
        </main>

        <div class="full-spectrum" v-if="settings.showSpectrum">
          <Spectrum :analyser="nullAnalyser" :playing="isPlaying" :height="26" :bars="40" :gap="3" />
        </div>

        <section class="full-controls">
          <button class="f-ctl" :aria-label="modeLabel" @click="cycleMode">
            <Icon :name="modeIcon" :size="19" />
            <span>{{ modeShort }}</span>
          </button>
          <button class="f-ctl big" aria-label="上一首" @click="send({ action: 'prev' })"><Icon name="prev" :size="24" /></button>
          <button class="f-play" :aria-label="isPlaying ? '暂停' : '播放'" @click="send({ action: 'toggle' })">
            <span v-if="state.loading" class="f-spin"></span>
            <Icon v-else :name="isPlaying ? 'pause' : 'play'" :size="26" />
          </button>
          <button class="f-ctl big" aria-label="下一首" @click="send({ action: 'next' })"><Icon name="next" :size="24" /></button>
          <button class="f-ctl" aria-label="打开播放页" @click="openPanelPage"><Icon name="expand" :size="19" /><span>播放页</span></button>
        </section>

        <section class="full-tabs">
          <button class="full-tab" :class="{ on: tab === 'queue' }" @click="tab = 'queue'">
            <Icon name="queue" :size="14" /> 播放队列 <small class="t-num">{{ state.queue.length }}</small>
          </button>
          <button class="full-tab" :class="{ on: tab === 'favorites' }" @click="tab = 'favorites'">
            <Icon name="heart" :size="14" /> 我喜欢的 <small class="t-num">{{ favorites.length }}</small>
          </button>
        </section>

        <section class="full-list">
          <template v-if="tab === 'queue'">
            <button
              v-for="(item, index) in state.queue"
              :key="item.id + '-' + index"
              class="list-row"
              :class="{ on: index === state.index }"
              @click="playAt('queue', index)"
            >
              <span class="list-index t-num">
                <span v-if="index === state.index" class="eq" :class="{ paused: !isPlaying }"><i></i><i></i><i></i></span>
                <template v-else>{{ index + 1 }}</template>
              </span>
              <Cover :src="item.cover" :size="34" :radius="10" />
              <span class="list-main">
                <b class="ellipsis">{{ item.name }}</b>
                <small class="ellipsis">{{ item.artist }}</small>
              </span>
              <span class="list-dur t-num">{{ fmt(item.duration) }}</span>
            </button>
            <p v-if="!state.queue.length" class="list-empty">队列里还没有歌曲</p>
          </template>
          <template v-else>
            <button
              v-for="(item, index) in favorites"
              :key="item.id"
              class="list-row"
              :class="{ on: item.id === (track?.id ?? 0) }"
              @click="playAt('favorites', index)"
            >
              <span class="list-index"><Icon :name="item.id === (track?.id ?? 0) ? 'volume' : 'heartFill'" :size="13" /></span>
              <Cover :src="item.cover" :size="34" :radius="10" />
              <span class="list-main">
                <b class="ellipsis">{{ item.name }}</b>
                <small class="ellipsis">{{ item.artist }}</small>
              </span>
              <span class="list-dur t-num">{{ fmt(item.duration) }}</span>
            </button>
            <p v-if="!favorites.length" class="list-empty">还没有喜欢的歌曲</p>
          </template>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from './shared/Icon.vue';
import Cover from './shared/Cover.vue';
import Spectrum from './shared/Spectrum.vue';
import { DEFAULT_PALETTE, applyPaletteVars } from './shared/palette';
import { clamp, formatTime } from './shared/format';
import { hostBridge } from './shared/host';
import { findActiveLine } from '../shared/lyrics';
import type { LyricLine, OverlaySettings, Palette, PlayerState, Track } from './shared/types';

/**
 * 系统悬浮歌词窗（Overlay Page）。
 *
 * 宿主浮层页面没有 invoke / fs，只能 `overlay.postMessage` 与插件进程通信，
 * 因此这里是一个纯粹的「远程视图」：
 * - 进程推来 player.state / player.lyric / player.favorites / player.palette / overlay.settings；
 * - 这里只把用户操作（播放、切歌、拖动进度、切形态、锁定）用 postMessage 发回去。
 *
 * 三种形态：
 * - mini     336×84   一行歌词 + 智能唱片 + 播放/切歌/展开
 * - standard 356×148  两行歌词（逐字扫光）+ 频谱 + 进度条 + 完整控制
 * - full     368×500  完整歌词流 + 频谱 + 队列 / 我喜欢的
 *
 * 防误触与挡视野：锁定后缩成迷你胶囊、降低透明度、只保留一个解锁按钮可点，
 * 同时把拖动区域清零，触摸可以直接穿透到下层应用。
 */

const rootEl = ref<HTMLElement | null>(null);
const dragEl = ref<HTMLElement | null>(null);
const barEl = ref<HTMLElement | null>(null);
const bar2El = ref<HTMLElement | null>(null);

function emptyState(): PlayerState {
  return {
    queue: [],
    index: -1,
    playing: false,
    loading: false,
    position: 0,
    duration: 0,
    mode: 'repeat-all',
    volume: 0.8,
    muted: false,
    rate: 1,
    url: '',
    error: '',
    engine: 'panel',
    overlayVisible: true,
    showLyric: true,
    dataDir: ''
  };
}

const state = ref<PlayerState>(emptyState());
const lines = ref<LyricLine[]>([]);
const lyricTrackId = ref(0);
const favorites = ref<Track[]>([]);
const palette = ref<Palette>({ ...DEFAULT_PALETTE });
const settings = ref<OverlaySettings>({
  enabled: true,
  preferred: 'overlay',
  effective: 'overlay',
  lastError: '',
  lastErrorCode: '',
  overlayId: '',
  mode: 'standard',
  locked: false,
  modeBeforeLock: 'standard',
  showTranslation: true,
  showSpectrum: true,
  visibilityPolicy: 'always',
  paletteLinked: true,
  opacity: 0.92,
  offsetTop: 8,
  scale: 1,
  legacyOpacity: 0.62
});

const tab = ref<'queue' | 'favorites'>('queue');
const beat = ref(false);
let beatTimer = 0;

// ---------------------------------------------------------------------------
// 时间外推：进度约 200ms 推一次，用 rAF 线性外推得到连续时间
// ---------------------------------------------------------------------------
const nowTick = ref(performance.now());
let raf = 0;
let basePos = 0;
let baseAt = performance.now();
let dragging = false;
let dragRatio = 0;
let dragBar: 'std' | 'full' = 'std';

let lastTickAt = 0;
function loop(): void {
  raf = requestAnimationFrame(loop);
  if (!state.value.playing || dragging) return;
  // 系统浮层常驻其它应用上层，把重绘节流到约 33ms（30fps）即可保证逐字扫光顺滑，
  // 同时把常驻耗电与 GPU 占用压到最低。
  const now = performance.now();
  if (now - lastTickAt < 32) return;
  lastTickAt = now;
  nowTick.value = now;
}

const track = computed<Track | null>(() => {
  const s = state.value;
  if (s.index < 0 || s.index >= s.queue.length) return null;
  return s.queue[s.index] ?? null;
});
const isPlaying = computed(() => state.value.playing);
const mode = computed(() => settings.value.mode);
const duration = computed(() => {
  if (state.value.duration > 0) return state.value.duration;
  return track.value?.duration || 0;
});
const pos = computed(() => {
  const s = state.value;
  if (!s.playing || dragging) return s.position;
  void nowTick.value;
  const elapsed = Math.max(0, (performance.now() - baseAt) / 1000);
  const estimated = basePos + elapsed * (s.rate || 1);
  return duration.value > 0 ? Math.min(duration.value, estimated) : estimated;
});
const effectivePos = computed(() => pos.value + 0.02);
const percent = computed(() => {
  if (dragging) return dragRatio * 100;
  if (!duration.value) return 0;
  return clamp((pos.value / duration.value) * 100, 0, 100);
});

const displayLines = computed(() => lines.value.filter((line) => (line.text && line.text.trim()) || (line.trans && line.trans.trim())));
const activeIndex = computed(() => {
  if (!displayLines.value.length) return -1;
  return Math.max(0, findActiveLine(displayLines.value, Math.max(0, effectivePos.value), 0));
});
const activeLine = computed<LyricLine | null>(() => (activeIndex.value >= 0 ? displayLines.value[activeIndex.value] ?? null : null));
const lineKey = computed(() => `${activeIndex.value}-${activeLine.value?.time ?? -1}`);
const miniLine = computed(() => {
  if (!track.value) return '在云音乐里点一首歌开始播放';
  if (activeLine.value) return activeLine.value.text || activeLine.value.trans || '纯音乐，请欣赏';
  return track.value.name;
});
const nextLineText = computed(() => {
  const idx = activeIndex.value;
  if (idx < 0) return '';
  for (let i = idx + 1; i < displayLines.value.length; i += 1) {
    const text = displayLines.value[i].text;
    if (text && text.trim()) return text;
  }
  return '';
});
const windowLines = computed(() => {
  const all = displayLines.value;
  if (!all.length) return [];
  const center = Math.max(0, activeIndex.value);
  const start = Math.max(0, center - 2);
  const end = Math.min(all.length, start + 5);
  const from = Math.max(0, end - 5);
  const out: Array<{ index: number; line: LyricLine }> = [];
  for (let i = from; i < end; i += 1) out.push({ index: i, line: all[i] });
  return out;
});

const modeLabel = computed(() => {
  const map: Record<string, string> = { order: '顺序播放', 'repeat-all': '列表循环', 'repeat-one': '单曲循环', shuffle: '随机播放' };
  return map[state.value.mode] ?? '列表循环';
});
const modeShort = computed(() => {
  const map: Record<string, string> = { order: '顺序', 'repeat-all': '循环', 'repeat-one': '单曲', shuffle: '随机' };
  return map[state.value.mode] ?? '循环';
});
const modeIcon = computed(() => {
  const map: Record<string, string> = { order: 'order', 'repeat-all': 'repeat', 'repeat-one': 'repeatOne', shuffle: 'shuffle' };
  return map[state.value.mode] ?? 'repeat';
});

const rootStyle = computed(() => ({
  opacity: String(settings.value.locked ? Math.max(0.42, settings.value.opacity * 0.74) : settings.value.opacity)
}));

function wordFill(line: LyricLine, wi: number): number {
  const word = line.words[wi];
  if (!word) return 0;
  // word.start / duration 是「相对行首」的秒数，当前播放时间要先减去行时间，
  // 否则每行的每个字都会在行亮起的第一帧就被算成 100%，退化成整句高亮。
  const pos = effectivePos.value - line.time;
  if (word.duration <= 0) return pos >= word.start ? 100 : 0;
  return clamp(((pos - word.start) / word.duration) * 100, 0, 100);
}

function fmt(seconds: number): string {
  return formatTime(Number.isFinite(seconds) ? seconds : 0);
}

// 频谱：浮层页面没有音频引擎，传空分析器让 Spectrum 进入呼吸波形模式。
const nullAnalyser = (): AnalyserNode | null => null;

// ---------------------------------------------------------------------------
// 与插件进程通信
// ---------------------------------------------------------------------------
function post(payload: Record<string, unknown>): void {
  try {
    const overlay = hostBridge()?.overlay;
    if (overlay && typeof overlay.postMessage === 'function') {
      void Promise.resolve(overlay.postMessage(payload)).catch(() => undefined);
    }
  } catch {
    // 浮层被回收或桥未就绪时静默。
  }
}

function send(command: Record<string, unknown>): void {
  post({ type: 'player.command', command });
}

function requestMode(next: 'mini' | 'standard' | 'full'): void {
  if (settings.value.locked) {
    post({ type: 'overlay.resize', locked: false });
    return;
  }
  if (mode.value === next) return;
  post({ type: 'overlay.resize', mode: next });
  // 乐观更新本地形态，界面先一步变形，窗口尺寸随后由宿主调整。
  settings.value = { ...settings.value, mode: next };
  void nextTick(() => syncDragRegion());
}

let closing = false;
/**
 * 直接关闭悬浮歌词：
 * 1) 先告诉进程把设置记为「应用内歌词条」，面板与设置页随即同步状态；
 * 2) 再调用宿主浮层桥关闭当前窗口，即使消息通道异常也能立刻消失。
 */
function closeWindow(): void {
  if (closing) return;
  closing = true;
  const overlay = hostBridge()?.overlay;
  try {
    if (overlay && typeof overlay.postMessage === 'function') {
      void Promise.resolve(overlay.postMessage({ type: 'overlay.closed' })).catch(() => undefined);
    }
  } catch {
    // 忽略：桥异常时仍尝试直接关闭窗口。
  }
  const closeNow = (): void => {
    try {
      const api = hostBridge()?.overlay;
      if (api && typeof api.close === 'function') {
        void Promise.resolve(api.close()).catch(() => undefined);
      }
    } catch {
      // 忽略。
    }
  };
  window.setTimeout(closeNow, 50);
  window.setTimeout(closeNow, 420);
}

function toggleLock(): void {
  const next = !settings.value.locked;
  post({ type: 'overlay.resize', locked: next });
  settings.value = { ...settings.value, locked: next };
  void nextTick(() => syncDragRegion());
}

function cycleMode(): void {
  send({ action: 'mode' });
}

function openLyricsPage(): void {
  post({ type: 'overlay.panel', payload: { action: 'lyrics' } });
}

function openPanelPage(): void {
  post({ type: 'overlay.panel', payload: { action: 'open' } });
}

function playAt(list: 'queue' | 'favorites', index: number): void {
  post({ type: 'play.at', payload: { list, index } });
}

// ---------------------------------------------------------------------------
// 进度条拖拽
// ---------------------------------------------------------------------------
function rafOf(kind: 'std' | 'full'): HTMLElement | null {
  return kind === 'full' ? bar2El.value : barEl.value;
}
function ratioFrom(event: PointerEvent, kind: 'std' | 'full'): number {
  const el = rafOf(kind);
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return 0;
  return clamp((event.clientX - rect.left) / rect.width, 0, 1);
}
function down(event: PointerEvent, kind: 'std' | 'full'): void {
  if (!duration.value) return;
  dragging = true;
  dragBar = kind;
  dragRatio = ratioFrom(event, kind);
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
}
function move(event: PointerEvent): void {
  if (dragging) dragRatio = ratioFrom(event, dragBar);
}
function up(event: PointerEvent): void {
  if (!dragging) return;
  const ratio = ratioFrom(event, dragBar);
  dragging = false;
  dragRatio = ratio;
  if (duration.value) send({ action: 'seek', position: ratio * duration.value });
}
const onBarDown = (e: PointerEvent): void => down(e, 'std');
const onBarMove = (e: PointerEvent): void => move(e);
const onBarUp = (e: PointerEvent): void => up(e);
const onBarDown2 = (e: PointerEvent): void => down(e, 'full');
const onBarMove2 = (e: PointerEvent): void => move(e);
const onBarUp2 = (e: PointerEvent): void => up(e);

// ---------------------------------------------------------------------------
// 悬浮窗拖动与长按
//
// 两个宿主约束决定了这里的实现方式：
// 1. 宿主 overlay.setDragRegion 要求宽高必须为正数，传 0×0 会抛 PARAM_INVALID；
//    一旦调用失败，原生 dragHandle 会保持初始的「铺满整窗」状态，把所有触摸都吃掉——
//    表现为按钮/歌词都点不动，只有拖动和长按还能用。因此这里改为上报 1×1 的不可见区域，
//    让原生手柄不再拦截触摸，整张卡片（除按钮 / 进度条 / 滚动列表）由页面 JS 拖动；
// 2. 原生手柄缩小后 host 的 longPress 不会再触发，长按锁定 / 解锁改由页面内计时器完成。
//
// - 宿主支持 overlay.moveBy 时：JS 指针拖动，位移按帧合并后调用 overlay.moveBy；
// - 宿主不支持 moveBy 的旧版本退回原生 dragRegion（仅封面 + 标题区域），长按仍走宿主。
// ---------------------------------------------------------------------------
let dragFrame = 0;
let pumpFrame = 0;
let longPressTimer = 0;
const LONG_PRESS_MS = 520;

// 宿主校验 width/height > 0，1×1 的透明角落既能通过校验，又不会挡住任何可点内容。
const HIDDEN_DRAG_REGION = { left: 0, top: 0, width: 1, height: 1 };

const jsDrag = {
  active: false,
  moved: false,
  id: -1,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  sentX: 0,
  sentY: 0,
  rawStartX: 0,
  rawStartY: 0,
  clientStartX: 0,
  clientStartY: 0,
  useScreen: true,
  calibrated: false,
  scale: 1,
  suppressUntil: 0
};
const NO_DRAG = 'button, input, textarea, select, a, .bar, .full-lyric, .full-list, [data-no-drag]';

function hasMoveBy(): boolean {
  const overlay = hostBridge()?.overlay;
  return Boolean(overlay && typeof overlay.moveBy === 'function');
}

function clearLongPress(): void {
  if (longPressTimer) {
    window.clearTimeout(longPressTimer);
    longPressTimer = 0;
  }
}

function vibrate(ms = 12): void {
  try {
    const nav = navigator as Navigator & { vibrate?: (pattern: number | number[]) => boolean };
    if (typeof nav.vibrate === 'function') nav.vibrate(ms);
  } catch {
    // 忽略：部分 WebView 不支持震动。
  }
}

function onCardDown(event: PointerEvent): void {
  if (!hasMoveBy()) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const target = event.target as HTMLElement | null;
  if (target && target.closest(NO_DRAG)) return;
  jsDrag.active = true;
  jsDrag.moved = false;
  jsDrag.id = event.pointerId;
  // 窗口会跟随手指移动，clientX 会被自身位移抵消；优先用屏幕坐标 screenX/screenY。
  jsDrag.useScreen = event.screenX !== 0 || event.screenY !== 0;
  jsDrag.rawStartX = event.screenX;
  jsDrag.rawStartY = event.screenY;
  jsDrag.clientStartX = event.clientX;
  jsDrag.clientStartY = event.clientY;
  jsDrag.startX = jsDrag.useScreen ? event.screenX : event.clientX;
  jsDrag.startY = jsDrag.useScreen ? event.screenY : event.clientY;
  jsDrag.lastX = jsDrag.startX;
  jsDrag.lastY = jsDrag.startY;
  jsDrag.sentX = 0;
  jsDrag.sentY = 0;
  jsDrag.calibrated = false;
  jsDrag.scale = 1;
  // 页面内长按：静止按住 520ms 切换锁定 / 解锁，与宿主原生长按行为保持一致。
  clearLongPress();
  const pointerId = event.pointerId;
  longPressTimer = window.setTimeout(() => {
    longPressTimer = 0;
    if (!jsDrag.active || jsDrag.moved || jsDrag.id !== pointerId) return;
    jsDrag.active = false;
    jsDrag.id = -1;
    jsDrag.suppressUntil = performance.now() + 460;
    vibrate(14);
    toggleLock();
  }, LONG_PRESS_MS);
}

/**
 * 兼容部分 WebView 把 screenX/screenY 报成物理像素的情况：
 * 第一次移动（尚未调用 moveBy）时用同一次事件的 screen 增量 / client 增量算出比例，
 * 把后续屏幕坐标换算回 CSS 像素（dp），保证窗口跟手速度与手指一致。
 */
function calibrateDragScale(event: PointerEvent): void {
  const dSX = event.screenX - jsDrag.rawStartX;
  const dSY = event.screenY - jsDrag.rawStartY;
  const dCX = event.clientX - jsDrag.clientStartX;
  const dCY = event.clientY - jsDrag.clientStartY;
  const useX = Math.abs(dSX) >= Math.abs(dSY);
  const screenSpan = useX ? Math.abs(dSX) : Math.abs(dSY);
  const clientSpan = useX ? Math.abs(dCX) : Math.abs(dCY);
  if (clientSpan < 2.5 || screenSpan <= 0) return;
  const ratio = screenSpan / clientSpan;
  if (ratio > 1.15 && ratio < 5.5) {
    jsDrag.scale = ratio;
    jsDrag.startX = jsDrag.rawStartX / ratio;
    jsDrag.startY = jsDrag.rawStartY / ratio;
    jsDrag.lastX = jsDrag.startX;
    jsDrag.lastY = jsDrag.startY;
  }
  jsDrag.calibrated = true;
}

function pumpDrag(): void {
  pumpFrame = 0;
  if (!jsDrag.active || !jsDrag.moved) return;
  const totalX = jsDrag.lastX - jsDrag.startX;
  const totalY = jsDrag.lastY - jsDrag.startY;
  // 屏幕坐标不随窗口移动而变，按「累计位移 - 已发送位移」取增量；
  // 少数 WebView 拿不到 screenX/Y 退回 clientX 时，窗口每移动一次 clientX 会反向偏移同样的量，
  // 因此增量直接用本次的 client 偏移（sentX 会随窗口移动被自然抵消）。
  const stepX = jsDrag.useScreen ? Math.trunc(totalX - jsDrag.sentX) : Math.trunc(totalX);
  const stepY = jsDrag.useScreen ? Math.trunc(totalY - jsDrag.sentY) : Math.trunc(totalY);
  if (!stepX && !stepY) return;
  jsDrag.sentX += stepX;
  jsDrag.sentY += stepY;
  try {
    const overlay = hostBridge()?.overlay;
    if (overlay && typeof overlay.moveBy === 'function') {
      void Promise.resolve(overlay.moveBy(stepX, stepY)).catch(() => undefined);
    }
  } catch {
    // 忽略：单次移动失败不影响后续拖动。
  }
}

function onCardMove(event: PointerEvent): void {
  if (!jsDrag.active || event.pointerId !== jsDrag.id) return;
  if (jsDrag.useScreen && !jsDrag.calibrated) calibrateDragScale(event);
  const x = jsDrag.useScreen ? event.screenX / jsDrag.scale : event.clientX;
  const y = jsDrag.useScreen ? event.screenY / jsDrag.scale : event.clientY;
  if (!jsDrag.moved) {
    const dx = x - jsDrag.startX;
    const dy = y - jsDrag.startY;
    if (dx * dx + dy * dy < 49) return; // 7px 内视为点击，不启动拖动
    jsDrag.moved = true;
    clearLongPress();
    try {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      // 忽略：个别 WebView 不支持 pointer capture。
    }
  }
  jsDrag.lastX = x;
  jsDrag.lastY = y;
  if (!pumpFrame) pumpFrame = requestAnimationFrame(pumpDrag);
}

function onCardUp(event: PointerEvent): void {
  clearLongPress();
  if (!jsDrag.active || event.pointerId !== jsDrag.id) return;
  if (event.type !== 'pointercancel') {
    // 用抬起时的最终坐标刷新一次，保证最后一小段位移也被结算。
    const x = jsDrag.useScreen ? event.screenX / jsDrag.scale : event.clientX;
    const y = jsDrag.useScreen ? event.screenY / jsDrag.scale : event.clientY;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      jsDrag.lastX = x;
      jsDrag.lastY = y;
    }
  }
  if (jsDrag.moved) {
    if (pumpFrame) {
      cancelAnimationFrame(pumpFrame);
      pumpFrame = 0;
    }
    pumpDrag();
    jsDrag.suppressUntil = performance.now() + 380;
  }
  jsDrag.active = false;
  jsDrag.moved = false;
  jsDrag.id = -1;
}

function onCardClickCapture(event: MouseEvent): void {
  if (performance.now() < jsDrag.suppressUntil) {
    event.stopPropagation();
    event.preventDefault();
  }
}

function syncDragRegion(): void {
  if (dragFrame) return;
  dragFrame = requestAnimationFrame(() => {
    dragFrame = 0;
    void nextTick(async () => {
      try {
        const overlay = hostBridge()?.overlay;
        const setDragRegion = overlay && overlay.setDragRegion;
        if (typeof setDragRegion !== 'function') return;
        // JS 指针拖动模式 / 锁定形态：把原生手柄缩到 1×1，避免它铺满整窗吃掉按钮点击。
        if (settings.value.locked || !dragEl.value || hasMoveBy()) {
          await setDragRegion.call(overlay, HIDDEN_DRAG_REGION);
          return;
        }
        const rect = dragEl.value.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) {
          await setDragRegion.call(overlay, HIDDEN_DRAG_REGION);
          return;
        }
        await setDragRegion.call(overlay, {
          left: Math.round(rect.left),
          top: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        });
      } catch {
        // 宿主不支持拖动区域时忽略，按钮依然可用。
      }
    });
  });
}

// ---------------------------------------------------------------------------
// 消息处理
// ---------------------------------------------------------------------------
function applySettings(patch: Partial<OverlaySettings>): void {
  settings.value = { ...settings.value, ...patch, mode: (patch.mode as OverlaySettings['mode']) ?? settings.value.mode };
}

let requestTimer = 0;
let offMessage: (() => void) | null = null;

function handleMessage(message: { type?: string; [key: string]: unknown }): void {
  if (!message || typeof message !== 'object') return;
  switch (message.type) {
    case 'player.state': {
      const incoming = message.state as PlayerState | undefined;
      if (incoming && typeof incoming === 'object') {
        state.value = { ...emptyState(), ...incoming };
        basePos = Number(incoming.position) || 0;
        baseAt = performance.now();
        if (incoming.playing) {
          // 播放时的轻微呼吸脉冲（仅做状态提示）。
          beat.value = true;
          window.clearTimeout(beatTimer);
          beatTimer = window.setTimeout(() => (beat.value = false), 260);
        }
      }
      break;
    }
    case 'player.lyric': {
      const id = Number(message.trackId) || 0;
      lyricTrackId.value = id;
      lines.value = Array.isArray(message.lines) ? (message.lines as LyricLine[]) : [];
      break;
    }
    case 'player.favorites': {
      favorites.value = Array.isArray(message.favorites) ? (message.favorites as Track[]) : [];
      break;
    }
    case 'player.palette': {
      const p = message.palette as Palette | undefined;
      if (p && typeof p === 'object' && typeof p.primary === 'string') {
        palette.value = p;
      }
      break;
    }
    case 'overlay.settings': {
      const next = message.settings as Partial<OverlaySettings> | undefined;
      if (next && typeof next === 'object') {
        applySettings(next);
        void nextTick(() => syncDragRegion());
      }
      break;
    }
    case 'longPress': {
      // 长按拖动区：快速锁定 / 解锁。
      toggleLock();
      break;
    }
    case 'state': {
      // 宿主自身状态消息（前台/可见性），目前无需处理。
      break;
    }
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// 配色联动
// ---------------------------------------------------------------------------
function paintPalette(): void {
  const target = rootEl.value;
  if (!target) return;
  applyPaletteVars(settings.value.paletteLinked ? palette.value : DEFAULT_PALETTE, target);
}

watch([palette, () => [settings.value.paletteLinked, settings.value.mode, settings.value.locked]], () => {
  paintPalette();
  void nextTick(() => syncDragRegion());
});

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  paintPalette();
  const overlayApi = hostBridge()?.overlay;
  if (overlayApi && typeof overlayApi.onMessage === 'function') {
    offMessage = overlayApi.onMessage((message) => handleMessage(message as { type?: string; [key: string]: unknown }));
  }
  post({ type: 'overlay.ready' });
  // 兜底：若 600ms 内没有收到任何快照，主动请求一次。
  requestTimer = window.setTimeout(() => {
    if (!state.value.queue.length) post({ type: 'overlay.request' });
  }, 600);
  raf = requestAnimationFrame(loop);
  void nextTick(() => syncDragRegion());
  window.setTimeout(() => syncDragRegion(), 120);
  if (typeof ResizeObserver !== 'undefined' && rootEl.value) {
    resizeObserver = new ResizeObserver(() => syncDragRegion());
    resizeObserver.observe(rootEl.value);
  }
});

onUnmounted(() => {
  offMessage?.();
  clearLongPress();
  cancelAnimationFrame(raf);
  cancelAnimationFrame(dragFrame);
  cancelAnimationFrame(pumpFrame);
  dragFrame = 0;
  pumpFrame = 0;
  window.clearTimeout(requestTimer);
  window.clearTimeout(beatTimer);
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<style scoped>
.ov {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 2px;
  box-sizing: border-box;
  font-family: var(--font, 'MiSans', 'HarmonyOS Sans SC', 'PingFang SC', system-ui, sans-serif);
  color: #fff;
  -webkit-user-select: none;
  user-select: none;
  /* 触摸统一交给页面内指针事件处理，避免浏览器把拖动识别成滚动而中途取消 pointermove。 */
  touch-action: none;
  transition: opacity 0.3s ease;
}
.ov :deep(.cover) {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.36);
}

/* 通用卡片 */
.card {
  position: relative;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  overflow: hidden;
  isolation: isolate;
  border-radius: 26px;
  background: linear-gradient(150deg, color-mix(in srgb, var(--p-primary) 34%, #0b0d1a) 0%, #0c0e1c 46%, color-mix(in srgb, var(--p-accent) 26%, #0c0e1c) 100%);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 10px 30px rgba(0, 0, 0, 0.4);
}
.card-tint {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: radial-gradient(circle at 12% 14%, color-mix(in srgb, var(--p-primary) 56%, transparent), transparent 52%),
    radial-gradient(circle at 90% 86%, color-mix(in srgb, var(--p-accent) 40%, transparent), transparent 52%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.06), transparent 40%);
  pointer-events: none;
}

.eq {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 11px;
  color: var(--p-glow, #a5b0ff);
}
.eq i {
  display: block;
  width: 2.5px;
  height: 100%;
  border-radius: 3px;
  background: currentColor;
  transform-origin: bottom;
  animation: eqBounce 0.9s ease-in-out infinite;
}
.eq i:nth-child(2) {
  animation-delay: -0.45s;
}
.eq i:nth-child(3) {
  animation-delay: -0.2s;
}
.eq.paused i {
  animation-play-state: paused;
  transform: scaleY(0.35);
}

/* ============ 锁定形态 ============ */
.ov-lock {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 0 10px 0 12px;
  border-radius: 26px;
  background: rgba(10, 12, 22, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.lock-cover {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}
.lock-cover.spin {
  animation: spinSlow 16s linear infinite;
}
.lock-cover-empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: rgba(255, 255, 255, 0.7);
  background: color-mix(in srgb, var(--p-primary) 40%, #141727);
}
.lock-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  pointer-events: none;
}
.lock-lyric {
  font-size: 13.5px;
  font-weight: 800;
  color: #fff;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.4);
}
.lock-sub {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.55);
}
.lock-dots {
  display: flex;
  gap: 3px;
  flex: none;
  margin-right: 2px;
}
.lock-dots i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.34);
  animation: pulseSoft 1.8s infinite;
}
.lock-dots i:nth-child(2) {
  animation-delay: 0.3s;
}
.lock-dots i:nth-child(3) {
  animation-delay: 0.6s;
}
.lock-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  color: #fff;
  background: color-mix(in srgb, var(--p-primary) 62%, #1a1d30);
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  pointer-events: auto;
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.lock-btn:active {
  transform: scale(0.86);
}
.ov.locked {
  pointer-events: none;
}
.ov.locked .lock-btn {
  pointer-events: auto;
}

/* ============ 迷你形态 ============ */
.card.mini {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px 0 10px;
  border-radius: 26px;
}
.mini-drag {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 100%;
  cursor: grab;
}
.mini-cover {
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.42), 0 0 0 2px rgba(255, 255, 255, 0.14);
}
.mini-cover.spin {
  animation: spinSlow 16s linear infinite;
}
.mini-cover-empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: rgba(255, 255, 255, 0.72);
  background: color-mix(in srgb, var(--p-primary) 40%, #141727);
}
.mini-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: left;
}
.mini-lyric {
  font-size: 13.5px;
  font-weight: 800;
  text-align: left;
  letter-spacing: 0.01em;
  background: linear-gradient(100deg, #fff, color-mix(in srgb, var(--p-glow, #a5b0ff) 70%, #fff));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  text-shadow: none;
}
.mini-lyric.is-empty {
  background: none;
  color: rgba(255, 255, 255, 0.7);
  text-align: left;
}
.mini-sub {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.56);
}
.mini-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
}
.mini-ctl {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.86);
  background: transparent;
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s ease;
}
.mini-ctl:active {
  transform: scale(0.84);
  background: rgba(255, 255, 255, 0.16);
}
.mini-ctl.grow-btn {
  margin-left: 2px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.16);
}
.mini-play {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  color: #fff;
  background: linear-gradient(140deg, color-mix(in srgb, var(--p-primary) 86%, #fff), var(--p-primary));
  box-shadow: 0 5px 14px color-mix(in srgb, var(--p-primary) 50%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.4);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.mini-play .ico {
  margin-left: 1px;
}
.mini-play:active {
  transform: scale(0.86);
}
.line-enter-active,
.line-leave-active {
  transition: opacity 0.2s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}
.line-enter-from {
  opacity: 0;
  transform: translateY(10px);
}
.line-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* ============ 标准形态 ============ */
.card.std {
  display: flex;
  flex-direction: column;
  padding: 10px 12px 8px;
  border-radius: 28px;
}
.std-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.std-id {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  cursor: grab;
}
.std-cover {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.42), 0 0 0 2px rgba(255, 255, 255, 0.14);
}
.std-cover.spin {
  animation: spinSlow 16s linear infinite;
}
.std-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.std-name {
  font-size: 13px;
  font-weight: 800;
  color: #fff;
}
.std-artist {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.58);
}
.std-spectrum {
  width: 64px;
  height: 22px;
  flex: none;
  opacity: 0.92;
}
.round-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.86);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s ease;
}
.round-btn.sm {
  width: 28px;
  height: 28px;
}
.round-btn:active {
  transform: scale(0.84);
  background: rgba(255, 255, 255, 0.2);
}
/* 关闭按钮：悬浮歌词在任意形态（含锁定胶囊）都能一键关闭 */
.lock-btn.close-btn,
.round-btn.close-btn {
  color: #fff;
  background: rgba(255, 74, 96, 0.34);
  border: 1px solid rgba(255, 140, 152, 0.4);
  box-shadow: 0 4px 12px rgba(120, 12, 32, 0.28);
}
.round-btn.close-btn:active,
.lock-btn.close-btn:active {
  background: rgba(255, 74, 96, 0.52);
}
.mini-ctl.close-btn {
  color: #ffdbe0;
  background: rgba(255, 74, 96, 0.26);
}
.mini-ctl.close-btn:active {
  background: rgba(255, 74, 96, 0.44);
}
.mini-actions .mini-ctl {
  width: 28px;
  height: 28px;
}
.mini-actions .mini-play {
  width: 36px;
  height: 36px;
}
.mini-actions {
  gap: 0;
}
.std-lyric {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  padding: 2px 2px 0;
  overflow: hidden;
  cursor: pointer;
}
.std-line {
  font-size: 16.5px;
  font-weight: 900;
  line-height: 1.32;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.4);
}
.std-line-text {
  background: linear-gradient(100deg, #fff 0%, #fff 50%, color-mix(in srgb, var(--p-glow, #a5b0ff) 78%, #fff) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.karaoke {
  display: inline;
  white-space: nowrap;
}
.k-word {
  --fill: 0%;
  background: linear-gradient(
    90deg,
    #fff 0%,
    color-mix(in srgb, var(--p-glow, #a5b0ff) 66%, #fff) calc(var(--fill) - 10%),
    #fff var(--fill),
    rgba(255, 255, 255, 0.34) var(--fill),
    rgba(255, 255, 255, 0.34) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}
.std-trans,
.std-next {
  margin: 0;
  font-size: 11.5px;
  font-weight: 600;
  color: color-mix(in srgb, var(--p-glow, #a5b0ff) 40%, #fff);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.std-next {
  color: rgba(255, 255, 255, 0.48);
}
.std-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.7);
}
.std-empty-orb {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
}
.std-bottom {
  flex: none;
  display: flex;
  align-items: center;
  gap: 7px;
  padding-top: 2px;
}
.t-time {
  flex: none;
  font-size: 9.5px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.62);
  min-width: 30px;
}
.bar {
  flex: 1;
  min-width: 30px;
  padding: 9px 0;
  margin: -9px 0;
  cursor: pointer;
  touch-action: none;
}
.bar-track {
  position: relative;
  height: 3.5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
}
.bar-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, color-mix(in srgb, var(--p-glow, #a5b0ff) 76%, #fff), #fff);
  box-shadow: 0 0 8px color-mix(in srgb, var(--p-primary) 70%, transparent);
}
.bar-thumb {
  position: absolute;
  top: 50%;
  width: 9px;
  height: 9px;
  margin-left: -4.5px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-primary) 36%, transparent);
  transform: translateY(-50%);
}
.std-btns {
  display: flex;
  align-items: center;
  gap: 3px;
  flex: none;
  margin-left: 2px;
}
.std-play {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: #fff;
  background: linear-gradient(140deg, color-mix(in srgb, var(--p-primary) 86%, #fff), var(--p-primary));
  box-shadow: 0 4px 12px color-mix(in srgb, var(--p-primary) 46%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.4);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.std-play .ico {
  margin-left: 1px;
}
.std-play:active {
  transform: scale(0.84);
}

/* ============ 完整形态 ============ */
.card.full {
  display: flex;
  flex-direction: column;
  padding: 14px 14px 10px;
  border-radius: 30px;
  gap: 8px;
}
.full-blob {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  filter: blur(8px);
  pointer-events: none;
}
.full-blob.b1 {
  width: 200px;
  height: 200px;
  top: -90px;
  right: -70px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-primary) 62%, transparent), transparent 66%);
  opacity: 0.6;
  animation: floatSlow 14s ease-in-out infinite;
}
.full-blob.b2 {
  width: 220px;
  height: 220px;
  bottom: -110px;
  left: -80px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-accent) 46%, transparent), transparent 68%);
  opacity: 0.5;
  animation: floatSlow 18s ease-in-out infinite reverse;
}
.full-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.full-id {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: grab;
}
.full-cover {
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.42), 0 0 0 2px rgba(255, 255, 255, 0.14);
}
.full-cover.spin {
  animation: spinSlow 16s linear infinite;
}
.full-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.full-name {
  font-size: 15px;
  font-weight: 800;
  color: #fff;
}
.full-artist {
  font-size: 10.5px;
  color: rgba(255, 255, 255, 0.58);
}
.full-progress {
  flex: none;
}
.full-times {
  display: flex;
  justify-content: space-between;
  font-size: 9.5px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.56);
}
.full-lyric {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  cursor: pointer;
  -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 12%, #000 88%, transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0, #000 12%, #000 88%, transparent 100%);
}
.fl-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 2px;
}
.fl-row {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 4px 0;
  opacity: 0.36;
  transition: opacity 0.36s ease, transform 0.46s cubic-bezier(0.22, 1, 0.36, 1);
}
.fl-row.near {
  opacity: 0.62;
}
.fl-row.active {
  opacity: 1;
  transform: scale(1.02);
  transform-origin: left center;
  padding: 6px 0;
}
.fl-text {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.4;
  color: #fff;
}
.fl-row.active .fl-text,
.fl-row.active .karaoke {
  font-size: 19px;
  font-weight: 900;
  line-height: 1.32;
  background: linear-gradient(100deg, #fff 0%, #fff 46%, color-mix(in srgb, var(--p-glow, #a5b0ff) 76%, #fff) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 12px color-mix(in srgb, var(--p-glow, #a5b0ff) 32%, transparent));
}
.fl-row.active .karaoke {
  background: none;
  color: inherit;
  filter: none;
}
.fl-row.active .k-word {
  background: linear-gradient(
    90deg,
    #fff 0%,
    color-mix(in srgb, var(--p-glow, #a5b0ff) 66%, #fff) calc(var(--fill) - 10%),
    #fff var(--fill),
    rgba(255, 255, 255, 0.32) var(--fill),
    rgba(255, 255, 255, 0.32) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-size: 19px;
  font-weight: 900;
  line-height: 1.32;
}
.fl-trans {
  font-size: 11.5px;
  font-weight: 600;
  color: color-mix(in srgb, var(--p-glow, #a5b0ff) 40%, #fff);
}
.fl-enter-active,
.fl-leave-active {
  transition: opacity 0.3s ease, transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}
.fl-enter-from {
  opacity: 0;
  transform: translateY(14px);
}
.fl-leave-to {
  opacity: 0;
  transform: translateY(-14px);
}
.full-spectrum {
  flex: none;
  height: 26px;
  margin: -2px 2px 0;
  opacity: 0.92;
}
.full-controls {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
}
.f-ctl {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 50px;
  height: 48px;
  flex: none;
  color: rgba(255, 255, 255, 0.88);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), color 0.2s ease;
}
.f-ctl span {
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.52);
}
.f-ctl:active {
  transform: scale(0.86);
  color: var(--p-glow, #a5b0ff);
}
.f-ctl.big {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.f-play {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  flex: none;
  border-radius: 50%;
  color: #fff;
  background: linear-gradient(140deg, color-mix(in srgb, var(--p-primary) 84%, #fff), var(--p-primary));
  box-shadow: 0 8px 22px color-mix(in srgb, var(--p-primary) 52%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.4);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.f-play .ico {
  margin-left: 1px;
}
.f-play:active {
  transform: scale(0.88);
}
.f-spin {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  animation: spinSlow 0.8s linear infinite;
}
.full-tabs {
  flex: none;
  display: flex;
  gap: 6px;
}
.full-tab {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.62);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}
.full-tab small {
  font-size: 10px;
  opacity: 0.7;
}
.full-tab.on {
  color: #fff;
  background: color-mix(in srgb, var(--p-primary) 34%, rgba(255, 255, 255, 0.06));
  border-color: rgba(255, 255, 255, 0.16);
}
.full-list {
  flex: none;
  height: 104px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 2px;
  scrollbar-width: none;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
}
.full-list::-webkit-scrollbar {
  display: none;
}
.list-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
  border-radius: 12px;
  text-align: left;
  cursor: pointer;
  transition: background 0.2s ease;
}
.list-row:active {
  background: rgba(255, 255, 255, 0.1);
}
.list-row.on {
  background: color-mix(in srgb, var(--p-primary) 26%, transparent);
}
.list-index {
  width: 18px;
  flex: none;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.58);
}
.list-index .eq {
  height: 10px;
}
.list-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
}
.list-main b {
  font-size: 11.5px;
  font-weight: 700;
  color: #fff;
}
.list-main small {
  font-size: 9.5px;
  color: rgba(255, 255, 255, 0.52);
}
.list-dur {
  flex: none;
  font-size: 9.5px;
  color: rgba(255, 255, 255, 0.5);
}
.list-empty {
  margin: 0;
  padding: 22px 0;
  text-align: center;
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.5);
}

@keyframes spinSlow {
  to {
    transform: rotate(360deg);
  }
}
@keyframes eqBounce {
  0%,
  100% {
    transform: scaleY(0.3);
  }
  30% {
    transform: scaleY(1);
  }
  60% {
    transform: scaleY(0.55);
  }
}
@keyframes pulseSoft {
  0%,
  100% {
    opacity: 0.4;
    transform: scale(0.9);
  }
  50% {
    opacity: 1;
    transform: scale(1.1);
  }
}
@keyframes floatSlow {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  50% {
    transform: translate3d(-16px, 14px, 0) scale(1.08);
  }
}
</style>
