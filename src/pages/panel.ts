import './shared/compat';
import './shared/aurora.css';

// 先打上表面标记：即使后续模块出错，HTML 里内联的启动护盾也能立刻对上正确的底色。
document.documentElement.dataset.surface = 'panel';

import { createApp } from 'vue';
import App from './panel.vue';

interface AuroraBootWindow extends Window {
  __auroraBootPush?: (text: string) => void;
  __auroraBootFail?: (error: unknown) => void;
  __auroraBootDone?: () => void;
  __auroraMountError?: string;
}

const bootWindow = window as AuroraBootWindow;

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return String(error);
}

// 挂载阶段任何未被 Vue 捕获的异常都会走这里：写入内联护盾的诊断列表，并把错误留在 window 上方便排查。
// 之所以不 rethrow，是因为在 Android WebView 里未捕获异常只会留下空白页，用户看不到任何线索。
try {
  const app = createApp(App);
  app.config.errorHandler = (error, _instance, info) => {
    const detail = `${info || 'render'}: ${describeError(error)}`;
    bootWindow.__auroraMountError = detail;
    try {
      bootWindow.__auroraBootPush?.(detail);
    } catch {
      // 诊断通道本身异常时忽略。
    }
    console.error('[aurora] vue error:', detail, error);
  };
  if (window.AicodeUI) app.use(window.AicodeUI);
  app.mount('#app');
  bootWindow.__auroraBootDone?.();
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
