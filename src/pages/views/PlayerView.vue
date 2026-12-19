<template>
  <div class="pv" :class="{ paused: !isPlaying }">
    <!-- 背景：封面模糊 + 极光渐变 -->
    <div class="pv-bg" aria-hidden="true">
      <img v-if="track?.cover" class="pv-bg-img" :src="sized(track.cover, 256)" alt="" />
      <div class="pv-bg-veil"></div>
      <div class="pv-orb pv-orb-1"></div>
      <div class="pv-orb pv-orb-2"></div>
      <div class="pv-orb pv-orb-3"></div>
      <div class="pv-grain"></div>
    </div>

    <!-- 顶栏 -->
    <header class="pv-top">
      <button class="pv-top-btn" aria-label="收起" @click="back">
        <Icon name="chevronDown" :size="24" />
      </button>
      <div class="pv-top-title">
        <span class="pv-top-kicker">正在播放</span>
        <span class="pv-top-source ellipsis">{{ sourceLabel }}</span>
      </div>
      <button class="pv-top-btn" aria-label="更多" @click="track && emitTrackMenu(track)">
        <Icon name="more" :size="22" />
      </button>
    </header>

    <!-- 空状态 -->
    <div v-if="!track" class="pv-empty">
      <div class="pv-empty-orb"><span class="eq"><i></i><i></i><i></i></span></div>
      <p class="empty-title">还没有正在播放的歌曲</p>
      <p class="t-muted">去首页或发现页挑一首喜欢的歌吧</p>
      <button class="pill-btn primary" @click="go('home')">
        <Icon name="home" :size="17" /> 去听歌
      </button>
    </div>

    <template v-else>
      <!-- 唱片：半透明水晶质感 + 右侧唱臂（按参考图仿制） -->
      <section class="pv-disc-stage">
        <div class="pv-halo" aria-hidden="true"></div>
        <div class="pv-halo pv-halo-2" aria-hidden="true"></div>
        <div class="pv-turntable">
          <button class="pv-disc" :class="{ spin: isPlaying }" aria-label="打开歌词页" @click="go('lyrics')">
            <span class="pv-disc-grooves"></span>
            <span class="pv-disc-rim"></span>
            <span class="pv-disc-sheen"></span>
            <span class="pv-disc-label">
              <Cover :src="track.cover" :size="170" round :request-size="512" />
            </span>
          </button>
          <div class="pv-tonearm" aria-hidden="true">
            <span class="pv-arm-pivot"></span>
            <span class="pv-arm-swing">
              <span class="pv-arm-rod"></span>
              <span class="pv-arm-head"></span>
            </span>
          </div>
        </div>
        <span class="pv-disc-hint" aria-hidden="true">
          <Icon name="lyrics" :size="13" />
          点唱片进入歌词舞台
        </span>
      </section>

      <!-- 歌曲信息 -->
      <section class="pv-info">
        <div class="pv-title-line">
          <h1 class="pv-title ellipsis">{{ track.name }}</h1>
          <span v-if="track.fee === 1" class="chip vip">VIP</span>
        </div>
        <div class="pv-sub">
          <span class="pv-artist ellipsis">{{ track.artist || '未知歌手' }}</span>
          <span class="pv-dot">·</span>
          <span class="pv-album ellipsis">{{ track.album || '未知专辑' }}</span>
          <button class="pv-album-go" aria-label="收藏" :class="{ liked: liked }" @click="toggleFavorite(track)">
            <Icon :name="liked ? 'heartFill' : 'heart'" :size="20" />
          </button>
        </div>
        <!-- 音质 / 音效 / 倍速标签行（QQ 音乐播放页同款信息层级） -->
        <div class="pv-tags">
          <span class="pv-tag"><i class="pv-tag-dot"></i>{{ qualityLabel }}</span>
          <span class="pv-tag"><i class="pv-tag-dot"></i>音效 · {{ eqLabel }}</span>
          <button class="pv-tag tappable" :class="{ on: player.rate !== 1 }" @click="showRate = true">
            <i class="pv-tag-dot"></i>倍速 {{ player.rate === 1 ? '1.0x' : `${player.rate}x` }}
          </button>
          <span v-if="track.fee === 1" class="pv-tag gold"><i class="pv-tag-dot"></i>VIP 专享</span>
        </div>
      </section>

      <!-- 歌词预览（两行） -->
      <button class="pv-lyric" @click="go('lyrics')">
        <template v-if="previewLines.length">
          <Transition name="line" mode="out-in">
            <span :key="activeLineKey" class="pv-lyric-line">{{ previewLines[0] }}</span>
          </Transition>
          <span class="pv-lyric-next ellipsis">{{ previewLines[1] || '' }}</span>
        </template>
        <span v-else class="pv-lyric-empty">
          <Icon name="lyrics" :size="15" />
          {{ lyricLoading ? '歌词加载中…' : '纯音乐，请欣赏 · 点击进入歌词舞台' }}
        </span>
        <span class="pv-lyric-arrow"><Icon name="chevronRight" :size="16" /></span>
      </button>

      <!-- 进度条 -->
      <section class="pv-progress">
        <div
          ref="barEl"
          class="pv-bar"
          :class="{ dragging }"
          @pointerdown="onBarDown"
          @pointermove="onBarMove"
          @pointerup="onBarUp"
          @pointercancel="onBarUp"
        >
          <div class="pv-bar-track">
            <div class="pv-bar-fill" :style="{ width: displayPercent + '%' }">
              <span class="pv-bar-stripe"></span>
            </div>
            <div class="pv-bar-thumb" :style="{ left: displayPercent + '%' }"></div>
          </div>
        </div>
        <div class="pv-times t-num">
          <span>{{ formatTime(displayPosition) }}</span>
          <span class="pv-time-mid">
            <span v-if="player.rate !== 1" class="pv-rate-flag">{{ player.rate }}x</span>
            <span v-else>{{ '标准音质' }}</span>
          </span>
          <span>-{{ formatTime(Math.max(0, duration - displayPosition)) }}</span>
        </div>
      </section>

      <!-- 主控制 -->
      <section class="pv-controls">
        <button class="pv-ctl" :aria-label="modeLabel" :title="modeLabel" @click="cycleMode">
          <span class="pv-mode-ico" :key="player.mode"><Icon :name="modeIcon" :size="22" /></span>
          <span class="pv-ctl-label">{{ modeShort }}</span>
        </button>
        <button class="pv-ctl big" aria-label="上一首" @click="prevTrack">
          <Icon name="prev" :size="30" />
        </button>
        <button class="pv-play" :class="{ playing: isPlaying, loading: player.loading }" :aria-label="isPlaying ? '暂停' : '播放'" @click="togglePlay">
          <span v-if="player.loading" class="pv-play-spin"></span>
          <Icon v-else :name="isPlaying ? 'pause' : 'play'" :size="32" />
        </button>
        <button class="pv-ctl big" aria-label="下一首" @click="nextTrack">
          <Icon name="next" :size="30" />
        </button>
        <button class="pv-ctl" aria-label="播放队列" @click="openQueue">
          <span class="pv-queue-wrap">
            <Icon name="queue" :size="22" />
            <span v-if="player.queue.length" class="pv-queue-count t-num">{{ player.queue.length }}</span>
          </span>
          <span class="pv-ctl-label">队列</span>
        </button>
      </section>

      <!-- 次级操作 -->
      <section class="pv-extras">
        <button class="pv-extra" :class="{ liked }" @click="toggleFavorite(track)">
          <Icon :name="liked ? 'heartFill' : 'heart'" :size="20" />
          <span>{{ liked ? '已喜欢' : '喜欢' }}</span>
        </button>
        <button class="pv-extra" :class="{ busy: downloadingIds[track.id] }" @click="downloadTrack(track)">
          <Icon :name="downloadingIds[track.id] ? 'loading' : isDownloaded ? 'downloadDone' : 'download'" :size="20" :class="{ spin: downloadingIds[track.id] }" />
          <span>{{ isDownloaded ? '已下载' : downloadingIds[track.id] ? '下载中' : '下载' }}</span>
        </button>
        <button class="pv-extra" @click="openComments">
          <Icon name="comment" :size="20" />
          <span>评论</span>
        </button>
        <button class="pv-extra" :class="{ on: player.rate !== 1 }" @click="showRate = true">
          <Icon name="speed" :size="20" />
          <span>{{ player.rate === 1 ? '倍速' : `${player.rate}x` }}</span>
        </button>
        <button class="pv-extra" @click="showVolume = !showVolume">
          <Icon :name="player.muted || player.volume === 0 ? 'mute' : player.volume < 0.5 ? 'volume1' : 'volume'" :size="20" />
          <span>音量</span>
        </button>
        <button class="pv-extra" :class="{ on: sleepMinutes > 0 }" @click="showSleep = true">
          <Icon name="clock" :size="20" />
          <span class="t-num">{{ sleepMinutes > 0 ? formatSleepRemain(sleepRemain) : '定时' }}</span>
        </button>
      </section>

      <!-- 音量条 -->
      <Transition name="pop">
        <section v-if="showVolume" class="pv-volume">
          <button class="pv-vol-ico" :aria-label="player.muted ? '取消静音' : '静音'" @click="toggleMute">
            <Icon :name="player.muted ? 'mute' : 'volume'" :size="19" />
          </button>
          <div
            ref="volEl"
            class="pv-vol-bar"
            @pointerdown="onVolDown"
            @pointermove="onVolMove"
            @pointerup="onVolUp"
            @pointercancel="onVolUp"
          >
            <div class="pv-vol-fill" :style="{ width: (player.muted ? 0 : Math.round(player.volume * 100)) + '%' }"></div>
            <div class="pv-vol-thumb" :style="{ left: (player.muted ? 0 : Math.round(player.volume * 100)) + '%' }"></div>
          </div>
          <span class="pv-vol-num t-num">{{ player.muted ? 0 : Math.round(player.volume * 100) }}</span>
        </section>
      </Transition>

      <div class="pv-foot">
        <span class="pv-share" @click="copyShare">
          <Icon name="link" :size="13" /> 复制分享文案
        </span>
        <span v-if="player.error" class="pv-error" @click="retryPlay">
          <Icon name="warning" :size="13" /> {{ player.error }}
        </span>
      </div>
    </template>

    <!-- 播放队列抽屉 -->
    <Sheet v-model="showQueue" :title="`播放队列`" :subtitle="`${player.queue.length} 首 · 正在播放第 ${player.index + 1} 首`" bare>
      <template #header>
        <button class="pill-btn sm ghost" :disabled="!player.queue.length" @click="clearQueue">
          <Icon name="trash" :size="14" /> 清空
        </button>
      </template>
      <div v-if="player.queue.length" class="queue-list">
        <div
          v-for="(item, index) in player.queue"
          :key="item.id + '-' + index"
          class="queue-row"
          :class="{ active: index === player.index }"
          @click="playAt(index)"
        >
          <span class="queue-index t-num">
            <span v-if="index === player.index" class="eq" :class="{ paused: !isPlaying }"><i></i><i></i><i></i></span>
            <template v-else>{{ index + 1 }}</template>
          </span>
          <Cover :src="item.cover" :size="42" :radius="12" :shadow="index === player.index" />
          <div class="queue-main">
            <span class="queue-name ellipsis">{{ item.name }}</span>
            <span class="queue-artist ellipsis">{{ item.artist }}</span>
          </div>
          <span class="queue-dur t-num">{{ formatTime(item.duration) }}</span>
          <button class="queue-del" aria-label="移出队列" @click.stop="removeFromQueue(index)">
            <Icon name="close" :size="16" />
          </button>
        </div>
      </div>
      <div v-else class="empty">
        <div class="empty-orb"><Icon name="queue" :size="32" /></div>
        <p class="empty-title">队列是空的</p>
        <p class="t-muted">播放任意歌曲后，队列会出现在这里</p>
      </div>
    </Sheet>

    <!-- 评论抽屉 -->
    <Sheet v-model="showSleep" title="定时关闭" :subtitle="sleepMinutes > 0 ? `剩余 ${formatSleepRemain(sleepRemain)} 后自动暂停播放` : '睡前听歌，到点自动暂停，不打扰好梦'">
      <div class="sleep-grid">
        <button
          v-for="opt in sleepOptions"
          :key="opt.minutes"
          class="sleep-item"
          :class="{ active: sleepMinutes === opt.minutes }"
          @click="pickSleep(opt.minutes)"
        >
          <span class="sleep-ico"><Icon :name="opt.icon" :size="20" /></span>
          <span class="sleep-main">
            <b>{{ opt.label }}</b>
            <small>{{ opt.desc }}</small>
          </span>
          <Icon v-if="sleepMinutes === opt.minutes" name="check" :size="18" class="sleep-check" />
        </button>
      </div>
    </Sheet>

    <Sheet v-model="showComments" :title="`评论 · ${track?.name ?? ''}`" :subtitle="`共 ${comments.length} 条热门评论`">
      <div v-if="commentsLoading && !comments.length" class="comment-loading">
        <div v-for="i in 4" :key="i" class="skeleton" style="height: 72px; border-radius: 18px"></div>
      </div>
      <div v-else-if="comments.length" class="comment-list">
        <article v-for="item in comments" :key="item.id" class="comment-item">
          <Cover :src="item.avatar" :size="38" round class="comment-avatar" />
          <div class="comment-main">
            <div class="comment-head">
              <span class="comment-user ellipsis">{{ item.user }}</span>
              <span v-if="item.hot" class="chip hot">热评</span>
              <span class="comment-time">{{ relativeTime(item.time) }}</span>
            </div>
            <p class="comment-text">{{ item.content }}</p>
            <div class="comment-foot">
              <span class="comment-like"><Icon name="thumbUp" :size="14" /> {{ formatCount(item.liked) }}</span>
              <span v-if="item.replied" class="comment-reply"><Icon name="message" :size="13" /> {{ item.replied }} 条回复</span>
            </div>
          </div>
        </article>
        <button v-if="comments.length < 60" class="pill-btn ghost sm comment-more" :disabled="commentsLoading" @click="loadMoreComments">
          <Icon name="refresh" :size="15" /> {{ commentsLoading ? '加载中…' : '加载更多评论' }}
        </button>
      </div>
      <div v-else class="empty">
        <div class="empty-orb"><Icon name="comment" :size="32" /></div>
        <p class="empty-title">还没有评论</p>
        <p class="t-muted">可能是新歌，或者接口暂时不可用</p>
      </div>
    </Sheet>

    <!-- 倍速抽屉 -->
    <Sheet v-model="showRate" title="播放倍速" subtitle="慢速适合抠歌词，快速适合听前奏">
      <div class="rate-grid">
        <button
          v-for="rate in rateOptions"
          :key="rate.value"
          class="rate-item"
          :class="{ active: player.rate === rate.value }"
          @click="pickRate(rate.value)"
        >
          <span class="rate-value t-num">{{ rate.label }}</span>
          <span class="rate-desc">{{ rate.desc }}</span>
        </button>
      </div>
    </Sheet>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { hostBridge } from '../shared/host';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import Sheet from '../shared/Sheet.vue';
import { formatCount, formatTime, relativeTime, sized } from '../shared/format';
import { findActiveLine } from '../../shared/lyrics';
import type { CommentItem, Track } from '../shared/types';
import { useSmoothPosition } from '../shared/useSmoothPosition';
import {
  back,
  clearQueue,
  command,
  currentTrack,
  cycleMode,
  downloadTrack,
  downloadingIds,
  downloads,
  emitTrackMenu,
  favoriteIds,
  go,
  invoke,
  isPlaying,
  lyricLines,
  lyricLoading,
  nextTrack,
  player,
  prefs,
  prevTrack,
  removeFromQueue,
  seekTo,
  setRate,
  setSleepTimer,
  sleepMinutes,
  sleepRemain,
  formatSleepRemain,
  toast,
  toggleFavorite,
  toggleMute,
  togglePlay
} from '../shared/store';

/**
 * 播放页（PlayerView）。
 *
 * 整页配色跟随封面主色：模糊封面 + 三层极光光晕 + 动态唱片。
 * 进度条与逐字歌词预览使用 60fps 平滑时间；队列、评论、倍速都在底部抽屉里完成。
 */
const track = currentTrack;
const { position: smoothPosition, seeking } = useSmoothPosition();

/** 音质 / 音效的中文名，与设置页保持同一套文案。 */
const QUALITY_LABELS: Record<string, string> = { standard: '标准音质', higher: '较高音质', exhigh: '极高音质' };
const EQ_LABELS: Record<string, string> = { flat: '原声', rock: '摇滚', pop: '流行', jazz: '爵士', classical: '古典', vocal: '人声', custom: '自定义' };
const qualityLabel = computed(() => QUALITY_LABELS[prefs.value.quality] ?? '标准音质');
const eqLabel = computed(() => EQ_LABELS[prefs.value.eqPreset] ?? '自定义');

const showQueue = ref(false);
const showComments = ref(false);
const showRate = ref(false);
const showVolume = ref(false);
const showSleep = ref(false);

/** 睡眠定时选项：0 为关闭定时。 */
const sleepOptions = [
  { minutes: 0, label: '关闭定时', desc: '不自动暂停', icon: 'moon' },
  { minutes: 15, label: '15 分钟', desc: '小憩一会儿刚刚好', icon: 'coffee' },
  { minutes: 30, label: '30 分钟', desc: '一张 EP 的时间', icon: 'clock' },
  { minutes: 45, label: '45 分钟', desc: '半张专辑的陪伴', icon: 'disc' },
  { minutes: 60, label: '60 分钟', desc: '一整晚的入睡歌单', icon: 'moonStar' }
];

function pickSleep(minutes: number): void {
  setSleepTimer(minutes);
  showSleep.value = false;
}

const comments = ref<CommentItem[]>([]);
const commentsLoading = ref(false);

const rateOptions = [
  { value: 0.5, label: '0.5x', desc: '慢速细听' },
  { value: 0.75, label: '0.75x', desc: '慢放' },
  { value: 1, label: '1.0x', desc: '原速' },
  { value: 1.25, label: '1.25x', desc: '稍快' },
  { value: 1.5, label: '1.5x', desc: '轻快' },
  { value: 2, label: '2.0x', desc: '二倍速' }
];

const liked = computed(() => (track.value ? favoriteIds.value.has(track.value.id) : false));
const isDownloaded = computed(() => Boolean(track.value && downloads.value.some((item) => item.id === track.value?.id && item.status === 'done')));
const duration = computed(() => {
  const p = player.value;
  if (p.duration && p.duration > 0) return p.duration;
  return track.value?.duration || 0;
});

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
const sourceLabel = computed(() => {
  const p = player.value;
  if (p.loading) return '正在加载音频…';
  if (p.error) return '播放遇到问题';
  return `${modeLabel.value} · ${isPlaying.value ? '正在播放' : '已暂停'}`;
});

const previewLines = computed(() => {
  const lines = lyricLines.value.filter((line) => line.text && line.text.trim());
  if (!lines.length) return [];
  const index = findActiveLine(lyricLines.value, smoothPosition.value, 0);
  const current = lyricLines.value[index];
  const currentText = current && current.text ? current.text : lines[0].text;
  // 下一行：从当前行往后找第一条有文字的
  let nextText = '';
  for (let i = index + 1; i < lyricLines.value.length; i += 1) {
    if (lyricLines.value[i].text && lyricLines.value[i].text.trim()) {
      nextText = lyricLines.value[i].text;
      break;
    }
  }
  return [currentText, nextText];
});
const activeLineKey = computed(() => {
  const index = findActiveLine(lyricLines.value, smoothPosition.value, 0);
  return `line-${index}-${previewLines.value[0]}`;
});

// ---------- 进度条拖拽 ----------
const barEl = ref<HTMLElement | null>(null);
const dragging = ref(false);
const dragRatio = ref(0);

const displayPercent = computed(() => {
  if (dragging.value) return Math.round(dragRatio.value * 1000) / 10;
  if (!duration.value) return 0;
  return Math.min(100, Math.max(0, (smoothPosition.value / duration.value) * 100));
});
const displayPosition = computed(() => (dragging.value ? dragRatio.value * duration.value : smoothPosition.value));

function ratioFrom(event: PointerEvent, el: HTMLElement | null): number {
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return 0;
  return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
}

function onBarDown(event: PointerEvent): void {
  if (!duration.value) return;
  dragging.value = true;
  seeking.value = true;
  dragRatio.value = ratioFrom(event, barEl.value);
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
}
function onBarMove(event: PointerEvent): void {
  if (!dragging.value) return;
  dragRatio.value = ratioFrom(event, barEl.value);
}
function onBarUp(event: PointerEvent): void {
  if (!dragging.value) return;
  dragging.value = false;
  const ratio = ratioFrom(event, barEl.value);
  seeking.value = false;
  if (duration.value) seekTo(ratio * duration.value);
  dragRatio.value = ratio;
}

// ---------- 音量条拖拽 ----------
const volEl = ref<HTMLElement | null>(null);
let volDragging = false;
function onVolDown(event: PointerEvent): void {
  volDragging = true;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  setVolumeFrom(event);
}
function onVolMove(event: PointerEvent): void {
  if (volDragging) setVolumeFrom(event);
}
function onVolUp(event: PointerEvent): void {
  if (!volDragging) return;
  volDragging = false;
  setVolumeFrom(event);
}
function setVolumeFrom(event: PointerEvent): void {
  const ratio = ratioFrom(event, volEl.value);
  // 音量滑动按 5% 取整，避免频繁下发指令。
  const volume = Math.round(ratio * 20) / 20;
  if (player.value.muted && volume > 0) void command({ action: 'mute', muted: false });
  void command({ action: 'volume', volume });
}

// ---------- 队列 ----------
function openQueue(): void {
  showQueue.value = true;
}
function playAt(index: number): void {
  void command({ action: 'playAt', index });
}
function removeItem(index: number): void {
  removeFromQueue(index);
}

// ---------- 评论 ----------
async function loadComments(reset = true): Promise<void> {
  const id = track.value?.id;
  if (!id || commentsLoading.value) return;
  commentsLoading.value = true;
  try {
    const offset = reset ? 0 : comments.value.length;
    const result = await invoke<{ comments: CommentItem[] }>('song.comments', { id, offset, limit: 30 });
    const list = Array.isArray(result?.comments) ? result.comments : [];
    comments.value = reset ? list : [...comments.value, ...list];
    if (!reset && !list.length) toast('没有更多评论了', 'comment');
  } catch (error) {
    if (reset) comments.value = [];
    toast(error instanceof Error ? error.message : '评论加载失败', 'warning', 'error');
  } finally {
    commentsLoading.value = false;
  }
}
function openComments(): void {
  showComments.value = true;
  if (!comments.value.length || commentsTrackId !== track.value?.id) {
    commentsTrackId = track.value?.id ?? 0;
    comments.value = [];
    void loadComments(true);
  }
}
let commentsTrackId = 0;
function loadMoreComments(): void {
  void loadComments(false);
}

async function copyShare(): Promise<void> {
  const t = track.value;
  if (!t) return;
  const text = `我正在听《${t.name}》- ${t.artist}，来自云音乐 · 极光`;
  try {
    const bridge = hostBridge();
    if (bridge?.share?.text) await bridge.share.text(text, { title: '分享这首歌' });
    else if (bridge?.clipboard?.write) await bridge.clipboard.write(text);
    toast('分享文案已复制', 'link', 'success');
  } catch {
    toast('复制失败，请重试', 'warning', 'error');
  }
}

function retryPlay(): void {
  if (!track.value) return;
  void command({ action: 'play' });
}

function pickRate(value: number): void {
  setRate(value);
  showRate.value = false;
  toast(`播放倍速：${value}x`, 'speed');
}

// 切歌后清空评论缓存并重新拉取（如果评论抽屉正开着）。
watch(
  () => track.value?.id,
  (id, old) => {
    if (id && old && id !== old) {
      comments.value = [];
      commentsTrackId = 0;
      if (showComments.value) {
        commentsTrackId = id;
        void loadComments(true);
      }
    }
  }
);
watch(
  () => track.value?.id,
  () => {
    if (!track.value) showQueue.value = false;
  }
);

void removeItem;
void showVolume;
</script>

<style scoped>
.pv {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 100%;
  padding: calc(8px + var(--safe-top)) 20px calc(16px + var(--safe-bottom));
  overflow-y: auto;
  overflow-x: hidden;
  color: #fff;
  isolation: isolate;
  scrollbar-width: none;
}

/* ---------- 背景 ---------- */
.pv-bg {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  background: #0a0c18;
}
.pv-bg-img {
  position: absolute;
  inset: -16%;
  width: 132%;
  height: 132%;
  object-fit: cover;
  filter: blur(44px) saturate(1.7) brightness(0.58);
  transform: scale(1.3);
  opacity: 0.9;
  transition: filter 0.8s ease;
  animation: zoomOutIn 1.2s var(--ease-out) both;
}
.pv.paused .pv-bg-img {
  filter: blur(48px) saturate(1.2) brightness(0.46);
}
.pv-bg-veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(6, 8, 18, 0.62) 0%, rgba(6, 8, 18, 0.38) 36%, rgba(6, 8, 18, 0.86) 100%),
    linear-gradient(140deg, color-mix(in srgb, var(--p-primary) 34%, transparent), transparent 56%),
    linear-gradient(320deg, color-mix(in srgb, var(--p-secondary) 28%, transparent), transparent 56%);
}
.pv-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(10px);
  opacity: 0.55;
  pointer-events: none;
}
.pv-orb-1 {
  width: 220px;
  height: 220px;
  top: -60px;
  left: -70px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-primary) 78%, transparent), transparent 66%);
  animation: floatSlow 13s ease-in-out infinite;
}
.pv-orb-2 {
  width: 240px;
  height: 240px;
  top: 26%;
  right: -110px;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-accent) 62%, transparent), transparent 66%);
  animation: floatSlow 16s ease-in-out infinite reverse;
}
.pv-orb-3 {
  width: 280px;
  height: 280px;
  bottom: -110px;
  left: 10%;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-secondary) 56%, transparent), transparent 68%);
  animation: floatSlow 19s ease-in-out infinite;
}
.pv-grain {
  position: absolute;
  inset: 0;
  opacity: 0.06;
  background-image: radial-gradient(rgba(255, 255, 255, 0.9) 0.6px, transparent 0.6px);
  background-size: 5px 5px;
  mix-blend-mode: overlay;
}

/* ---------- 顶栏 ---------- */
.pv-top {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
}
.pv-top-btn {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 50%;
  color: #fff;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(12px);
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.pv-top-btn:active {
  transform: scale(0.86);
  background: rgba(255, 255, 255, 0.24);
}
.pv-top-title {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.pv-top-kicker {
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.08em;
}
.pv-top-source {
  max-width: 100%;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.62);
}

/* ---------- 空状态 ---------- */
.pv-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
}
.pv-empty .empty-title {
  color: #fff;
}
.pv-empty .t-muted {
  color: rgba(255, 255, 255, 0.6);
}
.pv-empty-orb {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  color: #fff;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.18);
  margin-bottom: 8px;
  animation: floatSoft 4s ease-in-out infinite;
}
.pv-empty-orb .eq {
  height: 30px;
  gap: 4px;
}
.pv-empty-orb .eq i {
  width: 5px;
}

/* ---------- 唱片：半透明水晶唱片 + 唱臂（仿 QQ 音乐参考图） ---------- */
.pv-disc-stage {
  position: relative;
  flex: 1;
  min-height: 260px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 0 4px;
}
.pv-halo {
  position: absolute;
  width: min(86vw, 336px);
  height: min(86vw, 336px);
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 0 60px color-mix(in srgb, var(--p-primary) 18%, transparent),
    0 0 50px color-mix(in srgb, var(--p-primary) 16%, transparent);
  pointer-events: none;
}
.pv-halo-2 {
  width: min(94vw, 368px);
  height: min(94vw, 368px);
  border-style: dashed;
  border-color: rgba(255, 255, 255, 0.07);
  box-shadow: none;
}
.pv-turntable {
  position: relative;
  width: min(72vw, 296px);
  height: min(72vw, 296px);
  z-index: 1;
}
.pv-disc {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 0;
  background:
    radial-gradient(circle at 50% 44%, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.16) 26%, transparent 46%),
    radial-gradient(
      circle at 50% 52%,
      color-mix(in srgb, var(--p-glow, #a5b0ff) 82%, #fff) 0%,
      color-mix(in srgb, var(--p-primary) 58%, #fff) 24%,
      color-mix(in srgb, var(--p-primary) 42%, transparent) 54%,
      color-mix(in srgb, var(--p-accent) 28%, transparent) 80%,
      color-mix(in srgb, var(--p-accent) 8%, transparent) 100%
    );
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.34), 0 0 0 12px rgba(255, 255, 255, 0.055),
    0 0 0 30px rgba(255, 255, 255, 0.028), 0 30px 64px rgba(0, 0, 0, 0.42),
    0 0 86px color-mix(in srgb, var(--p-primary) 46%, transparent),
    inset 0 2px 12px rgba(255, 255, 255, 0.5),
    inset 0 -20px 44px color-mix(in srgb, var(--p-accent) 24%, transparent);
  animation: vinylSpin 26s linear infinite;
  animation-play-state: paused;
  transition: transform var(--dur-3) var(--ease-spring), box-shadow var(--dur-3) ease;
  isolation: isolate;
}
.pv-disc.spin {
  animation-play-state: running;
}
.pv-disc:active {
  transform: scale(0.96);
}
.pv-disc-grooves {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: repeating-radial-gradient(
    circle at 50% 50%,
    transparent 0 6px,
    rgba(255, 255, 255, 0.13) 6px 6.8px,
    transparent 6.8px 13px
  );
  opacity: 0.62;
  pointer-events: none;
}
.pv-disc-rim {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.38), inset 0 0 34px rgba(255, 255, 255, 0.28);
  pointer-events: none;
}
.pv-disc-sheen {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(
    from 12deg,
    transparent 0 8%,
    rgba(255, 255, 255, 0.3) 14%,
    transparent 22% 48%,
    rgba(255, 255, 255, 0.18) 56%,
    transparent 64% 100%
  );
  mix-blend-mode: screen;
  pointer-events: none;
}
.pv-disc-label {
  position: absolute;
  inset: 22%;
  border-radius: 50%;
  overflow: hidden;
  background: rgba(10, 12, 26, 0.35);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.62), 0 0 0 7px rgba(255, 255, 255, 0.18),
    0 12px 28px rgba(0, 0, 0, 0.34);
}
.pv-disc-label :deep(.cover) {
  width: 100% !important;
  height: 100% !important;
}
/* 唱臂：右上转轴 + 斜向下的金属臂 + 唱头 */
.pv-tonearm {
  position: absolute;
  top: -16px;
  right: -14px;
  width: 124px;
  height: 248px;
  pointer-events: none;
  z-index: 2;
}
.pv-arm-pivot {
  position: absolute;
  top: 0;
  left: 50px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: radial-gradient(
    circle at 34% 30%,
    #ffffff,
    color-mix(in srgb, var(--p-glow, #a5b0ff) 55%, #fff) 58%,
    color-mix(in srgb, var(--p-primary) 42%, #fff)
  );
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.36), inset 0 0 0 6px rgba(255, 255, 255, 0.62),
    inset 0 0 0 7px rgba(0, 0, 0, 0.07);
}
.pv-arm-swing {
  position: absolute;
  top: 24px;
  left: 65px;
  width: 6px;
  height: 206px;
  transform-origin: 50% 6px;
  transform: rotate(21deg);
}
.pv-arm-rod {
  position: absolute;
  top: 0;
  left: 50%;
  width: 4px;
  height: calc(100% - 8px);
  margin-left: -2px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.42), #ffffff 50%, rgba(255, 255, 255, 0.38));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
}
.pv-arm-head {
  position: absolute;
  bottom: -4px;
  left: 50%;
  width: 28px;
  height: 19px;
  margin-left: -14px;
  border-radius: 7px;
  background: linear-gradient(155deg, #ffffff, color-mix(in srgb, var(--p-glow, #a5b0ff) 38%, #fff));
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.32), inset 0 -2px 3px rgba(0, 0, 0, 0.14),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  transform: rotate(-8deg);
}
.pv-arm-head::after {
  content: '';
  position: absolute;
  left: 2px;
  bottom: -2px;
  width: 4px;
  height: 6px;
  border-radius: 2px;
  background: linear-gradient(180deg, #dfe4f2, #8e96ac);
}
.pv-disc-hint {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 16px;
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.78);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(10px);
  animation: bob 3.2s ease-in-out infinite;
}

/* ---------- 信息 ---------- */
.pv-info {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 2px 2px 0;
}
.pv-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.pv-title {
  margin: 0;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.02em;
  line-height: 1.22;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.36);
  min-width: 0;
}
.pv-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.72);
  min-width: 0;
}
.pv-artist {
  max-width: 42%;
  font-weight: 700;
  color: #fff;
}
.pv-dot {
  opacity: 0.6;
}
.pv-album {
  flex: 1;
  min-width: 0;
}
.pv-album-go {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.86);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.pv-album-go:active {
  transform: scale(0.82);
}
.pv-album-go.liked {
  color: #ff6b81;
  animation: heartbeat 0.6s var(--ease-bounce);
}

/* ---------- 音质 / 音效 / 倍速标签 ---------- */
.pv-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.pv-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.82);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
  white-space: nowrap;
}
.pv-tag-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--p-glow, #a5b0ff);
  box-shadow: 0 0 6px var(--p-primary, #6d7cff);
}
.pv-tag.tappable {
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.pv-tag.tappable:active {
  transform: scale(0.94);
}
.pv-tag.on {
  color: #fff;
  background: color-mix(in srgb, var(--p-primary) 46%, rgba(255, 255, 255, 0.1));
  border-color: rgba(255, 255, 255, 0.22);
}
.pv-tag.gold {
  color: #ffe6a8;
  background: rgba(231, 180, 76, 0.18);
  border-color: rgba(255, 214, 130, 0.32);
}
.pv-tag.gold .pv-tag-dot {
  background: #ffd782;
  box-shadow: 0 0 6px rgba(255, 214, 130, 0.8);
}

/* ---------- 歌词预览 ---------- */
.pv-lyric {
  position: relative;
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-height: 78px;
  margin-top: 12px;
  padding: 12px 40px 12px 16px;
  border-radius: 22px;
  text-align: left;
  color: #fff;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.13);
  backdrop-filter: blur(18px) saturate(1.3);
  overflow: hidden;
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.pv-lyric:active {
  transform: scale(0.985);
  background: rgba(255, 255, 255, 0.14);
}
.pv-lyric-line {
  display: block;
  max-width: 100%;
  font-size: 17px;
  font-weight: 800;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: linear-gradient(100deg, #fff 0%, #fff 46%, color-mix(in srgb, var(--p-glow) 82%, #fff) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.pv-lyric-next {
  max-width: 100%;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.6);
  min-height: 18px;
}
.pv-lyric-empty {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.68);
}
.pv-lyric-arrow {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: rgba(255, 255, 255, 0.5);
}
.line-enter-active,
.line-leave-active {
  transition: opacity 0.26s ease, transform 0.32s var(--ease-out);
}
.line-enter-from {
  opacity: 0;
  transform: translateY(12px);
}
.line-leave-to {
  opacity: 0;
  transform: translateY(-12px);
}

/* ---------- 进度条 ---------- */
.pv-progress {
  flex: none;
  margin-top: 14px;
}
.pv-bar {
  padding: 14px 0;
  margin: -14px 0;
  cursor: pointer;
  touch-action: none;
}
.pv-bar-track {
  position: relative;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  transition: height var(--dur-2) var(--ease-spring);
}
.pv-bar.dragging .pv-bar-track {
  height: 7px;
}
.pv-bar-fill {
  position: relative;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, color-mix(in srgb, var(--p-glow) 80%, #fff), #fff);
  box-shadow: 0 0 12px color-mix(in srgb, var(--p-primary) 70%, transparent);
  overflow: hidden;
  transition: width 0.18s linear;
}
.pv-bar.dragging .pv-bar-fill {
  transition: none;
}
.pv-bar-stripe {
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, transparent 0 40%, rgba(255, 255, 255, 0.5) 48%, transparent 56% 100%);
  background-size: 40px 100%;
  animation: progressStripe 0.9s linear infinite;
  opacity: 0.7;
}
.pv-bar-thumb {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  margin-left: -7px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--p-primary) 36%, transparent), 0 2px 8px rgba(0, 0, 0, 0.4);
  transform: translateY(-50%) scale(0.72);
  transition: transform var(--dur-2) var(--ease-spring), left 0.18s linear;
}
.pv-bar.dragging .pv-bar-thumb {
  transform: translateY(-50%) scale(1.25);
  transition: transform var(--dur-2) var(--ease-spring);
}
.pv-times {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.72);
}
.pv-time-mid {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: rgba(255, 255, 255, 0.52);
}
.pv-rate-flag {
  padding: 1px 7px;
  border-radius: 999px;
  color: #101223;
  background: var(--p-glow);
  font-weight: 800;
  letter-spacing: 0;
}

/* ---------- 主控制 ---------- */
.pv-controls {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding: 0 2px;
}
.pv-ctl {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: 56px;
  height: 62px;
  flex: none;
  color: rgba(255, 255, 255, 0.9);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.pv-ctl:active {
  transform: scale(0.86);
  color: var(--p-glow);
}
.pv-ctl.big {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.13);
  backdrop-filter: blur(10px);
}
.pv-ctl-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.62);
}
.pv-mode-ico {
  display: grid;
  place-items: center;
  animation: popIn 0.32s var(--ease-spring) both;
}
.pv-play {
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
  box-shadow: 0 12px 34px color-mix(in srgb, var(--p-primary) 56%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.4);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
  animation: gradientFlow 6s ease infinite;
}
.pv-play .ico {
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.24));
}
.pv-play:active {
  transform: scale(0.9);
  box-shadow: 0 6px 18px color-mix(in srgb, var(--p-primary) 50%, transparent);
}
.pv-play.playing::after {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, var(--p-glow) 70%, transparent);
  animation: breathe 2.2s ease-out infinite;
  pointer-events: none;
}
.pv-play-spin {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  animation: spinSlow 0.8s linear infinite;
}
.pv-queue-wrap {
  position: relative;
  display: grid;
  place-items: center;
}
.pv-queue-count {
  position: absolute;
  top: -6px;
  right: -12px;
  min-width: 18px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 800;
  line-height: 16px;
  text-align: center;
  color: #101223;
  background: var(--p-glow);
}

/* ---------- 次级操作 ---------- */
.pv-extras {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  margin-top: 12px;
  padding: 8px 6px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(16px);
}
.pv-extra {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  flex: 1;
  min-width: 0;
  padding: 4px 0;
  font-size: 10.5px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.78);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.pv-extra:active {
  transform: scale(0.86);
  color: #fff;
}
.pv-extra.liked {
  color: #ff6b81;
}
.pv-extra.liked .ico {
  animation: heartbeat 0.6s var(--ease-bounce);
}
.pv-extra.on {
  color: var(--p-glow);
}
.pv-extra.busy {
  color: var(--p-glow);
}
.pv-extra .ico.spin {
  animation: spinSlow 0.9s linear infinite;
}

/* ---------- 音量 ---------- */
.pv-volume {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.pv-vol-ico {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  color: #fff;
  border-radius: 50%;
  transition: transform var(--dur-2) var(--ease-spring);
}
.pv-vol-ico:active {
  transform: scale(0.84);
}
.pv-vol-bar {
  position: relative;
  flex: 1;
  height: 18px;
  display: flex;
  align-items: center;
  touch-action: none;
  cursor: pointer;
}
.pv-vol-bar::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
}
.pv-vol-fill {
  position: relative;
  height: 5px;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--p-glow), #fff);
  transition: width 0.12s linear;
}
.pv-vol-thumb {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-primary) 36%, transparent);
  transform: translateY(-50%);
}
.pv-vol-num {
  width: 26px;
  flex: none;
  text-align: right;
  font-size: 11px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.7);
}

.pv-foot {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: auto;
  padding-top: 10px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.5);
}
.pv-share {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 999px;
  transition: color var(--dur-2) ease, background var(--dur-2) ease;
}
.pv-share:active {
  color: #fff;
  background: rgba(255, 255, 255, 0.12);
}
.pv-error {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #ffb4a8;
  cursor: pointer;
}

/* ---------- 队列 ---------- */
.queue-list {
  display: flex;
  flex-direction: column;
  padding: 0 10px 12px;
}
.queue-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 8px;
  border-radius: 16px;
  cursor: pointer;
  transition: background var(--dur-2) ease;
}
.queue-row:active {
  background: var(--surface-3);
}
.queue-row.active {
  background: color-mix(in srgb, var(--p-primary) 10%, transparent);
}
.queue-index {
  width: 22px;
  flex: none;
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted-2);
}
.queue-row.active .queue-index {
  color: var(--p-primary);
}
.queue-index .eq {
  height: 12px;
  color: var(--p-primary);
}
.queue-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.queue-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.queue-row.active .queue-name {
  color: var(--p-primary);
}
.queue-artist {
  font-size: 11.5px;
  color: var(--muted);
}
.queue-dur {
  flex: none;
  font-size: 11.5px;
  color: var(--muted-2);
}
.queue-del {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 50%;
  color: var(--muted-2);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease;
}
.queue-del:active {
  transform: scale(0.82);
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 10%, transparent);
}

/* ---------- 评论 ---------- */
.comment-loading,
.comment-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.comment-item {
  display: flex;
  gap: 10px;
  animation: riseIn 0.4s var(--ease-out) both;
}
.comment-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.comment-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.comment-user {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  max-width: 46%;
}
.comment-head .chip {
  height: 18px;
  padding: 0 6px;
  font-size: 9.5px;
}
.comment-time {
  margin-left: auto;
  flex: none;
  font-size: 11px;
  color: var(--muted-2);
}
.comment-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink);
  word-break: break-word;
}
.comment-foot {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 11.5px;
  color: var(--muted);
}
.comment-like,
.comment-reply {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.comment-more {
  align-self: center;
  margin-top: 4px;
}

/* ---------- 倍速 ---------- */
.rate-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.rate-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 14px 6px;
  border-radius: 20px;
  background: var(--surface-3);
  border: 1.5px solid transparent;
  transition: transform var(--dur-2) var(--ease-spring), border-color var(--dur-2) ease, background var(--dur-2) ease;
}
.rate-item:active {
  transform: scale(0.93);
}
.rate-item.active {
  border-color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.rate-value {
  font-size: 19px;
  font-weight: 900;
  color: var(--ink);
}
.rate-item.active .rate-value {
  color: var(--p-primary);
}
.rate-desc {
  font-size: 11px;
  color: var(--muted);
}

.pv-extra.on {
  color: var(--p-glow);
}
.sleep-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 6px;
}
.sleep-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 18px;
  text-align: left;
  background: var(--surface-2);
  border: 1.5px solid transparent;
  transition: transform var(--dur-2) var(--ease-spring), border-color var(--dur-2) ease,
    background var(--dur-2) ease;
}
.sleep-item:active {
  transform: scale(0.975);
}
.sleep-item.active {
  border-color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 10%, var(--surface-2));
}
.sleep-ico {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 14px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 13%, transparent);
}
.sleep-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sleep-main b {
  font-size: 14.5px;
  font-weight: 800;
  color: var(--ink);
}
.sleep-main small {
  font-size: 11.5px;
  color: var(--muted);
}
.sleep-check {
  color: var(--p-primary);
  animation: popIn 0.36s var(--ease-spring) both;
}
</style>
