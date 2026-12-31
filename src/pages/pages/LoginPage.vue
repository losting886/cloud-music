<template>
  <section class="login-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>网易云账号</span><button class="round-btn" aria-label="关闭" @click="backPage"><Icon name="close" :size="20" /></button></header>
    <div class="login-intro"><span class="login-intro__logo"><Icon name="mic" :size="34" /></span><h1>登录，让音乐更懂你。</h1><p>同步歌单、每日推荐与完整曲库。密码与 Cookie 仅保存在 AiCode 加密存储中。</p></div>
    <div class="login-card">
      <div class="login-card__head"><span class="set-ico"><Icon name="qr" :size="20" /></span><div><strong>扫码登录</strong><small>使用网易云音乐 App 扫一扫</small></div><button class="text-btn" @click="startQr">{{ expired ? '刷新二维码' : '重置' }}</button></div>
      <div class="qr-wrap" v-html="qrSvg"></div>
      <p class="qr-status" :class="{ error: qrCode === 860 || qrCode === 861 }">{{ qrMessage }}</p>
    </div>
    <div class="login-card">
      <div class="login-card__head"><span class="set-ico"><Icon name="copy" :size="20" /></span><div><strong>Cookie 登录</strong><small>粘贴浏览器中的网易云 Cookie</small></div></div>
      <textarea v-model="cookie" rows="4" placeholder="MUSIC_U=..."></textarea>
      <div class="cookie-actions"><button class="btn btn--soft" @click="paste"><Icon name="copy" :size="16" />从剪贴板粘贴</button><button class="btn btn--primary" :disabled="!cookie.trim() || saving" @click="saveCookie">{{ saving ? '验证中…' : '登录' }}</button></div>
    </div>
    <button v-if="store.account.loggedIn" class="logout-btn" @click="logout"><Icon name="unlock" :size="17" />退出当前账号</button>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import qrcode from 'qrcode-generator';
import Icon from '../shared/Icon.vue';
import { backPage, logout, notify, refreshAccount, store } from '../lib/store';

const qrSvg = ref('');
const qrKey = ref('');
const qrMessage = ref('正在获取二维码…');
const qrCode = ref(0);
const expired = ref(false);
const cookie = ref('');
const saving = ref(false);
let timer = 0;

async function startQr(): Promise<void> {
  const result = await aicode.invoke<{ key: string; url: string }>('account.qrStart');
  qrKey.value = result.key;
  const qr = qrcode(0, 'M');
  qr.addData(result.url);
  qr.make();
  qrSvg.value = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
  qrMessage.value = '等待扫码';
  qrCode.value = 0;
  expired.value = false;
}

async function poll(): Promise<void> {
  if (!qrKey.value) return;
  try {
    const result = await aicode.invoke<{ code: number; message?: string; nickname?: string; loggedIn?: boolean }>('account.qrCheck', { key: qrKey.value });
    qrCode.value = result.code;
    if (result.code === 803) { qrMessage.value = '登录成功'; await refreshAccount(); notify('登录成功', 'ok'); window.clearInterval(timer); return; }
    if (result.code === 860) { qrMessage.value = '二维码已失效，请刷新'; expired.value = true; window.clearInterval(timer); return; }
    if (result.code === 861) { qrMessage.value = '已扫码，请在手机上确认'; return; }
    qrMessage.value = result.message || '等待扫码';
  } catch { /* 轮询失败保留当前状态 */ }
}

async function saveCookie(): Promise<void> {
  saving.value = true;
  try {
    await aicode.invoke('account.saveCookie', { cookie: cookie.value });
    await refreshAccount();
    cookie.value = '';
    notify('Cookie 登录成功', 'ok');
  } catch (error) { notify((error as Error).message, 'warn'); }
  finally { saving.value = false; }
}

async function paste(): Promise<void> {
  try { cookie.value = await navigator.clipboard.readText(); } catch { notify('无法读取剪贴板，请长按输入框粘贴', 'info'); }
}

onMounted(async () => { await startQr(); timer = window.setInterval(() => { void poll(); }, 1800); });
onUnmounted(() => window.clearInterval(timer));
</script>

<style scoped>
.login-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.login-intro { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 12px 10px 24px; text-align: center; }
.login-intro__logo { width: 70px; height: 70px; border-radius: 24px; display: grid; place-items: center; color: var(--on-accent); background: var(--accent); }
.login-intro h1 { margin: 4px 0 0; font-size: 22px; }
.login-intro p { max-width: 300px; margin: 0; color: var(--text-2); font-size: 11px; line-height: 1.65; }
.login-card { margin-bottom: 14px; padding: 16px; border-radius: 20px; background: var(--surface-1); }
.login-card__head { display: flex; align-items: center; gap: 11px; }
.set-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
.login-card__head > div { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.login-card__head strong { font-size: 14px; }
.login-card__head small { color: var(--text-3); font-size: 10px; }
.text-btn { border: 0; background: transparent; color: var(--accent); font-size: 11px; }
.qr-wrap { width: 190px; height: 190px; margin: 18px auto 8px; padding: 10px; border-radius: 18px; background: #fff; display: grid; place-items: center; }
.qr-wrap :deep(svg) { width: 100%; height: 100%; }
.qr-status { margin: 0; text-align: center; color: var(--text-2); font-size: 11px; }
.qr-status.error { color: #e5484d; }
.login-card textarea { width: 100%; margin-top: 14px; padding: 12px; border: 1px solid var(--border); border-radius: 13px; outline: 0; resize: vertical; background: var(--surface-2); color: var(--text-1); font-size: 12px; line-height: 1.5; }
.login-card textarea:focus { border-color: var(--accent); }
.cookie-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }
.btn { height: 38px; padding: 0 15px; border: 0; border-radius: 999px; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }
.btn--soft { background: var(--surface-2); color: var(--text-1); }
.btn--primary { background: var(--accent); color: var(--on-accent); }
.btn:disabled { opacity: .45; }
.logout-btn { display: flex; align-items: center; gap: 6px; margin: 20px auto; padding: 10px 16px; border: 0; border-radius: 999px; background: rgba(229,72,77,.1); color: #e5484d; font-size: 12px; }
.page-tail { height: 80px; }
</style>
