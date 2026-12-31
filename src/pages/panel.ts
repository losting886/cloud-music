import { createApp } from 'vue';
import './styles/music.css';
import App from './panel.vue';
import { notify, store } from './lib/store';

const app = createApp(App);
app.config.errorHandler = (error) => {
  // 不整页覆盖：挂载后出错给出可关闭的顶部提示，继续保留已渲染内容
  console.error('[cloud-music]', error);
  try {
    const message = error instanceof Error ? error.message : String(error);
    notify(`页面遇到小问题：${message.slice(0, 60)}`, 'warn', 3600);
  } catch { /* ignore */ }
};
app.mount('#app');
(window as unknown as { __sf?: unknown }).__sf = { store };
