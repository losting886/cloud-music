/** 页面通用格式化与轻量工具函数。 */

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** 秒转「x 小时 y 分钟」用于听歌时长。 */
export function formatDurationCN(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 分钟';
  const total = Math.round(seconds / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h <= 0) return `${m} 分钟`;
  return `${h} 小时 ${m} 分钟`;
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 100000000) return `${(value / 100000000).toFixed(1).replace(/\.0$/, '')} 亿`;
  if (value >= 10000) return `${(value / 10000).toFixed(value >= 100000 ? 0 : 1).replace(/\.0$/, '')}w`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(value));
}

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatMonthDay(timestamp: number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

export function formatFullDate(timestamp: number): string {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatDateTime(timestamp: number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 相对时间：刚刚 / n 分钟前 / n 小时前 / n 天前 / 日期。 */
export function relativeTime(timestamp: number): string {
  if (!timestamp) return '';
  const diff = Date.now() - timestamp;
  const minute = 60000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < day * 30) return `${Math.floor(diff / day)} 天前`;
  if (diff < day * 365) return `${Math.floor(diff / (day * 30))} 个月前`;
  return formatFullDate(timestamp);
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return '夜深了';
  if (hour < 9) return '早上好';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  if (hour < 23) return '晚上好';
  return '夜深了';
}

export function weekdayCN(timestamp: number): string {
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(timestamp).getDay()];
}

/** 稳定哈希：用于在封面拿不到时挑选兜底配色。 */
export function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * 给网易云图片地址追加尺寸参数，减少流量。
 * 宿主 CSP 的 img-src 只放行 https（不含 http:），个别接口返回的 http 封面统一升级为 https，避免被拦截成破图。
 */
export function sized(url: string, size: number): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  const secure = url.indexOf('http://') === 0 ? `https://${url.slice(7)}` : url;
  if (/param=\d+y\d+/.test(secure)) return secure.replace(/param=\d+y\d+/, `param=${size}y${size}`);
  return secure + (secure.includes('?') ? '&' : '?') + `param=${size}y${size}`;
}

export function initials(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return '♪';
  return trimmed.slice(0, 1).toUpperCase();
}

export function vibrate(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // 部分 WebView 禁用了震动，忽略即可。
  }
}

/** 点按与长按的简单手势判定。 */
export function attachLongPress(element: HTMLElement, onLongPress: () => void, ms = 520): () => void {
  let timer = 0;
  let moved = false;
  const start = (event: TouchEvent): void => {
    if (event.touches.length !== 1) return;
    moved = false;
    const originX = event.touches[0].clientX;
    const originY = event.touches[0].clientY;
    timer = window.setTimeout(() => {
      if (!moved) onLongPress();
    }, ms);
    const move = (ev: TouchEvent): void => {
      const t = ev.touches[0];
      if (Math.abs(t.clientX - originX) > 8 || Math.abs(t.clientY - originY) > 8) moved = true;
    };
    const end = (): void => {
      window.clearTimeout(timer);
      element.removeEventListener('touchmove', move);
      element.removeEventListener('touchend', end);
      element.removeEventListener('touchcancel', end);
    };
    element.addEventListener('touchmove', move, { passive: true });
    element.addEventListener('touchend', end, { once: true });
    element.addEventListener('touchcancel', end, { once: true });
  };
  element.addEventListener('touchstart', start, { passive: true });
  return () => element.removeEventListener('touchstart', start);
}
