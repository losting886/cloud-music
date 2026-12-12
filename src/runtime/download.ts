import { hostCall } from '@jieapi/plugin-sdk';
import type { Track } from './netease';
import * as ne from './netease';

/**
 * 下载。
 *
 * 宿主 http.request 只回文本、且限 1 MiB，无法承载音频，所以改用容器内的 curl：
 * 直链由进程解析（已升级为 https），再用 curl 落盘到插件数据目录。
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

export async function downloadTrack(track: Track, cookie: string, dataDir: string): Promise<DownloadItem> {
  const resolved = await ne.resolvePlayUrl(track.id, cookie);
  const dir = resolveDownloadDir(dataDir);

  const filename = `${safeName(track.name)} - ${safeName(track.artist)}.mp3`;
  const target = `${dir}/${filename}`;
  const command =
    `mkdir -p '${dir}' && curl -sS -L --max-time 120 -H 'Referer: https://music.163.com/' ` +
    `-o '${target}' '${resolved.url}' && stat -c %s '${target}'`;

  const result = await hostCall('host.bash', { command, timeout: 150 });
  const size = Number.parseInt(result.output.trim().split('\n').pop() ?? '0', 10);
  const items = await readDownloads();

  if (result.exitCode !== 0 || !Number.isFinite(size) || size <= 0) {
    const failed: DownloadItem = {
      id: track.id,
      name: track.name,
      artist: track.artist,
      album: track.album,
      path: '',
      size: 0,
      createdAt: Date.now(),
      status: 'failed',
      error: (result.output || '下载失败').slice(0, 200)
    };
    await writeDownloads([failed, ...items.filter((item) => item.id !== track.id)].slice(0, 500));
    throw new Error(failed.error ?? '下载失败');
  }

  const done: DownloadItem = {
    id: track.id,
    name: track.name,
    artist: track.artist,
    album: track.album,
    path: `data://downloads/${filename}`,
    size,
    createdAt: Date.now(),
    status: 'done'
  };
  await writeDownloads([done, ...items.filter((item) => item.id !== track.id)].slice(0, 500));
  return done;
}

export async function removeDownload(id: number): Promise<void> {
  const items = await readDownloads();
  const target = items.find((item) => item.id === id);
  if (target?.path) {
    await hostCall('host.fs.delete', { path: target.path }).catch(() => undefined);
  }
  await writeDownloads(items.filter((item) => item.id !== id));
}
