import { hostCall } from '@jieapi/plugin-sdk';

export type LyricStyle = 'glass' | 'ink' | 'minimal';
export type LyricSize = 'compact' | 'dot';

export interface OverlaySettings {
  enabled: boolean;
  effective: 'overlay' | 'off';
  lastError: string;
  style: LyricStyle;
  size: LyricSize;
  lyricSize: number;
  opacity: number;
  showTranslation: boolean;
  showSpectrum: boolean;
  showProgress: boolean;
  showCover: boolean;
  locked: boolean;
  /** 宿主返回的浮层实例 ID（`<pluginId>:<surfaceId>`），更新尺寸/关闭时必需 */
  overlayId: string;
}

export const OVERLAY_SURFACE = 'lyric';
export const OVERLAY_WIDTH = 336;
export const OVERLAY_HEIGHT = 92;
export const OVERLAY_DOT_SIZE = 56;
const SETTINGS_PATH = 'data://desktop-lyric.json';

let cache: { value: OverlaySettings; at: number } | null = null;

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function defaultOverlaySettings(): OverlaySettings {
  return {
    enabled: false,
    effective: 'off',
    lastError: '',
    style: 'glass',
    size: 'compact',
    lyricSize: 16,
    opacity: 0.9,
    showTranslation: true,
    showSpectrum: true,
    showProgress: true,
    showCover: true,
    locked: false,
    overlayId: ''
  };
}

export async function readOverlaySettings(force = false): Promise<OverlaySettings> {
  if (!force && cache && Date.now() - cache.at < 1500) return cache.value;
  let value = defaultOverlaySettings();
  try {
    const file = await hostCall('host.fs.read', { path: SETTINGS_PATH });
    const raw = JSON.parse(file.content) as Partial<OverlaySettings>;
    const base = defaultOverlaySettings();
    value = {
      enabled: raw.enabled === true,
      effective: raw.effective === 'overlay' ? 'overlay' : 'off',
      lastError: typeof raw.lastError === 'string' ? raw.lastError.slice(0, 240) : '',
      style: raw.style === 'ink' || raw.style === 'minimal' ? raw.style : base.style,
      size: raw.size === 'dot' ? 'dot' : 'compact',
      lyricSize: clamp(raw.lyricSize, 13, 22, base.lyricSize),
      opacity: clamp(raw.opacity, 0.55, 1, base.opacity),
      showTranslation: raw.showTranslation !== false,
      showSpectrum: raw.showSpectrum !== false,
      showProgress: raw.showProgress !== false,
      showCover: raw.showCover !== false,
      locked: raw.locked === true,
      overlayId: typeof raw.overlayId === 'string' ? raw.overlayId : ''
    };
  } catch { /* 首次没有配置文件 */ }
  cache = { value, at: Date.now() };
  return value;
}

export function invalidateOverlayCache(): void {
  cache = null;
}

/** 快速读取当前浮层是否真实可用（走 1.5s 缓存，避免高频读盘）。 */
export async function isOverlayActive(): Promise<boolean> {
  const s = await readOverlaySettings();
  return s.enabled && s.effective === 'overlay';
}

async function writeOverlaySettings(next: OverlaySettings): Promise<void> {
  cache = { value: next, at: Date.now() };
  await hostCall('host.fs.write', { path: SETTINGS_PATH, content: JSON.stringify(next) }).catch(() => undefined);
}

export function explainOverlayError(raw: string): string {
  if (raw.includes('OVERLAY_NOT_AUTHORIZED')) return '请先在 AiCode 插件权限中允许云音乐使用悬浮窗';
  if (raw.includes('OVERLAY_SYSTEM_PERMISSION_MISSING')) return '请在系统设置中允许 AiCode 显示在其他应用上层';
  if (raw.includes('OVERLAY_LIMIT')) return '系统悬浮窗数量已达上限，请先关闭其他浮窗';
  if (raw.includes('OVERLAY_NOT_FOUND')) return '悬浮窗已关闭，请重新开启';
  if (raw.includes('SURFACE_NOT_FOUND') || raw.includes('OVERLAY_NOT_DECLARED')) return '安装包未声明桌面歌词浮层，请更新插件';
  return raw.slice(0, 200) || '悬浮窗创建失败';
}

function errorText(error: unknown): string {
  if (error && typeof error === 'object') {
    const value = error as { code?: unknown; message?: unknown };
    return `${value.code ?? ''} ${value.message ?? ''}`.trim();
  }
  return String(error ?? '');
}

function readOverlayId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    return String(rec.overlayId ?? rec.id ?? '');
  }
  return '';
}

export interface OverlayOpenResult {
  ok: boolean;
  mode: 'overlay' | 'off';
  error: string;
  settings: OverlaySettings;
}

export async function openOverlay(): Promise<OverlayOpenResult> {
  const settings = await readOverlaySettings(true);
  const dot = settings.size === 'dot';
  try {
    const created = await hostCall('host.overlay.create', {
      surface: OVERLAY_SURFACE,
      width: dot ? OVERLAY_DOT_SIZE : OVERLAY_WIDTH,
      height: dot ? OVERLAY_DOT_SIZE : OVERLAY_HEIGHT,
      visibilityPolicy: 'always'
    } as never);
    const overlayId = readOverlayId(created) || settings.overlayId || `losting886.music:${OVERLAY_SURFACE}`;
    const next: OverlaySettings = { ...settings, enabled: true, effective: 'overlay', lastError: '', overlayId };
    await writeOverlaySettings(next);
    return { ok: true, mode: 'overlay', error: '', settings: next };
  } catch (error) {
    const message = explainOverlayError(errorText(error));
    const next: OverlaySettings = { ...settings, enabled: true, effective: 'off', lastError: message };
    await writeOverlaySettings(next);
    return { ok: false, mode: 'off', error: message, settings: next };
  }
}

export async function closeOverlay(): Promise<OverlaySettings> {
  const settings = await readOverlaySettings(true);
  const params: Record<string, string> = { surface: OVERLAY_SURFACE };
  if (settings.overlayId) params.overlayId = settings.overlayId;
  await hostCall('host.overlay.close', params as never).catch(() => undefined);
  const next: OverlaySettings = { ...settings, enabled: false, effective: 'off', lastError: '' };
  await writeOverlaySettings(next);
  return next;
}

export async function markOverlayClosed(): Promise<OverlaySettings> {
  const settings = await readOverlaySettings(true);
  const next: OverlaySettings = { ...settings, enabled: false, effective: 'off' };
  await writeOverlaySettings(next);
  return next;
}

export async function updateOverlaySettings(patch: Partial<OverlaySettings>): Promise<OverlaySettings> {
  const settings = await readOverlaySettings(true);
  const next: OverlaySettings = {
    ...settings,
    ...(typeof patch.enabled === 'boolean' ? { enabled: patch.enabled } : {}),
    ...(typeof patch.lastError === 'string' ? { lastError: patch.lastError.slice(0, 240) } : {}),
    ...(patch.style ? { style: patch.style } : {}),
    ...(patch.size ? { size: patch.size } : {}),
    ...(typeof patch.lyricSize === 'number' ? { lyricSize: clamp(patch.lyricSize, 13, 22, settings.lyricSize) } : {}),
    ...(typeof patch.opacity === 'number' ? { opacity: clamp(patch.opacity, 0.55, 1, settings.opacity) } : {}),
    ...(typeof patch.showTranslation === 'boolean' ? { showTranslation: patch.showTranslation } : {}),
    ...(typeof patch.showSpectrum === 'boolean' ? { showSpectrum: patch.showSpectrum } : {}),
    ...(typeof patch.showProgress === 'boolean' ? { showProgress: patch.showProgress } : {}),
    ...(typeof patch.showCover === 'boolean' ? { showCover: patch.showCover } : {}),
    ...(typeof patch.locked === 'boolean' ? { locked: patch.locked } : {}),
    ...(typeof patch.overlayId === 'string' && patch.overlayId ? { overlayId: patch.overlayId } : {})
  };
  await writeOverlaySettings(next);
  if (next.enabled && next.effective === 'overlay') {
    const dot = next.size === 'dot';
    // 新版宿主 overlay.update 必须带 overlayId；失败不阻塞（浮层页收到 ui.size 后会自行 resize）
    if (next.overlayId) {
      await hostCall('host.overlay.update', {
        overlayId: next.overlayId,
        width: dot ? OVERLAY_DOT_SIZE : OVERLAY_WIDTH,
        height: dot ? OVERLAY_DOT_SIZE : OVERLAY_HEIGHT
      } as never).catch(() => undefined);
    }
    await hostCall('host.overlay.postMessage', {
      ...(next.overlayId ? { overlayId: next.overlayId } : { surface: OVERLAY_SURFACE }),
      payload: { type: 'ui.size', size: next.size }
    } as never).catch(() => undefined);
  }
  if (!next.enabled) await closeOverlay();
  return next;
}
