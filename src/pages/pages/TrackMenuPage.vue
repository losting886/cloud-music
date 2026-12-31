<template>
  <section class="menu-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>歌曲操作</span><button class="round-btn" aria-label="关闭" @click="backPage"><Icon name="close" :size="20" /></button></header>
    <div v-if="track" class="menu-track"><img :src="track.cover" :alt="track.name" referrerpolicy="no-referrer"><div><strong>{{ track.name }}</strong><span>{{ track.artist }} · {{ track.album }}</span></div></div>
    <div class="group"><button class="set-row" @click="play"><span class="set-ico"><Icon name="play" :size="20" /></span><span class="set-main"><strong>立即播放</strong><small>从头开始听这首歌</small></span></button><button class="set-row" @click="next"><span class="set-ico"><Icon name="queue" :size="20" /></span><span class="set-main"><strong>下一首播放</strong><small>插入当前歌曲之后</small></span></button><button class="set-row" @click="add"><span class="set-ico"><Icon name="add" :size="20" /></span><span class="set-main"><strong>加入歌单</strong><small>保存到自建歌单</small></span></button></div>
    <div class="group"><button class="set-row" @click="favorite"><span class="set-ico"><Icon :name="fav ? 'heartFill' : 'heart'" :size="20" /></span><span class="set-main"><strong>{{ fav ? '取消喜欢' : '加入我喜欢' }}</strong><small>收藏到本地音乐库</small></span></button><button class="set-row" @click="downloadTrack"><span class="set-ico"><Icon name="download" :size="20" /></span><span class="set-main"><strong>下载</strong><small>免费歌曲可离线播放</small></span></button><button class="set-row" @click="comments"><span class="set-ico"><Icon name="comment" :size="20" /></span><span class="set-main"><strong>查看评论</strong><small>听听大家怎么说</small></span></button></div>
    <div class="group">
      <div class="set-row"><span class="set-main"><strong>播放倍速</strong><small>保持音高，舒缓或加速聆听</small></span><span class="set-value">{{ store.player.speed.toFixed(2).replace(/0$/, '') }}×</span></div>
      <div class="chip-row"><button v-for="speed in speeds" :key="speed" :class="{ active: store.player.speed === speed }" @click="setSpeed(speed)">{{ speed }}×</button></div>
      <div class="set-row"><span class="set-main"><strong>音质</strong><small>切换后重新解析当前歌曲</small></span><button class="set-link" @click="sound">音效与均衡器<Icon name="chevronRight" :size="13" /></button></div>
      <div class="chip-row"><button v-for="quality in qualities" :key="quality.value" :class="{ active: store.player.quality === quality.value }" @click="setQuality(quality.value)">{{ quality.label }}</button></div>
      <div class="set-row"><span class="set-main"><strong>睡眠定时</strong><small>{{ sleepText }}</small></span></div>
      <div class="chip-row"><button v-for="minutes in sleepOptions" :key="minutes" :class="{ active: minutes === 0 ? !store.player.sleepEndAt : Boolean(store.player.sleepEndAt) }" @click="setSleep(minutes)">{{ minutes ? `${minutes} 分钟` : '关闭' }}</button></div>
    </div>
    <div class="group"><button v-if="track?.artistIds.length" class="set-row" @click="artist"><span class="set-ico"><Icon name="mic" :size="20" /></span><span class="set-main"><strong>查看歌手</strong><small>{{ track?.artist }}</small></span></button><button v-if="track?.albumId" class="set-row" @click="album"><span class="set-ico"><Icon name="disc" :size="20" /></span><span class="set-main"><strong>查看专辑</strong><small>{{ track?.album }}</small></span></button><button class="set-row" @click="desktop"><span class="set-ico"><Icon name="overlay" :size="20" /></span><span class="set-main"><strong>桌面歌词</strong><small>在其他应用上层显示实时歌词</small></span></button><button class="set-row" @click="share"><span class="set-ico"><Icon name="share" :size="20" /></span><span class="set-main"><strong>复制歌曲链接</strong><small>分享给朋友</small></span></button></div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import { backPage, command, currentTrack, download, isFavorite, notify, openArtist, openComments, openDesktopLyric, openPage, openPlaylist, playTrack, store, toggleFavorite } from '../lib/store';
import { QUALITY_LABEL, QUALITY_LEVELS, fmtTime } from '../lib/format';
import type { PageRoute, QualityLevel } from '../lib/types';

const props = defineProps<{ route: PageRoute }>();
const track = computed(() => props.route.track ?? currentTrack());
const fav = computed(() => Boolean(track.value && isFavorite(track.value.id)));
const speeds = [0.75, 1, 1.25, 1.5, 2];
const qualities = QUALITY_LEVELS.map((value) => ({ value, label: QUALITY_LABEL[value] }));
const sleepOptions = [15, 30, 60, 0];
const now = ref(Date.now());
let clockTimer = 0;
onMounted(() => { clockTimer = window.setInterval(() => { now.value = Date.now(); }, 1000); });
onUnmounted(() => window.clearInterval(clockTimer));
const sleepText = computed(() => store.player.sleepEndAt ? `将在 ${fmtTime(Math.max(0, (store.player.sleepEndAt - now.value) / 1000))} 后暂停` : '未设置定时');
async function setSpeed(speed: number): Promise<void> { await command({ action: 'speed', speed }); }
async function setQuality(quality: QualityLevel): Promise<void> { const res = await command({ action: 'quality', quality }); if (res.ok) notify(`音质已切换为 ${QUALITY_LABEL[quality]}`, 'ok'); }
function sound(): void { openPage('sound', { title: '音质与音效' }); }
async function setSleep(minutes: number): Promise<void> { const result = await command({ action: 'sleep', minutes }); if (result.message) notify(result.message, 'ok'); }
async function play(): Promise<void> { if (track.value) await playTrack(track.value); backPage(); }
async function next(): Promise<void> { if (!track.value) return; const result = await command({ action: 'playNext', track: track.value }); if (result.ok) notify('已加入下一首播放', 'ok'); backPage(); }
function add(): void { if (track.value) openPage('addToPlaylist', { track: track.value, title: '加入歌单' }); }
async function favorite(): Promise<void> { if (track.value) await toggleFavorite(track.value); }
async function downloadTrack(): Promise<void> { if (track.value) await download(track.value); }
function comments(): void { if (track.value) openComments(track.value); }
function artist(): void { if (track.value?.artistIds[0]) openArtist(track.value.artistIds[0]); }
function album(): void { if (track.value?.albumId) openPlaylist(track.value.albumId, 'album'); }
async function desktop(): Promise<void> { await openDesktopLyric(); }
async function share(): Promise<void> {
  if (!track.value) return;
  const text = `${track.value.name} - ${track.value.artist}\nhttps://music.163.com/#/song?id=${track.value.id}`;
  try {
    if (window.aicode?.clipboard?.write) await window.aicode.clipboard.write(text);
    else await navigator.clipboard.writeText(text);
    notify('歌曲链接已复制，去分享给朋友吧', 'ok');
  } catch { notify('复制失败，请稍后重试', 'warn'); }
}
</script>

<style scoped>
.menu-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.menu-track { display: flex; align-items: center; gap: 14px; padding: 14px; margin-bottom: 18px; border-radius: 20px; background: var(--surface-2); }
.menu-track img { width: 62px; height: 62px; border-radius: 15px; object-fit: cover; }
.menu-track > div { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.menu-track strong { font-size: 16px; }
.menu-track span { color: var(--text-3); font-size: 11px; }
.group { margin-bottom: 16px; border-radius: 18px; background: var(--surface-1); overflow: hidden; }
.set-row { width: 100%; min-height: 62px; display: flex; align-items: center; gap: 12px; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-1); text-align: left; }
.set-row:last-child { border-bottom: 0; }
.set-row:active { background: var(--surface-2); }
.set-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
.set-main { display: flex; flex-direction: column; gap: 4px; }
.set-main strong { font-size: 14px; }
.set-main small { color: var(--text-3); font-size: 10px; }
.set-value { color: var(--accent); font-size: 12px; font-weight: 600; }
.chip-row { display: flex; flex-wrap: wrap; gap: 7px; padding: 0 14px 14px; }
.chip-row button { height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--surface-2); color: var(--text-2); font-size: 11px; }
.chip-row button.active { color: var(--on-accent); background: var(--accent); }
.page-tail { height: 80px; }
.set-link { border: 0; background: var(--accent-soft); color: var(--accent); height: 28px; padding: 0 9px; border-radius: 999px; font-size: 10.5px; font-weight: 600; display: inline-flex; align-items: center; gap: 2px; }
</style>
