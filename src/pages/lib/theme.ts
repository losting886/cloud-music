import type { AudioFxPrefs, CoverPalette, UiPrefs } from './types';

export type { CoverPalette, UiPrefs, AudioFxPrefs };

export const defaultFx: AudioFxPrefs = {
  preset: 'flat', eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0, gain: 1, preferEnhanced: true
};

export const defaultUi: UiPrefs = {
  theme: 'native',
  accent: 'auto',
  lyricSize: 22,
  lyricOffset: 0,
  showTranslation: true,
  coverAmbient: true,
  reduceMotion: false,
  audioFx: { ...defaultFx }
};

/* ── 颜色空间工具：sRGB ↔ OKLab ↔ OKLCH（感知均匀，取色更和谐） ── */

interface Oklch { L: number; C: number; h: number }

function srgbToLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(v: number): number {
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

export function rgbToOklch(r: number, g: number, b: number): Oklch {
  const lr = srgbToLinear(r / 255);
  const lg = srgbToLinear(g / 255);
  const lb = srgbToLinear(b / 255);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(A * A + B * B);
  let h = (Math.atan2(B, A) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}

function oklabToLinearRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
}

function oklchToHex(L: number, C: number, h: number): string {
  const rad = (h * Math.PI) / 180;
  let l = clampN(L, 0, 1);
  let c = Math.max(0, C);
  // 色域裁剪：逐次降彩度直到 sRGB 三通道落回 [0,1]
  let rgb: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 14; i += 1) {
    rgb = oklabToLinearRgb(l, c * Math.cos(rad), c * Math.sin(rad));
    const inGamut = rgb.every((v) => v >= -0.002 && v <= 1.002);
    if (inGamut) break;
    c *= 0.9;
  }
  const [r, g, b] = rgb.map((v) => Math.round(clampN(linearToSrgb(clampN(v, 0, 1)), 0, 1) * 255));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function clampN(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function rgb(hex: string): string {
  const raw = (hex || '').replace('#', '');
  if (raw.length !== 6) return '255, 107, 107';
  return [0, 2, 4].map((index) => parseInt(raw.slice(index, index + 2), 16)).join(', ');
}

export function readableOn(hex: string): string {
  const raw = (hex || '').replace('#', '');
  if (raw.length !== 6) return '#ffffff';
  const values = [0, 2, 4].map((index) => srgbToLinear(parseInt(raw.slice(index, index + 2), 16) / 255));
  const luminance = 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
  return luminance > 0.42 ? '#0b0e18' : '#ffffff';
}

/** 判断任意 CSS 颜色字符串（hex / rgb）是否为深色 */
export function isColorDark(color: string): boolean {
  const text = (color || '').trim();
  let r = 0; let g = 0; let b = 0;
  const hex = /^#([0-9a-f]{6})$/i.exec(text);
  if (hex) {
    r = parseInt(hex[1].slice(0, 2), 16);
    g = parseInt(hex[1].slice(2, 4), 16);
    b = parseInt(hex[1].slice(4, 6), 16);
  } else {
    const nums = text.match(/\d+(\.\d+)?/g);
    if (!nums || nums.length < 3) return true;
    r = Number(nums[0]); g = Number(nums[1]); b = Number(nums[2]);
  }
  const lum = 0.2126 * srgbToLinear(r / 255) + 0.7152 * srgbToLinear(g / 255) + 0.0722 * srgbToLinear(b / 255);
  return lum < 0.42;
}

/* ── 封面取色（OKLCH 聚类，输出主色/次色/第三色/点缀/光晕/深底/表面 7 色） ── */

interface ColorBucket {
  weight: number;
  x: number; // 色相单位向量加权和
  y: number;
  L: number;
  C: number;
  hue: number;
}

const paletteCache = new Map<string, CoverPalette | null>();

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function loadImageElement(src: string, cors: boolean, timeoutMs = 4500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: HTMLImageElement | null): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    const image = new Image();
    if (cors) image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.decoding = 'async';
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = src;
  });
}

async function proxyCover(url: string): Promise<string | null> {
  try {
    const api = (window as unknown as { aicode?: { invoke?: <T>(h: string, a: Record<string, unknown>) => Promise<T> } }).aicode;
    if (!api || typeof api.invoke !== 'function') return null;
    const res = await api.invoke<{ dataUrl?: string }>('cover.proxy', { url });
    return res && typeof res.dataUrl === 'string' && res.dataUrl.startsWith('data:image/') ? res.dataUrl : null;
  } catch {
    return null;
  }
}

function samplePixels(image: CanvasImageSource): ImageData | null {
  try {
    const size = 56;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, size, size);
    return context.getImageData(0, 0, size, size);
  } catch {
    return null;
  }
}

function buildPalette(data: ImageData, light: boolean): CoverPalette | null {
  const buckets = new Map<number, ColorBucket>();
  let totalPixels = 0;
  let neutralL = 0;
  let neutralC = 0;
  let neutralN = 0;
  for (let i = 0; i < data.data.length; i += 4) {
    const a = data.data[i + 3];
    if (a < 150) continue;
    const r = data.data[i]; const g = data.data[i + 1]; const b = data.data[i + 2];
    const { L, C, h } = rgbToOklch(r, g, b);
    totalPixels += 1;
    // 近黑近白像素归入中性，不参与色相竞争，但记录平均明度
    if (C < 0.028 || L < 0.12 || L > 0.97) {
      neutralL += L; neutralC += C; neutralN += 1;
      continue;
    }
    const bucketIndex = Math.floor((h / 360) * 18) % 18;
    const rad = (h * Math.PI) / 180;
    // 权重：面积 × 彩度 × 中间明度偏好（太暗/太亮降权）
    const lWeight = 0.45 + 0.55 * (1 - Math.min(1, Math.abs(L - 0.58) / 0.45));
    const weight = Math.pow(C, 0.75) * lWeight + 0.001;
    const entry = buckets.get(bucketIndex) ?? { weight: 0, x: 0, y: 0, L: 0, C: 0, hue: 0 };
    entry.weight += weight;
    entry.x += Math.cos(rad) * weight;
    entry.y += Math.sin(rad) * weight;
    entry.L += L * weight;
    entry.C += C * weight;
    buckets.set(bucketIndex, entry);
  }
  if (!totalPixels) return null;

  interface Cand { hue: number; L: number; C: number; weight: number }
  const candidates: Cand[] = [...buckets.values()].map((bucket) => ({
    hue: (Math.atan2(bucket.y, bucket.x) * 180) / Math.PI + 360,
    L: clampN(bucket.L / bucket.weight, 0.2, 0.92),
    C: clampN(bucket.C / bucket.weight, 0.03, 0.22),
    weight: bucket.weight
  })).sort((a, b) => b.weight - a.weight);

  const hasChroma = candidates.length > 0;

  let primaryHue = 214;
  let primaryC = 0.09;
  if (hasChroma) {
    const top = candidates[0];
    primaryHue = top.hue % 360;
    primaryC = clampN(Math.max(top.C, 0.085), 0.085, 0.17);
  }
  const primaryL = light ? 0.52 : 0.72;
  const primary = oklchToHex(primaryL, primaryC, primaryHue);

  const pickDistinct = (minDist: number, exclude: number[], fallbackRotate: number, fallbackC: number): { h: number; c: number } => {
    for (const c of candidates) {
      const h = c.hue % 360;
      if (exclude.every((e) => hueDistance(h, e) >= minDist)) return { h, c: clampN(c.C, 0.06, 0.17) };
    }
    return { h: (primaryHue + fallbackRotate) % 360, c: fallbackC };
  };

  const second = pickDistinct(42, [primaryHue], 38, clampN(primaryC * 0.95, 0.07, 0.15));
  const third = pickDistinct(30, [primaryHue, second.h], 34, clampN(primaryC * 0.8, 0.06, 0.13));
  // 点缀色：优先取全图彩度最高且色相明显不同的桶
  const accentCand = [...candidates]
    .filter((c) => hueDistance(c.hue % 360, primaryHue) >= 28)
    .sort((a, b) => (b.C * Math.pow(b.weight, 0.18)) - (a.C * Math.pow(a.weight, 0.18)))[0];
  const accentHue = accentCand ? accentCand.hue % 360 : (primaryHue + 158) % 360;
  const accentC = accentCand ? clampN(Math.max(accentCand.C * 1.15, 0.1), 0.1, 0.2) : clampN(primaryC + 0.05, 0.1, 0.19);

  const secondary = oklchToHex(light ? 0.56 : 0.7, second.c, second.h);
  const tertiary = oklchToHex(light ? 0.6 : 0.67, third.c, third.h);
  const accent = oklchToHex(light ? 0.54 : 0.7, accentC, accentHue);
  const glow = oklchToHex(light ? 0.74 : 0.82, clampN(accentC, 0.08, 0.16), accentHue);
  const deep = oklchToHex(light ? 0.24 : 0.16, clampN(primaryC * 0.55, 0.02, 0.075), primaryHue);
  const surface = oklchToHex(light ? 0.958 : 0.155, 0.018, primaryHue);
  const text = light ? oklchToHex(0.2, 0.03, primaryHue) : oklchToHex(0.95, 0.018, primaryHue);

  return {
    primary,
    secondary,
    tertiary,
    accent,
    glow,
    deep,
    surface,
    onPrimary: readableOn(primary),
    text,
    primaryRgb: rgb(primary),
    secondaryRgb: rgb(secondary),
    accentRgb: rgb(accent),
    gradient: [deep, primary, glow],
    swatches: [primary, secondary, accent, tertiary, glow, deep, surface]
  };
}

export async function extractCoverPalette(url: string, light: boolean): Promise<CoverPalette | null> {
  if (!url) return null;
  // 只请求小尺寸封面，减少取色下载体积
  const sized = url + (url.includes('?') ? '&' : '?') + 'param=160y160';
  const key = `${light ? 'l' : 'd'}:${sized}`;
  if (paletteCache.has(key)) return paletteCache.get(key) ?? null;

  let image: HTMLImageElement | null = await loadImageElement(sized, true, 3500);
  let pixels: ImageData | null = null;
  if (image) pixels = samplePixels(image);

  if (!pixels) {
    // 直连被 CORS/防盗链拦住：走后端代理拿到 data URL 再尝试（后端返回同源 data image，不会污染 canvas）
    const dataUrl = await proxyCover(sized);
    if (dataUrl) {
      image = await loadImageElement(dataUrl, false, 3500);
      if (image) pixels = samplePixels(image);
    }
  }

  const palette = pixels ? buildPalette(pixels, light) : null;
  if (paletteCache.size > 80) paletteCache.delete(paletteCache.keys().next().value as string);
  paletteCache.set(key, palette);
  return palette;
}

/** 把调色板写入根节点 CSS 变量；null 时清除，回落到默认强调色 */
export function applyPaletteVars(palette: CoverPalette | null): void {
  const style = document.documentElement.style;
  if (!palette) {
    for (const key of ['--cover-primary', '--cover-primary-rgb', '--cover-secondary', '--cover-secondary-rgb', '--cover-tertiary', '--cover-accent', '--cover-accent-rgb', '--cover-glow', '--cover-deep', '--cover-surface', '--cover-on-primary', '--cover-text', '--cover-gradient']) {
      style.removeProperty(key);
    }
    return;
  }
  style.setProperty('--cover-primary', palette.primary);
  style.setProperty('--cover-primary-rgb', palette.primaryRgb);
  style.setProperty('--cover-secondary', palette.secondary);
  style.setProperty('--cover-secondary-rgb', palette.secondaryRgb);
  style.setProperty('--cover-tertiary', palette.tertiary);
  style.setProperty('--cover-accent', palette.accent);
  style.setProperty('--cover-accent-rgb', palette.accentRgb);
  style.setProperty('--cover-glow', palette.glow);
  style.setProperty('--cover-deep', palette.deep);
  style.setProperty('--cover-surface', palette.surface);
  style.setProperty('--cover-on-primary', palette.onPrimary);
  style.setProperty('--cover-text', palette.text);
  style.setProperty('--cover-gradient', `linear-gradient(135deg, ${palette.gradient[0]}, ${palette.gradient[1]} 52%, ${palette.gradient[2]})`);
}

export function applyUi(root: HTMLElement, prefs: UiPrefs, nativeLight: boolean): void {
  const light = prefs.theme === 'light' || (prefs.theme === 'native' && nativeLight);
  root.dataset.scheme = light ? 'light' : 'dark';
  root.dataset.accent = prefs.accent;
  root.dataset.reduceMotion = prefs.reduceMotion ? '1' : '0';
}
