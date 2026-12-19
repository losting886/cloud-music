import { hostCall } from '@jieapi/plugin-sdk';
import type { Track } from './netease';
import * as ne from './netease';
import * as musiclib from './musiclib';

/**
 * 下载。
 *
 * 宿主 http.request 只回文本、且限 1 MiB，无法承载音频，所以改用容器内的 curl：
 * 直链由进程解析（已升级为 https），再用 curl 落盘到插件数据目录。
 *
 * 2.0 起下载管线升级为「MP3 交付」：
 * 1. 先按魔数探测实际容器（部分音源直链给的是 FLAC / M4A，直接改后缀会播不了）；
 * 2. 不是 MP3 时调用容器内 ffmpeg 转码为 320kbps MP3，并写入标题 / 歌手 / 专辑 ID3 标签；
 * 3. 原名 MP3 也会用 ffmpeg 无损补写标签（失败则原样保留）；
 * 4. 若页面提供了手机工作目录，同时导出到 `<工作目录>/CloudMusic/` 方便用户在文件管理器里找到；
 * 5. 容器内没有 ffmpeg 且源不是 MP3 时，如实保留原始格式并记录 format，绝不把 FLAC 改名成 .mp3。
 * 只下载免费曲；受限曲在解析阶段就会失败，不会写出半截文件。
 */
export interface DownloadItem {
  id: number;
  name: string;
  artist: string;
  album: string;
  path: string;
  size: number;
  createdAt: number;
  status: 'done' | 'failed';
  error?: string;
  /** 实际音频格式（mp3 / flac / m4a / wav / ogg）。 */
  format?: string;
  /** 导出到手机工作目录后的真实路径（没有工作目录或导出失败时缺省）。 */
  exportPath?: string;
}

const INDEX_PATH = 'data://downloads.json';
export const DOWNLOAD_DIR = 'data://downloads';

function safeName(text: string): string {
  return text
    .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/** POSIX shell 单引号转义，文件名里可能有单引号。 */
function sh(text: string): string {
  return `'${String(text).replace(/'/g, `'\\''`)}'`;
}

type AudioFormat = 'mp3' | 'flac' | 'm4a' | 'wav' | 'ogg' | 'other';

/** 按文件头魔数判断音频容器，不信任直链后缀。 */
export function sniffFormat(headHex: string): AudioFormat {
  const h = headHex.replace(/[^0-9a-f]/gi, '').toLowerCase();
  if (!h) return 'other';
  if (h.startsWith('494433')) return 'mp3'; // ID3
  if (h.startsWith('fffb') || h.startsWith('fff3') || h.startsWith('fffa') || h.startsWith('fff2')) return 'mp3'; // MPEG 帧同步
  if (h.startsWith('664c6143')) return 'flac';
  if (h.slice(8, 16) === '66747970') return 'm4a'; // ....ftyp
  if (h.startsWith('52494646')) return 'wav'; // RIFF
  if (h.startsWith('4f676753')) return 'ogg'; // OggS
  return 'other';
}

export async function readDownloads(): Promise<DownloadItem[]> {
  try {
    const file = await hostCall('host.fs.read', { path: INDEX_PATH });
    const parsed = JSON.parse(file.content) as DownloadItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeDownloads(items: DownloadItem[]): Promise<void> {
  await hostCall('host.fs.write', { path: INDEX_PATH, content: JSON.stringify(items) });
}

/** 数据目录在容器内的真实路径，供 curl 使用。由页面把 context().dataDir 传进来。 */
function resolveDownloadDir(dataDir: string): string {
  if (!dataDir) throw new Error('无法确定下载目录');
  return `${dataDir.replace(/\/+$/, '')}/downloads`;
}

/** 手机工作目录下的 CloudMusic 导出目录；没有工作目录时返回空串。 */
function resolveExportDir(workspace: string): string {
  const root = (workspace || '').trim().replace(/\/+$/, '');
  return root ? `${root}/CloudMusic` : '';
}

/**
 * 下载并交付一首 MP3。
 *
 * @param dataDir   插件数据目录的真实路径（容器内可见）
 * @param workspace 手机工作目录的真实路径（可选），提供时同时导出 MP3 到 `<workspace>/CloudMusic`
 */
export async function downloadTrack(
  track: Track,
  cookie: string,
  dataDir: string,
  workspace = ''
): Promise<DownloadItem> {
  const sourceUrl =
    track.source === 'library'
      ? await musiclib.vaultSongUrl(track.id)
      : (await ne.resolvePlayUrl(track.id, cookie)).url;
  const referer = track.source === 'library' ? 'https://test.300077.xyz/' : 'https://music.163.com/';
  const dir = resolveDownloadDir(dataDir);
  const exportDir = resolveExportDir(workspace);
  const base = `${safeName(track.name)} - ${safeName(track.artist)}`;
  const temp = `${dir}/.${track.id}.${Date.now()}.download`;
  const localMp3 = `${dir}/${base}.mp3`;
  const exportMp3 = exportDir ? `${exportDir}/${base}.mp3` : '';
  const workDir = dataDir.replace(/\/+$/, '');

  const cleanup = async (): Promise<void> => {
    await hostCall('host.bash', { command: `rm -f ${sh(temp)}`, timeout: 15 }).catch(() => undefined);
  };

  const fail = async (message: string): Promise<never> => {
    await cleanup();
    const items = await readDownloads();
    const failed: DownloadItem = {
      id: track.id,
      name: track.name,
      artist: track.artist,
      album: track.album,
      path: '',
      size: 0,
      createdAt: Date.now(),
      status: 'failed',
      error: message.slice(0, 200)
    };
    await writeDownloads([failed, ...items.filter((item) => item.id !== track.id)].slice(0, 500));
    throw new Error(failed.error ?? '下载失败');
  };

  // 1) 下载到临时文件（不直接写目标名，避免半截文件冒充成品）。
  const fetched = await hostCall('host.bash', {
    command:
      `mkdir -p ${sh(dir)} && rm -f ${sh(temp)} && ` +
      `code=$(curl -sS -L --max-time 240 --connect-timeout 20 -H ${sh(`Referer: ${referer}`)} ` +
      `-H 'User-Agent: Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36' ` +
      `-o ${sh(temp)} -w '%{http_code}' ${sh(sourceUrl)}); ` +
      `size=$(stat -c %s ${sh(temp)} 2>/dev/null || echo 0); echo "HTTP=$code SIZE=$size"`,
    timeout: 260
  });
  const meta = /HTTP=(\d+)\s+SIZE=(\d+)/.exec(fetched.output || '');
  const httpCode = meta ? Number(meta[1]) : 0;
  const downloadedSize = meta ? Number(meta[2]) : 0;
  if (fetched.exitCode !== 0 || httpCode >= 400 || downloadedSize < 20480) {
    return fail(`下载失败（HTTP ${httpCode || '—'}，${downloadedSize} 字节），歌曲可能已下架或需要 VIP`);
  }

  // 2) 魔数探测容器，避免把 FLAC / M4A 直接改名成 .mp3。
  const headResult = await hostCall('host.bash', {
    command: `od -An -tx1 -N12 ${sh(temp)} 2>/dev/null | tr -d ' \\n'`,
    timeout: 15
  });
  const sourceFormat = sniffFormat(headResult.output || '');
  if (sourceFormat === 'other') {
    // 再兜底看 Content-Type 无法取得时，直接交给 ffmpeg 判定。
  }

  // 3) 转码 / 打标签 / 导出，全部在一个脚本内完成，输出结构化结果。
  const fallbackExt = sourceFormat === 'other' ? 'mp3' : sourceFormat;
  const fallbackPath = `${dir}/${base}.${fallbackExt}`;
  const tags = [
    `-metadata ${sh(`title=${track.name}`)}`,
    `-metadata ${sh(`artist=${track.artist}`)}`,
    `-metadata ${sh(`album=${track.album || '未知专辑'}`)}`,
    `-metadata ${sh('comment=Cloud Music Aurora')}`,
    '-id3v2_version 3'
  ].join(' ');
  const script = [
    'set -u',
    `TMP=${sh(temp)}`,
    `OUT=${sh(localMp3)}`,
    `FALLBACK=${sh(fallbackPath)}`,
    `EXPORT=${sh(exportMp3)}`,
    'HAS_FF=0; command -v ffmpeg >/dev/null 2>&1 && HAS_FF=1',
    `SRC=${sh(sourceFormat)}`,
    'IS_MP3=0',
    'if [ "$SRC" = "mp3" ]; then',
    '  if [ "$HAS_FF" = "1" ] && ffmpeg -hide_banner -loglevel error -y -i "$TMP" -vn -c:a copy -map_metadata -1 ' +
      `${tags} "$OUT" >/dev/null 2>&1; then`,
    '    rm -f "$TMP"',
    '  else',
    '    mv -f "$TMP" "$OUT"',
    '  fi',
    '  IS_MP3=1',
    'else',
    '  if [ "$HAS_FF" = "1" ] && ffmpeg -hide_banner -loglevel error -y -i "$TMP" -vn -map_metadata -1 ' +
      `-acodec libmp3lame -b:a 320k -ar 44100 -ac 2 ${tags} "$OUT" >/dev/null 2>&1; then`,
    '    rm -f "$TMP"',
    '    IS_MP3=1',
    '  else',
    '    OUT="$FALLBACK"',
    '    mv -f "$TMP" "$OUT"',
    '    IS_MP3=0',
    '  fi',
    'fi',
    'EXPORTED=0',
    'if [ -n "$EXPORT" ] && [ -f "$OUT" ]; then',
    '  if mkdir -p "$(dirname "$EXPORT")" 2>/dev/null && cp -f "$OUT" "$EXPORT" 2>/dev/null; then EXPORTED=1; fi',
    'fi',
    'SIZE=$(stat -c %s "$OUT" 2>/dev/null || echo 0)',
    'echo "RESULT=$OUT"',
    'echo "SIZE=$SIZE"',
    'echo "MP3=$IS_MP3"',
    'echo "EXPORTED=$EXPORTED"'
  ].join('\n');

  const result = await hostCall('host.bash', { command: script, timeout: 290 });
  const outMatch = /RESULT=(.+)/.exec(result.output || '');
  const sizeMatch = /SIZE=(\d+)/.exec(result.output || '');
  const mp3Match = /MP3=(\d)/.exec(result.output || '');
  const exportedMatch = /EXPORTED=(\d)/.exec(result.output || '');
  const finalPath = outMatch ? outMatch[1].trim() : '';
  const finalSize = sizeMatch ? Number(sizeMatch[1]) : 0;
  if (result.exitCode !== 0 || !finalPath || finalSize <= 0) {
    return fail((result.output || '下载或转码失败').slice(0, 160));
  }

  const relative = finalPath.startsWith(`${workDir}/`) ? finalPath.slice(workDir.length + 1) : `${pathBasename(finalPath)}`;
  const finalExt = (relative.split('.').pop() || 'mp3').toLowerCase();
  const madeMp3 = mp3Match ? mp3Match[1] === '1' : finalExt === 'mp3';
  const exported = Boolean(exportedMatch && exportedMatch[1] === '1' && exportMp3);
  const items = await readDownloads();
  const done: DownloadItem = {
    id: track.id,
    name: track.name,
    artist: track.artist,
    album: track.album,
    path: `data://downloads/${relative}`,
    size: finalSize,
    createdAt: Date.now(),
    status: 'done',
    format: madeMp3 ? 'mp3' : finalExt,
    ...(exported ? { exportPath: exportMp3 } : {})
  };
  await writeDownloads([done, ...items.filter((item) => item.id !== track.id)].slice(0, 500));
  return done;
}

function pathBasename(file: string): string {
  const parts = file.split('/');
  return parts[parts.length - 1] || file;
}

export async function removeDownload(id: number): Promise<void> {
  const items = await readDownloads();
  const target = items.find((item) => item.id === id);
  if (target?.path) {
    await hostCall('host.fs.delete', { path: target.path }).catch(() => undefined);
  }
  // 同步移除导出到手机工作目录的副本，避免占用空间。
  if (target?.exportPath) {
    await hostCall('host.bash', { command: `rm -f ${sh(target.exportPath)}`, timeout: 15 }).catch(() => undefined);
  }
  await writeDownloads(items.filter((item) => item.id !== id));
}
