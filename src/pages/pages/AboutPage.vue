<template>
  <section class="about-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>关于</span><button class="round-btn" aria-label="关闭" @click="backPage"><Icon name="close" :size="20" /></button></header>
    <div class="about-hero"><span class="about-hero__logo"><Icon name="disc" :size="42" /></span><h1>云音乐</h1><p>为 AiCode 打造的专注音乐空间</p><span class="version">3.1.0</span></div>
    <div class="about-card"><h2>这次重构</h2><ul><li><strong>更克制的歌词页</strong><span>大面积留白，只保留歌词、进度与核心控制。</span></li><li><strong>封面双色取色</strong><span>背景、进度与播放键自动跟随专辑封面。</span></li><li><strong>真正的桌面歌词</strong><span>系统浮层、实时音轨、可拖动、可缩成歌词点。</span></li><li><strong>所有入口真实可用</strong><span>搜索、歌单、队列、下载、评论与登录均接通真实接口。</span></li></ul></div>
    <div class="about-card"><h2>能力一览</h2><div class="feature-grid"><div v-for="group in groups" :key="group.title"><strong>{{ group.title }}</strong><span>{{ group.items.join(' · ') }}</span></div></div></div>
    <div class="about-card"><h2>插件信息</h2><div class="info-row"><span>插件 ID</span><strong>losting886.music</strong></div><div class="info-row"><span>宿主要求</span><strong>pluginApi ^1.0.0</strong></div><div class="info-row"><span>开源协议</span><strong>MIT</strong></div><div class="info-row"><span>音乐来源</span><strong>网易云音乐公开接口</strong></div></div>
    <p class="footnote">音乐版权归原作者所有。请支持正版音乐。</p>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import Icon from '../shared/Icon.vue';
import { backPage } from '../lib/store';

const groups = [
  { title: '播放', items: ['播放暂停', '上下首', '进度拖拽', '四种模式', '音量静音', '倍速', '三档音质', '睡眠定时', '断点续播'] },
  { title: '发现', items: ['歌曲搜索', '歌单搜索', '歌手搜索', '热搜', '推荐歌单', '排行榜', '每日推荐', '随心听'] },
  { title: '歌词', items: ['双语歌词', '行级跳转', '自动滚动', '字号', '偏移', '翻译开关', '封面色', '桌面歌词'] },
  { title: '曲库', items: ['我喜欢', '自建歌单', '收藏歌单', '收藏歌手', '播放历史', '搜索历史', '下载管理'] },
  { title: '桌面歌词', items: ['系统浮层', '实时音轨', '三种风格', '歌词点', '边缘吸附', '位置记忆', '锁定位置', '权限指引'] },
  { title: '体验', items: ['页面式导航', '无弹窗', '封面置前', '加载态', '错误态', '空态', '减弱动效', '深浅色', '安全区适配'] }
];
</script>

<style scoped>
.about-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.about-hero { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 20px 0 28px; }
.about-hero__logo { width: 82px; height: 82px; border-radius: 27px; display: grid; place-items: center; color: var(--on-accent); background: linear-gradient(145deg, var(--accent), var(--accent-2)); box-shadow: var(--shadow-2); }
.about-hero h1 { margin: 6px 0 0; font-size: 27px; }
.about-hero p { margin: 0; color: var(--text-2); font-size: 12px; }
.version { padding: 3px 9px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); font-size: 10px; }
.about-card { margin-bottom: 14px; padding: 17px; border-radius: 19px; background: var(--surface-1); }
.about-card h2 { margin: 0 0 13px; font-size: 16px; }
.about-card ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 13px; }
.about-card li { display: flex; flex-direction: column; gap: 4px; }
.about-card li strong { font-size: 13px; }
.about-card li span { color: var(--text-2); font-size: 11px; line-height: 1.5; }
.feature-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px 12px; }
.feature-grid > div { display: flex; flex-direction: column; gap: 5px; }
.feature-grid strong { color: var(--accent); font-size: 11px; }
.feature-grid span { color: var(--text-2); font-size: 10px; line-height: 1.6; }
.info-row { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid var(--border); font-size: 11px; }
.info-row:last-child { border-bottom: 0; }
.info-row span { color: var(--text-3); }
.info-row strong { font-weight: 500; }
.footnote { margin: 22px 0; text-align: center; color: var(--text-3); font-size: 9px; }
.page-tail { height: 70px; }
</style>
