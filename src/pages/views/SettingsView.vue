<template>
  <div class="page settings no-tab">
    <header class="page-head">
      <button class="icon-btn filled" aria-label="返回" @click="back">
        <Icon name="back" :size="21" />
      </button>
      <div class="page-head-main">
        <div class="page-kicker"><Icon name="settings" :size="14" /> SETTINGS</div>
        <h1 class="page-title">设置</h1>
      </div>
    </header>

    <!-- 外观 -->
    <section class="set-card card">
      <div class="set-card-head">
        <span class="set-ico"><Icon name="palette" :size="19" /></span>
        <div><h2>外观</h2><p>主题、配色与触感反馈</p></div>
      </div>

      <div class="set-line">
        <span class="set-name">主题模式</span>
        <div class="seg">
          <button v-for="m in themeModes" :key="m.value" class="seg-btn" :class="{ on: prefs.themeMode === m.value }" @click="setPrefs({ themeMode: m.value as never })">
            <Icon :name="m.icon" :size="14" /> {{ m.label }}
          </button>
        </div>
      </div>

      <div class="set-line col">
        <span class="set-name">主题预设 <small>未跟随封面取色时以它为主色</small></span>
        <div class="swatches">
          <button
            v-for="p in presets"
            :key="p.id"
            class="swatch"
            :class="{ on: prefs.themePreset === p.id }"
            :style="{ '--sw-a': p.a, '--sw-b': p.b }"
            @click="pickPreset(p)"
          >
            <span class="swatch-dot"></span>
            <span class="swatch-name">{{ p.label }}</span>
            <Icon v-if="prefs.themePreset === p.id" name="check" :size="12" class="swatch-check" />
          </button>
        </div>
      </div>

      <button class="set-toggle" @click="setPrefs({ haptics: !prefs.haptics })">
        <span class="set-toggle-text"><b>触感反馈</b><small>点击播放、收藏、切换时轻震</small></span>
        <span class="switch" :class="{ on: prefs.haptics }"><i></i></span>
      </button>
      <button class="set-toggle" @click="setPrefs({ showCover: !prefs.showCover })">
        <span class="set-toggle-text"><b>列表显示封面</b><small>每一行歌曲前方展示圆角封面</small></span>
        <span class="switch" :class="{ on: prefs.showCover }"><i></i></span>
      </button>
    </section>

    <!-- 播放 -->
    <section class="set-card card">
      <div class="set-card-head">
        <span class="set-ico"><Icon name="headphones" :size="19" /></span>
        <div><h2>播放</h2><p>音质、倍速、均衡器与轮播</p></div>
      </div>

      <div class="set-line">
        <span class="set-name">播放音质</span>
        <div class="seg">
          <button v-for="q in qualities" :key="q.value" class="seg-btn" :class="{ on: prefs.quality === q.value }" @click="setPrefs({ quality: q.value as never })">
            {{ q.label }}
          </button>
        </div>
      </div>

      <div class="set-line">
        <span class="set-name">播放倍速</span>
        <div class="seg">
          <button v-for="r in rates" :key="r" class="seg-btn" :class="{ on: player.rate === r }" @click="pickRate(r)">{{ r }}x</button>
        </div>
      </div>

      <div class="set-line col">
        <span class="set-name">均衡器 <small>当前：{{ eqLabel }}</small></span>
        <div class="eq-bars">
          <button v-for="(band, i) in eqBands" :key="band" class="eq-band" @click="cycleBand(i)">
            <span class="eq-bar"><i :style="{ height: eqHeight(i) + '%' }"></i></span>
            <small>{{ band }}</small>
          </button>
        </div>
        <div class="chip-row">
          <button v-for="p in eqPresets" :key="p.id" class="chip tall" :class="{ active: prefs.eqPreset === p.id }" @click="pickEq(p)">{{ p.label }}</button>
        </div>
      </div>

      <button class="set-toggle" @click="setPrefs({ autoCarousel: !prefs.autoCarousel })">
        <span class="set-toggle-text"><b>首页推荐自动轮播</b><small>每日推荐封面每隔几秒轻翻一张</small></span>
        <span class="switch" :class="{ on: prefs.autoCarousel }"><i></i></span>
      </button>
    </section>

    <!-- 歌词 -->
    <section class="set-card card">
      <div class="set-card-head">
        <span class="set-ico"><Icon name="lyrics" :size="19" /></span>
        <div><h2>歌词</h2><p>字号、行距、对齐、偏移与双语</p></div>
      </div>
      <div class="set-line">
        <span class="set-name">字号</span>
        <div class="stepper">
          <button class="step-btn" aria-label="减小" @click="setLyricPrefs({ size: clamp(lyricPrefs.size - 2, 18, 40) })"><Icon name="minus" :size="16" /></button>
          <span class="step-val t-num">{{ lyricPrefs.size }}<small>px</small></span>
          <button class="step-btn" aria-label="增大" @click="setLyricPrefs({ size: clamp(lyricPrefs.size + 2, 18, 40) })"><Icon name="plus" :size="16" /></button>
        </div>
      </div>
      <div class="set-line">
        <span class="set-name">行距</span>
        <div class="stepper">
          <button class="step-btn" aria-label="减小" @click="setLyricPrefs({ gap: clamp(lyricPrefs.gap - 4, 10, 56) })"><Icon name="minus" :size="16" /></button>
          <span class="step-val t-num">{{ lyricPrefs.gap }}<small>px</small></span>
          <button class="step-btn" aria-label="增大" @click="setLyricPrefs({ gap: clamp(lyricPrefs.gap + 4, 10, 56) })"><Icon name="plus" :size="16" /></button>
        </div>
      </div>
      <div class="set-line">
        <span class="set-name">对齐方式</span>
        <div class="seg">
          <button class="seg-btn" :class="{ on: lyricPrefs.align === 'left' }" @click="setLyricPrefs({ align: 'left' })">左对齐</button>
          <button class="seg-btn" :class="{ on: lyricPrefs.align === 'center' }" @click="setLyricPrefs({ align: 'center' })">居中</button>
        </div>
      </div>
      <div class="set-line">
        <span class="set-name">时间偏移</span>
        <div class="stepper">
          <button class="step-btn" aria-label="提前" @click="nudgeOffset(-0.25)"><Icon name="minus" :size="16" /></button>
          <span class="step-val t-num">{{ offsetLabel }}</span>
          <button class="step-btn" aria-label="延后" @click="nudgeOffset(0.25)"><Icon name="plus" :size="16" /></button>
        </div>
      </div>
      <button class="set-toggle" @click="setLyricPrefs({ showTrans: !lyricPrefs.showTrans })">
        <span class="set-toggle-text"><b>显示翻译</b><small>中文翻译 / 双语对照</small></span>
        <span class="switch" :class="{ on: lyricPrefs.showTrans }"><i></i></span>
      </button>
      <button class="set-toggle" @click="setLyricPrefs({ showRoman: !lyricPrefs.showRoman })">
        <span class="set-toggle-text"><b>显示罗马音</b><small>日韩歌曲的发音辅助</small></span>
        <span class="switch" :class="{ on: lyricPrefs.showRoman }"><i></i></span>
      </button>
      <button class="set-toggle" @click="setLyricPrefs({ reduceMotion: !lyricPrefs.reduceMotion })">
        <span class="set-toggle-text"><b>减少歌词动效</b><small>关闭滚动过渡，只保留整行高亮</small></span>
        <span class="switch" :class="{ on: lyricPrefs.reduceMotion }"><i></i></span>
      </button>
    </section>

    <!-- 悬浮歌词窗 -->
    <section class="set-card card overlay-card">
      <div class="set-card-head">
        <span class="set-ico"><Icon name="overlay" :size="19" /></span>
        <div><h2>悬浮歌词窗</h2><p>跨应用显示歌词，可拖动、可锁定防误触</p></div>
      </div>

      <div class="overlay-status" :class="overlaySettings.effective === 'overlay' ? 'ok' : 'idle'">
        <span class="overlay-status-ico">
          <Icon :name="overlaySettings.effective === 'overlay' ? 'check' : 'info'" :size="17" />
        </span>
        <div class="grow">
          <b>{{ overlaySettings.effective === 'overlay' ? '系统悬浮窗已开启' : '当前为应用内歌词条' }}</b>
          <small v-if="overlaySettings.effective === 'overlay'">形态：{{ modeLabels[overlaySettings.mode] }}{{ overlaySettings.locked ? ' · 已锁定' : '' }}</small>
          <small v-else>{{ overlaySettings.lastError || '开启后可在其他应用上方显示歌词与播放控制' }}</small>
        </div>
        <button class="pill-btn soft sm" :disabled="checking" @click="checkOverlay">
          <Icon name="refresh" :size="14" :class="{ spin: checking }" /> {{ checking ? '检测中' : '重新检测' }}
        </button>
      </div>

      <ul v-if="overlaySettings.effective !== 'overlay' && guide.steps.length" class="overlay-steps">
        <li v-for="(step, i) in guide.steps" :key="i">
          <span class="step-no">{{ i + 1 }}</span>{{ step }}
        </li>
      </ul>

      <button class="set-toggle" @click="updateOverlay({ enabled: !overlaySettings.enabled })">
        <span class="set-toggle-text"><b>启用悬浮歌词窗</b><small>关闭后会收起系统浮层窗口</small></span>
        <span class="switch" :class="{ on: overlaySettings.enabled }"><i></i></span>
      </button>

      <div class="set-line col">
        <span class="set-name">窗口形态 <small>锁定后自动缩成迷你胶囊</small></span>
        <div class="mode-grid">
          <button
            v-for="m in overlayModes"
            :key="m.id"
            class="mode-card"
            :class="{ on: overlaySettings.mode === m.id && !overlaySettings.locked }"
            :disabled="!overlaySettings.enabled"
            @click="setOverlayMode(m.id)"
          >
            <span class="mode-preview" :class="m.id"><i></i><i></i><i></i></span>
            <b>{{ m.label }}</b>
            <small>{{ m.desc }}</small>
          </button>
        </div>
      </div>

      <button class="set-toggle" @click="updateOverlay({ locked: !overlaySettings.locked })">
        <span class="set-toggle-text"><b>锁定模式（防误触）</b><small>收起为迷你胶囊并降低透明度，不再拦截拖动与点击</small></span>
        <span class="switch" :class="{ on: overlaySettings.locked }"><i></i></span>
      </button>
      <button class="set-toggle" @click="updateOverlay({ showTranslation: !overlaySettings.showTranslation })">
        <span class="set-toggle-text"><b>悬浮窗显示翻译</b><small>标准与完整形态下显示翻译行</small></span>
        <span class="switch" :class="{ on: overlaySettings.showTranslation }"><i></i></span>
      </button>
      <button class="set-toggle" @click="updateOverlay({ showSpectrum: !overlaySettings.showSpectrum })">
        <span class="set-toggle-text"><b>悬浮窗显示频谱</b><small>根据真实音频 FFT 跳动的胶囊柱</small></span>
        <span class="switch" :class="{ on: overlaySettings.showSpectrum }"><i></i></span>
      </button>
      <button class="set-toggle" @click="updateOverlay({ paletteLinked: !overlaySettings.paletteLinked })">
        <span class="set-toggle-text"><b>配色跟随封面</b><small>与主面板使用同一套封面主色</small></span>
        <span class="switch" :class="{ on: overlaySettings.paletteLinked }"><i></i></span>
      </button>

      <div class="set-line col">
        <span class="set-name">可见范围</span>
        <div class="seg wide">
          <button v-for="v in visibilityOptions" :key="v.value" class="seg-btn" :class="{ on: overlaySettings.visibilityPolicy === v.value }" @click="updateOverlay({ visibilityPolicy: v.value })">
            {{ v.label }}
          </button>
        </div>
      </div>

      <div class="set-line col">
        <span class="set-name">背景不透明度 <small>{{ Math.round(opacityDraft * 100) }}%</small></span>
        <input
          class="slider"
          type="range"
          min="30"
          max="100"
          step="2"
          :value="Math.round(opacityDraft * 100)"
          :style="{ '--val': ((opacityDraft * 100 - 30) / 70) * 100 + '%' }"
          @input="onOpacityInput"
          @change="onOpacityCommit"
        />
      </div>

      <button class="pill-btn ghost danger block" :disabled="overlaySettings.effective !== 'overlay'" @click="closeOverlayWindow">
        <Icon name="close" :size="16" /> 关闭当前悬浮窗
      </button>
    </section>

    <!-- 数据 -->
    <section class="set-card card">
      <div class="set-card-head">
        <span class="set-ico"><Icon name="folder" :size="19" /></span>
        <div><h2>数据与存储</h2><p>搜索历史、播放历史与统计</p></div>
      </div>
      <button class="set-action" @click="clearSearch">
        <span class="set-action-ico"><Icon name="search" :size="18" /></span>
        <span class="grow"><b>清空搜索历史</b><small>当前 {{ library.recentSearches.length }} 条</small></span>
        <Icon name="chevronRight" :size="16" />
      </button>
      <button class="set-action" @click="clearHistory">
        <span class="set-action-ico"><Icon name="history" :size="18" /></span>
        <span class="grow"><b>清空播放历史</b><small>当前 {{ library.history.length }} 条，收藏与歌单不受影响</small></span>
        <Icon name="chevronRight" :size="16" />
      </button>
      <button class="set-action" @click="refreshStats">
        <span class="set-action-ico"><Icon name="stats" :size="18" /></span>
        <span class="grow"><b>刷新听歌统计</b><small>累计 {{ stats?.totalPlays ?? 0 }} 次播放 · {{ stats?.favoriteCount ?? 0 }} 首收藏</small></span>
        <Icon name="chevronRight" :size="16" />
      </button>
    </section>

    <!-- 关于 -->
    <section class="about">
      <div class="about-logo"><Icon name="music" :size="26" /></div>
      <b>云音乐 · 极光</b>
      <small>版本 2.0.5 · 插件 ID losting886.music</small>
      <small>封面自适应主题 · 歌词整行高亮 · 悬浮窗直关 · 自制无损曲库</small>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import { clamp } from '../shared/format';
import type { OverlaySettings } from '../shared/types';
import {
  back,
  closeOverlayWindow,
  ensureOverlay,
  invoke,
  library,
  lyricPrefs,
  overlaySettings,
  player,
  prefs,
  refreshLibrary,
  refreshOverlay,
  refreshStats,
  setLyricPrefs,
  setPrefs,
  setRate,
  stats,
  toast,
  updateOverlay
} from '../shared/store';

/**
 * 设置页（SettingsView）。
 *
 * 六大分区：外观 / 播放 / 歌词 / 悬浮歌词窗 / 数据 / 关于。
 * 所有开关即时保存（乐观更新 + 失败回滚由 store 统一处理）；
 * 悬浮窗分区会把宿主错误码翻译成分步引导，用户照着点就能完成授权。
 */
const themeModes = [
  { value: 'auto', label: '跟随系统', icon: 'phone' },
  { value: 'light', label: '浅色', icon: 'sun' },
  { value: 'dark', label: '深色', icon: 'moon' }
];

const presets = [
  { id: 'aurora', label: '极光', a: '#5b6cf9', b: '#a855f7' },
  { id: 'sunset', label: '落日', a: '#ff6a5b', b: '#ffb35c' },
  { id: 'ocean', label: '深海', a: '#1c8cff', b: '#2dd4bf' },
  { id: 'forest', label: '森野', a: '#1aa877', b: '#9bd36b' },
  { id: 'berry', label: '莓果', a: '#d63f8a', b: '#8b5cf6' },
  { id: 'midnight', label: '午夜', a: '#4357e8', b: '#4cc9f0' }
];

const qualities = [
  { value: 'standard', label: '标准' },
  { value: 'higher', label: '较高' },
  { value: 'exhigh', label: '极高' }
];
const rates = [1, 1.25, 1.5, 2];
const eqBands = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
const eqPresets = [
  { id: 'flat', label: '原声', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'rock', label: '摇滚', gains: [5, 4, 2, 0, -1, 1, 3, 4, 5, 4] },
  { id: 'pop', label: '流行', gains: [-1, 0, 2, 4, 4, 2, 1, 0, -1, -1] },
  { id: 'jazz', label: '爵士', gains: [3, 2, 1, 2, -1, -1, 0, 1, 2, 3] },
  { id: 'classical', label: '古典', gains: [4, 3, 2, 1, -1, -1, 0, 2, 3, 4] },
  { id: 'vocal', label: '人声', gains: [-2, -1, 0, 2, 4, 4, 3, 1, 0, -1] }
];

const overlayModes = [
  { id: 'mini' as const, label: '迷你胶囊', desc: '336 × 84 · 只显示封面与一行歌词' },
  { id: 'standard' as const, label: '标准卡片', desc: '356 × 148 · 歌词、频谱与进度' },
  { id: 'full' as const, label: '完整面板', desc: '368 × 500 · 队列与完整控制' }
];
const modeLabels: Record<string, string> = { mini: '迷你胶囊', standard: '标准卡片', full: '完整面板' };
const visibilityOptions = [
  { value: 'always', label: '始终显示' },
  { value: 'foreground', label: '仅前台' },
  { value: 'background', label: '仅后台' }
];

const checking = ref(false);
const guide = ref<{ code: string; message: string; steps: string[] }>({ code: '', message: '', steps: [] });
const opacityDraft = ref(overlaySettings.value.opacity ?? 0.92);

const eqLabel = computed(() => eqPresets.find((p) => p.id === prefs.value.eqPreset)?.label ?? '自定义');
const offsetLabel = computed(() => {
  const v = lyricPrefs.value.offset;
  return v ? `${v > 0 ? '+' : ''}${v.toFixed(1)}s` : '0.0s';
});

function eqHeight(index: number): number {
  const gain = prefs.value.eqGains?.[index] ?? 0;
  return clamp(50 + gain * 4.2, 8, 100);
}

function cycleBand(index: number): void {
  const gains = [...(prefs.value.eqGains?.length === 10 ? prefs.value.eqGains : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0])];
  const next = ((gains[index] ?? 0) + 3 > 12 ? -12 : (gains[index] ?? 0) + 3);
  gains[index] = next;
  void setPrefs({ eqGains: gains, eqPreset: 'custom' });
  toast(`${eqBands[index]}Hz：${next > 0 ? '+' : ''}${next}dB`, 'equalizer');
}

function pickEq(preset: (typeof eqPresets)[number]): void {
  void setPrefs({ eqPreset: preset.id, eqGains: [...preset.gains] });
  toast(`均衡器：${preset.label}`, 'equalizer');
}

function pickPreset(preset: (typeof presets)[number]): void {
  void setPrefs({ themePreset: preset.id });
  toast(`主题配色：${preset.label}`, 'palette');
}

function pickRate(rate: number): void {
  setRate(rate);
  toast(`播放倍速：${rate}x`, 'speed');
}

async function nudgeOffset(delta: number): Promise<void> {
  const next = clamp(Math.round((lyricPrefs.value.offset + delta) * 4) / 4, -5, 5);
  await setLyricPrefs({ offset: next });
}

async function checkOverlay(): Promise<void> {
  if (checking.value) return;
  checking.value = true;
  try {
    const result = await ensureOverlay(true);
    await refreshOverlay();
    if (result.mode === 'overlay') {
      guide.value = { code: '', message: '', steps: [] };
      toast('系统悬浮窗已就绪', 'overlay', 'success');
    } else {
      await loadGuide(result.error || overlaySettings.value.lastError);
      toast(result.error || '悬浮窗暂不可用', 'warning', 'error');
    }
  } finally {
    checking.value = false;
  }
}

async function loadGuide(error: string): Promise<void> {
  if (!error) return;
  try {
    const info = await invoke<{ code: string; message: string; steps: string[] }>('overlay.guide', { error });
    guide.value = { code: info.code || '', message: info.message || error, steps: Array.isArray(info.steps) ? info.steps : [] };
  } catch {
    guide.value = { code: '', message: error, steps: [] };
  }
}

function setOverlayMode(mode: OverlaySettings['mode']): void {
  // 锁定状态下切换形态：先解锁再切，符合「锁定只是临时防误触」的直觉。
  if (overlaySettings.value.locked) {
    void updateOverlay({ locked: false, mode });
  } else {
    void updateOverlay({ mode });
  }
}

function onOpacityInput(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(value)) opacityDraft.value = value / 100;
}

function onOpacityCommit(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(value)) void updateOverlay({ opacity: value / 100 });
}

async function clearSearch(): Promise<void> {
  try {
    await invoke('library.clearSearches');
    await refreshLibrary();
    toast('搜索历史已清空', 'trash');
  } catch {
    toast('清空失败', 'warning', 'error');
  }
}

async function clearHistory(): Promise<void> {
  try {
    await invoke('library.clearHistory');
    await refreshLibrary();
    toast('播放历史已清空', 'trash');
  } catch {
    toast('清空失败', 'warning', 'error');
  }
}

onMounted(async () => {
  await refreshOverlay();
  opacityDraft.value = overlaySettings.value.opacity ?? 0.92;
  if (overlaySettings.value.effective !== 'overlay' && overlaySettings.value.lastError) {
    await loadGuide(overlaySettings.value.lastError);
  }
});
</script>

<style scoped>
.page-title {
  margin: 4px 0 0;
  font-size: 27px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: var(--ink);
}
.set-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: 26px;
}
.set-card-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 2px;
}
.set-ico {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 14px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.set-card-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: var(--ink);
}
.set-card-head p {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--muted);
}
.set-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--surface-3);
}
.set-line.col {
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}
.set-name {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.set-name small {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 500;
  color: var(--muted);
}
.seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--surface-4);
  flex: none;
}
.seg.wide {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
}
.seg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  white-space: nowrap;
  transition: color var(--dur-2) ease, background var(--dur-2) ease, box-shadow var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
}
.seg-btn:active {
  transform: scale(0.94);
}
.seg-btn.on {
  color: var(--ink);
  background: var(--surface-solid);
  box-shadow: var(--shadow-xs);
}

.swatches {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.swatch {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 40px;
  padding: 0 10px;
  border-radius: 14px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-2);
  background: var(--surface);
  border: 1.5px solid transparent;
  transition: transform var(--dur-2) var(--ease-spring), border-color var(--dur-2) ease, color var(--dur-2) ease;
}
.swatch:active {
  transform: scale(0.94);
}
.swatch.on {
  border-color: var(--p-primary);
  color: var(--ink);
}
.swatch-dot {
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--sw-a), var(--sw-b));
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
  transition: transform var(--dur-3) var(--ease-spring);
}
.swatch.on .swatch-dot {
  transform: scale(1.12) rotate(18deg);
}
.swatch-name {
  flex: 1;
  text-align: left;
}
.swatch-check {
  color: var(--p-primary);
  animation: popIn 0.3s var(--ease-spring) both;
}

.set-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--surface-3);
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring);
}
.set-toggle:active {
  transform: scale(0.985);
}
.set-toggle-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.set-toggle-text b {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.set-toggle-text small {
  font-size: 11px;
  line-height: 1.4;
  color: var(--muted);
}
.switch {
  position: relative;
  display: block;
  width: 46px;
  height: 27px;
  flex: none;
  border-radius: 999px;
  background: var(--surface-4);
  transition: background var(--dur-2) ease;
}
.switch i {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 21px;
  height: 21px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22);
  transition: transform var(--dur-3) var(--ease-spring);
}
.switch.on {
  background: var(--p-gradient);
}
.switch.on i {
  transform: translateX(19px);
}

.stepper {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.step-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: var(--ink);
  background: var(--surface-solid);
  box-shadow: var(--shadow-xs);
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease;
}
.step-btn:active {
  transform: scale(0.85);
  color: var(--p-primary);
}
.step-val {
  min-width: 46px;
  text-align: center;
  font-size: 14px;
  font-weight: 800;
  color: var(--ink);
}
.step-val small {
  margin-left: 2px;
  font-size: 10px;
  font-weight: 600;
  color: var(--muted);
}

.eq-bars {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 5px;
  height: 96px;
  padding: 8px 6px 4px;
  border-radius: 16px;
  background: rgba(0, 0, 0, 0.14);
}
.eq-band {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  height: 100%;
  transition: transform var(--dur-2) var(--ease-spring);
}
.eq-band:active {
  transform: scale(1.08);
}
.eq-bar {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  flex: 1;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.eq-bar i {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  min-height: 4px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--p-glow), var(--p-primary));
  box-shadow: 0 0 8px color-mix(in srgb, var(--p-primary) 50%, transparent);
  transition: height 0.32s var(--ease-spring);
}
.eq-band small {
  font-size: 8.5px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.56);
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.chip.tall {
  height: 32px;
  padding: 0 12px;
  font-size: 12px;
  border: 1px solid var(--line);
  cursor: pointer;
  transition: transform var(--dur-2) var(--ease-spring), color var(--dur-2) ease, background var(--dur-2) ease;
}
.chip.tall:active {
  transform: scale(0.93);
}

.overlay-status {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 18px;
  background: var(--surface-3);
}
.overlay-status.ok {
  background: color-mix(in srgb, #18b981 12%, transparent);
}
.overlay-status-ico {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 12px;
  color: var(--muted);
  background: var(--surface-4);
}
.overlay-status.ok .overlay-status-ico {
  color: #18b981;
  background: color-mix(in srgb, #18b981 18%, transparent);
}
.overlay-status b {
  display: block;
  font-size: 13.5px;
  font-weight: 800;
  color: var(--ink);
}
.overlay-status small {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--muted);
}
.overlay-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 12px;
  border-radius: 16px;
  list-style: none;
  background: color-mix(in srgb, var(--warning) 10%, transparent);
  border: 1px dashed color-mix(in srgb, var(--warning) 40%, transparent);
}
.overlay-steps li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink-2);
}
.step-no {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  flex: none;
  margin-top: 1px;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 800;
  color: #5b3a06;
  background: linear-gradient(120deg, var(--gold-2), var(--gold));
}
.mode-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.mode-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 6px 9px;
  border-radius: 16px;
  background: var(--surface);
  border: 1.5px solid transparent;
  transition: transform var(--dur-2) var(--ease-spring), border-color var(--dur-2) ease, background var(--dur-2) ease;
}
.mode-card:active {
  transform: scale(0.94);
}
.mode-card:disabled {
  opacity: 0.45;
}
.mode-card.on {
  border-color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 10%, var(--surface));
}
.mode-card b {
  font-size: 12px;
  font-weight: 800;
  color: var(--ink);
}
.mode-card small {
  font-size: 9.5px;
  line-height: 1.35;
  text-align: center;
  color: var(--muted);
}
.mode-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: 100%;
  height: 28px;
  margin-bottom: 3px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--p-primary) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--p-primary) 30%, transparent);
}
.mode-preview i {
  display: block;
  border-radius: 999px;
  background: var(--p-primary);
}
.mode-preview.mini i {
  width: 12px;
  height: 4px;
}
.mode-preview.standard i {
  width: 8px;
  height: 6px;
}
.mode-preview.full {
  flex-direction: column;
  gap: 2px;
}
.mode-preview.full i {
  width: 28px;
  height: 3px;
}
.mode-preview i:nth-child(2) {
  opacity: 0.7;
}
.mode-preview i:nth-child(3) {
  opacity: 0.45;
}

.slider {
  width: 100%;
  height: 28px;
  margin: 0;
  background: transparent;
  -webkit-appearance: none;
  appearance: none;
}
.slider::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--p-primary) 0 var(--val, 50%), var(--surface-4) var(--val, 50%) 100%);
}
.slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 20px;
  height: 20px;
  margin-top: -7px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28), 0 0 0 4px color-mix(in srgb, var(--p-primary) 26%, transparent);
  transition: transform var(--dur-2) var(--ease-spring);
}
.slider:active::-webkit-slider-thumb {
  transform: scale(1.2);
}
.pill-btn.block {
  width: 100%;
}
.pill-btn.danger {
  color: var(--danger);
}
.pill-btn.danger:disabled {
  opacity: 0.4;
}

.set-action {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--surface-3);
  text-align: left;
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.set-action:active {
  transform: scale(0.98);
  background: var(--surface-4);
}
.set-action-ico {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 12px;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.set-action b {
  display: block;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.set-action small {
  display: block;
  margin-top: 1px;
  font-size: 11px;
  color: var(--muted);
}
.set-action > .ico {
  color: var(--muted-2);
}
.about {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 0 8px;
  text-align: center;
}
.about-logo {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin-bottom: 6px;
  border-radius: 20px;
  color: #fff;
  background: var(--p-gradient);
  box-shadow: var(--shadow-primary);
  animation: bob 3.6s var(--ease-in-out) infinite;
}
.about b {
  font-size: 14.5px;
  font-weight: 800;
  color: var(--ink);
}
.about small {
  font-size: 11px;
  color: var(--muted);
}
.spin {
  animation: spinSlow 0.9s linear infinite;
}
</style>
