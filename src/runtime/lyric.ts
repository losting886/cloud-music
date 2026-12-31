export interface LyricLine {
  time: number;
  text: string;
  translation: string;
}

const TIME = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

function parseTimed(raw: string): Array<{ time: number; text: string }> {
  const out: Array<{ time: number; text: string }> = [];
  for (const source of raw.split(/\r?\n/)) {
    const matches = Array.from(source.matchAll(TIME));
    if (!matches.length) continue;
    const text = source.replace(TIME, '').trim();
    if (!text) continue;
    for (const match of matches) {
      const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
      out.push({ time: Number(match[1]) * 60 + Number(match[2]) + fraction, text });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

export function parseLyric(raw: string, translation = ''): LyricLine[] {
  const lines = parseTimed(raw);
  const translated = new Map(parseTimed(translation).map((line) => [line.time.toFixed(2), line.text]));
  if (lines.length) {
    return lines.map((line) => ({ ...line, translation: translated.get(line.time.toFixed(2)) ?? '' }));
  }
  const plain = raw.split(/\r?\n/).map((text) => text.trim()).filter(Boolean);
  return plain.map((text, index) => ({ time: index * 4, text, translation: '' }));
}

export function activeLyricIndex(lines: LyricLine[], position: number): number {
  if (!lines.length) return -1;
  let low = 0;
  let high = lines.length - 1;
  let answer = 0;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].time <= position + 0.15) {
      answer = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return answer;
}
