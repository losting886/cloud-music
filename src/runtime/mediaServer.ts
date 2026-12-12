import { createServer, type Server } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import * as nodePath from 'node:path';

/**
 * 本地媒体服务器。
 *
 * 下载好的 MP3 有几 MB，而宿主 `fs.readBinary` 单次只给 512 KiB，
 * 无法整段送进 WebView。这里用容器内的 node 起一个只读 HTTP 服务，
 * 支持 Range 请求，`<audio>` 可以直接按需拖动播放。
 *
 * 插件页 CSP 的 connect-src 与 media-src 都放行 http:，
 * App 的 AndroidManifest 也开了 usesCleartextTraffic，所以 127.0.0.1 可用。
 */
const PORT_MIN = 47600;
const PORT_MAX = 47699;

interface Running {
  server: Server;
  port: number;
  root: string;
}

let current: Running | null = null;

function contentType(file: string): string {
  if (file.endsWith('.mp3')) return 'audio/mpeg';
  if (file.endsWith('.flac')) return 'audio/flac';
  if (file.endsWith('.m4a')) return 'audio/mp4';
  if (file.endsWith('.jpg') || file.endsWith('.jpeg')) return 'image/jpeg';
  if (file.endsWith('.png')) return 'image/png';
  return 'application/octet-stream';
}

function downloadRoot(dataDir: string): string {
  const base = dataDir.replace(/\/+$/, '');
  return base.endsWith('/downloads') ? base : `${base}/downloads`;
}

function handle(root: string, req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse): void {
  try {
    const raw = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
    const name = raw.replace(/^\/+/, '');
    if (!name || name.includes('\0')) {
      res.writeHead(403).end();
      return;
    }
    // 先拼路径再规范化，确认结果仍在下载目录内；仅靠字符串查 .. 会被编码绕过。
    const file = nodePath.resolve(root, name);
    if (file !== root && !file.startsWith(`${root}${nodePath.sep}`)) {
      res.writeHead(403).end();
      return;
    }
    const info = statSync(file);
    if (!info.isFile()) {
      res.writeHead(404).end();
      return;
    }
    const type = contentType(file);
    const range = req.headers.range;
    if (range) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      const startByte = match?.[1] ? Number(match[1]) : 0;
      const endByte = match?.[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
      if (startByte >= info.size || startByte > endByte) {
        res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': type,
        'Content-Length': endByte - startByte + 1,
        'Content-Range': `bytes ${startByte}-${endByte}/${info.size}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store'
      });
      createReadStream(file, { start: startByte, end: endByte }).pipe(res);
      return;
    }
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store'
    });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
}

function start(dir: string): Promise<number> {
  const root = nodePath.resolve(dir);
  if (current && current.root === root) return Promise.resolve(current.port);
  if (current) {
    current.server.close();
    current = null;
  }
  return new Promise<number>((done, fail) => {
    let attempt = PORT_MIN;
    const tryListen = (): void => {
      const server = createServer((req, res) => handle(root, req, res));
      server.once('error', () => {
        server.close();
        attempt += 1;
        if (attempt > PORT_MAX) {
          fail(new Error('本地媒体服务器端口都被占用'));
          return;
        }
        tryListen();
      });
      server.listen(attempt, '127.0.0.1', () => {
        current = { server, port: attempt, root };
        done(attempt);
      });
    };
    tryListen();
  });
}

/** 把已下载文件名换成可播放的本地地址。 */
export async function localUrl(dataDir: string, fileName: string): Promise<string> {
  const bound = await start(downloadRoot(dataDir));
  return `http://127.0.0.1:${bound}/${encodeURIComponent(fileName)}`;
}

/** 服务器只在插件进程存活期间有效；进程退出时宿主会一并回收。 */
export function stop(): void {
  if (!current) return;
  const running = current;
  current = null;
  running.server.close();
}
