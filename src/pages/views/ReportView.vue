<template>
  <div class="page report-page no-tab">
    <header class="page-head">
      <button class="icon-btn filled" aria-label="返回" @click="back">
        <Icon name="back" :size="21" />
      </button>
      <div class="page-head-main">
        <div class="page-kicker"><Icon name="stats" :size="14" /> AURORA WRAP</div>
        <h1 class="page-title">听歌报告</h1>
      </div>
      <span class="chip"><Icon name="calendar" :size="12" /> {{ todayLabel }}</span>
    </header>

    <!-- 本周总结主卡 -->
    <section class="rp-hero">
      <span class="rp-blob b1"></span>
      <span class="rp-blob b2"></span>
      <span class="rp-blob b3"></span>
      <span class="rp-shine"></span>
      <span class="rp-noise"></span>

      <div class="rp-hero-top">
        <div class="rp-hero-copy">
          <span class="rp-hero-kicker"><Icon name="sparkles" :size="13" /> 本周聆听</span>
          <div class="rp-hero-time">
            <template v-if="weekHours > 0"><b class="t-num">{{ weekHours }}</b><small>小时</small></template>
            <b class="t-num">{{ weekMins }}</b><small>分钟</small>
          </div>
          <div class="rp-delta" :class="{ up: (deltaPct ?? 0) >= 0, flat: deltaPct === null }">
            <Icon :name="(deltaPct ?? 0) >= 0 ? 'trendUp' : 'arrowDown'" :size="12" />
            <span v-if="deltaPct !== null">较上周 {{ deltaPct >= 0 ? '+' : '-' }}{{ Math.abs(deltaPct) }}%</span>
            <span v-else>从今天开始记录你的旋律</span>
          </div>
        </div>
        <div class="rp-ring" :aria-label="`本周目标完成 ${goalPct}%`">
          <svg viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="26" class="rp-ring-bg" />
            <circle cx="32" cy="32" r="26" class="rp-ring-fg" :style="{ strokeDashoffset: ringOffset }" />
          </svg>
          <span class="rp-ring-txt"><b class="t-num">{{ goalPct }}</b><small>%</small><em>周目标</em></span>
        </div>
      </div>

      <div class="rp-hero-foot">
        <div class="rp-foot-item">
          <b class="t-num">{{ formatCount(s?.totalPlays ?? 0) }}</b><span>累计播放</span>
        </div>
        <i class="rp-foot-sep"></i>
        <div class="rp-foot-item">
          <b class="t-num">{{ formatCount(s?.favoriteCount ?? 0) }}</b><span>收藏单曲</span>
        </div>
        <i class="rp-foot-sep"></i>
        <div class="rp-foot-item">
          <b class="t-num">{{ activeDays }}</b><span>本周打卡</span>
        </div>
      </div>
    </section>

    <!-- 聆听节奏 -->
    <section class="rp-card">
      <div class="rp-card-head">
        <div>
          <h2>聆听节奏</h2>
          <p>{{ activeBar?.full ?? '最近七天' }} · {{ formatMins(activeBar?.sec ?? 0) }}</p>
        </div>
        <div class="rp-seg" role="tablist" aria-label="统计范围">
          <button
            v-for="opt in ranges"
            :key="opt.id"
            class="rp-seg-btn"
            :class="{ on: range === opt.id }"
            role="tab"
            :aria-selected="range === opt.id"
            @click="pickRange(opt.id)"
          >
            {{ opt.label }}
          </button>
          <span class="rp-seg-thumb" :style="{ transform: `translateX(${range === 'week' ? '0%' : '100%'})` }"></span>
        </div>
      </div>

      <div class="rp-chart" :class="[`is-${range}`]">
        <div class="rp-chart-bars">
          <button
            v-for="(bar, i) in bars"
            :key="bar.key"
            class="rp-bar"
            :class="{ on: i === activeIdx, peak: i === maxIdx, empty: bar.sec === 0 }"
            :style="{ '--h': bar.height + '%', '--i': i }"
            :aria-label="`${bar.full} ${formatMins(bar.sec)}`"
            @click="selected = i"
          >
            <span class="rp-bar-fill"></span>
          </button>
        </div>
        <div v-if="range === 'week'" class="rp-chart-x">
          <span v-for="(bar, i) in bars" :key="bar.key" :class="{ on: i === activeIdx }">{{ bar.short }}</span>
        </div>
        <div v-else class="rp-chart-x span">
          <span>{{ bars[0]?.short }}</span>
          <span>{{ bars[Math.floor(bars.length / 2)]?.short }}</span>
          <span>{{ bars[bars.length - 1]?.short }}</span>
        </div>
      </div>

      <div class="rp-chart-sum">
        <span><Icon name="chart" :size="13" /> 最常听的时段：{{ peakLabel }}</span>
        <span><Icon name="clock" :size="13" /> 日均 {{ formatMins(avgDaily) }}</span>
      </div>
    </section>

    <!-- 年度歌手 -->
    <section class="rp-card">
      <div class="rp-card-head">
        <div>
          <h2>最常听的歌手</h2>
          <p>按播放次数排序 · TOP {{ topArtists.length || 5 }}</p>
        </div>
        <span class="chip"><Icon name="mic" :size="12" /> 偏好</span>
      </div>
      <ol v-if="topArtists.length" class="rp-artists">
        <li v-for="(a, i) in topArtists" :key="a.name" class="rp-artist" :style="{ '--w': a.pct + '%', '--i': i }">
          <span class="rp-rank" :class="{ top: i < 3 }">{{ i + 1 }}</span>
          <div class="rp-artist-main">
            <div class="rp-artist-row">
              <b class="rp-artist-name">{{ a.name }}</b>
              <span class="rp-artist-plays t-num">{{ a.plays }} 次</span>
            </div>
            <span class="rp-artist-track"><i></i></span>
          </div>
        </li>
      </ol>
      <div v-else class="rp-empty">
        <span class="rp-empty-ico"><Icon name="mic" :size="22" /></span>
        <p>还没有足够的播放记录</p>
        <small>听上几首歌，这里就会长出一条专属榜单</small>
      </div>
    </section>

    <!-- 单曲循环 -->
    <section class="rp-card">
      <div class="rp-card-head">
        <div>
          <h2>单曲循环</h2>
          <p>反复按下的那几首</p>
        </div>
        <span class="chip"><Icon name="repeat" :size="12" /> TOP 5</span>
      </div>
      <div v-if="topTracks.length" class="rp-tracks">
        <div v-for="(item, i) in topTracks" :key="item.id" class="rp-track" :style="{ '--i': i }">
          <span class="rp-track-no t-num">{{ String(i + 1).padStart(2, '0') }}</span>
          <Cover :src="item.cover" :size="42" :radius="12" />
          <div class="rp-track-main">
            <b>{{ item.name }}</b>
            <span>{{ item.artist }}</span>
          </div>
          <span class="rp-track-plays"><Icon name="play" :size="11" /> {{ item.plays }}</span>
        </div>
      </div>
      <div v-else class="rp-empty">
        <span class="rp-empty-ico"><Icon name="disc" :size="22" /></span>
        <p>还没有循环过的单曲</p>
        <small>多听几遍喜欢的歌，它会出现在这里</small>
      </div>
    </section>

    <!-- 听歌成就 -->
    <section class="rp-card">
      <div class="rp-card-head">
        <div>
          <h2>听歌成就</h2>
          <p>已点亮 {{ unlockedCount }} / {{ badges.length }} 枚徽章</p>
        </div>
        <span class="chip"><Icon name="medal" :size="12" /> 成就</span>
      </div>
      <div class="rp-badges">
        <div
          v-for="(b, i) in badges"
          :key="b.id"
          class="rp-badge"
          :class="{ on: b.unlocked }"
          :style="{ '--i': i }"
        >
          <span class="rp-badge-ico"><Icon :name="b.icon" :size="20" /></span>
          <b>{{ b.title }}</b>
          <small>{{ b.unlocked ? b.desc : '未解锁 · ' + b.desc }}</small>
          <span v-if="b.unlocked" class="rp-badge-tick"><Icon name="check" :size="10" /></span>
        </div>
      </div>
    </section>

    <!-- 分享 -->
    <button class="rp-share" @click="copyShare">
      <Icon name="share" :size="17" />
      <span>复制我的听歌周报</span>
    </button>
    <p class="rp-note"><Icon name="shield" :size="12" /> 报告只基于本机播放记录统计，不会上传到云端</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import { formatCount } from '../shared/format';
import type { Track } from '../shared/types';
import { back, library, stats, toast, vip } from '../shared/store';

/**
 * 听歌报告（Aurora Wrap）
 * 全部数据来自 library.stats 的本地聚合，不额外发请求；
 * 周 / 月切换只在内存里重排 7~30 根柱子，开销可忽略。
 */

type Range = 'week' | 'month';
interface Bar {
  key: string;
  full: string;
  short: string;
  sec: number;
  height: number;
}

const ranges: Array<{ id: Range; label: string }> = [
  { id: 'week', label: '周报' },
  { id: 'month', label: '月报' }
];
const range = ref<Range>('week');
const selected = ref<number | null>(null);

const s = computed(() => stats.value);
const WEEK_GOAL = 5 * 3600; // 每周 5 小时聆听目标

function keyOf(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const todayKey = computed(() => keyOf(new Date()));
const todayLabel = computed(() => {
  const d = new Date();
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
});

const daily = computed<Record<string, number>>(() => s.value?.dailySeconds ?? {});

/** 最近 N 天（含今天）的聆听秒数。 */
function lastDays(count: number): Array<{ key: string; date: Date; sec: number }> {
  const out: Array<{ key: string; date: Date; sec: number }> = [];
  const map = daily.value;
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = keyOf(d);
    out.push({ key, date: d, sec: Math.max(0, map[key] ?? 0) });
  }
  return out;
}

const weekList = computed(() => lastDays(7));
const weekSeconds = computed(() => weekList.value.reduce((sum, item) => sum + item.sec, 0));

/** 上周同期（前 7 天）总秒数，用于计算环比。 */
const prevWeekSeconds = computed(() => {
  let total = 0;
  const map = daily.value;
  for (let i = 7; i < 14; i += 1) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    total += Math.max(0, map[keyOf(d)] ?? 0);
  }
  return total;
});

const deltaPct = computed<number | null>(() => {
  const cur = weekSeconds.value;
  const prev = prevWeekSeconds.value;
  if (cur <= 0 && prev <= 0) return null;
  if (prev <= 0) return cur > 0 ? 100 : null;
  return Math.round(((cur - prev) / prev) * 100);
});

const weekHours = computed(() => Math.floor(weekSeconds.value / 3600));
const weekMins = computed(() => Math.round((weekSeconds.value % 3600) / 60));
const goalPct = computed(() => Math.min(100, Math.round((weekSeconds.value / WEEK_GOAL) * 100)));
const RING_C = 2 * Math.PI * 26;
const ringOffset = computed(() => RING_C * (1 - goalPct.value / 100));

const activeDays = computed(() => weekList.value.filter((item) => item.sec >= 60).length);

const bars = computed<Bar[]>(() => {
  const count = range.value === 'week' ? 7 : 30;
  const list = lastDays(count);
  const max = Math.max(60, ...list.map((item) => item.sec));
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return list.map((item) => {
    const wd = weekdays[item.date.getDay()];
    const md = `${item.date.getMonth() + 1}/${item.date.getDate()}`;
    return {
      key: item.key,
      full: range.value === 'week' ? `${wd} ${md}` : `${item.date.getMonth() + 1} 月 ${item.date.getDate()} 日 ${wd}`,
      short: range.value === 'week' ? wd : String(item.date.getDate()),
      sec: Math.round(item.sec),
      height: Math.max(4, Math.round((item.sec / max) * 100))
    };
  });
});

const maxIdx = computed(() => {
  let best = 0;
  bars.value.forEach((bar, i) => {
    if (bar.sec > bars.value[best].sec) best = i;
  });
  return best;
});

const activeIdx = computed(() => {
  const list = bars.value;
  if (!list.length) return 0;
  const picked = selected.value;
  if (picked !== null && picked >= 0 && picked < list.length) return picked;
  return maxIdx.value;
});

const activeBar = computed<Bar | null>(() => bars.value[activeIdx.value] ?? null);
const avgDaily = computed(() => Math.round(weekSeconds.value / 7));

/** 由每日分布推测最活跃的星期（没有小时级数据时使用日维度）。 */
const peakLabel = computed(() => {
  const best = maxIdx.value;
  const bar = bars.value[best];
  if (!bar || bar.sec <= 0) return '等待第一首歌';
  return bar.full.split(' ')[0];
});

function pickRange(next: Range): void {
  if (range.value === next) return;
  range.value = next;
  selected.value = null;
}

function formatMins(sec: number): string {
  if (sec <= 0) return '0 分钟';
  if (sec < 3600) return `${Math.max(1, Math.round(sec / 60))} 分钟`;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return m > 0 ? `${h} 小时 ${m} 分` : `${h} 小时`;
}

interface ArtistRow {
  name: string;
  plays: number;
  pct: number;
}

const topArtists = computed<ArtistRow[]>(() => {
  const list = (s.value?.topArtists ?? []).slice(0, 5);
  const max = Math.max(1, ...list.map((item) => item.plays));
  return list.map((item) => ({ name: item.name, plays: item.plays, pct: Math.max(12, Math.round((item.plays / max) * 100)) }));
});

interface TrackRow {
  id: number;
  name: string;
  artist: string;
  cover: string;
  plays: number;
}

const trackMeta = computed<Map<number, Track>>(() => {
  const map = new Map<number, Track>();
  for (const item of library.value.history) {
    if (item.track && !map.has(item.track.id)) map.set(item.track.id, item.track);
  }
  for (const track of library.value.favorites) {
    if (!map.has(track.id)) map.set(track.id, track);
  }
  return map;
});

const topTracks = computed<TrackRow[]>(() => {
  const rows: TrackRow[] = [];
  for (const item of (s.value?.topTracks ?? []).slice(0, 5)) {
    const meta = trackMeta.value.get(item.id);
    if (!meta) continue;
    rows.push({ id: item.id, name: meta.name, artist: meta.artist, cover: meta.cover, plays: item.plays });
  }
  return rows;
});

interface Badge {
  id: string;
  icon: string;
  title: string;
  desc: string;
  unlocked: boolean;
}

const badges = computed<Badge[]>(() => {
  const cur = s.value;
  const plays = cur?.totalPlays ?? 0;
  const seconds = cur?.totalSeconds ?? 0;
  const favs = cur?.favoriteCount ?? 0;
  const lists = cur?.playlistCount ?? 0;
  const wholeDays = Math.floor(seconds / 86400);
  return [
    { id: 'first', icon: 'music', title: '初次心动', desc: '播放第一首歌', unlocked: plays >= 1 },
    { id: 'hundred', icon: 'headphones', title: '百曲猎人', desc: '累计播放 100 首', unlocked: plays >= 100 },
    { id: 'collector', icon: 'heart', title: '收藏家', desc: '收藏 30 首单曲', unlocked: favs >= 30 },
    { id: 'curator', icon: 'list', title: '歌单主理人', desc: '创建 1 个歌单', unlocked: lists >= 1 },
    { id: 'marathon', icon: 'clock', title: '长情陪伴', desc: `累计聆听满 24 小时`, unlocked: seconds >= 86400 },
    { id: 'vip', icon: 'crown', title: '极光会员', desc: '开通畅听 Plus', unlocked: Boolean(vip.value?.active) }
  ].map((b) => ({ ...b, desc: b.id === 'marathon' && b.unlocked ? `已累计 ${wholeDays} 整天` : b.desc }));
});

const unlockedCount = computed(() => badges.value.filter((b) => b.unlocked).length);

const summaryTone = computed(() => {
  const cur = weekSeconds.value;
  if (cur >= 3 * 3600) return '这周的你，是耳机里的长途旅客。';
  if (cur >= 45 * 60) return '每天几首歌，日子就有了节拍。';
  if (cur > 0) return '音乐已经开场，慢慢听。';
  return '选一首歌，开启这周的极光。';
});

async function copyShare(): Promise<void> {
  const top = topArtists.value[0]?.name;
  const lines = [
    `我的云音乐 · 极光周报（${todayLabel.value}）`,
    `本周聆听 ${formatMins(weekSeconds.value)}，${summaryTone.value}`,
    `累计播放 ${s.value?.totalPlays ?? 0} 首 · 收藏 ${s.value?.favoriteCount ?? 0} 首 · 点亮 ${unlockedCount.value} 枚成就`,
    top ? `最常听的歌手：${top}` : ''
  ].filter(Boolean);
  const text = lines.join('\n');
  try {
    const api = (aicode as unknown as { share?: { text?: (value: string, options?: { title?: string }) => Promise<unknown> } }).share;
    if (api?.text) await api.text(text, { title: '分享听歌周报' });
    else if ((aicode as unknown as { clipboard?: { write?: (v: string) => Promise<unknown> } }).clipboard?.write) await aicode.clipboard.write(text);
    toast('听歌周报已生成，去分享吧', 'share', 'success');
  } catch {
    toast('复制失败，请重试', 'warning', 'error');
  }
}
</script>

<style scoped>
.report-page {
  padding-bottom: calc(96px + var(--safe-bottom));
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ---------- 主卡 ---------- */
.rp-hero {
  position: relative;
  margin: 2px 16px 0;
  padding: 20px 18px 16px;
  border-radius: 28px;
  overflow: hidden;
  color: #fff;
  background: linear-gradient(132deg, #3c2a6e 0%, #6b3fa0 42%, #c9557f 78%, #ff9066 100%);
  box-shadow: 0 20px 44px -18px rgba(78, 42, 128, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  isolation: isolate;
}
.rp-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(26px);
  opacity: 0.6;
  z-index: -1;
  animation: rpFloat 9s var(--ease-in-out) infinite alternate;
}
.rp-blob.b1 {
  width: 150px;
  height: 150px;
  left: -40px;
  top: -50px;
  background: #8b6cff;
}
.rp-blob.b2 {
  width: 130px;
  height: 130px;
  right: -30px;
  top: 10px;
  background: #ff8fa8;
  animation-delay: -3s;
}
.rp-blob.b3 {
  width: 120px;
  height: 120px;
  left: 40%;
  bottom: -70px;
  background: #ffc36b;
  animation-delay: -5s;
}
.rp-shine {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.18) 48%, transparent 62%);
  transform: translateX(-100%);
  animation: rpShine 6.5s ease-in-out 1.2s infinite;
}
.rp-noise {
  position: absolute;
  inset: 0;
  z-index: -1;
  opacity: 0.14;
  background-image: radial-gradient(rgba(255, 255, 255, 0.9) 0.6px, transparent 0.6px);
  background-size: 7px 7px;
  mix-blend-mode: soft-light;
}
.rp-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.rp-hero-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.rp-hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.82);
}
.rp-hero-time {
  display: flex;
  align-items: baseline;
  gap: 4px;
  flex-wrap: wrap;
  line-height: 1;
  text-shadow: 0 2px 12px rgba(30, 10, 60, 0.35);
}
.rp-hero-time b {
  font-size: 34px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.rp-hero-time small {
  font-size: 13px;
  font-weight: 600;
  opacity: 0.85;
  margin-right: 5px;
}
.rp-delta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  margin-top: 2px;
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.16);
  color: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(6px);
}
.rp-delta.up {
  background: rgba(129, 255, 196, 0.22);
  color: #eafff5;
}
.rp-delta.flat {
  background: rgba(255, 255, 255, 0.14);
}
.rp-ring {
  position: relative;
  width: 84px;
  height: 84px;
  flex: none;
}
.rp-ring svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.rp-ring-bg {
  fill: none;
  stroke: rgba(255, 255, 255, 0.22);
  stroke-width: 5;
}
.rp-ring-fg {
  fill: none;
  stroke: #fff;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-dasharray: 163.36;
  transition: stroke-dashoffset 0.9s var(--ease-out);
  filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.55));
}
.rp-ring-txt {
  position: absolute;
  inset: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  align-content: center;
  line-height: 1;
}
.rp-ring-txt b {
  font-size: 21px;
  font-weight: 800;
}
.rp-ring-txt small {
  font-size: 10px;
  font-weight: 700;
  margin-left: 1px;
  opacity: 0.85;
}
.rp-ring-txt em {
  flex-basis: 100%;
  text-align: center;
  font-style: normal;
  font-size: 9.5px;
  margin-top: 3px;
  opacity: 0.75;
  letter-spacing: 0.05em;
}
.rp-hero-foot {
  display: flex;
  align-items: center;
  margin-top: 16px;
  padding-top: 13px;
  border-top: 1px solid rgba(255, 255, 255, 0.18);
}
.rp-foot-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
}
.rp-foot-item b {
  font-size: 18px;
  font-weight: 800;
}
.rp-foot-item span {
  font-size: 11px;
  opacity: 0.78;
}
.rp-foot-sep {
  width: 1px;
  height: 24px;
  background: rgba(255, 255, 255, 0.2);
}

/* ---------- 通用卡片 ---------- */
.rp-card {
  margin: 0 16px;
  padding: 16px 16px 15px;
  border-radius: 26px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-card, 0 10px 30px -18px rgba(20, 24, 60, 0.25));
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}
.rp-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}
.rp-card-head h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink);
}
.rp-card-head p {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--muted);
}

/* ---------- 分段切换 ---------- */
.rp-seg {
  position: relative;
  display: flex;
  flex: none;
  padding: 3px;
  border-radius: 999px;
  background: var(--surface-2, rgba(120, 126, 170, 0.12));
  border: 1px solid var(--line);
}
.rp-seg-btn {
  position: relative;
  z-index: 1;
  min-width: 46px;
  height: 28px;
  padding: 0 10px;
  border: none;
  border-radius: 999px;
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  cursor: pointer;
  transition: color var(--dur-2) ease;
}
.rp-seg-btn.on {
  color: #fff;
}
.rp-seg-thumb {
  position: absolute;
  z-index: 0;
  left: 3px;
  top: 3px;
  width: calc(50% - 3px);
  height: calc(100% - 6px);
  border-radius: 999px;
  background: var(--p-gradient, linear-gradient(135deg, #5b6cf9, #8b5cf6));
  box-shadow: 0 4px 10px -3px rgba(91, 108, 249, 0.55);
  transition: transform var(--dur-3) var(--ease-spring);
}

/* ---------- 柱状图 ---------- */
.rp-chart {
  padding: 6px 2px 0;
}
.rp-chart-bars {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 128px;
  padding: 0 2px;
}
.rp-chart.is-month .rp-chart-bars {
  gap: 3px;
  height: 112px;
}
.rp-bar {
  position: relative;
  flex: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.rp-bar-fill {
  display: block;
  width: 100%;
  height: var(--h);
  min-height: 4px;
  border-radius: 8px 8px 5px 5px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--p-primary) 55%, #fff) 0%, var(--p-primary) 100%);
  opacity: 0.42;
  transform-origin: bottom;
  animation: rpGrow 0.62s var(--ease-spring) both;
  animation-delay: calc(var(--i) * 26ms);
  transition: opacity var(--dur-2) ease, transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.rp-chart.is-month .rp-bar-fill {
  border-radius: 4px 4px 3px 3px;
}
.rp-bar.on .rp-bar-fill {
  opacity: 1;
  background: var(--p-gradient, linear-gradient(180deg, #7c8cff, #5b6cf9));
  box-shadow: 0 6px 14px -4px color-mix(in srgb, var(--p-primary) 70%, transparent);
  transform: scaleY(1.04);
}
.rp-bar.peak:not(.on) .rp-bar-fill {
  opacity: 0.7;
}
.rp-bar.empty .rp-bar-fill {
  opacity: 0.18;
}
.rp-bar:focus-visible {
  outline: 2px solid var(--p-primary);
  outline-offset: 2px;
  border-radius: 8px;
}
.rp-chart-x {
  display: flex;
  gap: 6px;
  padding: 7px 2px 0;
}
.rp-chart-x span {
  flex: 1;
  text-align: center;
  font-size: 10.5px;
  white-space: nowrap;
  font-weight: 600;
  color: var(--muted);
  transition: color var(--dur-2) ease;
}
.rp-chart-x span.on {
  color: var(--p-primary);
  font-weight: 800;
}
.rp-chart-x.span {
  justify-content: space-between;
  padding-left: 4px;
  padding-right: 4px;
}
.rp-chart-x.span span {
  flex: none;
}
.rp-chart-sum {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 11px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
  font-size: 11.5px;
  color: var(--muted);
}
.rp-chart-sum span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* ---------- 歌手榜 ---------- */
.rp-artists {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rp-artist {
  display: flex;
  align-items: center;
  gap: 10px;
  animation: rpRise 0.45s var(--ease-out) both;
  animation-delay: calc(var(--i) * 55ms);
}
.rp-rank {
  width: 24px;
  height: 24px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 800;
  color: var(--muted);
  background: var(--surface-2, rgba(120, 126, 170, 0.1));
}
.rp-rank.top {
  color: #fff;
  background: var(--p-gradient, linear-gradient(135deg, #5b6cf9, #8b5cf6));
  box-shadow: 0 4px 10px -4px color-mix(in srgb, var(--p-primary) 70%, transparent);
}
.rp-artist-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.rp-artist-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.rp-artist-name {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rp-artist-plays {
  flex: none;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--muted);
}
.rp-artist-track {
  display: block;
  height: 6px;
  border-radius: 999px;
  background: var(--surface-2, rgba(120, 126, 170, 0.12));
  overflow: hidden;
}
.rp-artist-track i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--p-gradient, linear-gradient(90deg, #5b6cf9, #ff8a5b));
  animation: rpFill 0.85s var(--ease-out) both;
  animation-delay: calc(var(--i) * 70ms + 120ms);
  width: var(--w);
}

/* ---------- 单曲 ---------- */
.rp-tracks {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rp-track {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  border-radius: 16px;
  background: var(--surface-2, rgba(120, 126, 170, 0.07));
  animation: rpRise 0.45s var(--ease-out) both;
  animation-delay: calc(var(--i) * 55ms);
}
.rp-track-no {
  width: 22px;
  flex: none;
  text-align: center;
  font-size: 12px;
  font-weight: 800;
  color: var(--p-primary);
}
.rp-track-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rp-track-main b {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rp-track-main span {
  font-size: 11.5px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rp-track-plays {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}

/* ---------- 成就 ---------- */
.rp-badges {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
}
.rp-badge {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 4px;
  padding: 12px 6px 10px;
  border-radius: 18px;
  background: var(--surface-2, rgba(120, 126, 170, 0.07));
  border: 1px solid transparent;
  opacity: 0.66;
  animation: rpRise 0.45s var(--ease-out) both;
  animation-delay: calc(var(--i) * 45ms);
}
.rp-badge.on {
  opacity: 1;
  border-color: color-mix(in srgb, var(--p-primary) 26%, transparent);
  background: color-mix(in srgb, var(--p-primary) 9%, var(--surface-solid, #fff));
}
.rp-badge-ico {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 13px;
  color: var(--muted);
  background: var(--surface-2, rgba(120, 126, 170, 0.12));
}
.rp-badge.on .rp-badge-ico {
  color: #fff;
  background: var(--p-gradient, linear-gradient(135deg, #5b6cf9, #8b5cf6));
  box-shadow: 0 6px 14px -5px color-mix(in srgb, var(--p-primary) 75%, transparent);
}
.rp-badge b {
  margin-top: 3px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink);
}
.rp-badge small {
  font-size: 10px;
  line-height: 1.35;
  color: var(--muted);
}
.rp-badge-tick {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 16px;
  height: 16px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: var(--p-primary);
}

/* ---------- 空态 ---------- */
.rp-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 8px 10px;
  text-align: center;
}
.rp-empty-ico {
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  border-radius: 16px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 10%, transparent);
  margin-bottom: 4px;
}
.rp-empty p {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.rp-empty small {
  font-size: 11.5px;
  color: var(--muted);
}

/* ---------- 分享 ---------- */
.rp-share {
  margin: 4px 16px 0;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: none;
  border-radius: 20px;
  background: var(--p-gradient, linear-gradient(135deg, #5b6cf9, #8b5cf6));
  color: var(--p-on-primary, #fff);
  font-family: inherit;
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.01em;
  cursor: pointer;
  box-shadow: 0 14px 28px -12px color-mix(in srgb, var(--p-primary) 80%, transparent);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.rp-share:active {
  transform: scale(0.97);
}
.rp-note {
  margin: 0 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 11px;
  color: var(--muted);
}

@keyframes rpFloat {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  100% {
    transform: translate3d(14px, 12px, 0) scale(1.12);
  }
}
@keyframes rpShine {
  0%,
  55% {
    transform: translateX(-110%);
  }
  85%,
  100% {
    transform: translateX(110%);
  }
}
@keyframes rpGrow {
  0% {
    transform: scaleY(0.08);
    opacity: 0;
  }
  100% {
    transform: scaleY(1);
  }
}
@keyframes rpFill {
  0% {
    width: 0;
  }
  100% {
    width: var(--w);
  }
}
@keyframes rpRise {
  0% {
    opacity: 0;
    transform: translateY(10px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
