<template>
  <section class="me-page page-scroll">
    <header class="simple-head"><div><p class="eyebrow">个人空间</p><h1>我的</h1></div></header>
    <button class="profile" @click="openPage('login')">
      <span class="profile__avatar"><Icon :name="store.account.loggedIn ? 'user' : 'mic'" :size="30" /></span>
      <span class="profile__meta"><strong>{{ store.account.loggedIn ? store.account.nickname : '登录网易云账号' }}</strong><small>{{ store.account.loggedIn ? '同步你的歌单与每日推荐' : '扫码或 Cookie 登录，解锁完整曲库' }}</small></span>
      <Icon name="chevronRight" :size="19" />
    </button>

    <div class="stats"><button @click="setTab('library')"><strong>{{ store.library.favorites.length }}</strong><span>喜欢的音乐</span></button><button @click="setTab('library'); store.librarySegment = 'playlists'"><strong>{{ store.library.playlists.length + store.library.savedPlaylists.length }}</strong><span>歌单</span></button><button @click="setTab('library'); store.librarySegment = 'history'"><strong>{{ store.library.history.length }}</strong><span>最近播放</span></button></div>

    <div class="group">
      <button class="set-row" @click="openPage('desktopLyric')"><span class="set-ico"><Icon name="overlay" :size="20" /></span><span class="set-main"><strong>桌面歌词</strong><small>{{ store.overlay.effective === 'overlay' ? '已开启 · 显示在其他应用上层' : '实时歌词与音轨悬浮窗' }}</small></span><span class="set-side"><span class="status-dot" :class="{ on: store.overlay.effective === 'overlay' }"></span><Icon name="chevronRight" :size="17" /></span></button>
      <button class="set-row" @click="openPage('appearance')"><span class="set-ico"><Icon name="sun" :size="20" /></span><span class="set-main"><strong>外观与歌词</strong><small>主题、字号、翻译与封面色</small></span><Icon name="chevronRight" :size="17" /></button>
      <button class="set-row" @click="openPage('storage')"><span class="set-ico"><Icon name="download" :size="20" /></span><span class="set-main"><strong>下载与存储</strong><small>{{ store.downloads.length }} 首离线音乐</small></span><Icon name="chevronRight" :size="17" /></button>
      <button class="set-row" @click="openPage('about')"><span class="set-ico"><Icon name="info" :size="20" /></span><span class="set-main"><strong>关于云音乐</strong><small>版本 3.1.0 · AiCode 原生插件</small></span><Icon name="chevronRight" :size="17" /></button>
    </div>

    <div class="group">
      <button class="set-row" @click="openPage('queue')"><span class="set-ico"><Icon name="queue" :size="20" /></span><span class="set-main"><strong>播放队列</strong><small>{{ store.player.queue.length }} 首歌曲</small></span><Icon name="chevronRight" :size="17" /></button>
      <button v-if="store.account.loggedIn" class="set-row" @click="logout"><span class="set-ico"><Icon name="unlock" :size="20" /></span><span class="set-main"><strong>退出登录</strong><small>保留本地收藏与下载</small></span></button>
    </div>
    <p class="footnote">音乐让专注更柔软。</p>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import Icon from '../shared/Icon.vue';
import { logout, openPage, setTab, store } from '../lib/store';

</script>

<style scoped>
.me-page { padding: 22px 20px 0; }
.simple-head { margin-bottom: 18px; }
.eyebrow { margin: 0 0 4px; color: var(--text-2); font-size: 13px; }
h1 { margin: 0; font-size: 28px; letter-spacing: -.8px; }
.profile { width: 100%; display: flex; align-items: center; gap: 14px; padding: 18px; border: 1px solid var(--border); border-radius: 22px; background: linear-gradient(135deg, var(--accent-soft), var(--surface-2)); color: var(--text-1); text-align: left; }
.profile__avatar { width: 58px; height: 58px; border-radius: 50%; display: grid; place-items: center; color: var(--on-accent); background: var(--accent); }
.profile__meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.profile__meta strong { font-size: 17px; }
.profile__meta small { color: var(--text-2); font-size: 11px; line-height: 1.4; }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); margin: 18px 0 26px; padding: 14px 0; border-radius: 18px; background: var(--surface-2); }
.stats button { border: 0; border-right: 1px solid var(--border); background: transparent; color: var(--text-1); display: flex; flex-direction: column; gap: 3px; }
.stats button:last-child { border-right: 0; }
.stats strong { font-size: 19px; }
.stats span { color: var(--text-3); font-size: 10px; }
.group { margin-bottom: 18px; border-radius: 18px; background: var(--surface-1); overflow: hidden; }
.set-row { width: 100%; min-height: 66px; display: flex; align-items: center; gap: 12px; padding: 11px 15px; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-1); text-align: left; }
.set-row:last-child { border-bottom: 0; }
.set-row:active { background: var(--surface-2); }
.set-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); flex: none; }
.set-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.set-main strong { font-size: 14px; font-weight: 600; }
.set-main small { color: var(--text-3); font-size: 10px; }
.set-row > svg, .set-side { color: var(--text-3); flex: none; }
.set-side { display: flex; align-items: center; gap: 8px; }
.status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--text-3); }
.status-dot.on { background: #24b47e; box-shadow: 0 0 0 3px rgba(36,180,126,.12); }
.footnote { text-align: center; color: var(--text-3); font-size: 10px; letter-spacing: 1px; }
.page-tail { height: 160px; }
</style>
