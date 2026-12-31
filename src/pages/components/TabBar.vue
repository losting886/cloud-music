<template>
  <nav class="tabbar" aria-label="主导航">
    <button v-for="item in tabs" :key="item.value" class="tabbar__item" :class="{ active: store.tab === item.value }" @click="setTab(item.value)">
      <span class="tabbar__icon"><Icon :name="item.icon" :size="23" /></span>
      <span>{{ item.label }}</span>
    </button>
  </nav>
</template>

<script setup lang="ts">
import Icon from '../shared/Icon.vue';
import { setTab, store } from '../lib/store';
import type { TabName } from '../lib/types';

const tabs: Array<{ label: string; value: TabName; icon: string }> = [
  { label: '首页', value: 'home', icon: 'home' },
  { label: '搜索', value: 'search', icon: 'search' },
  { label: '音乐库', value: 'library', icon: 'library' },
  { label: '我的', value: 'me', icon: 'user' }
];
</script>

<style scoped>
.tabbar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 20; display: grid; grid-template-columns: repeat(4, 1fr); padding: 6px 12px calc(6px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px))); background: var(--nav-bg); border-top: 1px solid var(--border); }
.tabbar__item { border: 0; background: transparent; color: var(--text-3); display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 10px; padding: 0; }
.tabbar__icon { width: 46px; height: 30px; display: grid; place-items: center; border-radius: 12px; transition: background .2s ease, transform .3s ease; }
.tabbar__item.active { color: var(--text-1); font-weight: 600; }
.tabbar__item.active .tabbar__icon { color: var(--accent); background: var(--accent-soft); animation: bounce .45s ease; }
.tabbar__item:active .tabbar__icon { transform: scale(.86); }
@keyframes bounce { 0% { transform: scale(.85); } 55% { transform: scale(1.12); } 100% { transform: scale(1); } }
</style>
