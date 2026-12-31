import type { AudioFxPrefs, FxPreset } from './types';

export interface FxPresetInfo { id: FxPreset; label: string; hint: string }
export const FX_PRESETS: FxPresetInfo[] = [
  { id: 'flat', label: '原声', hint: '不加修饰的原汁原味' },
  { id: 'pop', label: '流行', hint: '中频人声更清晰，轻微低音' },
  { id: 'rock', label: '摇滚', hint: '两端提亮，鼓点更硬朗' },
  { id: 'vocal', label: '人声', hint: '突出 1k–3kHz 唱歌与说话' },
  { id: 'bass', label: '低音', hint: '低频下潜与弹性增强' },
  { id: 'classical', label: '古典', hint: '通透平衡，空间感稍宽' },
  { id: 'electronic', label: '电子', hint: '强节奏 + 立体声展开' },
  { id: 'surround', label: '环绕', hint: '左右缓慢摆动营造包围感' }
];

const PRESET_PARAMS: Record<FxPreset, { eq: number[]; bass: number; treble: number; surround: number }> = {
  flat: { eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0 },
  pop: { eq: [-1, 2, 4, 2, -1], bass: 2, treble: 2, surround: 10 },
  rock: { eq: [4, 1, -1, 2, 4], bass: 4, treble: 3, surround: 15 },
  vocal: { eq: [-2, 1, 5, 3, 0], bass: 0, treble: 1, surround: 0 },
  bass: { eq: [6, 3, 0, 0, 1], bass: 6, treble: 0, surround: 8 },
  classical: { eq: [2, 0, -1, 1, 3], bass: 1, treble: 2, surround: 20 },
  electronic: { eq: [4, 2, 0, 2, 4], bass: 5, treble: 4, surround: 35 },
  surround: { eq: [1, 0, 1, 0, 1], bass: 2, treble: 2, surround: 70 },
  custom: { eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0 }
};

export function presetParams(preset: FxPreset): { eq: number[]; bass: number; treble: number; surround: number } {
  const hit = PRESET_PARAMS[preset] || PRESET_PARAMS.flat;
  return { eq: hit.eq.slice(), bass: hit.bass, treble: hit.treble, surround: hit.surround };
}

export function applyPreset(fx: AudioFxPrefs, preset: FxPreset): AudioFxPrefs {
  const params = presetParams(preset);
  return { ...fx, ...params, preset };
}
