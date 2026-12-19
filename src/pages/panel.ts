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
bootWindow.__AURORA_VERSION__ = '2.0.2';

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return String(error);
}

// 宿主桥（/__aicode/aicode.js）动态加载：加载失败或挂起都不会阻塞界面渲染，
// initStore 里的 waitForBridge 会在数据加载前再等一小会儿。
void loadHostBridge();

// 挂载阶段任何未被 Vue 捕获的异常都会走这里：写入内联护盾的诊断列表，并把错误留在 window 上方便排查。
// 注意：Vue 的 errorHandler 会「吞掉」渲染错误，所以下面挂载后必须做一次 DOM 自检，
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

  const root = document.getElementById('app');
  const shell = root ? root.querySelector('.shell') : null;
  let shellHeight = 0;
  try {
    shellHeight = shell ? shell.getBoundingClientRect().height : 0;
  } catch {
    shellHeight = 0;
  }
  if (renderError || !shell || shellHeight < 40) {
    const reason = renderError || '界面没有渲染出来（#app 中没有可见的 .shell）';
    try {
      bootWindow.__auroraBootPush?.(
        `自检: shell=${shell ? `${Math.round(shellHeight)}px` : 'missing'}, #app 子节点=${root ? root.children.length : 0}`
      );
      bootWindow.__auroraBootFail?.(new Error(reason));
    } catch {
      // 忽略护盾自身异常。
    }
    console.error('[aurora] mount self-check failed:', reason);
  } else {
    bootWindow.__auroraBootDone?.();
  }
} catch (error) {
  const detail = describeError(error);
  bootWindow.__auroraMountError = detail;
  try {
    bootWindow.__auroraBootPush?.(`boot: ${detail}`);
    bootWindow.__auroraBootFail?.(error);
  } catch {
    // 护盾脚本异常时忽略，但仍保留 console 输出。
  }
  console.error('[aurora] mount failed:', error);
}
