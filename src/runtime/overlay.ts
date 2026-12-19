import { hostCall } from '@jieapi/plugin-sdk';

/**
 * 系统悬浮歌词窗（旧称「灵动岛」）显示设置与生命周期。
 *
 * 两种显示形态：
 * - `overlay`：系统浮层，可显示在其它应用上层，需要：
 *   1) 插件详情里单独开启该插件的「悬浮窗」授权；
 *   2) 系统「显示在其他应用上层」权限；
 * - `inApp`：应用内嵌歌词条，不需要任何权限，退到后台就看不到。
 *
 * 创建失败不抛错，而是返回中文原因与错误码，由页面展示引导步骤。
 */
export type OverlayMode = 'mini' | 'standard' | 'full';
export type OverlayVisibility = 'always' | 'foreground' | 'background';

export interface OverlaySettings {
  enabled: boolean;
  /** 用户希望的模式；实际生效模式见 effective。 */
  preferred: 'overlay' | 'inApp';
  /** 上次实际生效的模式。 */
  effective: 'overlay' | 'inApp';
  /** 上次创建浮层失败的原因（中文）。 */
  lastError: string;
  /** 上次失败的错误码，便于界面高亮对应引导。 */
  lastErrorCode: string;
  /** 最近一次成功创建的浮层 id。 */
  overlayId: string;
  /** 悬浮窗形态：迷你 / 标准 / 完整。 */
  mode: OverlayMode;
  /** 锁定后降低透明度、几乎不拦截触摸，防止误触与挡视野。 */
  locked: boolean;
  /** 锁定前记住的形态，解锁时恢复。 */
  modeBeforeLock: OverlayMode;
  showTranslation: boolean;
  showSpectrum: boolean;
  visibilityPolicy: OverlayVisibility;
  /** 悬浮窗跟随封面主色。 */
  paletteLinked: boolean;
  /** 浮层背景不透明度 0.3~1，由浮层页面读取。 */
  opacity: number;
  /** 以下为应用内歌词条的布局参数（兼容旧版设置）。 */
  offsetTop: number;
  scale: number;
  /** 旧版字段，等同 opacity。 */
  legacyOpacity: number;
}

export const OVERLAY_SURFACE = 'player';

/** 三种形态的窗口尺寸（dp），创建与 resize 都以这里为准。 */
export const OVERLAY_SIZES: Record<OverlayMode, { width: number; height: number }> = {
  mini: { width: 336, height: 84 },
  standard: { width: 356, height: 148 },
  full: { width: 368, height: 500 }
};

const SETTINGS_PATH = 'data://island.json';

function defaults(): OverlaySettings {
  return {
    enabled: true,
    preferred: 'overlay',
    effective: 'inApp',
    lastError: '',
    lastErrorCode: '',
    overlayId: '',
    mode: 'standard',
    locked: false,
    modeBeforeLock: 'standard',
    showTranslation: true,
    showSpectrum: true,
    visibilityPolicy: 'always',
    paletteLinked: true,
    opacity: 0.92,
    offsetTop: 8,
    scale: 1,
    legacyOpacity: 0.62
  };
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function asMode(value: unknown, fallback: OverlayMode): OverlayMode {
  return value === 'mini' || value === 'standard' || value === 'full' ? value : fallback;
}

function asVisibility(value: unknown): OverlayVisibility {
  return value === 'foreground' || value === 'background' ? value : 'always';
}

export async function readSettings(): Promise<OverlaySettings> {
  try {
    const file = await hostCall('host.fs.read', { path: SETTINGS_PATH });
    const parsed = JSON.parse(file.content) as Partial<OverlaySettings>;
    return {
      enabled: parsed.enabled !== false,
      preferred: parsed.preferred === 'inApp' ? 'inApp' : 'overlay',
      effective: parsed.effective === 'overlay' ? 'overlay' : 'inApp',
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : '',
      lastErrorCode: typeof parsed.lastErrorCode === 'string' ? parsed.lastErrorCode : '',
      overlayId: typeof parsed.overlayId === 'string' ? parsed.overlayId : '',
      mode: asMode(parsed.mode, 'standard'),
      locked: parsed.locked === true,
      modeBeforeLock: asMode(parsed.modeBeforeLock, asMode(parsed.mode, 'standard')),
      showTranslation: parsed.showTranslation !== false,
      showSpectrum: parsed.showSpectrum !== false,
      visibilityPolicy: asVisibility(parsed.visibilityPolicy),
      paletteLinked: parsed.paletteLinked !== false,
      opacity: clamp(parsed.opacity ?? parsed.legacyOpacity, 0.3, 1, 0.92),
      offsetTop: clamp(parsed.offsetTop, 0, 200, 8),
      scale: clamp(parsed.scale, 0.7, 1.4, 1),
      legacyOpacity: clamp(parsed.legacyOpacity, 0.2, 1, 0.62)
    };
  } catch {
    return defaults();
  }
}

async function writeSettings(next: OverlaySettings): Promise<void> {
  await hostCall('host.fs.write', { path: SETTINGS_PATH, content: JSON.stringify(next) }).catch(
    () => undefined
  );
}

export interface OverlayErrorInfo {
  code: string;
  message: string;
  /** 给用户的下一步操作提示。 */
  steps: string[];
}

/** 把宿主错误码翻译成能直接照做的中文引导。 */
export function explainOverlayError(raw: string): OverlayErrorInfo {
  const code = /OVERLAY_[A-Z_]+/.exec(raw)?.[0] ?? '';
  if (code === 'OVERLAY_NOT_DECLARED') {
    return {
      code,
      message: '当前版本未在清单中声明浮层能力',
      steps: ['请确认插件版本为 2.0.0 及以上', '重新安装最新安装包后再开启悬浮歌词']
    };
  }
  if (code === 'OVERLAY_NOT_AUTHORIZED') {
    return {
      code,
      message: '还没有开启本插件的悬浮窗授权',
      steps: ['打开 AiCode「设置 → 插件 → 云音乐」', '在权限一栏打开「悬浮窗 / 显示在其他应用上层」', '回到这里点「重新检测」']
    };
  }
  if (code === 'OVERLAY_SYSTEM_PERMISSION_MISSING') {
    return {
      code,
      message: '系统还没有允许 AiCode 显示在其他应用上层',
      steps: ['打开手机「设置 → 应用 → AiCode → 权限」', '找到「显示在其他应用上层」并允许', '回到这里点「重新检测」']
    };
  }
  if (code === 'OVERLAY_LIMIT') {
    return {
      code,
      message: '系统浮层数量已达上限',
      steps: ['先关闭其他插件的悬浮窗', '再回到这里点「重新检测」']
    };
  }
  if (code === 'OVERLAY_NOT_FOUND' || code === 'SURFACE_NOT_FOUND') {
    return {
      code,
      message: '浮层窗口不存在，已尝试重新创建',
      steps: ['点「重新检测」即可重新创建悬浮窗']
    };
  }
  if (code === 'OVERLAY_DENIED') {
    return {
      code,
      message: '宿主拒绝了本次浮层显示',
      steps: ['确认 App 处于可用状态后重试']
    };
  }
  return {
    code,
    message: raw || '悬浮窗暂不可用',
    steps: ['可在上方检查插件授权与系统权限后重试', '没有权限时仍可使用应用内歌词条']
  };
}

export interface EnsureResult {
  mode: 'overlay' | 'inApp';
  error: string;
  code: string;
  width: number;
  height: number;
}

function sizeFor(settings: OverlaySettings): { width: number; height: number } {
  if (settings.locked) return OVERLAY_SIZES.mini;
  return OVERLAY_SIZES[settings.mode];
}

/**
 * 尝试让歌词窗出现在系统浮层上。
 * 已经有一个可用浮层时复用，不重复创建；失败时记录原因并回退到应用内。
 */
export async function ensureOverlay(force = false, patch?: Partial<OverlaySettings>): Promise<EnsureResult> {
  const settings = { ...(await readSettings()), ...(patch ?? {}) };
  if (!settings.enabled) {
    return { mode: 'inApp', error: '', code: '', width: 0, height: 0 };
  }
  if (!force && settings.effective === 'inApp' && settings.lastError) {
    // 上次已经失败过，避免每次启动都重复撞一次错误。
    return { mode: 'inApp', error: settings.lastError, code: settings.lastErrorCode, width: 0, height: 0 };
  }
  const size = sizeFor(settings);
  try {
    const info = await hostCall<{
      overlayId: string;
      width: number;
      height: number;
    }>('host.overlay.create', {
      surface: OVERLAY_SURFACE,
      width: size.width,
      height: size.height,
      visibilityPolicy: settings.visibilityPolicy
    } as never);
    await writeSettings({
      ...settings,
      preferred: 'overlay',
      effective: 'overlay',
      lastError: '',
      lastErrorCode: '',
      overlayId: info?.overlayId ?? settings.overlayId
    });
    return {
      mode: 'overlay',
      error: '',
      code: '',
      width: info?.width ?? size.width,
      height: info?.height ?? size.height
    };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const info = explainOverlayError(raw);
    await writeSettings({
      ...settings,
      effective: 'inApp',
      lastError: info.message,
      lastErrorCode: info.code
    });
    return { mode: 'inApp', error: info.message, code: info.code, width: 0, height: 0 };
  }
}

export async function closeOverlay(): Promise<void> {
  await hostCall('host.overlay.close', { surface: OVERLAY_SURFACE } as never).catch(() => undefined);
  const settings = await readSettings();
  await writeSettings({ ...settings, effective: 'inApp', overlayId: '' });
}

export interface UpdatePatch extends Partial<OverlaySettings> {}

/**
 * 更新设置；如果浮层正在生效，同时更新宿主窗口的尺寸 / 显示策略。
 * 返回最新的完整设置与可选的窗口错误（例如切换形态时窗口被系统回收）。
 */
export async function updateSettings(
  patch: UpdatePatch
): Promise<{ settings: OverlaySettings; error: string; code: string }> {
  const current = await readSettings();
  const next: OverlaySettings = { ...current };

  if (typeof patch.enabled === 'boolean') next.enabled = patch.enabled;
  if (patch.preferred === 'inApp' || patch.preferred === 'overlay') next.preferred = patch.preferred;
  if (patch.mode !== undefined) next.mode = asMode(patch.mode, next.mode);
  if (typeof patch.locked === 'boolean') {
    if (patch.locked && !current.locked) next.modeBeforeLock = next.mode;
    next.locked = patch.locked;
    if (!patch.locked && patch.mode === undefined) next.mode = current.modeBeforeLock;
  }
  if (typeof patch.showTranslation === 'boolean') next.showTranslation = patch.showTranslation;
  if (typeof patch.showSpectrum === 'boolean') next.showSpectrum = patch.showSpectrum;
  if (patch.visibilityPolicy !== undefined) next.visibilityPolicy = asVisibility(patch.visibilityPolicy);
  if (typeof patch.paletteLinked === 'boolean') next.paletteLinked = patch.paletteLinked;
  if (typeof patch.opacity === 'number') next.opacity = clamp(patch.opacity, 0.3, 1, next.opacity);
  if (typeof patch.offsetTop === 'number') next.offsetTop = clamp(patch.offsetTop, 0, 200, next.offsetTop);
  if (typeof patch.scale === 'number') next.scale = clamp(patch.scale, 0.7, 1.4, next.scale);
  if (typeof patch.legacyOpacity === 'number') next.legacyOpacity = clamp(patch.legacyOpacity, 0.2, 1, next.legacyOpacity);

  if (!next.enabled) {
    await writeSettings(next);
    await closeOverlay();
    return { settings: await readSettings(), error: '', code: '' };
  }

  await writeSettings(next);

  if (next.effective === 'overlay') {
    const size = sizeFor(next);
    try {
      await hostCall('host.overlay.update', {
        overlayId: next.overlayId || undefined,
        surface: next.overlayId ? undefined : OVERLAY_SURFACE,
        width: size.width,
        height: size.height,
        visibilityPolicy: next.visibilityPolicy,
        visible: true
      } as never);
      return { settings: await readSettings(), error: '', code: '' };
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error);
      // 窗口被系统回收时尝试重建一次。
      if (/OVERLAY_NOT_FOUND|SURFACE_NOT_FOUND/.test(raw)) {
        const rebuilt = await ensureOverlay(true, next);
        if (rebuilt.mode === 'overlay') {
          return { settings: await readSettings(), error: '', code: '' };
        }
        return { settings: await readSettings(), error: rebuilt.error, code: rebuilt.code };
      }
      const info = explainOverlayError(raw);
      await writeSettings({ ...(await readSettings()), lastError: info.message, lastErrorCode: info.code });
      return { settings: await readSettings(), error: info.message, code: info.code };
    }
  }
  return { settings: await readSettings(), error: '', code: '' };
}

/** 向浮层页面推消息；未创建或未授权时静默忽略。 */
export async function postToOverlay(payload: Record<string, unknown>): Promise<void> {
  const settings = await readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== 'overlay') return;
  await hostCall('host.overlay.postMessage', {
    surface: OVERLAY_SURFACE,
    overlayId: settings.overlayId || undefined,
    payload
  } as never).catch(() => undefined);
}

/** 浮层页面主动调整自身窗口尺寸（例如展开/收起），成功后同步设置。 */
export async function resizeOverlay(
  mode: OverlayMode,
  locked: boolean
): Promise<{ settings: OverlaySettings; error: string; code: string }> {
  return updateSettings({ mode, locked });
}
