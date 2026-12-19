<template>
  <div class="page profile no-tab">
    <header class="page-head">
      <div class="page-head-main">
        <div class="page-kicker"><Icon name="userFill" :size="14" /> MY MUSIC</div>
        <h1 class="page-title">我的音乐</h1>
      </div>
      <button class="icon-btn filled" aria-label="搜索" @click="openSearch()">
        <Icon name="search" :size="21" />
      </button>
      <button class="icon-btn filled" aria-label="设置" @click="go('settings')">
        <Icon name="settings" :size="20" />
      </button>
    </header>

    <!-- 账号卡片 -->
    <section class="account card" :class="{ guest: !account.loggedIn }">
      <div class="account-glow"></div>
      <Cover :src="account.avatarUrl" :size="68" round :bordered="true" :gloss="true" class="account-avatar">
        <template v-if="!account.avatarUrl" #default></template>
      </Cover>
      <div class="account-main">
        <div class="account-name-line">
          <span class="account-name ellipsis">{{ account.loggedIn ? account.nickname : '未登录网易云' }}</span>
          <span v-if="account.loggedIn" class="chip sq">Lv.{{ account.level || 1 }}</span>
        </div>
        <p class="account-sign ellipsis">
          {{ account.loggedIn ? account.signature || '这个人很懒，什么都没写～' : '登录后可同步歌单、获取每日推荐与会员曲目' }}
        </p>
        <div class="account-tags">
          <span v-if="account.loggedIn" class="chip" :class="account.vipType > 0 ? 'vip' : ''">
            <Icon name="crown" :size="11" /> {{ account.vipType > 0 ? account.vipType >= 11 ? '黑胶 VIP' : '黑胶会员' : '普通用户' }}
          </span>
          <span v-if="account.loggedIn" class="chip"><Icon name="users" :size="11" /> 关注 {{ account.follows }}</span>
          <span v-if="account.loggedIn" class="chip"><Icon name="heart" :size="11" /> 粉丝 {{ account.followeds }}</span>
          <span v-if="account.loggedIn" class="chip"><Icon name="headphones" :size="11" /> 听歌 {{ formatCount(account.listenSongs) }}</span>
        </div>
      </div>
      <button v-if="!account.loggedIn" class="pill-btn primary sm account-btn" @click="openLogin">
        <Icon name="qr" :size="15" /> 登录
      </button>
      <button v-else class="account-logout" aria-label="退出登录" @click="logout">
        <Icon name="logout" :size="17" />
      </button>
    </section>

    <!-- 会员横幅 -->
    <section class="vip-banner" :class="vipTone" @click="go('vip')">
      <div class="vip-shine"></div>
      <div class="vip-medal">
        <Icon name="crown" :size="24" />
      </div>
      <div class="vip-copy">
        <div class="vip-line">
          <span class="vip-plan">{{ vip?.planLabel || '免费版' }}</span>
          <span class="vip-chip-real" v-if="vip">{{ vip.realVipLabel }}</span>
        </div>
        <span class="vip-expire">
          <template v-if="vip && vip.active">有效期至 {{ formatFullDate(vip.expiresAt) }} · 剩余 {{ vip.daysLeft }} 天</template>
          <template v-else>新用户可领 {{ vip?.trialDays ?? 7 }} 天畅听体验 · 签到攒积分</template>
        </span>
        <div class="vip-growth" v-if="vip">
          <div class="vip-growth-track">
            <div class="vip-growth-fill" :style="{ width: growthPercent + '%' }"></div>
          </div>
          <span class="vip-growth-label">{{ vip.levelLabel }} · 成长值 {{ vip.growth }}</span>
        </div>
      </div>
      <span class="vip-go"><Icon name="chevronRight" :size="20" /></span>
    </section>

    <!-- 数据统计 -->
    <section class="stat-grid">
      <div class="stat-card card">
        <span class="stat-icon" style="color: var(--p-primary)"><Icon name="play" :size="18" /></span>
        <span class="stat-value t-num">{{ formatCount(stats?.totalPlays ?? 0) }}</span>
        <span class="stat-label">累计播放</span>
      </div>
      <div class="stat-card card">
        <span class="stat-icon" style="color: #18b981"><Icon name="clock" :size="18" /></span>
        <span class="stat-value t-num">{{ formatDurationCN(stats?.totalSeconds ?? 0) }}</span>
        <span class="stat-label">累计时长</span>
      </div>
      <div class="stat-card card">
        <span class="stat-icon" style="color: #f5a524"><Icon name="fire" :size="18" /></span>
        <span class="stat-value t-num">{{ vip?.streak ?? 0 }}<small> 天</small></span>
        <span class="stat-label">连续签到</span>
      </div>
      <div class="stat-card card">
        <span class="stat-icon" style="color: #ff6a5b"><Icon name="coin" :size="18" /></span>
        <span class="stat-value t-num">{{ vip?.points ?? 0 }}</span>
        <span class="stat-label">畅听积分</span>
      </div>
    </section>

    <!-- 快捷入口 -->
    <section class="quick-grid">
      <button class="quick-card card" @click="openDetail({ kind: 'local', id: 'local', title: '我喜欢的音乐' })">
        <span class="quick-ico like"><Icon name="heartFill" :size="22" /></span>
        <span class="quick-text"><b>我的喜欢</b><small>{{ library.favorites.length }} 首</small></span>
      </button>
      <button class="quick-card card" @click="openDetail({ kind: 'history', id: 'history', title: '最近播放' })">
        <span class="quick-ico hist"><Icon name="history" :size="22" /></span>
        <span class="quick-text"><b>最近播放</b><small>{{ library.history.length }} 首</small></span>
      </button>
      <button class="quick-card card" @click="openDetail({ kind: 'downloads', id: 'downloads', title: '本地下载' })">
        <span class="quick-ico down"><Icon name="downloadDone" :size="22" /></span>
        <span class="quick-text"><b>本地下载</b><small>{{ downloads.length }} 首</small></span>
      </button>
      <button class="quick-card card" @click="openDetail({ kind: 'saved', id: 'saved', title: '我的收藏' })">
        <span class="quick-ico saved"><Icon name="bookmark" :size="22" /></span>
        <span class="quick-text"><b>我的收藏</b><small>{{ library.savedPlaylists.length + library.savedAlbums.length + library.savedArtists.length }} 项</small></span>
      </button>
    </section>

    <!-- 最近播放（QQ 音乐「我的」同款横滑卡片） -->
    <RecentStrip />

    <!-- 自建歌单 -->
    <section class="section">
      <div class="sec-head">
        <h2>自建歌单 <span class="sec-badge">{{ library.playlists.length }} 个</span></h2>
        <button class="pill-btn soft sm" @click="openCreate">
          <Icon name="plus" :size="15" /> 新建歌单
        </button>
      </div>
      <div v-if="library.playlists.length" class="playlist-list stagger">
        <div
          v-for="pl in library.playlists"
          :key="pl.id"
          class="local-pl card"
          @click="playLocalPlaylist(pl)"
        >
          <div class="local-cover">
            <Cover v-if="pl.tracks[0]" :src="pl.tracks[0].cover" :size="52" :radius="16" :shadow="true" />
            <span v-else class="local-cover-empty"><Icon name="folder" :size="24" /></span>
            <span class="local-play"><Icon name="play" :size="15" /></span>
          </div>
          <div class="local-main">
            <span class="local-name ellipsis">{{ pl.name }}</span>
            <span class="local-meta">{{ pl.tracks.length }} 首 · 创建于 {{ formatMonthDay(pl.createdAt) }}</span>
          </div>
          <button class="icon-btn sm" aria-label="歌单操作" @click.stop="openPlMenu(pl)">
            <Icon name="more" :size="18" />
          </button>
        </div>
      </div>
      <button v-else class="empty local-empty" @click="openCreate">
        <span class="empty-orb"><Icon name="folderPlus" :size="32" /></span>
        <span class="empty-title">还没有自建歌单</span>
        <span class="t-muted">点这里创建一个，把喜欢的歌收进来</span>
      </button>
    </section>

    <!-- 听歌偏好 -->
    <section class="section">
      <div class="sec-head">
        <h2>听歌偏好 <span class="sec-badge">影响推荐</span></h2>
        <button class="sec-more" @click="openTaste">
          调整<Icon name="chevronRight" :size="14" />
        </button>
      </div>
      <div class="taste card">
        <div v-if="hasTaste" class="taste-groups">
          <div v-if="library.taste.genres.length" class="taste-line">
            <span class="taste-label">曲风</span>
            <div class="taste-chips">
              <span v-for="g in library.taste.genres" :key="g" class="chip active">{{ g }}</span>
            </div>
          </div>
          <div v-if="library.taste.moods.length" class="taste-line">
            <span class="taste-label">心情</span>
            <div class="taste-chips">
              <span v-for="m in library.taste.moods" :key="m" class="chip">{{ m }}</span>
            </div>
          </div>
          <div v-if="library.taste.artists.length" class="taste-line">
            <span class="taste-label">歌手</span>
            <div class="taste-chips">
              <span v-for="a in library.taste.artists" :key="a" class="chip">{{ a }}</span>
            </div>
          </div>
        </div>
        <div v-else class="taste-empty">
          <Icon name="wand" :size="22" />
          <span>选几个喜欢的曲风和心情，首页推荐会更懂你</span>
        </div>
      </div>
    </section>

    <!-- 底部信息 -->
    <footer class="profile-foot">
      <Icon name="sparkles" :size="13" /> 云音乐 · 极光 2.0.5 · 用代码写成的私人音乐厅
    </footer>

    <!-- 登录抽屉 -->
    <Sheet v-model="showLogin" title="登录网易云音乐" subtitle="扫码登录仅用于同步歌单与播放权限" @close="closeLogin">
      <div class="login-body">
        <div class="qr-frame" :class="{ expired: qrExpired }">
          <div v-if="qrSvg" class="qr-svg" v-html="qrSvg"></div>
          <div v-else class="qr-loading">
            <span class="qr-spinner"></span>
            <span class="t-muted">正在生成二维码…</span>
          </div>
          <div v-if="qrExpired" class="qr-mask" @click="startQr">
            <Icon name="refresh" :size="26" />
            <span>已过期，点击刷新</span>
          </div>
          <div v-if="qrCode === 802" class="qr-mask ok">
            <Icon name="check" :size="30" />
            <span>已扫码，请在手机上确认</span>
          </div>
        </div>
        <p class="qr-status" :class="{ ok: qrCode === 802 || qrCode === 803 }">
          <span class="qr-status-dot"></span>{{ qrMessage }}
        </p>
        <div class="login-actions">
          <button class="pill-btn soft" :disabled="!qrUrl" @click="openQrBrowser">
            <Icon name="globe" :size="16" /> 在浏览器中打开
          </button>
          <button class="pill-btn" @click="startQr">
            <Icon name="refresh" :size="16" /> 刷新二维码
          </button>
        </div>
        <details class="cookie-box">
          <summary>使用 Cookie 登录</summary>
          <textarea
            v-model="cookieText"
            class="cookie-input"
            rows="3"
            placeholder="粘贴包含 MUSIC_U=... 的 Cookie 字符串"
            spellcheck="false"
          ></textarea>
          <button class="pill-btn primary sm" :disabled="!cookieText.trim() || cookieBusy" @click="saveCookieLogin">
            <Icon name="key" :size="15" /> {{ cookieBusy ? '验证中…' : '保存并登录' }}
          </button>
        </details>
      </div>
    </Sheet>

    <!-- 新建歌单 -->
    <Sheet v-model="showCreate" title="新建歌单" subtitle="给歌单起个好听的名字">
      <div class="form-body">
        <input v-model="newName" class="field" maxlength="30" placeholder="例如：深夜循环、通勤路上…" @keyup.enter="createPlaylist" />
        <div class="form-chips">
          <button v-for="idea in nameIdeas" :key="idea" class="chip" @click="newName = idea">{{ idea }}</button>
        </div>
        <button class="pill-btn primary block" :disabled="!newName.trim()" @click="createPlaylist">
          <Icon name="plus" :size="17" /> 创建歌单
        </button>
      </div>
    </Sheet>

    <!-- 歌单操作 -->
    <Sheet v-model="showPlMenu" :title="activePl?.name || '歌单操作'" :subtitle="`${activePl?.tracks.length ?? 0} 首歌曲`">
      <div v-if="activePl" class="form-body">
        <label class="form-label">重命名</label>
        <div class="form-row">
          <input v-model="renameText" class="field" maxlength="30" placeholder="歌单名称" />
          <button class="pill-btn soft sm" :disabled="!renameText.trim()" @click="renamePlaylist">保存</button>
        </div>
        <button class="menu-item" @click="playActivePl">
          <span class="menu-ico"><Icon name="play" :size="18" /></span>
          <span class="grow"><b>播放歌单</b><small>把歌单里的歌加入队列</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
        <button class="menu-item danger" @click="deletePlaylist">
          <span class="menu-ico"><Icon name="trash" :size="18" /></span>
          <span class="grow"><b>{{ confirmDelete ? '再点一次确认删除' : '删除歌单' }}</b><small>只删除歌单，不会删除歌曲本身</small></span>
          <Icon name="chevronRight" :size="16" />
        </button>
      </div>
    </Sheet>

    <!-- 听歌偏好编辑 -->
    <Sheet v-model="showTaste" title="听歌偏好" subtitle="多选几个，首页会更懂你">
      <div class="form-body">
        <label class="form-label">喜欢的曲风</label>
        <div class="taste-edit">
          <button
            v-for="g in genreOptions"
            :key="g"
            class="chip tall"
            :class="{ active: tasteDraft.genres.includes(g) }"
            @click="toggleDraft('genres', g)"
          >{{ g }}</button>
        </div>
        <label class="form-label">常听的心情</label>
        <div class="taste-edit">
          <button
            v-for="m in moodOptions"
            :key="m"
            class="chip tall"
            :class="{ active: tasteDraft.moods.includes(m) }"
            @click="toggleDraft('moods', m)"
          >{{ m }}</button>
        </div>
        <button class="pill-btn primary block" @click="saveTasteDraft">
          <Icon name="check" :size="17" /> 保存偏好
        </button>
      </div>
    </Sheet>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, reactive, ref } from 'vue';
import { hostBridge } from '../shared/host';
import qrcodeFactory from 'qrcode-generator';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import Sheet from '../shared/Sheet.vue';
import RecentStrip from '../shared/RecentStrip.vue';
import { formatCount, formatDurationCN, formatFullDate, formatMonthDay } from '../shared/format';
import type { LocalPlaylist } from '../shared/types';
import {
  account,
  closeOverlayWindow,
  downloads,
  go,
  invoke,
  library,
  openDetail,
  openSearch,
  playQueue,
  refreshAccount,
  refreshLibrary,
  refreshStats,
  refreshVip,
  saveTaste,
  stats,
  toast,
  vip
} from '../shared/store';

/**
 * 我的音乐（ProfileView）。
 *
 * 账号卡片（扫码 / Cookie 登录）、会员横幅（等级、到期日、成长值）、
 * 听歌数据四宫格、快捷入口、自建歌单管理、听歌偏好编辑。
 * 所有二级操作都走底部抽屉，不依赖系统弹窗，在 WebView 中稳定可用。
 */
const showLogin = ref(false);
const showCreate = ref(false);
const showPlMenu = ref(false);
const showTaste = ref(false);

const qrSvg = ref('');
const qrKey = ref('');
const qrUrl = ref('');
const qrCode = ref(0);
const qrMessage = ref('正在获取二维码');
const qrExpired = ref(false);
let qrTimer = 0;

const cookieText = ref('');
const cookieBusy = ref(false);
/** 扫码状态轮询连续失败计数：连续失败说明网络不稳，停止轮询并引导改用其它方式。 */
let qrFailCount = 0;

const newName = ref('');
const nameIdeas = ['深夜循环', '通勤路上', '周末午后', '运动燃脂', '安静读书', '旅行歌单'];

const activePl = ref<LocalPlaylist | null>(null);
const renameText = ref('');
const confirmDelete = ref(false);

const genreOptions = ['流行', '摇滚', '民谣', '电子', '说唱', '古风', '爵士', '轻音乐', 'R&B', '动漫', '影视', '怀旧'];
const moodOptions = ['通勤', '运动', '助眠', '专注', '治愈', '深夜', '欢快', '伤感', '治愈系', '下雨天'];
const tasteDraft = reactive<{ genres: string[]; moods: string[] }>({ genres: [], moods: [] });

const hasTaste = computed(() => {
  const t = library.value.taste;
  return t.genres.length + t.moods.length + t.artists.length > 0;
});
const growthPercent = computed(() => {
  const v = vip.value;
  if (!v) return 0;
  return Math.min(100, Math.max(4, Math.round((v.growth / Math.max(1, v.nextLevelGrowth)) * 100)));
});
const vipTone = computed(() => {
  const plan = vip.value?.plan ?? 'free';
  return plan === 'plus' ? 'plus' : plan === 'trial' ? 'trial' : 'free';
});

// 静态引入二维码库（约 20 KiB，压缩后更小）：不再使用动态 import()，
// 避免 Vite 为动态分包注入依赖 import.meta.url 的预加载垫片（需要 Chrome 64+）。
function makeQrSvg(text: string): Promise<string> {
  const qr = qrcodeFactory(0, 'M');
  qr.addData(text);
  qr.make();
  return Promise.resolve(qr.createSvgTag({ cellSize: 4, margin: 1 }));
}

async function startQr(): Promise<void> {
  window.clearInterval(qrTimer);
  qrExpired.value = false;
  qrCode.value = 0;
  qrSvg.value = '';
  qrMessage.value = '正在获取二维码';
  qrFailCount = 0;
  try {
    let result: { key: string; url: string };
    try {
      result = await invoke<{ key: string; url: string }>('account.qrStart');
    } catch {
      // 网络抖动时自动重试一次，再失败才提示切换登录方式。
      await new Promise((resolve) => window.setTimeout(resolve, 400));
      result = await invoke<{ key: string; url: string }>('account.qrStart');
    }
    qrKey.value = result.key;
    qrUrl.value = result.url;
    qrSvg.value = await makeQrSvg(result.url);
    qrMessage.value = '请用网易云音乐 App 扫码';
    qrTimer = window.setInterval(() => void pollQr(), 2000);
  } catch (error) {
    // 不改 UI，只在状态文案里给出切换登录方式的引导。
    const detail = error instanceof Error && error.message ? error.message : '网络异常';
    qrMessage.value = `获取二维码失败（${detail}）· 请展开下方「使用 Cookie 登录」改用 Cookie 方式`;
  }
}

async function pollQr(): Promise<void> {
  if (!qrKey.value) return;
  try {
    const result = await invoke<{ code: number; message: string; nickname?: string }>('account.qrCheck', { key: qrKey.value });
    qrFailCount = 0;
    qrCode.value = result.code;
    if (result.code === 801) {
      qrMessage.value = result.message || '等待扫码';
    } else if (result.code === 802) {
      qrMessage.value = '已扫码，请在手机上确认登录';
    } else if (result.code === 803) {
      window.clearInterval(qrTimer);
      qrMessage.value = '登录成功，正在同步资料…';
      account.value = { ...account.value, loggedIn: true, nickname: result.nickname || account.value.nickname };
      await Promise.allSettled([refreshAccount(), refreshVip(), refreshStats()]);
      toast('登录成功，欢迎回来', 'userCheck', 'success');
      window.setTimeout(() => closeLogin(), 700);
    } else if (result.code === 800) {
      window.clearInterval(qrTimer);
      qrExpired.value = true;
      qrMessage.value = '二维码已过期';
    } else {
      qrMessage.value = result.message || '等待扫码';
    }
  } catch (error) {
    qrFailCount += 1;
    const detail = error instanceof Error && error.message ? error.message : '查询登录状态失败';
    if (qrFailCount >= 4) {
      window.clearInterval(qrTimer);
      qrKey.value = '';
      qrMessage.value = `${detail} · 扫码状态查询失败，请点击「刷新二维码」重试，或展开下方「使用 Cookie 登录」改用 Cookie 方式`;
      return;
    }
    qrMessage.value = detail;
  }
}

function openLogin(): void {
  showLogin.value = true;
  cookieText.value = '';
  void startQr();
}

function closeLogin(): void {
  showLogin.value = false;
  window.clearInterval(qrTimer);
}

async function openQrBrowser(): Promise<void> {
  if (!qrUrl.value) return;
  try {
    const ui = hostBridge()?.ui;
    if (!ui || typeof ui.openUrl !== 'function') throw new Error('bridge unavailable');
    await ui.openUrl(qrUrl.value);
  } catch {
    toast('无法打开浏览器，请手动搜索网易云登录页', 'warning');
  }
}

async function saveCookieLogin(): Promise<void> {
  const cookie = cookieText.value.trim();
  if (!cookie || cookieBusy.value) return;
  cookieBusy.value = true;
  try {
    const result = await invoke<{ ok: boolean; nickname: string }>('account.saveCookie', { cookie });
    toast(result.nickname ? `已登录：${result.nickname}` : '已保存登录信息', 'userCheck', 'success');
    await Promise.allSettled([refreshAccount(), refreshVip()]);
    closeLogin();
  } catch (error) {
    toast(error instanceof Error && error.message ? error.message : 'Cookie 校验未通过，请确认 MUSIC_U 未过期后重试', 'warning', 'error');
  } finally {
    cookieBusy.value = false;
  }
}

async function logout(): Promise<void> {
  try {
    await invoke('account.logout');
    await Promise.allSettled([refreshAccount(), refreshVip()]);
    toast('已退出登录', 'logout');
  } catch {
    toast('退出失败，请重试', 'warning', 'error');
  }
}

function openCreate(): void {
  newName.value = '';
  showCreate.value = true;
}

async function createPlaylist(): Promise<void> {
  const name = newName.value.trim();
  if (!name) return;
  try {
    await invoke('library.createPlaylist', { name });
    await refreshLibrary();
    showCreate.value = false;
    toast(`已创建歌单「${name}」`, 'folderPlus', 'success');
  } catch (error) {
    toast(error instanceof Error ? error.message : '创建失败', 'warning', 'error');
  }
}

function playLocalPlaylist(pl: LocalPlaylist): void {
  if (!pl.tracks.length) {
    toast('这个歌单还是空的，去给歌单加几首歌吧', 'folder');
    return;
  }
  void playQueue(pl.tracks.slice(), 0);
}

function openPlMenu(pl: LocalPlaylist): void {
  activePl.value = pl;
  renameText.value = pl.name;
  confirmDelete.value = false;
  showPlMenu.value = true;
}

async function renamePlaylist(): Promise<void> {
  const pl = activePl.value;
  const name = renameText.value.trim();
  if (!pl || !name) return;
  try {
    await invoke('library.renamePlaylist', { id: pl.id, name });
    await refreshLibrary();
    activePl.value = { ...pl, name };
    toast('已重命名', 'edit', 'success');
  } catch (error) {
    toast(error instanceof Error ? error.message : '重命名失败', 'warning', 'error');
  }
}

function playActivePl(): void {
  if (activePl.value) playLocalPlaylist(activePl.value);
  showPlMenu.value = false;
}

async function deletePlaylist(): Promise<void> {
  const pl = activePl.value;
  if (!pl) return;
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }
  try {
    await invoke('library.deletePlaylist', { id: pl.id });
    await refreshLibrary();
    showPlMenu.value = false;
    toast(`已删除歌单「${pl.name}」`, 'trash');
  } catch (error) {
    toast(error instanceof Error ? error.message : '删除失败', 'warning', 'error');
  }
}

function openTaste(): void {
  tasteDraft.genres = [...library.value.taste.genres];
  tasteDraft.moods = [...library.value.taste.moods];
  showTaste.value = true;
}

function toggleDraft(key: 'genres' | 'moods', value: string): void {
  const list = tasteDraft[key];
  const at = list.indexOf(value);
  if (at >= 0) list.splice(at, 1);
  else if (list.length < 8) list.push(value);
}

async function saveTasteDraft(): Promise<void> {
  await saveTaste({ genres: [...tasteDraft.genres], moods: [...tasteDraft.moods] });
  showTaste.value = false;
  toast('偏好已保存，首页推荐将随之调整', 'sparkles', 'success');
}

onUnmounted(() => {
  window.clearInterval(qrTimer);
});

void closeOverlayWindow;
</script>

<style scoped>
.page-title {
  margin: 4px 0 0;
  font-size: 27px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: var(--ink);
}

/* 账号卡 */
.account {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border-radius: 26px;
  overflow: hidden;
}
.account-glow {
  position: absolute;
  right: -40px;
  top: -60px;
  width: 170px;
  height: 170px;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--p-primary) 30%, transparent), transparent 66%);
  filter: blur(6px);
  pointer-events: none;
  animation: floatSlow 12s ease-in-out infinite;
}
.account-avatar {
  z-index: 1;
}
.account-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 1;
}
.account-name-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.account-name {
  font-size: 17px;
  font-weight: 800;
  color: var(--ink);
}
.account-sign {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}
.account-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 2px;
}
.account-btn {
  z-index: 1;
  flex: none;
}
.account-logout {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  color: var(--muted);
  background: var(--surface-3);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
  z-index: 1;
}
.account-logout:active {
  transform: scale(0.86) rotate(8deg);
  color: var(--danger);
}

/* 会员横幅 */
.vip-banner {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 14px 16px 16px;
  border-radius: 26px;
  color: #4a3106;
  background: linear-gradient(118deg, #fff0cc 0%, #ffd98a 46%, #f2b84c 100%);
  box-shadow: 0 14px 30px rgba(196, 140, 36, 0.26);
  overflow: hidden;
  cursor: pointer;
  transition: transform var(--dur-2) var(--ease-spring);
}
.vip-banner:active {
  transform: scale(0.98);
}
.vip-banner.plus {
  color: #fff7e0;
  background: linear-gradient(118deg, #2c2413 0%, #4a3a18 42%, #8a6524 100%);
  box-shadow: 0 14px 32px rgba(60, 44, 12, 0.4);
}
.vip-banner.free {
  color: #4a3106;
}
.vip-banner.trial {
  color: #3d2a06;
  background: linear-gradient(118deg, #ffe9bd, #ffc96b 55%, #ff9a5b);
}
.vip-shine {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 70px;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.5), transparent);
  transform: translateX(-140%) skewX(-18deg);
  animation: vipShine 4.6s ease-in-out infinite;
  pointer-events: none;
}
.vip-medal {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex: none;
  border-radius: 16px;
  color: #5b3a06;
  background: rgba(255, 255, 255, 0.6);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.6);
  animation: bob 3.4s var(--ease-in-out) infinite;
}
.vip-banner.plus .vip-medal {
  color: #ffe6a6;
  background: rgba(255, 255, 255, 0.12);
}
.vip-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.vip-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vip-plan {
  font-size: 16px;
  font-weight: 900;
  letter-spacing: -0.01em;
}
.vip-chip-real {
  display: inline-flex;
  height: 20px;
  align-items: center;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(0, 0, 0, 0.12);
}
.vip-expire {
  font-size: 11.5px;
  opacity: 0.86;
}
.vip-growth {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 3px;
}
.vip-growth-track {
  flex: 1;
  height: 5px;
  max-width: 130px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.14);
  overflow: hidden;
}
.vip-banner.plus .vip-growth-track {
  background: rgba(255, 255, 255, 0.16);
}
.vip-growth-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #ffb03a, #ff7a3d);
  transition: width 0.8s var(--ease-out);
  position: relative;
  overflow: hidden;
}
.vip-growth-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.6), transparent);
  animation: shimmer 1.8s infinite;
}
.vip-banner.plus .vip-growth-fill {
  background: linear-gradient(90deg, #ffe08a, #ffb03a);
}
.vip-growth-label {
  font-size: 10.5px;
  opacity: 0.78;
  white-space: nowrap;
}
.vip-go {
  display: grid;
  place-items: center;
  flex: none;
  opacity: 0.7;
}

/* 数据四宫格 */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 12px 4px 10px;
  border-radius: 20px;
  text-align: center;
}
.stat-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 12px;
  background: var(--surface-3);
  margin-bottom: 3px;
}
.stat-value {
  font-size: 16px;
  font-weight: 900;
  color: var(--ink);
  line-height: 1.2;
}
.stat-value small {
  font-size: 10px;
  font-weight: 700;
  color: var(--muted);
}
.stat-label {
  font-size: 10.5px;
  color: var(--muted);
}

/* 快捷入口 */
.quick-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.quick-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 20px;
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring);
}
.quick-card:active {
  transform: scale(0.95);
}
.quick-ico {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 14px;
  transition: transform var(--dur-3) var(--ease-spring);
}
.quick-card:active .quick-ico {
  transform: rotate(-8deg) scale(1.06);
}
.quick-ico.like {
  color: #ff4d6d;
  background: color-mix(in srgb, #ff4d6d 14%, transparent);
}
.quick-ico.hist {
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 14%, transparent);
}
.quick-ico.down {
  color: #18b981;
  background: color-mix(in srgb, #18b981 14%, transparent);
}
.quick-ico.saved {
  color: #f5a524;
  background: color-mix(in srgb, #f5a524 16%, transparent);
}
.quick-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.quick-text b {
  font-size: 13.5px;
  font-weight: 800;
  color: var(--ink);
}
.quick-text small {
  font-size: 11.5px;
  color: var(--muted);
}

.section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sec-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  margin-left: 6px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
  vertical-align: 2px;
}
.playlist-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.local-pl {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px 10px 10px;
  border-radius: 22px;
  cursor: pointer;
  transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) ease;
}
.local-pl:active {
  transform: scale(0.98);
}
.local-cover {
  position: relative;
  flex: none;
}
.local-cover-empty {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.local-play {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: 16px;
  color: #fff;
  background: rgba(8, 10, 24, 0.4);
  opacity: 0;
  transition: opacity var(--dur-2) ease;
}
.local-play .ico {
  margin-left: 2px;
}
.local-pl:active .local-play,
.local-pl:hover .local-play {
  opacity: 1;
}
.local-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.local-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
}
.local-meta {
  font-size: 11.5px;
  color: var(--muted);
}
.local-empty {
  width: 100%;
  border: 1.5px dashed var(--line-strong);
  border-radius: 24px;
  background: transparent;
  padding: 26px 16px;
  gap: 6px;
}

/* 偏好 */
.taste {
  padding: 14px 14px;
  border-radius: 22px;
}
.taste-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.taste-line {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.taste-label {
  flex: none;
  width: 34px;
  padding-top: 3px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted);
}
.taste-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.taste-empty {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--muted);
  font-size: 13px;
}
.taste-empty .ico {
  color: var(--p-primary);
  flex: none;
  animation: bob 3s var(--ease-in-out) infinite;
}

.profile-foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 0 4px;
  font-size: 11.5px;
  color: var(--muted-2);
  text-align: center;
}

/* 抽屉内容 */
.login-body,
.form-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.qr-frame {
  position: relative;
  align-self: center;
  display: grid;
  place-items: center;
  width: 196px;
  height: 196px;
  padding: 12px;
  border-radius: 24px;
  background: #fff;
  box-shadow: var(--shadow-md), 0 0 0 6px color-mix(in srgb, var(--p-primary) 10%, transparent);
  transition: filter var(--dur-2) ease;
}
.qr-frame.expired .qr-svg {
  filter: blur(4px);
  opacity: 0.4;
}
.qr-svg {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  animation: popIn 0.4s var(--ease-spring) both;
}
.qr-svg :deep(svg) {
  width: 100%;
  height: 100%;
}
.qr-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.qr-spinner {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 3px solid rgba(20, 24, 48, 0.12);
  border-top-color: var(--p-primary);
  animation: spinSlow 0.8s linear infinite;
}
.qr-mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 24px;
  font-size: 12.5px;
  font-weight: 700;
  color: #fff;
  background: rgba(12, 14, 30, 0.66);
  backdrop-filter: blur(3px);
  cursor: pointer;
}
.qr-mask.ok {
  background: rgba(18, 150, 106, 0.72);
}
.qr-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 0;
  font-size: 13px;
  color: var(--muted);
  text-align: center;
}
.qr-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--p-primary);
  animation: pulseSoft 1.4s infinite;
}
.qr-status.ok {
  color: var(--success);
  font-weight: 700;
}
.login-actions {
  display: flex;
  gap: 8px;
  justify-content: center;
}
.cookie-box {
  border-top: 1px dashed var(--line-strong);
  padding-top: 10px;
  font-size: 12.5px;
  color: var(--muted);
}
.cookie-box summary {
  cursor: pointer;
  font-weight: 700;
  padding: 4px 0;
}
.cookie-input {
  width: 100%;
  margin: 8px 0;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid var(--line-strong);
  background: var(--surface-3);
  color: var(--ink);
  font-size: 12px;
  resize: none;
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
}
.field {
  flex: 1;
  width: 100%;
  height: 46px;
  padding: 0 16px;
  border-radius: 16px;
  border: 1.5px solid var(--line-strong);
  background: var(--surface-3);
  color: var(--ink);
  font-size: 15px;
  transition: border-color var(--dur-2) ease, box-shadow var(--dur-2) ease;
}
.field:focus {
  border-color: var(--p-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--p-primary) 14%, transparent);
}
.form-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.form-chips .chip {
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
  cursor: pointer;
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.form-chips .chip:active {
  transform: scale(0.92);
  color: var(--p-primary);
}
.pill-btn.block {
  width: 100%;
  margin-top: 4px;
}
.form-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  margin-bottom: -4px;
}
.form-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 18px;
  background: var(--surface-3);
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.menu-item:active {
  transform: scale(0.97);
  background: var(--surface-4);
}
.menu-item .menu-ico {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 13px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
  flex: none;
}
.menu-item .grow {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.menu-item b {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.menu-item small {
  font-size: 11.5px;
  color: var(--muted);
}
.menu-item.danger .menu-ico {
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
}
.menu-item.danger b {
  color: var(--danger);
}
.taste-edit {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip.tall {
  height: 34px;
  padding: 0 14px;
  font-size: 12.5px;
  cursor: pointer;
  border: 1px solid var(--line);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease,
    border-color var(--dur-2) ease;
}
.chip.tall:active {
  transform: scale(0.93);
}

@keyframes vipShine {
  0%,
  46% {
    transform: translateX(-160%) skewX(-18deg);
  }
  82%,
  100% {
    transform: translateX(460%) skewX(-18deg);
  }
}
</style>
