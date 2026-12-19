import './shared/compat';
import './shared/aurora.css';

document.documentElement.dataset.surface = 'overlay';

import { createApp } from 'vue';
import App from './overlay.vue';
import { loadHostBridge } from './shared/host';

interface AuroraBootWindow extends Window {
  __auroraBootPush?: (text: string) => void;
  __auroraBootFail?: (error: unknown) => void;
  __auroraBootDone?: () => void;
  __AURORA_VERSION__?: string;
}

const bootWindow = window as AuroraBootWindow;
bootWindow.__AURORA_VERSION__ = '2.0.4';

function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

// 浮层页同样加保护：先等宿主桥（最多 1.5s，正常几十毫秒），再挂载；
// 挂载失败或没有渲染出内容时在内联护盾里给出可点击的重试条，而不是留下一块透明或空白窗口。
async function boot(): Promise<void> {
  await loadHostBridge(1500);
  try {
    const app = createApp(App);
    let renderError = '';
    app.config.errorHandler = (error, _instance, info) => {
      const detail = `${info || 'render'}: ${describeError(error)}`;
      if (!renderError) renderError = detail;
      bootWindow.__auroraBootPush?.(detail);
      console.error('[aurora-overlay] vue error:', detail, error);
    };
    app.mount('#app');

    const root = document.getElementById('app');
    if (renderError || !root || !root.firstElementChild) {
      const reason = renderError || '悬浮层没有渲染出内容';
      bootWindow.__auroraBootPush?.(`自检: ${reason}`);
      bootWindow.__auroraBootFail?.(new Error(reason));
      return;
    }
    bootWindow.__auroraBootDone?.();
  } catch (error) {
    bootWindow.__auroraBootPush?.(`boot: ${describeError(error)}`);
    bootWindow.__auroraBootFail?.(error);
    console.error('[aurora-overlay] mount failed:', error);
  }
}

void boot();
