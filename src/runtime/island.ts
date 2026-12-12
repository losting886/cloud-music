import { hostCall } from '@jieapi/plugin-sdk';

/**
 * 灵动岛显示设置。
 *
 * 两种模式：
 * - `overlay`：系统浮层，可显示在其它应用上层，需要宿主授权 + 系统「显示在其他应用上层」权限；
 * - `inApp`：应用内嵌，不需要任何权限，退到后台就看不到。
 *
 * 默认优先用 overlay，创建失败（无权限）时自动回退到 inApp，
 * 并把回退结果记下来，下次进入直接按 inApp 渲染，避免每次都先失败一遍。
 */
export type IslandMode = 'overlay' | 'inApp';

export interface IslandSettings {
  enabled: boolean;
  /** 用户希望的模式；实际生效模式见 [effective]。 */
  preferred: IslandMode;
  /** 上次实际生效的模式。 */
  effective: IslandMode;
  /** 上次创建浮层失败的原因，用于界面提示。 */
  lastError: string;
  /** 距离屏幕顶部的偏移，单位 px。 */
  offsetTop: number;
  /** 缩放比例，1 为默认。 */
  scale: number;
  /** 胶囊不透明度，0.3~1。 */
  opacity: number;
}

const SETTINGS_PATH = 'data://island.json';
const SURFACE_ID = 'player';

function defaults(): IslandSettings {
  return {
    enabled: true,
    preferred: 'overlay',
    effective: 'inApp',
    lastError: '',
    offsetTop: 8,
    scale: 1,
    opacity: 0.62
  };
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export async function readSettings(): Promise<IslandSettings> {
  try {
    const file = await hostCall('host.fs.read', { path: SETTINGS_PATH });
    const parsed = JSON.parse(file.content) as Partial<IslandSettings>;
    return {
      enabled: parsed.enabled !== false,
      preferred: parsed.preferred === 'inApp' ? 'inApp' : 'overlay',
      effective: parsed.effective === 'overlay' ? 'overlay' : 'inApp',
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : '',
      offsetTop: clamp(parsed.offsetTop, 0, 200, 8),
      scale: clamp(parsed.scale, 0.6, 1.6, 1),
      opacity: clamp(parsed.opacity, 0.2, 1, 0.62)
    };
  } catch {
    return defaults();
  }
}

async function writeSettings(next: IslandSettings): Promise<void> {
  await hostCall('host.fs.write', { path: SETTINGS_PATH, content: JSON.stringify(next) }).catch(
    () => undefined
  );
}

/** 把英文错误码翻译成能直接照做的中文。 */
function explain(raw: string): string {
  if (raw.includes('OVERLAY_NOT_AUTHORIZED')) {
    return '未授权悬浮窗：设置 → 插件 → 云音乐 → 权限 → 打开「悬浮窗」';
  }
  if (raw.includes('OVERLAY_SYSTEM_PERMISSION_MISSING')) {
    return '缺少系统权限：设置 → 软件权限 → 允许 AiCode「显示在其他应用上层」';
  }
  if (raw.includes('OVERLAY_LIMIT')) return '悬浮窗数量已达上限，请先关闭其它插件的浮层';
  if (raw.includes('OVERLAY_NOT_FOUND')) return '浮层窗口不存在，已重建';
  return raw || '悬浮窗不可用';
}

export interface EnsureResult {
  mode: IslandMode;
  error: string;
}

/**
 * 尝试让灵动岛出现在系统浮层上。
 *
 * 已经有一个可用的浮层时直接复用，不重复创建。
 * 创建失败不抛错，而是返回回退结果，由页面决定是否提示。
 */
export async function ensureOverlay(force = false): Promise<EnsureResult> {
  const settings = await readSettings();
  if (!settings.enabled) return { mode: 'inApp', error: '' };
  if (!force && settings.effective === 'inApp' && settings.lastError) {
    // 上次已经失败过，别每次都重试一遍拖慢启动。
    return { mode: 'inApp', error: settings.lastError };
  }
  try {
    await hostCall('host.overlay.create', {
      surface: SURFACE_ID,
      visibilityPolicy: 'always'
    } as never);
    await writeSettings({ ...settings, preferred: 'overlay', effective: 'overlay', lastError: '' });
    return { mode: 'overlay', error: '' };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const message = explain(raw);
    await writeSettings({ ...settings, effective: 'inApp', lastError: message });
    return { mode: 'inApp', error: message };
  }
}

export async function closeOverlay(): Promise<void> {
  await hostCall('host.overlay.close', { surface: SURFACE_ID } as never).catch(() => undefined);
  const settings = await readSettings();
  await writeSettings({ ...settings, effective: 'inApp' });
}

/** 设置开关与偏好；关闭时同时收起已打开的浮层。 */
export async function updateSettings(patch: Partial<IslandSettings>): Promise<IslandSettings> {
  const settings = await readSettings();
  const next: IslandSettings = { ...settings, ...patch };
  await writeSettings(next);
  if (!next.enabled) await closeOverlay();
  return next;
}

export const ISLAND_SURFACE = SURFACE_ID;
