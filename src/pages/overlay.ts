import './shared/compat';
import './shared/aurora.css';

document.documentElement.dataset.surface = 'overlay';

import { createApp } from 'vue';
import App from './overlay.vue';

interface AuroraBootWindow extends Window {
  __auroraBootPush?: (text: string) => void;
  __auroraBootFail?: (error: unknown) => void;
  __auroraBootDone?: () => void;
}

const bootWindow = window as AuroraBootWindow;

// 浮层页同样加保护：挂载失败时在内联护盾里给出可点击的重试条，而不是留下一块透明或空白窗口。
try {
  const app = createApp(App);
  app.config.errorHandler = (error, _instance, info) => {
    const detail = `${info || 'render'}: ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`;
    bootWindow.__auroraBootPush?.(detail);
    console.error('[aurora-overlay] vue error:', detail, error);
  };
  app.mount('#app');
  bootWindow.__auroraBootDone?.();
} catch (error) {
  bootWindow.__auroraBootPush?.(`boot: ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`);
  bootWindow.__auroraBootFail?.(error);
  console.error('[aurora-overlay] mount failed:', error);
}
