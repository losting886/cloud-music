import type { QualityLevel } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function fmtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function fmtCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 100000000) return `${(value / 100000000).toFixed(1)}亿`;
  if (value >= 10000) return `${(value / 10000).toFixed(1)}万`;
  return String(Math.round(value));
}

export function fmtDate(timestamp: number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
}

export function timeAgo(timestamp: number): string {
  const diff = Math.max(0, Date.now() - timestamp);
  const minute = 60000;
  if (diff < minute) return '刚刚';
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} 小时前`;
  if (diff < 30 * 24 * 60 * minute) return `${Math.floor(diff / (24 * 60 * minute))} 天前`;
  return fmtDate(timestamp);
}

/** 评论时间：今天显示 HH:mm，今年显示 MM-DD，往年显示 YYYY-MM-DD */
export function fmtCommentTime(timestamp: number, fallback = ''): string {
  if (!timestamp) return fallback || '';
  const date = new Date(timestamp);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  if (sameDay) return `今天 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const diff = now.getTime() - timestamp;
  if (diff > 0 && diff < 24 * 3600 * 1000) return `昨天 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (date.getFullYear() === now.getFullYear()) return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const QUALITY_LABEL: Record<QualityLevel, string> = {
  standard: '标准',
  higher: '较高',
  exhigh: '极高',
  lossless: '无损',
  hires: 'Hi-Res'
};

export const QUALITY_DESC: Record<QualityLevel, string> = {
  standard: '128K · 最省流量，兼容性最好',
  higher: '192K · 日常均衡',
  exhigh: '320K · 高品质 MP3',
  lossless: 'FLAC 无损 · 需黑胶 VIP',
  hires: 'Hi-Res 24bit · 需黑金/超清母带权益'
};

export const QUALITY_LEVELS: QualityLevel[] = ['standard', 'higher', 'exhigh', 'lossless', 'hires'];

export function fmtQuality(quality: QualityLevel | string): string {
  return QUALITY_LABEL[(quality as QualityLevel)] || '标准';
}

/** 把底层异常翻译成用户能照着做的提示。 */
export function errorText(error: unknown): string {
  if (error && typeof error === 'object') {
    const value = error as { message?: unknown; code?: unknown };
    const msg = typeof value.message === 'string' ? value.message : '';
    const code = typeof value.code === 'string' ? value.code : '';
    const raw = msg || code;
    if (!raw) return '操作失败，请重试';
    if (/Failed to fetch|NetworkError|network|TIMEOUT|timeout|ECONN|ENOTFOUND/i.test(raw)) {
      return '网络连接异常，请检查网络后重试';
    }
    if (/-462/.test(raw)) return '触发了网易云安全验证，请稍后再试';
    if (/301|未登录|请先登录|登录状态已失效/.test(raw)) return '需要登录网易云账号';
    if (/ENOENT|not found|不存在/i.test(raw)) return '内容不存在或已下架';
    if (/IPC_LIMIT|超出上限|EPIPE/i.test(raw)) return '后台服务繁忙，请稍后重试';
    return raw.slice(0, 180);
  }
  const text = String(error ?? '');
  return text ? text.slice(0, 180) : '操作失败，请重试';
}
