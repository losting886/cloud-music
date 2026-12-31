import { readFile, writeFile, stat, mkdir, rm, cp, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const manifest = JSON.parse(await readFile(path.join(root, 'plugin.json'), 'utf8'));
const version = manifest.version;
const outDir = path.resolve(root, '..');
const installZip = path.join(outDir, `${manifest.id}_${version}.zip`);
const sourceZip = path.join(outDir, `cloud-music-${version}-source.zip`);
const installFiles = ['plugin.json', 'dist', 'schemas', 'skills', 'icons'];
const sourceFiles = ['plugin.json', 'package.json', 'tsconfig.json', 'build.mjs', 'build-pages.mjs', 'package.mjs', 'src', 'schemas', 'skills', 'icons', 'types'];
const NOTICE_NAME = '重要说明-请勿直接导入源码包.txt';
const NOTICE = [
  '【重要说明】这是一个源码包，不是插件安装包！',
  '',
  '如果你把这个 zip 直接导入 AiCode，会报「清单引用的文件不存在」之类的错误，',
  '因为源码包根目录套了一层文件夹、且不含构建产物 dist/。',
  '',
  '安装插件请使用安装包：losting886.music_' + version + '.zip（zip 根目录直接是 plugin.json）。',
  '',
  '本源码包的用法：',
  '  1. 解压 cloud-music-' + version + '-source/ 文件夹；',
  '  2. 进入文件夹执行 npm install && npm run build（或 node build.mjs --minify）；',
  '  3. 再执行 node package.mjs 生成安装包。',
  '',
  '版本: ' + version + '  插件: ' + manifest.id,
].join('\n');

async function exists(file) {
  try { await stat(file); return true; } catch { return false; }
}

/** 从 manifest 递归抽取所有文件引用（字段名指向文件路径的：page/file/entry/icon/inputSchema） */
function collectManifestRefs(node, refs = []) {
  if (Array.isArray(node)) {
    for (const item of node) collectManifestRefs(item, refs);
    return refs;
  }
  if (node && typeof node === 'object') {
    const FILE_FIELDS = ['page', 'file', 'entry', 'icon', 'inputSchema'];
    for (const [key, value] of Object.entries(node)) {
      if (FILE_FIELDS.includes(key) && typeof value === 'string' && !value.startsWith('http') && value.includes('/')) refs.push(value);
      else if (typeof value === 'object') collectManifestRefs(value, refs);
    }
  }
  return refs;
}

/** 收集 dist/pages/*.html 引用的相对资源（./assets/...） */
async function collectPageAssets(pagesDir, refs = []) {
  let entries;
  try { entries = await readdir(pagesDir, { withFileTypes: true }); } catch { return refs; }
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const html = await readFile(path.join(pagesDir, entry.name), 'utf8');
    for (const m of html.matchAll(/(?:src|href)="(\.?\/[^"]+)"/g)) {
      const ref = m[1];
      if (!ref.startsWith('/__aicode/')) refs.push(path.join('dist/pages', path.normalize(ref.replace(/^\.\//, ''))));
    }
  }
  return refs;
}

async function verifyZip(zipPath) {
  const check = spawnSync('unzip', ['-t', zipPath], { encoding: 'utf8' });
  if (check.status !== 0) throw new Error(check.stderr || `压缩包校验失败: ${zipPath}`);
  const list = spawnSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' });
  if (list.status !== 0) throw new Error(list.stderr || `读取压缩包条目失败: ${zipPath}`);
  return new Set(list.stdout.split(/\r?\n/).filter(Boolean));
}

async function pack(files, destination) {
  await rm(destination, { force: true });
  const missing = [];
  for (const file of files) if (!(await exists(path.join(root, file)))) missing.push(file);
  if (missing.length) throw new Error(`打包缺少文件: ${missing.join(', ')}`);
  const zip = spawnSync('zip', ['-q', '-r', destination, ...files], { cwd: root, encoding: 'utf8' });
  if (zip.status !== 0) throw new Error(zip.stderr || `zip 打包失败: ${destination}`);
}

// ── 安装包 ──
await pack(installFiles, installZip);
{
  const entries = await verifyZip(installZip);
  const refs = collectManifestRefs(manifest).map((r) => path.normalize(r));
  refs.push(...await collectPageAssets(path.join(root, 'dist/pages')));
  const missing = refs.filter((r) => !entries.has(r));
  if (missing.length) throw new Error(`安装包自检失败，manifest 引用的文件不在 zip 内: ${missing.join(', ')}`);
  console.log(`✓ 安装包自检通过: manifest 全部 ${refs.length} 处引用都在 zip 内`);
}

// ── 源码包（外层套文件夹 + 防误导入说明） ──
{
  const folder = `cloud-music-${version}-source`;
  const stage = path.join(outDir, `.pkg-stage-${version}`);
  await rm(stage, { recursive: true, force: true });
  await mkdir(path.join(stage, folder), { recursive: true });
  for (const file of sourceFiles) {
    await cp(path.join(root, file), path.join(stage, folder, file), { recursive: true });
  }
  await writeFile(path.join(stage, folder, NOTICE_NAME), NOTICE, 'utf8');
  await rm(sourceZip, { force: true });
  const zip = spawnSync('zip', ['-q', '-r', sourceZip, folder], { cwd: stage, encoding: 'utf8' });
  if (zip.status !== 0) throw new Error(zip.stderr || `zip 打包失败: ${sourceZip}`);
  await verifyZip(sourceZip);
  await rm(stage, { recursive: true, force: true });
}

for (const zipPath of [installZip, sourceZip]) {
  const info = await stat(zipPath);
  console.log(`${path.basename(zipPath)}  ${(info.size / 1024 / 1024).toFixed(2)} MiB`);
}
console.log(`安装包 -> ${installZip}`);
console.log(`源码包 -> ${sourceZip}`);
