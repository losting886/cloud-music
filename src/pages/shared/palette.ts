import type { Palette } from './types';
import { hashString } from './format';

/**
 * 封面主色提取（纯浏览器 Canvas，带 LRU 缓存）。
 *
 * 思路：
 * 1. 以 crossOrigin=anonymous 加载封面（网易云 CDN 允许跨域），画到 48×48 画布；
 * 2. 按 4bit/通道分桶统计颜色，剔除近白、近黑与低饱和灰；
 * 3. 用「像素数 × 饱和度权重」选出主色、次色、点缀色；
 * 4. 把颜色规范到适合浅色玻璃拟态 UI 的明度/饱和度区间，
 *    并派生出浅底、墨色、柔光与渐变，供播放页 / 歌词页 / 悬浮窗统一使用。
 * 加载失败（离线、CDN 拒绝跨域）时按曲目哈希回退到精选色板，保证界面永远有色。
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const to = (v: number): string => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return { h: h * 360, s, l };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hue = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number): number => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return {
    r: Math.round(channel(hue + 1 / 3) * 255),
    g: Math.round(channel(hue) * 255),
    b: Math.round(channel(hue - 1 / 3) * 255)
  };
}

export function hexToHsl(hex: string): Hsl {
  return rgbToHsl(hexToRgb(hex));
}

export function hslToHex(hsl: Hsl): string {
  return rgbToHex(hslToRgb(hsl));
}

export function mixHex(a: string, b: string, ratio: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const t = Math.min(1, Math.max(0, ratio));
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t
  });
}

export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** 可读文字色：在深色 / 白色之间选对比度更高的那个。 */
export function readableOn(background: string): string {
  return luminance(background) > 0.5 ? '#1B1630' : '#FFFFFF';
}

interface Swatch {
  r: number;
  g: number;
  b: number;
  count: number;
}

interface Curated {
  primary: string;
  secondary: string;
  accent: string;
}

/** 精选兜底色板：与截图里的蓝紫、玫红、青绿等气质对齐。 */
const CURATED: Curated[] = [
  { primary: '#6C5CE7', secondary: '#F368A4', accent: '#4CC9F0' },
  { primary: '#2C7BE5', secondary: '#7C5CFC', accent: '#38BDF8' },
  { primary: '#EC4B86', secondary: '#FF8A5B', accent: '#B04CF0' },
  { primary: '#0FA97A', secondary: '#38BDF8', accent: '#A3E635' },
  { primary: '#D97706', secondary: '#FB7185', accent: '#7C5CFC' },
  { primary: '#8B5CF6', secondary: '#EC4899', accent: '#22D3EE' },
  { primary: '#4F46E5', secondary: '#06B6D4', accent: '#F472B6' },
  { primary: '#E11D48', secondary: '#F97316', accent: '#A855F7' }
];

function buildPalette(primaryHex: string, secondaryHex: string, accentHex: string, dominantHex: string, isDark: boolean): Palette {
  const ph = hexToHsl(primaryHex);
  const primary = hslToHex({ h: ph.h, s: Math.min(0.86, Math.max(0.5, ph.s)), l: Math.min(0.6, Math.max(0.44, ph.l)) });
  const sh = hexToHsl(secondaryHex);
  const secondary = hslToHex({ h: sh.h, s: Math.min(0.86, Math.max(0.52, sh.s)), l: Math.min(0.66, Math.max(0.5, sh.l)) });
  const ah = hexToHsl(accentHex);
  const accent = hslToHex({ h: ah.h, s: Math.min(0.88, Math.max(0.55, ah.s)), l: Math.min(0.66, Math.max(0.5, ah.l)) });
  const baseHue = hexToHsl(dominantHex).h;
  const tint = hslToHex({ h: baseHue, s: 0.52, l: 0.962 });
  const glow = hslToHex({ h: ph.h, s: 0.82, l: 0.84 });
  const ink = hslToHex({ h: baseHue, s: 0.32, l: 0.17 });
  return { primary, secondary, accent, dominant: dominantHex, tint, glow, ink, isDark };
}

export function fallbackPalette(seed: string | number): Palette {
  const index = (typeof seed === 'number' ? Math.abs(Math.trunc(seed)) : hashString(seed)) % CURATED.length;
  const c = CURATED[index];
  return buildPalette(c.primary, c.secondary, c.accent, c.primary, false);
}

export const DEFAULT_PALETTE: Palette = fallbackPalette('cloud-music-aurora');

const imageCache = new Map<string, HTMLImageElement | 'failed'>();
const paletteCache = new Map<string, Palette>();
const MAX_CACHE = 80;

function loadImage(rawUrl: string): Promise<HTMLImageElement | null> {
  // 与封面组件保持一致：http 图片升级为 https，否则会被宿主 CSP（img-src 不含 http:）拦截导致取色失败。
  const url = rawUrl.indexOf('http://') === 0 ? `https://${rawUrl.slice(7)}` : rawUrl;
  if (!url) return Promise.resolve(null);
  const cached = imageCache.get(url);
  if (cached === 'failed') return Promise.resolve(null);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (ok) {
        imageCache.set(url, image);
        if (imageCache.size > 120) {
          const first = imageCache.keys().next().value;
          if (first) imageCache.delete(first);
        }
        resolve(image);
      } else {
        imageCache.set(url, 'failed');
        resolve(null);
      }
    };
    const timer = window.setTimeout(() => finish(false), 5200);
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.decoding = 'async';
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = url;
  });
}

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function extractFromImage(image: HTMLImageElement): Palette | null {
  try {
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    const buckets = new Map<number, Swatch>();
    let totalLum = 0;
    let totalCount = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 140) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const hit = buckets.get(key);
      if (hit) {
        hit.r += r;
        hit.g += g;
        hit.b += b;
        hit.count += 1;
      } else {
        buckets.set(key, { r, g, b, count: 1 });
      }
      totalLum += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      totalCount += 1;
    }
    if (!totalCount) return null;
    const avgLum = totalLum / totalCount;

    interface Scored {
      hex: string;
      hsl: Hsl;
      score: number;
      count: number;
    }
    const scored: Scored[] = [];
    for (const bucket of buckets.values()) {
      const r = bucket.r / bucket.count;
      const g = bucket.g / bucket.count;
      const b = bucket.b / bucket.count;
      const hsl = rgbToHsl({ r, g, b });
      // 去掉近白、近黑、低饱和灰，避免背景色把主题拉灰。
      if (hsl.l > 0.94 || hsl.l < 0.07) continue;
      if (hsl.s < 0.1) continue;
      const contrastWeight = hsl.l > 0.16 && hsl.l < 0.82 ? 1 : 0.35;
      const score = bucket.count * (0.25 + hsl.s ** 1.15) * contrastWeight;
      scored.push({ hex: rgbToHex({ r, g, b }), hsl, score, count: bucket.count });
    }
    if (!scored.length) {
      // 整张封面只有黑白灰时，用整体明暗决定一个优雅的默认色。
      const base = avgLum < 0.45 ? '#6C5CE7' : '#2C7BE5';
      return buildPalette(base, '#F368A4', '#4CC9F0', base, avgLum < 0.45);
    }
    scored.sort((a, b) => b.score - a.score);
    const first = scored[0];
    const second =
      scored.find((item) => hueDistance(item.hsl.h, first.hsl.h) > 38 && item.score > first.score * 0.08) ??
      scored.find((item) => hueDistance(item.hsl.h, first.hsl.h) > 24) ??
      { ...first, hsl: { ...first.hsl, h: (first.hsl.h + 46) % 360 } };
    const accent =
      scored.find(
        (item) =>
          hueDistance(item.hsl.h, first.hsl.h) > 68 &&
          hueDistance(item.hsl.h, second.hsl.h) > 30 &&
          item.score > first.score * 0.05
      ) ?? { ...first, hsl: { ...first.hsl, h: (first.hsl.h - 62 + 360) % 360 } };

    // 让三个颜色在色相环上拉开，渐变才有层次。
    const secondaryHex = hslToHex({
      h: hueDistance(first.hsl.h, second.hsl.h) >= 26 ? second.hsl.h : (first.hsl.h + 42) % 360,
      s: Math.max(0.56, second.hsl.s),
      l: Math.min(0.64, Math.max(0.5, second.hsl.l))
    });
    const accentHex = hslToHex({
      h: hueDistance(accent.hsl.h, first.hsl.h) >= 60 ? accent.hsl.h : (first.hsl.h + 118) % 360,
      s: Math.max(0.62, accent.hsl.s),
      l: Math.min(0.66, Math.max(0.52, accent.hsl.l))
    });
    const dominant = hslToHex({ h: first.hsl.h, s: Math.min(0.9, Math.max(0.45, first.hsl.s)), l: Math.min(0.62, Math.max(0.42, first.hsl.l)) });
    return buildPalette(first.hex, secondaryHex, accentHex, dominant, avgLum < 0.36);
  } catch {
    return null;
  }
}

/** 提取封面主色；结果按 URL 缓存，失败回退到 hash 色板。 */
export async function extractPalette(url: string, seed: string | number): Promise<Palette> {
  if (!url) return fallbackPalette(seed);
  const cached = paletteCache.get(url);
  if (cached) return cached;
  const image = await loadImage(url);
  let palette: Palette | null = image ? extractFromImage(image) : null;
  if (!palette) palette = fallbackPalette(seed);
  paletteCache.set(url, palette);
  if (paletteCache.size > MAX_CACHE) {
    const first = paletteCache.keys().next().value;
    if (first) paletteCache.delete(first);
  }
  return palette;
}

/** 把色板写进 CSS 变量；组件全部通过这些变量取色，换歌时整页平滑过渡。 */
export function applyPaletteVars(palette: Palette, target: HTMLElement = document.documentElement): void {
  const style = target.style;
  style.setProperty('--p-primary', palette.primary);
  style.setProperty('--p-secondary', palette.secondary);
  style.setProperty('--p-accent', palette.accent);
  style.setProperty('--p-dominant', palette.dominant);
  style.setProperty('--p-tint', palette.tint);
  style.setProperty('--p-ink', palette.ink);
  style.setProperty('--p-glow', palette.glow);
  style.setProperty('--p-on-primary', readableOn(palette.primary));
  style.setProperty('--p-gradient', `linear-gradient(118deg, ${palette.primary} 0%, ${palette.secondary} 58%, ${palette.accent} 100%)`);
  style.setProperty('--p-gradient-soft', `linear-gradient(135deg, ${palette.primary} 0%, ${palette.secondary} 100%)`);
  style.setProperty('--p-aura', `radial-gradient(circle at 30% 30%, ${palette.primary}55, transparent 62%), radial-gradient(circle at 72% 38%, ${palette.secondary}4a, transparent 60%), radial-gradient(circle at 50% 80%, ${palette.accent}3a, transparent 64%)`);
}
