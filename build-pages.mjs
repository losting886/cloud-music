import { access, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'vite';
import vue from '@vitejs/plugin-vue';

const PAGE_SOURCE_DIR = 'src/pages';
const PAGE_OUTPUT_DIR = 'dist/pages';
const MAX_PAGE_BYTES = 512 * 1024;

// 页面把 Vue 直接打进自己的产物，不再依赖宿主注入的 /__aicode/vue.global.prod.js：
// 旧版 AiCode 可能没有该资源、版本不一致，或在部分设备上被请求挂起；自带运行时后
// 页面只依赖插件包内的文件，任何宿主环境都能渲染。代价是主包约增加 120 KiB（压缩后约 45 KiB）。

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function buildPluginPages(dir, options) {
  const sourceDir = path.join(dir, PAGE_SOURCE_DIR);
  let entries;
  try {
    entries = await readdir(sourceDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const pages = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const vueSource = path.join(sourceDir, path.basename(entry.name, '.html') + '.vue');
    if (!(await exists(vueSource))) {
      throw new Error(`页面 ${entry.name} 缺少同名 .vue 源码`);
    }
    pages.push({ name: entry.name, source: path.join(sourceDir, entry.name) });
  }
  if (pages.length === 0) return [];

  const outputDir = path.join(dir, PAGE_OUTPUT_DIR);
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  await build({
    configFile: false,
    root: sourceDir,
    base: './',
    publicDir: false,
    logLevel: 'error',
    plugins: [vue()],
    build: {
      outDir: outputDir,
      emptyOutDir: true,
      target: 'es2018',
      // 关闭 modulepreload 垫片：Vite 的垫片依赖 import.meta.url（Chrome 64+），
      // 去掉后产物语法下限降到 Chrome 61（Android 8 出厂 WebView 即可解析），
      // 也避免多注入一段 __vitePreload 运行时代码。
      modulePreload: false,
      minify: options.minify === true ? 'esbuild' : false,
      rollupOptions: {
        input: Object.fromEntries(
          pages.map((page) => [path.basename(page.name, '.html'), page.source])
        )
      }
    }
  });

  const results = [];
  for (const page of pages) {
    const outputPath = path.join(outputDir, page.name);
    const info = await stat(outputPath);
    if (info.size > MAX_PAGE_BYTES) {
      throw new Error(`页面超过 512 KiB: ${path.relative(dir, outputPath)} (${info.size} bytes)`);
    }
    results.push({ source: page.source, output: outputPath, size: info.size });
  }
  return results;
}
