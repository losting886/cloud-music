import { hostCall } from '@jieapi/plugin-sdk';

export type FxPreset = 'flat' | 'pop' | 'rock' | 'vocal' | 'bass' | 'classical' | 'electronic' | 'surround' | 'custom';

export interface AudioFxPrefs {
  preset: FxPreset;
  /** 5 段均衡器（60Hz / 230Hz / 910Hz / 3600Hz / 14000Hz），单位 dB */
  eq: number[];
  /** 低音增强 0~12 dB */
  bass: number;
  /** 高音增强 0~12 dB */
  treble: number;
  /** 环绕/立体声宽度 0~100 */
  surround: number;
  /** 输出增益 0.5~1.5 */
  gain: number;
  /** 音源支持 CORS 时是否启用音效处理（关闭后始终原生直出） */
  preferEnhanced: boolean;
}

export interface UiPrefs {
  theme: 'native' | 'dark' | 'light';
  accent: 'auto' | 'coral' | 'mint' | 'blue';
  lyricSize: number;
  lyricOffset: number;
  showTranslation: boolean;
  coverAmbient: boolean;
  reduceMotion: boolean;
  audioFx: AudioFxPrefs;
}

const PATH = 'data://ui.json';
const PRESETS: FxPreset[] = ['flat', 'pop', 'rock', 'vocal', 'bass', 'classical', 'electronic', 'surround', 'custom'];
const EQ_PRESETS: Record<Exclude<FxPreset, 'custom'>, { eq: number[]; bass: number; treble: number; surround: number }> = {
  flat: { eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0 },
  pop: { eq: [-1, 2, 4, 2, -1], bass: 2, treble: 2, surround: 10 },
  rock: { eq: [4, 1, -1, 2, 4], bass: 4, treble: 3, surround: 15 },
  vocal: { eq: [-2, 1, 5, 3, 0], bass: 0, treble: 1, surround: 0 },
  bass: { eq: [6, 3, 0, 0, 1], bass: 6, treble: 0, surround: 8 },
  classical: { eq: [2, 0, -1, 1, 3], bass: 1, treble: 2, surround: 20 },
  electronic: { eq: [4, 2, 0, 2, 4], bass: 5, treble: 4, surround: 35 },
  surround: { eq: [1, 0, 1, 0, 1], bass: 2, treble: 2, surround: 70 }
};

export function presetParams(preset: FxPreset): { eq: number[]; bass: number; treble: number; surround: number } {
  if (preset === 'custom') return { eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0 };
  const hit = EQ_PRESETS[preset];
  return { eq: hit.eq.slice(), bass: hit.bass, treble: hit.treble, surround: hit.surround };
}

export function defaultAudioFx(): AudioFxPrefs {
  return { preset: 'flat', eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0, gain: 1, preferEnhanced: true };
}

export function defaults(): UiPrefs {
  return {
    theme: 'native', accent: 'auto', lyricSize: 22, lyricOffset: 0,
    showTranslation: true, coverAmbient: true, reduceMotion: false,
    audioFx: defaultAudioFx()
  };
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function normalizeFx(raw: unknown): AudioFxPrefs {
  const base = defaultAudioFx();
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Partial<AudioFxPrefs>;
  const preset = PRESETS.includes(value.preset as FxPreset) ? (value.preset as FxPreset) : 'flat';
  const presetDefaults = presetParams(preset);
  const eq = Array.isArray(value.eq) && value.eq.length === 5
    ? value.eq.map((n) => clamp(n, -12, 12, 0))
    : presetDefaults.eq;
  return {
    preset,
    eq,
    bass: clamp(value.bass, 0, 12, presetDefaults.bass),
    treble: clamp(value.treble, 0, 12, presetDefaults.treble),
    surround: clamp(value.surround, 0, 100, presetDefaults.surround),
    gain: clamp(value.gain, 0.5, 1.5, 1),
    preferEnhanced: value.preferEnhanced !== false
  };
}

export async function readUiPrefs(): Promise<UiPrefs> {
  try {
    const file = await hostCall('host.fs.read', { path: PATH });
    const raw = JSON.parse(file.content) as Partial<UiPrefs>;
    const base = defaults();
    return {
      theme: raw.theme === 'dark' || raw.theme === 'light' ? raw.theme : base.theme,
      accent: raw.accent === 'coral' || raw.accent === 'mint' || raw.accent === 'blue' ? raw.accent : base.accent,
      lyricSize: clamp(raw.lyricSize, 16, 30, base.lyricSize),
      lyricOffset: clamp(raw.lyricOffset, -2, 2, 0),
      showTranslation: raw.showTranslation !== false,
      coverAmbient: raw.coverAmbient !== false,
      reduceMotion: raw.reduceMotion === true,
      audioFx: normalizeFx(raw.audioFx)
    };
  } catch {
    return defaults();
  }
}

export async function updateUiPrefs(patch: Partial<UiPrefs>): Promise<UiPrefs> {
  const current = await readUiPrefs();
  let audioFx = current.audioFx;
  if (patch.audioFx && typeof patch.audioFx === 'object') {
    const incoming = patch.audioFx as Partial<AudioFxPrefs>;
    const nextPreset = incoming.preset && PRESETS.includes(incoming.preset) ? incoming.preset : audioFx.preset;
    const presetDefaults = incoming.preset && incoming.preset !== audioFx.preset ? presetParams(nextPreset) : null;
    audioFx = normalizeFx({
      ...audioFx,
      ...incoming,
      preset: nextPreset,
      ...(presetDefaults ? presetDefaults : {})
    });
  }
  const next: UiPrefs = {
    ...current,
    ...(patch.theme ? { theme: patch.theme } : {}),
    ...(patch.accent ? { accent: patch.accent } : {}),
    ...(typeof patch.lyricSize === 'number' ? { lyricSize: clamp(patch.lyricSize, 16, 30, current.lyricSize) } : {}),
    ...(typeof patch.lyricOffset === 'number' ? { lyricOffset: clamp(patch.lyricOffset, -2, 2, current.lyricOffset) } : {}),
    ...(typeof patch.showTranslation === 'boolean' ? { showTranslation: patch.showTranslation } : {}),
    ...(typeof patch.coverAmbient === 'boolean' ? { coverAmbient: patch.coverAmbient } : {}),
    ...(typeof patch.reduceMotion === 'boolean' ? { reduceMotion: patch.reduceMotion } : {}),
    audioFx
  };
  await hostCall('host.fs.write', { path: PATH, content: JSON.stringify(next) });
  return next;
}
