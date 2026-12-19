import { hostCall } from '@jieapi/plugin-sdk';
import * as lib from './library';

/**
 * 畅听会员（插件内权益体系）。
 *
 * 这不是网易云官方的付费会员：插件无法替用户开通黑胶 VIP，也不做任何支付。
 * 这里只维护一套「插件内」的成长与权益：
 * - 新用户自动获得 7 天畅听体验；
 * - 每日签到、听歌、收藏、分享任务获得积分；
 * - 积分可兑换插件权益时长与主题；
 * - 账号真实的网易云 VIP 类型由 account.status 单独展示，不和本站权益混淆。
 */
export interface VipState {
  plan: 'free' | 'trial' | 'plus';
  startedAt: number;
  expiresAt: number;
  points: number;
  /** 已连续签到天数。 */
  streak: number;
  totalDays: number;
  lastCheckin: string;
  checkinDates: string[];
  /** 今日已领取的任务 id。 */
  claimedTasks: string[];
  claimedDate: string;
  redeemed: string[];
  createdAt: number;
}

export interface VipTask {
  id: string;
  title: string;
  desc: string;
  reward: number;
  done: boolean;
  claimed: boolean;
  progress: number;
  target: number;
}

export interface VipCalendarDay {
  date: string;
  label: string;
  day: number;
  checked: boolean;
  today: boolean;
}

export interface VipStatus {
  plan: VipState['plan'];
  planLabel: string;
  active: boolean;
  startedAt: number;
  expiresAt: number;
  daysLeft: number;
  points: number;
  streak: number;
  totalDays: number;
  checkedToday: boolean;
  growth: number;
  level: number;
  levelLabel: string;
  nextLevelGrowth: number;
  calendar: VipCalendarDay[];
  tasks: VipTask[];
  benefits: Array<{ id: string; icon: string; title: string; desc: string; unlocked: boolean }>;
  realVipType: number;
  realVipLabel: string;
  trialDays: number;
}

const VIP_PATH = 'data://vip.json';
const TRIAL_DAYS = 7;
const DAY_MS = 24 * 3600 * 1000;
const WEEK_LABEL = ['日', '一', '二', '三', '四', '五', '六'];

function emptyState(): VipState {
  const now = Date.now();
  return {
    plan: 'trial',
    startedAt: now,
    expiresAt: now + TRIAL_DAYS * DAY_MS,
    points: 0,
    streak: 0,
    totalDays: 0,
    lastCheckin: '',
    checkinDates: [],
    claimedTasks: [],
    claimedDate: '',
    redeemed: [],
    createdAt: now
  };
}

let chain: Promise<unknown> = Promise.resolve();

async function readVip(): Promise<VipState> {
  try {
    const file = await hostCall('host.fs.read', { path: VIP_PATH });
    const parsed = JSON.parse(file.content) as Partial<VipState>;
    const base = emptyState();
    const state: VipState = {
      ...base,
      ...parsed,
      checkinDates: Array.isArray(parsed.checkinDates) ? parsed.checkinDates.slice(-120) : [],
      claimedTasks: Array.isArray(parsed.claimedTasks) ? parsed.claimedTasks : [],
      redeemed: Array.isArray(parsed.redeemed) ? parsed.redeemed : []
    };
    // 首次读取落盘，保证体验期从首次打开开始计算。
    await hostCall('host.fs.write', { path: VIP_PATH, content: JSON.stringify(state) }).catch(() => undefined);
    return state;
  } catch {
    const state = emptyState();
    await hostCall('host.fs.write', { path: VIP_PATH, content: JSON.stringify(state) }).catch(() => undefined);
    return state;
  }
}

function mutate<T>(task: (state: VipState) => Promise<T> | T): Promise<T> {
  const run = chain.then(async () => {
    const state = await readVip();
    const result = await task(state);
    await hostCall('host.fs.write', { path: VIP_PATH, content: JSON.stringify(state) }).catch(() => undefined);
    return result;
  });
  chain = run.catch(() => undefined);
  return run;
}

function isYesterday(prevKey: string, todayKey: string): boolean {
  if (!prevKey) return false;
  const prev = new Date(`${prevKey}T00:00:00`).getTime();
  const today = new Date(`${todayKey}T00:00:00`).getTime();
  return today - prev === DAY_MS;
}

function planLabel(plan: VipState['plan']): string {
  if (plan === 'plus') return '畅听会员';
  if (plan === 'trial') return '畅听体验会员';
  return '普通用户';
}

function growthOf(state: VipState): number {
  // 成长值 = 听歌分钟数折算 + 积分 + 连续签到奖励，纯本地计算。
  return Math.round(state.points * 2 + state.totalDays * 6);
}

function levelInfo(growth: number): { level: number; label: string; next: number } {
  const ladder = [0, 60, 160, 320, 560, 900, 1400, 2200];
  let level = 0;
  for (let i = 0; i < ladder.length; i += 1) {
    if (growth >= ladder[i]) level = i;
  }
  const labels = ['初听', '听友', '乐迷', '知音', '品鉴官', '收藏家', '黑胶挚友', '传奇听众'];
  const next = ladder[Math.min(level + 1, ladder.length - 1)];
  return { level: level + 1, label: labels[Math.min(level, labels.length - 1)], next };
}

export async function checkin(): Promise<VipStatus> {
  await mutate((state) => {
    const today = lib.dateKey();
    if (state.lastCheckin === today) return;
    state.streak = isYesterday(state.lastCheckin, today) ? state.streak + 1 : 1;
    state.totalDays += 1;
    state.lastCheckin = today;
    state.checkinDates.push(today);
    state.checkinDates = Array.from(new Set(state.checkinDates)).slice(-120);
    // 基础 5 分，连续签到每天多 1 分，单次封顶 12 分。
    state.points += Math.min(12, 5 + (state.streak - 1));
  });
  return getVipStatus();
}

interface TaskDef {
  id: string;
  title: string;
  desc: string;
  reward: number;
  target: number;
}

const TASKS: TaskDef[] = [
  { id: 'checkin', title: '每日签到', desc: '连续签到积分更多', reward: 5, target: 1 },
  { id: 'listen', title: '认真听歌 10 分钟', desc: '今日累计收听满 10 分钟', reward: 6, target: 600 },
  { id: 'favorite', title: '收藏一首喜欢的歌', desc: '在播放页或列表点心形', reward: 4, target: 1 },
  { id: 'play', title: '今天听满 3 首歌', desc: '播放任意 3 首不同曲目', reward: 4, target: 3 },
  { id: 'overlay', title: '开启悬浮歌词', desc: '打开一次跨应用歌词窗', reward: 3, target: 1 }
];

async function taskProgress(state: VipState): Promise<{
  values: Record<string, number>;
  tasks: VipTask[];
}> {
  const library = await lib.readLibrary();
  const today = lib.dateKey();
  const todaySeconds = library.stats.dailySeconds[today] ?? 0;
  const todayHistory = library.history.filter((item) => lib.dateKey(item.playedAt) === today);
  const distinctToday = new Set(todayHistory.map((item) => item.track.id)).size;
  const values: Record<string, number> = {
    checkin: state.lastCheckin === today ? 1 : 0,
    listen: Math.min(todaySeconds, 600),
    favorite: Math.min(library.favorites.length, 1),
    play: Math.min(distinctToday, 3),
    overlay: state.claimedTasks.includes('overlay') || state.redeemed.includes('overlay-opened') ? 1 : 0
  };
  const tasks = TASKS.map((def) => {
    const claimed = state.claimedDate === today && state.claimedTasks.includes(def.id);
    const progress = Math.min(values[def.id] ?? 0, def.target);
    return {
      id: def.id,
      title: def.title,
      desc: def.desc,
      reward: def.reward,
      done: progress >= def.target,
      claimed,
      progress,
      target: def.target
    };
  });
  return { values, tasks };
}

export async function claimTask(id: string): Promise<VipStatus> {
  const def = TASKS.find((item) => item.id === id);
  if (!def) throw new Error('任务不存在');
  await mutate(async (state) => {
    const today = lib.dateKey();
    if (state.claimedDate !== today) {
      state.claimedDate = today;
      state.claimedTasks = [];
    }
    if (state.claimedTasks.includes(id)) throw new Error('今天已经领过啦');
    const { tasks } = await taskProgress(state);
    const task = tasks.find((item) => item.id === id);
    if (!task || !task.done) throw new Error('任务还没完成');
    state.points += def.reward;
    state.claimedTasks.push(id);
  });
  return getVipStatus();
}

export interface RedeemResult {
  ok: boolean;
  message: string;
  status: VipStatus;
}

/** 积分兑换：延长畅听体验 / 兑换主题。不涉及任何真实货币。 */
export async function redeem(id: string): Promise<RedeemResult> {
  let message = '';
  await mutate((state) => {
    const now = Date.now();
    const extend = (days: number, cost: number, label: string): void => {
      if (state.points < cost) throw new Error(`积分不足，还差 ${cost - state.points} 分`);
      state.points -= cost;
      const base = state.expiresAt > now ? state.expiresAt : now;
      state.expiresAt = base + days * DAY_MS;
      state.plan = 'plus';
      if (!state.startedAt) state.startedAt = now;
      state.redeemed.push(`${id}@${now}`);
      message = `已${label}，有效期延长 ${days} 天`;
    };
    if (id === 'plus-1') extend(1, 30, '兑换 1 天畅听会员');
    else if (id === 'plus-7') extend(7, 150, '兑换 7 天畅听会员');
    else if (id === 'plus-30') extend(30, 520, '兑换 30 天畅听会员');
    else if (id === 'theme-aurora') {
      if (state.points < 20) throw new Error('积分不足，还差 ' + (20 - state.points) + ' 分');
      state.points -= 20;
      if (!state.redeemed.includes('theme-aurora')) state.redeemed.push('theme-aurora');
      message = '已解锁「极光」主题配色';
    } else {
      throw new Error('兑换项不存在');
    }
  });
  return { ok: true, message, status: await getVipStatus() };
}

export async function markOverlayOpened(): Promise<void> {
  await mutate((state) => {
    const today = lib.dateKey();
    if (state.claimedDate !== today) {
      state.claimedDate = today;
      state.claimedTasks = [];
    }
    if (!state.redeemed.includes('overlay-opened')) state.redeemed.push('overlay-opened');
  });
}

export async function getVipStatus(realVipType = -1): Promise<VipStatus> {
  const state = await readVip();
  const now = Date.now();
  const active = state.expiresAt > now;
  const plan: VipState['plan'] = active ? (state.plan === 'plus' ? 'plus' : 'trial') : 'free';
  const today = lib.dateKey();
  const { tasks } = await taskProgress(state);
  const growth = growthOf(state);
  const level = levelInfo(growth);
  const daysLeft = active ? Math.max(0, Math.ceil((state.expiresAt - now) / DAY_MS)) : 0;

  const calendar: VipCalendarDay[] = [];
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(todayDate.getTime() - (6 - i) * DAY_MS);
    const key = lib.dateKey(date.getTime());
    calendar.push({
      date: key,
      label: WEEK_LABEL[date.getDay()],
      day: date.getDate(),
      checked: state.checkinDates.includes(key),
      today: key === today
    });
  }

  let resolvedRealVip = realVipType;
  if (resolvedRealVip < 0) {
    try {
      const cookie = await import('./netease').then((mod) => mod.loadCookie());
      if (cookie) {
        const info = await import('./netease').then((mod) => mod.accountInfo(cookie));
        resolvedRealVip = info.ok ? info.vipType : 0;
      } else {
        resolvedRealVip = 0;
      }
    } catch {
      resolvedRealVip = 0;
    }
  }
  const realMap: Record<number, string> = { 0: '未开通网易云 VIP', 1: '网易云黑胶会员', 11: '网易云黑胶 VIP' };

  const unlocked = active;
  const benefits = [
    { id: 'lyric', icon: 'sparkles', title: '逐字歌词动效', desc: '卡拉 OK 扫光与渐变高亮', unlocked: true },
    { id: 'overlay', icon: 'overlay', title: '悬浮歌词窗', desc: '跨应用显示，可拖动与锁定', unlocked: true },
    { id: 'theme', icon: 'palette', title: '会员主题配色', desc: '极光主题与专属徽章', unlocked },
    { id: 'stats', icon: 'chart', title: '听歌周报', desc: '近 7 天收听趋势与排行', unlocked: true },
    { id: 'badge', icon: 'crown', title: '尊贵身份徽章', desc: '个人主页展示会员徽章', unlocked },
    { id: 'sticker', icon: 'star', title: '歌词卡片样式', desc: '更多歌词分享卡片底纹', unlocked }
  ];

  return {
    plan,
    planLabel: planLabel(plan),
    active,
    startedAt: state.startedAt,
    expiresAt: state.expiresAt,
    daysLeft,
    points: state.points,
    streak: state.streak,
    totalDays: state.totalDays,
    checkedToday: state.lastCheckin === today,
    growth,
    level: level.level,
    levelLabel: level.label,
    nextLevelGrowth: level.next,
    calendar,
    tasks,
    benefits,
    realVipType: Math.max(0, resolvedRealVip),
    realVipLabel: realMap[resolvedRealVip] ?? (resolvedRealVip > 0 ? '网易云会员' : '未开通网易云 VIP'),
    trialDays: TRIAL_DAYS
  };
}
