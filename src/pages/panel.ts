import './shared/aurora.css';

document.documentElement.dataset.surface = 'panel';
import { createApp } from 'vue';
import App from './panel.vue';

const app = createApp(App);
if (window.AicodeUI) app.use(window.AicodeUI);
app.mount('#app');

// 性能：页面退到后台时暂停所有装饰性动画，回到前台再恢复（系统会自动节流 rAF）。
function syncVisibility(): void {
  document.documentElement.dataset.appHidden = document.visibilityState === 'hidden' ? 'true' : 'false';
}
document.addEventListener('visibilitychange', syncVisibility);
syncVisibility();
