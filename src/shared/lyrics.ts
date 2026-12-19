/**
 * 歌词解析（运行时与页面共用，纯函数、无平台依赖）。
 *
 * 支持三类来源并合并成统一行模型：
 * - LRC：`[mm:ss.xxx]文本`
 * - YRC：`[行起点ms,行时长ms](字起点ms,字时长ms,0)字…`（网易云逐字歌词）
 * - 翻译 / 罗马音：`tlyric` / `romalrc` 的 LRC 文本，按时间就近合并到行
 *
 * 没有逐字数据时为每行合成词级时间轴，页面即可用同一套卡拉 OK 扫光动画。
 */

export interface LyricWord {
  /** 行内相对起始秒（绝对时间 - 行时间）。 */
  start: number;
  /** 时长（秒）。 */
  duration: number;
  text: string;
}

export interface LyricLine {
  /** 行起始时间（秒）。 */
  time: number;
  /** 行持续时间（秒），到下一行或音频结尾。 */
  duration: number;
  text: string;
  words: LyricWord[];
  /** 翻译文本。 */
  trans: string;
  /** 罗马音文本。 */
  roman: string;
}

export interface RawLyricBundle {
  lyric?: string;
  translation?: string;
  yrc?: string;
  romalrc?: string;
}

const TIME_TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

function toSeconds(min: string, sec: string, frac?: string): number {
  const ms = frac ? Number(frac.padEnd(3, '0').slice(0, 3)) : 0;
  return Number(min) * 60 + Number(sec) + ms / 1000;
}

/** 解析普通 LRC，返回按时间排序的行。 */
export function parseLrc(raw: string): Array<{ time: number; text: string }> {
  const lines: Array<{ time: number; text: string }> = [];
  if (!raw) return lines;
  for (const rawLine of raw.split(/\r?\n/)) {
    TIME_TAG.lastIndex = 0;
    const matches = [...rawLine.matchAll(TIME_TAG)];
    if (!matches.length) continue;
    const text = rawLine.replace(TIME_TAG, '').trim();
    for (const match of matches) {
      lines.push({ time: toSeconds(match[1], match[2], match[3]), text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

/** 解析 YRC 逐字歌词。 */
export function parseYrc(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  if (!raw) return lines;
  const head = /^\[(\d+),(\d+)\]/;
  const word = /\((\d+),(\d+),-?\d+\)/g;
  for (const rawLine of raw.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const headMatch = head.exec(trimmed);
    if (!headMatch) {
      // 有的版本逐字行前会带 [mm:ss.xxx] 前缀，退化为普通行处理。
      const lrc = parseLrc(trimmed);
      for (const item of lrc) {
        lines.push({ time: item.time, duration: 0, text: item.text, words: [], trans: '', roman: '' });
      }
      continue;
    }
    const lineStartMs = Number(headMatch[1]);
    const lineDurMs = Number(headMatch[2]);
    const body = trimmed.slice(headMatch[0].length);
    const words: LyricWord[] = [];
    const marks: Array<{ index: number; start: number; dur: number; markLen: number }> = [];
    word.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = word.exec(body))) {
      marks.push({ index: m.index, start: Number(m[1]), dur: Number(m[2]), markLen: m[0].length });
    }
    for (let i = 0; i < marks.length; i += 1) {
      const current = marks[i];
      const textStart = current.index + current.markLen;
      const textEnd = i + 1 < marks.length ? marks[i + 1].index : body.length;
      const text = body.slice(textStart, textEnd);
      if (!text) continue;
      const start = Math.max(0, (current.start - lineStartMs) / 1000);
      const duration = Math.max(0.02, current.dur / 1000);
      words.push({ start, duration, text });
    }
    const text = words.map((item) => item.text).join('').trim();
    if (!text) continue;
    lines.push({
      time: lineStartMs / 1000,
      duration: Math.max(0, lineDurMs / 1000),
      text,
      words,
      trans: '',
      roman: ''
    });
  }
  return lines.sort((a, b) => a.time - b.time);
}

/** 把 LRC 行按时间窗口吸附到已有行上（用于翻译 / 罗马音）。 */
function attachAuxiliary(lines: LyricLine[], raw: string, field: 'trans' | 'roman'): void {
  const aux = parseLrc(raw).filter((item) => item.text);
  if (!aux.length) return;
  let pointer = 0;
  for (const item of aux) {
    while (pointer + 1 < lines.length && lines[pointer + 1].time <= item.time + 0.12) pointer += 1;
    let best = pointer;
    if (Math.abs(lines[best].time - item.time) > 0.6 && best + 1 < lines.length) {
      if (Math.abs(lines[best + 1].time - item.time) < Math.abs(lines[best].time - item.time)) best += 1;
    }
    if (Math.abs(lines[best].time - item.time) <= 1.2) {
      lines[best][field] = lines[best][field] ? `${lines[best][field]}\n${item.text}` : item.text;
    }
  }
}

/** 估算一个文本片段的视觉宽度权重，用于给没有逐字数据的歌词分配时长。 */
function weightOf(text: string): number {
  let weight = 0;
  for (const ch of text) {
    if (/\s/.test(ch)) weight += 0.35;
    else if (/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch)) weight += 1;
    else if (/[A-Z]/.test(ch)) weight += 0.62;
    else if (/[a-z0-9]/.test(ch)) weight += 0.52;
    else weight += 0.4;
  }
  return Math.max(0.4, weight);
}

/**
 * 把一行切成「词」：中文按字、英文按单词、标点跟随前一个词、空格单列。
 * 这样扫光动画在英文歌里按单词推进，在中文歌里按字推进。
 */
export function tokenizeLine(text: string): string[] {
  const tokens: string[] = [];
  let buffer = '';
  const flush = (): void => {
    if (buffer) {
      tokens.push(buffer);
      buffer = '';
    }
  };
  for (const ch of text) {
    if (/\s/.test(ch)) {
      flush();
      tokens.push(ch);
    } else if (/[\u2E80-\u9FFF\uF900-\uFAFF]/.test(ch)) {
      flush();
      tokens.push(ch);
    } else if (/[A-Za-z0-9'’\-]/.test(ch)) {
      buffer += ch;
    } else {
      // 标点贴到前一个词后面，避免孤立的标点在扫光时闪烁。
      if (buffer) {
        buffer += ch;
      } else if (tokens.length && !/^\s+$/.test(tokens[tokens.length - 1])) {
        tokens[tokens.length - 1] += ch;
      } else {
        tokens.push(ch);
      }
    }
  }
  flush();
  return tokens;
}

function synthesizeWords(text: string, start: number, end: number): LyricWord[] {
  const tokens = tokenizeLine(text);
  if (!tokens.length) return [];
  const total = tokens.reduce((sum, item) => sum + weightOf(item), 0);
  const span = Math.max(0.4, end - start);
  let cursor = 0;
  return tokens.map((token) => {
    const ratio = weightOf(token) / total;
    const duration = Math.max(0.06, span * ratio);
    const word: LyricWord = { start: cursor, duration, text: token };
    cursor += duration;
    return word;
  });
}

/**
 * 把接口返回的歌词包解析为完整行模型。
 * 优先 YRC（逐字），再用 LRC 补齐缺失行（例如部分行没有逐字数据）。
 */
export function parseLyrics(bundle: RawLyricBundle): LyricLine[] {
  const lrcLines = parseLrc(bundle.lyric ?? '');
  const yrcLines = parseYrc(bundle.yrc ?? '');

  let lines: LyricLine[] = [];
  if (yrcLines.length) {
    const used = new Set<number>();
    lines = yrcLines.map((line) => {
      // 逐字行附近若有同时间的 LRC 行，优先采用 LRC 文本（断句/空格更规范）；
      // 容差收紧到 0.35s 并取最近的一条，避免把相邻行的文案张冠李戴。
      let hitIndex = -1;
      let hitDiff = 0.35;
      for (let i = 0; i < lrcLines.length; i += 1) {
        if (used.has(i)) continue;
        const diff = Math.abs(lrcLines[i].time - line.time);
        if (diff <= hitDiff) {
          hitDiff = diff;
          hitIndex = i;
        }
      }
      if (hitIndex >= 0) used.add(hitIndex);
      return {
        ...line,
        text: hitIndex >= 0 && lrcLines[hitIndex].text ? lrcLines[hitIndex].text : line.text
      };
    });
    // 补上 LRC 里有、YRC 里没有的行（常见于编曲信息或间奏提示）。
    // 注意：YRC 与 LRC 的时间轴常有 0.3～0.8s 的漂移，同一句歌词会因此对不上；
    // 所以这里按 1.0s 的宽窗口判断「是否已存在」，否则会把同一句歌词渲染成相邻两行。
    for (let i = 0; i < lrcLines.length; i += 1) {
      if (used.has(i)) continue;
      const item = lrcLines[i];
      if (!item.text) continue;
      if (lines.some((line) => Math.abs(line.time - item.time) <= 1.0)) continue;
      lines.push({ time: item.time, duration: 0, text: item.text, words: [], trans: '', roman: '' });
    }
    lines.sort((a, b) => a.time - b.time);
    lines = collapseDuplicates(lines);
  } else {
    lines = lrcLines
      .filter((item) => item.text)
      .map((item) => ({ time: item.time, duration: 0, text: item.text, words: [], trans: '', roman: '' }));
  }

  // 去掉开头连续的空白时间轴，保留有内容行；空文本行不能直接丢，否则会丢时间空档，
  // 所以空的 LRC 行仅作为时间锚点过滤掉，不影响后续时长计算。
  lines = lines.filter((line, index) => line.text || index === 0);

  for (let i = 0; i < lines.length; i += 1) {
    const current = lines[i];
    const next = lines[i + 1];
    const maxEnd = next ? Math.max(current.time + 0.8, next.time) : current.time + Math.max(4, Math.min(14, current.text.length * 0.38));
    if (!current.duration || current.duration <= 0) current.duration = Math.max(0.8, maxEnd - current.time);
    if (!current.words.length) current.words = synthesizeWords(current.text, current.time, current.time + current.duration);
  }

  attachAuxiliary(lines, bundle.translation ?? '', 'trans');
  attachAuxiliary(lines, bundle.romalrc ?? '', 'roman');
  lines = collapseDuplicates(lines);
  return stripLeadingCredits(lines);
}

/** 归一化一行文本用于查重：去掉空白、大小写与常见标点差异。 */
function normalizeLineText(text: string): string {
  return text.replace(/\s+/g, '').replace(/[，。、,.!！?？~～\-—"'“”‘’()（）]/g, '').toLowerCase();
}

/**
 * 合并 2 秒内内容几乎相同的相邻行。
 * 正常歌曲里同一句歌词不会在 2 秒内连唱两遍；出现这种情况通常是多来源时间轴
 * （YRC / LRC / 翻译包）重复注入。保留带逐字数据的一行，并把翻译、罗马音并回去。
 */
export function collapseDuplicates(lines: LyricLine[], windowSec = 2): LyricLine[] {
  if (lines.length < 2) return lines;
  const out: LyricLine[] = [];
  for (const line of lines) {
    const prev = out[out.length - 1];
    if (prev && line.time - prev.time <= windowSec && normalizeLineText(prev.text) === normalizeLineText(line.text) && normalizeLineText(line.text)) {
      const keepLine = line.words.length > prev.words.length ? line : prev;
      const dropLine = keepLine === line ? prev : line;
      const merged: LyricLine = {
        ...keepLine,
        time: Math.min(prev.time, line.time),
        trans: keepLine.trans || dropLine.trans,
        roman: keepLine.roman || dropLine.roman
      };
      out[out.length - 1] = merged;
      continue;
    }
    out.push(line);
  }
  return out;
}

/**
 * 去掉歌词开头连续的制作信息行（作词 / 作曲 / 编曲 / 制作人 …）。
 * 网易云会把这类信息按 0s、1s、2s 写进 LRC / YRC 开头，QQ 音乐等播放器不会把它们当作歌词滚动；
 * 只裁剪开头连续段，正文中偶尔出现的「词：…」不会被误删；整首都是制作信息时原样保留。
 */
const CREDIT_LINE =
  /^(作词|作曲|编曲|制作人|制作|词|曲|编|演唱|原唱|歌手|音乐总监|监制|出品人|出品方|出品|发行|发行人|录音师|录音|录音室|录音棚|混音师|混音|母带后期|母带|吉他|贝斯|鼓手|鼓|键盘|钢琴|小提琴|大提琴|中提琴|弦乐|和声|和声编写|配唱|统筹|企划|策划|总策划|宣传|宣发|封面设计|封面|OP|SP|ISRC|版权|未经许可|编曲制作|人声编辑|人声录音|后期|演奏|制作公司|制作统筹|制作助理|音乐制作|特别鸣谢|鸣谢|致谢|视觉设计|项目统筹|艺人统筹|音频编辑)\s*[:：/／]/i;
const CREDIT_ROLE_ONLY = /^(男|女|合|齐|独|童|伴|众人|合唱|旁白|念白|童声)$/;
const CREDIT_GENERIC = /^([^\s:：\-—/／]{1,10}|[A-Za-z][A-Za-z /&.'-]{1,26})\s*[:：]/;

/** 判断一行是否为制作信息（词曲编录混等 staff 名单），而不是要滚动的歌词。 */
function isCreditText(text: string): boolean {
  const clean = text.trim().replace(/^\[[^\]]*]\s*/, '');
  if (!clean) return false;
  if (CREDIT_LINE.test(clean)) return true;
  const hit = CREDIT_GENERIC.exec(clean);
  if (hit && !CREDIT_ROLE_ONLY.test(hit[1].trim())) return true;
  return false;
}

export function stripLeadingCredits(lines: LyricLine[]): LyricLine[] {
  let start = 0;
  while (start < lines.length && isCreditText(lines[start].text)) start += 1;
  if (start === 0 || start >= lines.length) return lines;
  return lines.slice(start);
}

/**
 * 找到 position 对应的当前行索引。
 * 以「下一行开始」作为切换点，避免前一行拖尾太久。
 */
export function findActiveLine(lines: LyricLine[], position: number, offset = 0): number {
  if (!lines.length) return -1;
  const t = position + offset;
  let low = 0;
  let high = lines.length - 1;
  let answer = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].time <= t + 0.08) {
      answer = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return answer;
}

/** 纯音乐 / 无歌词判定，给页面显示更准确的空状态。 */
export function isPureMusic(lines: LyricLine[]): boolean {
  if (!lines.length) return true;
  return lines.every((line) => /^[\[（(]?(纯音乐|钢琴曲|instrumental|music)[\]）)]?$/i.test(line.text.trim()));
}

/** 兼容旧签名：只取时间与文本。 */
export function parseLyricLines(raw: string): Array<{ time: number; text: string }> {
  return parseLrc(raw)
    .filter((item) => item.text)
    .map((item) => ({ time: item.time, text: item.text }));
}
