import './shared/aurora.css';

document.documentElement.dataset.surface = 'overlay';
import { createApp } from 'vue';
import App from './overlay.vue';

createApp(App).mount('#app');
