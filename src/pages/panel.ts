import './shared/compat';
import './shared/aurora.css';

// 先打上表面标记：即使后续模块出错，HTML 里内联的启动护盾也能立刻对上正确的底色。
document.documentElement.dataset.surface = 'panel';

import { createApp } from 'vue';
import App from './panel.vue';
import { loadHostBridge } from './shared/host';

interface AuroraBootWindow extends Window {
  __auroraBootPush?: (text: string) => void;
  __auroraBootFail?: (error: unknown) => void;
  __auroraBootDone?: () => void;
  __auroraMountError?: string;
  __AURORA_VERSION__?: string;
}

const bootWindow = window as AuroraBootWindow;
bootWindow.__AURORA_VERSION__ = '2.0.5';

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return String(error);
}

// 宿主桥（/__aicode/aicode.js）动态加载：加载失败或挂起都不会阻塞界面渲染，
// initStore 里的 waitForBridge 会在数据加载前再等一小会儿。
void loadHostBridge();

// ---------------------------------------------------------------------------
// 挂载自检
// ---------------------------------------------------------------------------
// 真机反馈：Vue 已经挂载（#app 子节点=1），但 .shell 高度在首帧被算成 0，随后
// overflow:hidden 把整个界面裁掉。可能发生在宿主 WebView 视口尚未测量完成、
// 或页面在预热的 0×0 WebView 中先执行了脚本。这里做三件事：
// 1) 样式层已改为 position:fixed 撑满视口（不依赖 html/body 百分比链）；
// 2) 自检不再只测一次，而是持续等待布局稳定（视口/外壳尺寸就绪）；
// 3) 若外壳仍是 0 高度，补一层内联兜底尺寸，再判定是否真的渲染失败。

interface ShellMeasure {
  root: HTMLElement | null;
  shell: HTMLElement | null;
  width: number;
  height: number;
}

function measureShell(): ShellMeasure {
  const root = document.getElementById('app');
  const shell = root ? (root.querySelector('.shell') as HTMLElement | null) : null;
  let width = 0;
  let height = 0;
  if (shell) {
    try {
      const rect = shell.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
    } catch {
      width = 0;
      height = 0;
    }
  }
  return { root, shell, width, height };
}

function applyLayoutFallback(shell: HTMLElement): void {
  try {
    shell.style.position = 'fixed';
    shell.style.top = '0';
    shell.style.right = '0';
    shell.style.bottom = '0';
    shell.style.left = '0';
    shell.style.width = '100%';
    shell.style.height = 'auto';
    shell.style.margin = '0 auto';
    shell.style.zIndex = '1';
  } catch {
    // 兜底样式失败时忽略，后续仍会按真实尺寸判断。
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function reportFailure(detail: string, reason: string): void {
  try {
    bootWindow.__auroraBootPush?.(detail);
    bootWindow.__auroraBootFail?.(new Error(reason));
  } catch {
    // 护盾自身异常时忽略，console 仍会输出。
  }
  console.error('[aurora] mount self-check failed:', detail);
}

async function verifyMounted(getRenderError: () => string): Promise<void> {
  let fallbackApplied = false;
  const started = Date.now();

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const error = getRenderError();
    if (error) {
      reportFailure(`自检: 渲染错误 ${error}`, error);
      return;
    }

    const { shell, width, height } = measureShell();
    if (shell && height >= 40 && width >= 40) {
      bootWindow.__auroraBootDone?.();
      return;
    }

    const viewportW = window.innerWidth || document.documentElement.clientWidth || 0;
    const viewportH = window.innerHeight || document.documentElement.clientHeight || 0;

    // 元素已存在但尺寸为 0：等待约 250ms 让布局与视口稳定；仍为 0 时上 inline 兜底。
    if (shell && !fallbackApplied && (attempt >= 4 || (viewportW > 0 && viewportH > 0 && attempt >= 2))) {
      applyLayoutFallback(shell);
      fallbackApplied = true;
      continue;
    }

    // 页面如果在 0×0 的预热 WebView 中执行，不急着报错，最多等待约 6 秒视口就绪。
    const elapsed = Date.now() - started;
    if (attempt > 12 && elapsed > 6000) break;
    await sleep(attempt < 10 ? 60 : 100);
  }

  const { root, shell, width, height } = measureShell();
  const detail =
    `自检: shell=${shell ? `${Math.round(width)}x${Math.round(height)}` : 'missing'}` +
    `, #app 子节点=${root ? root.children.length : 0}` +
    `, viewport=${window.innerWidth || 0}x${window.innerHeight || 0}`;
  reportFailure(detail, '界面没有渲染出来（#app 中没有可见的 .shell）');
}

// 挂载阶段任何未被 Vue 捕获的异常都会走这里：写入内联护盾的诊断列表，并把错误留在 window 上方便排查。
// 注意：Vue 的 errorHandler 会「吞掉」渲染错误，所以下面挂载后必须做一次异步 DOM 自检，
// 发现界面没有真正渲染出来时立刻切换到诊断卡，而不是让启动护盾淡出后留下白屏。
try {
  const app = createApp(App);
  let renderError = '';
  app.config.errorHandler = (error, _instance, info) => {
    const detail = `${info || 'render'}: ${describeError(error)}`;
    bootWindow.__auroraMountError = detail;
    if (!renderError) renderError = detail;
    try {
      bootWindow.__auroraBootPush?.(detail);
    } catch {
      // 诊断通道本身异常时忽略。
    }
    console.error('[aurora] vue error:', detail, error);
  };
  app.mount('#app');
  void verifyMounted(() => renderError);
} catch (error) {
  const detail = describeError(error);
  bootWindow.__auroraMountError = detail;
  reportFailure(`boot: ${detail}`, detail);
  console.error('[aurora] mount failed:', error);
}
