<template>
  <div class="page vip-page no-tab">
    <header class="page-head">
      <button class="icon-btn filled" aria-label="返回" @click="back">
        <Icon name="back" :size="21" />
      </button>
      <div class="page-head-main">
        <div class="page-kicker"><Icon name="crown" :size="14" /> MEMBERSHIP</div>
        <h1 class="page-title">会员中心</h1>
      </div>
      <span class="chip gold"><Icon name="coin" :size="12" /> {{ v?.points ?? 0 }} 积分</span>
    </header>

    <!-- 会员主卡 -->
    <section class="vip-hero" :class="planTone">
      <div class="hero-noise"></div>
      <div class="hero-blob b1"></div>
      <div class="hero-blob b2"></div>
      <div class="hero-shine"></div>

      <div class="hero-top">
        <div class="hero-medal">
          <Icon name="crown" :size="26" />
          <span class="medal-spark s1"></span>
          <span class="medal-spark s2"></span>
          <span class="medal-spark s3"></span>
        </div>
        <div class="hero-title">
          <span class="hero-plan">{{ v?.planLabel || '免费版' }}</span>
          <span class="hero-sub">{{ planSub }}</span>
        </div>
        <div class="hero-ring" v-if="v">
          <svg viewBox="0 0 64 64" class="ring-svg">
            <circle cx="32" cy="32" r="27" class="ring-bg" />
            <circle cx="32" cy="32" r="27" class="ring-fg" :style="{ strokeDashoffset: ringOffset }" />
          </svg>
          <span class="ring-text"><b class="t-num">{{ v.active ? v.daysLeft : 0 }}</b><small>天</small></span>
        </div>
      </div>

      <div class="hero-meta">
        <div class="hero-meta-item">
          <small>到期时间</small>
          <b>{{ v && v.active ? formatFullDate(v.expiresAt) : '未开通' }}</b>
        </div>
        <div class="hero-meta-item">
          <small>会员等级</small>
          <b>{{ v?.levelLabel || 'Lv.1 初听者' }}</b>
        </div>
        <div class="hero-meta-item">
          <small>网易云身份</small>
          <b>{{ v?.realVipLabel || '未登录' }}</b>
        </div>
      </div>

      <div class="hero-expire" v-if="v && v.active">
        <div class="hero-expire-track"><div class="hero-expire-fill" :style="{ width: activePercent + '%' }"></div></div>
        <span>已陪伴 {{ activeDays }} 天 · 还剩 {{ v.daysLeft }} 天</span>
      </div>
      <div class="hero-expire" v-else>
        <span>新用户可享 {{ v?.trialDays ?? 7 }} 天畅听体验，签到做任务即可续期</span>
      </div>

      <div class="hero-actions">
        <button class="hero-btn gold" :disabled="checking" @click="doCheckin">
          <Icon :name="v?.checkedToday ? 'check' : 'calendar'" :size="17" />
          {{ v?.checkedToday ? '今日已签到' : checking ? '签到中…' : '立即签到' }}
        </button>
        <button class="hero-btn glassy" @click="scrollTo('vip-shop')">
          <Icon name="gift" :size="17" /> 积分兑换
        </button>
      </div>
    </section>

    <!-- 成长等级 -->
    <section class="card block-card">
      <div class="block-head">
        <span class="block-ico"><Icon name="rocket" :size="18" /></span>
        <div class="grow">
          <h2>成长等级</h2>
          <p>{{ v?.levelLabel || 'Lv.1 初听者' }} · 成长值 {{ v?.growth ?? 0 }} / {{ v?.nextLevelGrowth ?? 120 }}</p>
        </div>
        <span class="chip active">Lv.{{ v?.level ?? 1 }}</span>
      </div>
      <div class="growth-track">
        <div class="growth-fill" :style="{ width: growthPercent + '%' }"></div>
        <div v-for="n in 5" :key="n" class="growth-dot" :class="{ on: growthPercent >= n * 20 }" :style="{ left: n * 20 + '%' }"></div>
      </div>
      <div class="growth-tips">
        <span><Icon name="fire" :size="13" /> 连续签到 {{ v?.streak ?? 0 }} 天</span>
        <span><Icon name="calendar" :size="13" /> 累计签到 {{ v?.totalDays ?? 0 }} 天</span>
        <span><Icon name="trendUp" :size="13" /> 听歌、收藏、开启悬浮窗都能涨成长值</span>
      </div>
    </section>

    <!-- 每日签到 -->
    <section class="card block-card">
      <div class="block-head">
        <span class="block-ico warm"><Icon name="calendar" :size="18" /></span>
        <div class="grow">
          <h2>连续签到</h2>
          <p>连续天数越多，单次奖励积分越高（最高 +12）</p>
        </div>
      </div>
      <div class="calendar">
        <div v-for="(day, i) in calendar" :key="day.date" class="cal-day" :class="{ checked: day.checked, today: day.today }" :style="{ animationDelay: i * 40 + 'ms' }">
          <span class="cal-label">{{ day.label }}</span>
          <span class="cal-circle">
            <Icon v-if="day.checked" name="check" :size="16" />
            <template v-else>{{ day.day }}</template>
          </span>
          <span v-if="day.today" class="cal-today-dot"></span>
        </div>
      </div>
      <button class="checkin-btn" :class="{ done: v?.checkedToday }" :disabled="v?.checkedToday || checking" @click="doCheckin">
        <span v-if="checking" class="btn-spin"></span>
        <Icon v-else :name="v?.checkedToday ? 'check' : 'zap'" :size="19" />
        <span>{{ v?.checkedToday ? '今天已经签到啦，明天再来' : `签到领取 +${nextReward} 积分` }}</span>
      </button>
    </section>

    <!-- 每日任务 -->
    <section class="card block-card">
      <div class="block-head">
        <span class="block-ico green"><Icon name="target" :size="18" /></span>
        <div class="grow">
          <h2>每日任务</h2>
          <p>完成任务领取积分，积攒可兑换会员时长</p>
        </div>
        <span class="chip">{{ doneTasks }}/{{ v?.tasks.length ?? 0 }} 已完成</span>
      </div>
      <div class="task-list">
        <div v-for="task in v?.tasks ?? []" :key="task.id" class="task-row" :class="{ done: task.done, claimed: task.claimed }">
          <span class="task-ico"><Icon :name="taskIcon(task.id)" :size="19" /></span>
          <div class="task-main">
            <div class="task-title-line">
              <b>{{ task.title }}</b>
              <span class="task-reward"><Icon name="coin" :size="11" /> +{{ task.reward }}</span>
            </div>
            <small>{{ task.desc }}</small>
            <div class="task-progress">
              <div class="task-progress-fill" :style="{ width: Math.min(100, (task.progress / Math.max(1, task.target)) * 100) + '%' }"></div>
              <span class="task-progress-text t-num">{{ Math.min(task.progress, task.target) }}/{{ task.target }}</span>
            </div>
          </div>
          <button
            v-if="task.claimed"
            class="task-btn claimed"
            disabled
          >已领取</button>
          <button
            v-else-if="task.done"
            class="task-btn claim"
            :disabled="busyTask === task.id"
            @click="claim(task.id)"
          >{{ busyTask === task.id ? '领取中' : '领取' }}</button>
          <button v-else class="task-btn go" @click="goTask(task.id)">去完成</button>
        </div>
      </div>
    </section>

    <!-- 积分兑换 -->
    <section id="vip-shop" class="card block-card">
      <div class="block-head">
        <span class="block-ico pink"><Icon name="gift" :size="18" /></span>
        <div class="grow">
          <h2>积分兑换</h2>
          <p>用听歌攒下的积分延长畅听时长</p>
        </div>
        <span class="chip gold"><Icon name="coin" :size="12" /> {{ v?.points ?? 0 }}</span>
      </div>
      <div class="shop-grid">
        <div v-for="item in shopItems" :key="item.id" class="shop-item" :class="{ locked: (v?.points ?? 0) < item.cost }">
          <span class="shop-ico" :style="{ color: item.color, background: item.bg }"><Icon :name="item.icon" :size="22" /></span>
          <b>{{ item.name }}</b>
          <small>{{ item.desc }}</small>
          <button class="shop-btn" :disabled="(v?.points ?? 0) < item.cost || busyRedeem === item.id" @click="redeem(item.id)">
            <Icon name="coin" :size="13" />
            {{ busyRedeem === item.id ? '兑换中…' : `${item.cost} 积分` }}
          </button>
        </div>
      </div>
      <p class="shop-note"><Icon name="info" :size="13" /> 兑换立即生效，有效期在原有到期时间上顺延</p>
    </section>

    <!-- 会员权益 -->
    <section class="card block-card">
      <div class="block-head">
        <span class="block-ico purple"><Icon name="diamond" :size="18" /></span>
        <div class="grow">
          <h2>会员权益</h2>
          <p>畅听 Plus 解锁全部高阶体验</p>
        </div>
      </div>
      <div class="benefit-grid">
        <div v-for="benefit in v?.benefits ?? []" :key="benefit.id" class="benefit" :class="{ unlocked: benefit.unlocked }">
          <span class="benefit-ico">
            <Icon :name="benefit.icon" :size="21" />
            <span v-if="!benefit.unlocked" class="benefit-lock"><Icon name="lock" :size="11" /></span>
          </span>
          <b>{{ benefit.title }}</b>
          <small>{{ benefit.desc }}</small>
          <span class="benefit-tag">{{ benefit.unlocked ? '已解锁' : 'Plus 专享' }}</span>
        </div>
      </div>
    </section>

    <p class="vip-disclaimer">
      <Icon name="shield" :size="13" />
      畅听会员是插件内置的成长权益体系，不涉及任何真实付费，也不影响你的网易云官方会员身份与权益。
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import { formatFullDate } from '../shared/format';
import {
  back,
  ensureOverlay,
  go,
  invoke,
  openSearch,
  player,
  refreshVip,
  togglePlay,
  toast,
  vip
} from '../shared/store';

/**
 * 会员中心（VipView）。
 *
 * 把「身份感」做足：黑金主卡展示方案、到期日、剩余天数环与成长进度；
 * 签到日历、每日任务、积分兑换、权益矩阵全部数据驱动自 `vip.status`。
 * 会员体系是插件内的成长玩法（不接支付），兑换只消耗做任务获得的积分。
 */
/** 模板里统一用 v 读取会员状态（computed 自动解包 ref）。 */
const v = computed(() => vip.value);

const checking = ref(false);
const busyTask = ref('');
const busyRedeem = ref('');

const shopItems = [
  { id: 'plus-1', name: '1 天畅听', desc: '临时续命，立即可用', cost: 30, icon: 'zap', color: '#f5a524', bg: 'color-mix(in srgb, #f5a524 14%, transparent)' },
  { id: 'plus-7', name: '7 天畅听', desc: '一周好心情', cost: 150, icon: 'ticket', color: 'var(--p-primary)', bg: 'color-mix(in srgb, var(--p-primary) 14%, transparent)' },
  { id: 'plus-30', name: '30 天畅听', desc: '整月畅听，最划算', cost: 520, icon: 'medal', color: '#ff6a5b', bg: 'color-mix(in srgb, #ff6a5b 14%, transparent)' },
  { id: 'theme-aurora', name: '极光主题', desc: '解锁专属主题配色', cost: 20, icon: 'palette', color: '#18b981', bg: 'color-mix(in srgb, #18b981 14%, transparent)' }
];

const planTone = computed(() => vip.value?.plan ?? 'free');
const planSub = computed(() => {
  const v = vip.value;
  if (!v) return '正在读取会员信息…';
  if (v.plan === 'plus') return '畅听 Plus 会员 · 全部权益已解锁';
  if (v.plan === 'trial') return `新用户畅听体验中 · 剩余 ${v.daysLeft} 天`;
  return '体验已到期 · 签到做任务即可续期';
});
const calendar = computed(() => vip.value?.calendar ?? []);
const doneTasks = computed(() => (vip.value?.tasks ?? []).filter((task) => task.claimed).length);
const nextReward = computed(() => Math.min(12, 5 + Math.min(7, (vip.value?.streak ?? 0))));
const growthPercent = computed(() => {
  const v = vip.value;
  if (!v) return 0;
  return Math.min(100, Math.max(3, Math.round((v.growth / Math.max(1, v.nextLevelGrowth)) * 100)));
});
const activePercent = computed(() => {
  const v = vip.value;
  if (!v || !v.daysLeft) return 0;
  const total = Math.max(v.daysLeft, Math.round((v.expiresAt - v.startedAt) / 86400000) || v.daysLeft);
  return Math.min(100, Math.max(6, Math.round((v.daysLeft / total) * 100)));
});
const activeDays = computed(() => {
  const v = vip.value;
  if (!v) return 0;
  return Math.max(0, Math.round((Date.now() - v.startedAt) / 86400000));
});
const ringOffset = computed(() => {
  const days = vip.value?.active ? Math.min(30, vip.value.daysLeft) : 0;
  return 169.6 - (days / 30) * 169.6;
});

function taskIcon(id: string): string {
  const map: Record<string, string> = { checkin: 'calendar', listen: 'headphones', favorite: 'heart', play: 'play', overlay: 'overlay' };
  return map[id] ?? 'target';
}

function applyStatus(result: unknown): void {
  if (result && typeof result === 'object' && 'plan' in (result as Record<string, unknown>)) {
    vip.value = result as typeof vip.value;
  } else {
    void refreshVip();
  }
}

async function doCheckin(): Promise<void> {
  if (checking.value || vip.value?.checkedToday) return;
  checking.value = true;
  try {
    const result = await invoke<typeof vip.value>('vip.checkin');
    applyStatus(result);
    const next = vip.value;
    toast(`签到成功 · 积分 +${next?.points ?? 0}`, 'coin', 'success');
  } catch (error) {
    toast(error instanceof Error ? error.message : '签到失败', 'warning', 'error');
    await refreshVip();
  } finally {
    checking.value = false;
  }
}

async function claim(id: string): Promise<void> {
  if (busyTask.value) return;
  busyTask.value = id;
  try {
    const result = await invoke<typeof vip.value>('vip.claimTask', { id });
    applyStatus(result);
    toast('任务奖励已到账', 'coin', 'success');
  } catch (error) {
    toast(error instanceof Error ? error.message : '领取失败', 'warning', 'error');
    await refreshVip();
  } finally {
    busyTask.value = '';
  }
}

async function redeem(id: string): Promise<void> {
  if (busyRedeem.value) return;
  busyRedeem.value = id;
  try {
    const result = await invoke<{ ok: boolean; message: string; status: typeof vip.value }>('vip.redeem', { id });
    applyStatus(result?.status);
    toast(result?.message || '兑换成功', 'gift', 'success');
  } catch (error) {
    toast(error instanceof Error ? error.message : '兑换失败', 'warning', 'error');
    await refreshVip();
  } finally {
    busyRedeem.value = '';
  }
}

function goTask(id: string): void {
  if (id === 'checkin') {
    void doCheckin();
    return;
  }
  if (id === 'listen') {
    if (!player.value.playing) togglePlay();
    go('home');
    toast('去首页挑一首歌，听满 10 分钟即可完成', 'headphones');
    return;
  }
  if (id === 'favorite') {
    openSearch();
    toast('搜索并喜欢任意一首歌即可完成', 'heart');
    return;
  }
  if (id === 'play') {
    go('home');
    toast('播放任意 3 首歌即可完成', 'play');
    return;
  }
  if (id === 'overlay') {
    void ensureOverlay(true).then((result) => {
      if (result.mode === 'overlay') toast('悬浮歌词窗已开启，任务完成', 'overlay', 'success');
      else toast('先去设置页开启悬浮窗授权', 'overlay');
      void refreshVip();
    });
    go('settings');
  }
}

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

onMounted(() => {
  void refreshVip();
});
</script>

<style scoped>
.page-title {
  margin: 4px 0 0;
  font-size: 27px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: var(--ink);
}

/* ---------- 主卡 ---------- */
.vip-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px 18px 18px;
  border-radius: 30px;
  color: #fff7e6;
  background: linear-gradient(128deg, #1f1a12 0%, #3a2d15 38%, #6d5220 72%, #a67c30 100%);
  box-shadow: 0 22px 48px rgba(70, 50, 14, 0.42), inset 0 1px 0 rgba(255, 236, 190, 0.24);
  overflow: hidden;
  isolation: isolate;
}
.vip-hero.plus {
  background: linear-gradient(128deg, #16120b 0%, #2f2412 34%, #6b4d1c 70%, #c08c34 100%);
}
.vip-hero.trial {
  background: linear-gradient(128deg, #241a14 0%, #4a321c 40%, #8a5a24 78%, #d19a44 100%);
}
.vip-hero.free {
  background: linear-gradient(128deg, #1c1e2c 0%, #2a2d42 42%, #41456a 78%, #5d6290 100%);
  box-shadow: 0 22px 48px rgba(20, 24, 56, 0.36);
}
.hero-noise {
  position: absolute;
  inset: 0;
  z-index: -1;
  opacity: 0.08;
  background-image: radial-gradient(rgba(255, 255, 255, 0.9) 0.6px, transparent 0.6px);
  background-size: 5px 5px;
}
.hero-blob {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  filter: blur(6px);
  pointer-events: none;
}
.hero-blob.b1 {
  width: 230px;
  height: 230px;
  top: -110px;
  right: -60px;
  background: radial-gradient(circle, rgba(255, 215, 130, 0.5), transparent 66%);
  animation: floatSlow 12s ease-in-out infinite;
}
.hero-blob.b2 {
  width: 200px;
  height: 200px;
  bottom: -110px;
  left: -70px;
  background: radial-gradient(circle, rgba(255, 180, 90, 0.28), transparent 68%);
  animation: floatSlow 15s ease-in-out infinite reverse;
}
.hero-shine {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 80px;
  z-index: -1;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.22), transparent);
  transform: translateX(-160%) skewX(-18deg);
  animation: heroShine 5.4s ease-in-out infinite;
}
.hero-top {
  display: flex;
  align-items: center;
  gap: 12px;
}
.hero-medal {
  position: relative;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  flex: none;
  border-radius: 18px;
  color: #5b3a06;
  background: linear-gradient(140deg, #fff2cf, #f3c15c 58%, #d99a2e);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.7);
  animation: badgeBounce 3.6s var(--ease-in-out) infinite;
}
.vip-hero.free .hero-medal {
  color: #eef0ff;
  background: linear-gradient(140deg, #8b90b8, #5d6290 58%, #444a72);
}
.medal-spark {
  position: absolute;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #fff6d8;
  box-shadow: 0 0 8px #ffe6a8;
  animation: starTwinkle 2s infinite;
}
.medal-spark.s1 {
  top: -6px;
  right: 4px;
}
.medal-spark.s2 {
  bottom: 0;
  left: -8px;
  animation-delay: 0.7s;
}
.medal-spark.s3 {
  top: 6px;
  left: -4px;
  width: 3px;
  height: 3px;
  animation-delay: 1.3s;
}
.hero-title {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.hero-plan {
  font-size: 22px;
  font-weight: 900;
  letter-spacing: -0.01em;
  line-height: 1.2;
  background: linear-gradient(100deg, #fff8e6, #ffe0a0 46%, #fff8e6);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: textShine 5s linear infinite;
}
.vip-hero.free .hero-plan {
  background: linear-gradient(100deg, #ffffff, #cdd3ff 46%, #ffffff);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
}
.hero-sub {
  font-size: 11.5px;
  color: rgba(255, 240, 210, 0.74);
}
.hero-ring {
  position: relative;
  width: 62px;
  height: 62px;
  flex: none;
}
.ring-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.ring-bg {
  fill: none;
  stroke: rgba(255, 255, 255, 0.16);
  stroke-width: 5;
}
.ring-fg {
  fill: none;
  stroke: #ffe2a0;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-dasharray: 169.6;
  transition: stroke-dashoffset 0.9s var(--ease-out);
  filter: drop-shadow(0 0 6px rgba(255, 214, 130, 0.6));
}
.ring-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 1px;
}
.ring-text b {
  font-size: 20px;
  font-weight: 900;
}
.ring-text small {
  font-size: 9px;
  opacity: 0.74;
}

.hero-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.hero-meta-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.085);
  border: 1px solid rgba(255, 255, 255, 0.1);
  min-width: 0;
}
.hero-meta-item small {
  font-size: 9.5px;
  letter-spacing: 0.04em;
  color: rgba(255, 240, 210, 0.6);
}
.hero-meta-item b {
  font-size: 12px;
  font-weight: 800;
  color: #fff7e6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hero-expire {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 11px;
  color: rgba(255, 240, 210, 0.68);
}
.hero-expire-track {
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}
.hero-expire-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #ffe8b0, #ffb347);
  box-shadow: 0 0 10px rgba(255, 206, 120, 0.6);
  transition: width 0.9s var(--ease-out);
  position: relative;
  overflow: hidden;
}
.hero-expire-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.7), transparent);
  animation: shimmer 1.8s infinite;
}
.hero-actions {
  display: flex;
  gap: 10px;
}
.hero-btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 44px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 800;
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease, opacity var(--dur-2) ease;
}
.hero-btn:active {
  transform: scale(0.95);
}
.hero-btn:disabled {
  opacity: 0.72;
}
.hero-btn.gold {
  color: #4a2f04;
  background: linear-gradient(120deg, #fff0c8, #f6c65e 58%, #e7a93c);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.6);
}
.hero-btn.glassy {
  color: #fff7e6;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
}

/* ---------- 通用区块 ---------- */
.block-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 26px;
}
.block-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.block-ico {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 13px;
  color: #5b3a06;
  background: linear-gradient(140deg, #ffe7b0, #edb64c);
}
.block-ico.warm {
  color: #b5521a;
  background: color-mix(in srgb, #ff8a4c 18%, transparent);
}
.block-ico.green {
  color: #0f8f64;
  background: color-mix(in srgb, #18b981 16%, transparent);
}
.block-ico.pink {
  color: #c22a6a;
  background: color-mix(in srgb, #ec4899 14%, transparent);
}
.block-ico.purple {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 14%, transparent);
}
.block-head h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  color: var(--ink);
}
.block-head p {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--muted);
}

/* 成长 */
.growth-track {
  position: relative;
  height: 10px;
  margin: 6px 4px 0;
  border-radius: 999px;
  background: var(--surface-4);
}
.growth-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--p-gradient);
  box-shadow: 0 0 12px color-mix(in srgb, var(--p-primary) 40%, transparent);
  transition: width 0.9s var(--ease-out);
  position: relative;
  overflow: hidden;
}
.growth-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  animation: shimmer 2s infinite;
}
.growth-dot {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  border-radius: 50%;
  background: var(--surface-solid);
  border: 2px solid var(--line-strong);
  transform: translateY(-50%);
  transition: border-color var(--dur-3) ease, background var(--dur-3) ease, transform var(--dur-3) var(--ease-spring);
}
.growth-dot.on {
  background: var(--p-primary);
  border-color: var(--surface-solid);
  transform: translateY(-50%) scale(1.1);
}
.growth-tips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 11px;
  color: var(--muted);
}
.growth-tips span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* 签到 */
.calendar {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}
.cal-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 8px 0 6px;
  border-radius: 16px;
  background: var(--surface-3);
  animation: popIn 0.4s var(--ease-spring) both;
  transition: background var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
}
.cal-day.checked {
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.cal-day.today {
  background: color-mix(in srgb, var(--p-primary) 16%, transparent);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--p-primary) 44%, transparent);
}
.cal-label {
  font-size: 9.5px;
  font-weight: 700;
  color: var(--muted);
}
.cal-circle {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 800;
  color: var(--ink-2);
  background: var(--surface);
  transition: transform var(--dur-3) var(--ease-spring), background var(--dur-3) ease, color var(--dur-3) ease;
}
.cal-day.checked .cal-circle {
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 4px 10px color-mix(in srgb, var(--p-primary) 36%, transparent);
  transform: rotate(-8deg);
}
.cal-day.today .cal-circle {
  animation: bob 2.6s var(--ease-in-out) infinite;
}
.cal-today-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--p-primary);
  animation: pulseSoft 1.6s infinite;
}
.checkin-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 48px;
  border-radius: 999px;
  font-size: 14.5px;
  font-weight: 800;
  color: #fff;
  background: var(--p-gradient);
  background-size: 180% 180%;
  box-shadow: var(--shadow-primary);
  animation: gradientFlow 6s ease infinite;
  transition: transform var(--dur-2) var(--ease-spring), opacity var(--dur-2) ease, box-shadow var(--dur-2) ease;
}
.checkin-btn:active {
  transform: scale(0.96);
}
.checkin-btn.done,
.checkin-btn:disabled {
  color: var(--muted);
  background: var(--surface-4);
  box-shadow: none;
  animation: none;
}
.btn-spin {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  animation: spinSlow 0.8s linear infinite;
}

/* 任务 */
.task-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.task-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 10px 11px 12px;
  border-radius: 18px;
  background: var(--surface-3);
  transition: background var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
}
.task-row.done {
  background: color-mix(in srgb, #18b981 8%, var(--surface-3));
}
.task-row.claimed {
  opacity: 0.7;
}
.task-ico {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 13px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.task-row.done .task-ico {
  color: #0f8f64;
  background: color-mix(in srgb, #18b981 16%, transparent);
}
.task-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.task-title-line {
  display: flex;
  align-items: center;
  gap: 6px;
}
.task-title-line b {
  font-size: 13.5px;
  font-weight: 800;
  color: var(--ink);
}
.task-reward {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  color: #6a4508;
  background: linear-gradient(120deg, #ffe7b0, #f0c060);
}
.task-main small {
  font-size: 11px;
  color: var(--muted);
}
.task-progress {
  position: relative;
  height: 5px;
  margin-top: 4px;
  margin-right: 40px;
  border-radius: 999px;
  background: var(--surface-4);
}
.task-progress-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--p-primary), var(--p-accent));
  transition: width 0.6s var(--ease-out);
}
.task-progress-text {
  position: absolute;
  right: -40px;
  top: -5px;
  font-size: 10px;
  font-weight: 700;
  color: var(--muted);
}
.task-btn {
  flex: none;
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  transition: transform var(--dur-2) var(--ease-spring), opacity var(--dur-2) ease;
}
.task-btn:active {
  transform: scale(0.92);
}
.task-btn.claim {
  color: #fff;
  background: var(--p-gradient);
  box-shadow: 0 5px 14px color-mix(in srgb, var(--p-primary) 34%, transparent);
  animation: breathe 2.4s ease-out infinite;
}
.task-btn.claimed {
  color: var(--muted);
  background: var(--surface-4);
}
.task-btn.go {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}

/* 兑换 */
.shop-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.shop-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 13px 12px 12px;
  border-radius: 20px;
  background: var(--surface-3);
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.shop-item:active {
  transform: scale(0.97);
}
.shop-ico {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 14px;
  margin-bottom: 4px;
  transition: transform var(--dur-3) var(--ease-spring);
}
.shop-item:active .shop-ico {
  transform: rotate(-8deg) scale(1.08);
}
.shop-item b {
  font-size: 14px;
  font-weight: 800;
  color: var(--ink);
}
.shop-item small {
  font-size: 11px;
  color: var(--muted);
  min-height: 15px;
}
.shop-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 34px;
  margin-top: 6px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 800;
  color: #5b3a06;
  background: linear-gradient(120deg, #ffe7b0, #edb64c);
  box-shadow: 0 4px 12px rgba(196, 140, 36, 0.24);
  transition: transform var(--dur-2) var(--ease-spring), opacity var(--dur-2) ease;
}
.shop-btn:active {
  transform: scale(0.95);
}
.shop-btn:disabled {
  color: var(--muted);
  background: var(--surface-4);
  box-shadow: none;
}
.shop-note {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 11px;
  color: var(--muted);
}

/* 权益 */
.benefit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.benefit {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 13px 12px 11px;
  border-radius: 20px;
  background: var(--surface-3);
  border: 1px solid transparent;
  overflow: hidden;
  transition: transform var(--dur-2) var(--ease-spring), border-color var(--dur-2) ease;
}
.benefit.unlocked {
  border-color: color-mix(in srgb, var(--p-primary) 22%, transparent);
  background: color-mix(in srgb, var(--p-primary) 7%, var(--surface-3));
}
.benefit-ico {
  position: relative;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 13px;
  margin-bottom: 4px;
  color: var(--muted);
  background: var(--surface-4);
}
.benefit.unlocked .benefit-ico {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 14%, transparent);
}
.benefit-lock {
  position: absolute;
  right: -4px;
  bottom: -4px;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: var(--muted);
  background: var(--surface-solid);
  box-shadow: var(--shadow-xs);
}
.benefit b {
  font-size: 13.5px;
  font-weight: 800;
  color: var(--ink);
}
.benefit small {
  font-size: 11px;
  line-height: 1.4;
  color: var(--muted);
  min-height: 15px;
}
.benefit-tag {
  align-self: flex-start;
  margin-top: 5px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 800;
  color: var(--muted);
  background: var(--surface-4);
}
.benefit.unlocked .benefit-tag {
  color: #0f8f64;
  background: color-mix(in srgb, #18b981 14%, transparent);
}

.vip-disclaimer {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 4px;
  font-size: 11px;
  line-height: 1.55;
  color: var(--muted-2);
}
.vip-disclaimer .ico {
  flex: none;
  margin-top: 1px;
}

@keyframes heroShine {
  0%,
  42% {
    transform: translateX(-180%) skewX(-18deg);
  }
  82%,
  100% {
    transform: translateX(520%) skewX(-18deg);
  }
}
</style>
