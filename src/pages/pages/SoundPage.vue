<template>
  <section class="sound-page page-scroll" :style="pageStyle">
    <header class="page-head">
      <button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button>
      <span>音质与音效</span>
      <button class="round-btn" aria-label="关闭" @click="backPage"><Icon name="close" :size="20" /></button>
    </header>

    <div class="hero-card">
      <div class="hero-card__top">
        <div>
          <strong>当前输出</strong>
          <p>{{ modeText }}</p>
        </div>
        <span class="mode-pill" :class="{ on: enhancedActive, warn: !store.player.cors && store.ui.audioFx.preferEnhanced }">
          <i></i>{{ enhancedActive ? '增强音效' : '原生直出' }}
        </span>
      </div>
      <DualSpectrum class="hero-track" :sampler="sampler" :playing="store.player.playing" :height="76" :show-labels="true" />
      <p class="hero-card__hint">左轨人声 · 右轨节奏{{ enhancedActive ? '' : '（未接入分析器时按节拍律动展示）' }}</p>
    </div>

    <div class="section-title"><strong>音质</strong><small>切换后自动重新解析当前歌曲，网络较差时会逐级降档保证可播</small></div>
    <div class="quality-list">
      <button v-for="q in qualities" :key="q.value" class="quality-item" :class="{ active: store.player.quality === q.value, busy: switching === q.value }" @click="pickQuality(q.value)">
        <span class="quality-item__radio"><i></i></span>
        <span class="quality-item__main"><strong>{{ q.label }}</strong><small>{{ q.desc }}</small></span>
        <span v-if="switching === q.value" class="mini-spinner"></span>
        <span v-else-if="q.value === 'lossless' || q.value === 'hires'" class="vip-tag">VIP</span>
      </button>
    </div>
    <p class="tip">无损 / Hi-Res 需要登录网易云账号并拥有对应会员；未登录或权益不足时会自动降到当前可用的最高音质。</p>

    <div class="section-title"><strong>音效预设</strong><small>仅当音频源支持增强处理时生效，其余情况保持原生直出</small></div>
    <div class="preset-scroll">
      <button v-for="preset in presets" :key="preset.id" class="preset-chip" :class="{ active: store.ui.audioFx.preset === preset.id }" :title="preset.hint" @click="pickPreset(preset.id)">
        {{ preset.label }}
      </button>
    </div>

    <div class="group">
      <div class="set-row"><span class="set-main"><strong>启用音效处理</strong><small>均衡器、低音增强、环绕与输出增益；关闭后始终原生直出</small></span><button class="toggle" :class="{ on: store.ui.audioFx.preferEnhanced }" aria-label="启用音效处理" @click="toggleEnhanced"></button></div>
      <div class="eq-block">
        <div class="eq-head"><strong>五段均衡器</strong><span>{{ store.ui.audioFx.preset === 'custom' ? '自定义' : '跟随预设' }}</span></div>
        <div class="eq-bars">
          <label v-for="(freq, index) in eqFreqs" :key="freq" class="eq-bar">
            <strong>{{ formatDb(draft.eq[index]) }}</strong>
            <input type="range" min="-12" max="12" step="1" :value="draft.eq[index]" :aria-label="`${freq} 赫兹`" @input="onEq(index, $event)">
            <span>{{ freq >= 1000 ? `${freq / 1000}k` : freq }}</span>
          </label>
        </div>
        <button class="reset-eq" @click="resetEq"><Icon name="refresh" :size="13" />重置均衡器</button>
      </div>
      <label class="slider-row"><span>低音增强</span><input type="range" min="0" max="12" step="1" :value="draft.bass" @input="onSimple('bass', $event)"><strong>{{ formatDb(draft.bass) }}</strong></label>
      <label class="slider-row"><span>高音增强</span><input type="range" min="0" max="12" step="1" :value="draft.treble" @input="onSimple('treble', $event)"><strong>{{ formatDb(draft.treble) }}</strong></label>
      <label class="slider-row"><span>环绕宽度</span><input type="range" min="0" max="100" step="5" :value="draft.surround" @input="onSimple('surround', $event)"><strong>{{ draft.surround }}%</strong></label>
      <label class="slider-row"><span>输出增益</span><input type="range" min="50" max="150" step="5" :value="Math.round(draft.gain * 100)" @input="onGain($event)"><strong>{{ Math.round(draft.gain * 100) }}%</strong></label>
    </div>

    <div class="status-note" :class="{ warn: !store.player.cors && store.ui.audioFx.preferEnhanced && store.player.url && !store.player.soundIssue }">
      <Icon :name="store.player.cors ? 'info' : 'lock'" :size="15" />
      <p>{{ statusNote }}</p>
    </div>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue';
import Icon from '../shared/Icon.vue';
import DualSpectrum from '../shared/DualSpectrum.vue';
import { FX_PRESETS, applyPreset } from '../lib/audioFx';
import { backPage, command, getSpectrumSampler, notify, store, updateUi } from '../lib/store';
import { QUALITY_DESC, QUALITY_LABEL, QUALITY_LEVELS, fmtQuality } from '../lib/format';
import type { QualityLevel } from '../lib/types';

const eqFreqs = [60, 230, 910, 3600, 14000];
const presets = FX_PRESETS;
const qualities = QUALITY_LEVELS.map((value) => ({ value, label: QUALITY_LABEL[value], desc: QUALITY_DESC[value] }));
const draft = reactive({ eq: [0, 0, 0, 0, 0], bass: 0, treble: 0, surround: 0, gain: 1 });
const switching = ref<QualityLevel | ''>('');
const sampler = (): { values: number[]; live: boolean } | null => getSpectrumSampler()?.() ?? null;

function syncDraft(): void {
  const f = store.ui.audioFx;
  draft.eq = Array.isArray(f.eq) && f.eq.length === 5 ? [...f.eq] : [0, 0, 0, 0, 0];
  draft.bass = Number(f.bass) || 0;
  draft.treble = Number(f.treble) || 0;
  draft.surround = Number(f.surround) || 0;
  draft.gain = Number(f.gain) || 1;
}
syncDraft();
watch(() => store.ui.audioFx, syncDraft, { deep: true });

const enhancedActive = computed(() => store.player.audioMode === 'webaudio' && store.ui.audioFx.preferEnhanced);
const modeText = computed(() => `${fmtQuality(store.player.quality)}${store.player.cors ? ' · 支持音效处理' : ' · 原生直出'}${store.player.recovered > 0 ? ` · 已自动恢复 ${store.player.recovered} 次` : ''}`);
const statusNote = computed(() => {
  if (!store.player.url) return '还没有播放歌曲：开始播放后，这里会显示真实音源与音效状态。';
  if (store.player.soundIssue === 'blocked') return '浏览器拦截了自动播放：点击播放页的播放键即可恢复声音。';
  if (store.ui.audioFx.preferEnhanced && !store.player.cors) return '当前音源未开放分析权限，已自动保持原生直出以保证有声音；音效与均衡器将在支持增强的音源上自动生效。';
  if (!store.ui.audioFx.preferEnhanced) return '已手动关闭音效处理，正在以原生直出播放。';
  return '增强音效已启用：均衡器、低音增强与环绕正在实时作用于播放输出。';
});
const pageStyle = computed<Record<string, string>>(() => ({
  '--sp-accent': store.palette?.primary || 'var(--cover-primary, #ff6b6b)',
  '--sp-accent-rgb': store.palette?.primaryRgb || 'var(--cover-primary-rgb, 255, 107, 107)'
}));

function formatDb(value: number): string {
  const n = Math.round(Number(value) || 0);
  return `${n > 0 ? '+' : ''}${n}`;
}

let qualityTimer = 0;
async function pickQuality(value: QualityLevel): Promise<void> {
  if (switching.value) return;
  if (store.player.quality === value) return;
  switching.value = value;
  window.clearTimeout(qualityTimer);
  try {
    await command({ action: 'quality', quality: value });
    notify(`音质已切换为 ${QUALITY_LABEL[value]}`, 'ok');
  } finally {
    qualityTimer = window.setTimeout(() => { switching.value = ''; }, 300);
  }
}

function pickPreset(id: typeof presets[number]['id']): void {
  void updateUi({ audioFx: applyPreset(store.ui.audioFx, id) });
}
function toggleEnhanced(): void {
  void updateUi({ audioFx: { ...store.ui.audioFx, preferEnhanced: !store.ui.audioFx.preferEnhanced } });
}

let commitTimer = 0;
function scheduleCommit(): void {
  window.clearTimeout(commitTimer);
  commitTimer = window.setTimeout(() => {
    void updateUi({
      audioFx: { ...store.ui.audioFx, preset: 'custom', eq: [...draft.eq], bass: draft.bass, treble: draft.treble, surround: draft.surround, gain: draft.gain }
    });
  }, 160);
}
function onEq(index: number, event: Event): void {
  draft.eq[index] = Number((event.target as HTMLInputElement).value) || 0;
  draft.eq = [...draft.eq];
  scheduleCommit();
}
function onSimple(key: 'bass' | 'treble' | 'surround', event: Event): void {
  draft[key] = Number((event.target as HTMLInputElement).value) || 0;
  scheduleCommit();
}
function onGain(event: Event): void {
  draft.gain = Math.min(1.5, Math.max(0.5, (Number((event.target as HTMLInputElement).value) || 100) / 100));
  scheduleCommit();
}
function resetEq(): void {
  draft.eq = [0, 0, 0, 0, 0];
  void updateUi({ audioFx: { ...store.ui.audioFx, preset: 'custom', eq: [0, 0, 0, 0, 0] } });
}

onUnmounted(() => { window.clearTimeout(commitTimer); window.clearTimeout(qualityTimer); });
</script>

<style scoped>
.sound-page { position: absolute; inset: 0; overflow-y: auto; padding: 0 18px; background: radial-gradient(120% 50% at 50% 0%, rgba(var(--sp-accent-rgb), .16), transparent 60%), var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 12px; position: sticky; top: 0; z-index: 5; background: linear-gradient(180deg, var(--bg) 72%, transparent); }
.page-head > span { font-size: 13px; font-weight: 700; color: var(--text-1); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.hero-card { padding: 16px 14px 10px; border-radius: 22px; background: linear-gradient(160deg, rgba(var(--sp-accent-rgb), .2), var(--surface-1) 68%); border: 1px solid var(--border); margin-bottom: 14px; overflow: hidden; }
.hero-card__top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.hero-card__top strong { font-size: 15px; color: var(--text-1); }
.hero-card__top p { margin: 4px 0 0; color: var(--text-3); font-size: 11px; }
.mode-pill { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 10px; border-radius: 999px; font-size: 10px; font-weight: 700; background: var(--surface-2); color: var(--text-2); flex: none; }
.mode-pill i { width: 6px; height: 6px; border-radius: 50%; background: var(--text-3); }
.mode-pill.on { background: rgba(var(--sp-accent-rgb), .2); color: var(--sp-accent); }
.mode-pill.on i { background: var(--sp-accent); box-shadow: 0 0 8px var(--sp-accent); }
.mode-pill.warn { color: #ffb26b; }
.hero-track { margin-top: 8px; }
.hero-card__hint { margin: 2px 0 0; text-align: center; color: var(--text-3); font-size: 10px; }
.section-title { display: flex; flex-direction: column; gap: 3px; margin: 16px 2px 8px; }
.section-title strong { font-size: 14px; color: var(--text-1); }
.section-title small { color: var(--text-3); font-size: 10px; line-height: 1.5; }
.quality-list { display: flex; flex-direction: column; gap: 8px; }
.quality-item { display: flex; align-items: center; gap: 11px; padding: 11px 12px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface-1); color: var(--text-1); text-align: left; width: 100%; }
.quality-item.active { border-color: var(--sp-accent); background: rgba(var(--sp-accent-rgb), .1); }
.quality-item__radio { width: 18px; height: 18px; border-radius: 50%; border: 1.6px solid var(--border); display: grid; place-items: center; flex: none; }
.quality-item.active .quality-item__radio { border-color: var(--sp-accent); }
.quality-item.active .quality-item__radio i { width: 8px; height: 8px; border-radius: 50%; background: var(--sp-accent); }
.quality-item__main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.quality-item__main strong { font-size: 13px; }
.quality-item__main small { color: var(--text-3); font-size: 10px; }
.vip-tag { padding: 2px 7px; border-radius: 999px; font-size: 9px; font-weight: 700; color: #d7a24a; background: rgba(215, 162, 74, .14); }
.mini-spinner { width: 15px; height: 15px; border-radius: 50%; border: 2px solid var(--border); border-top-color: var(--sp-accent); animation: spin .8s linear infinite; flex: none; }
.tip { margin: 8px 2px 0; color: var(--text-3); font-size: 10px; line-height: 1.55; }
.preset-scroll { display: flex; gap: 8px; overflow-x: auto; padding: 2px 2px 6px; scrollbar-width: none; }
.preset-scroll::-webkit-scrollbar { display: none; }
.preset-chip { flex: none; height: 34px; padding: 0 14px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface-1); color: var(--text-2); font-size: 12px; font-weight: 600; }
.preset-chip.active { background: var(--cover-gradient, linear-gradient(135deg, #ff6b6b, #ffd166)); color: #171017; color: var(--cover-on-primary, #171017); border-color: transparent; box-shadow: 0 6px 16px rgba(var(--sp-accent-rgb), .28); }
.group { margin: 12px 0 14px; border-radius: 18px; background: var(--surface-1); overflow: hidden; }
.set-row { min-height: 60px; display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-bottom: 1px solid var(--border); }
.set-main { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.set-main strong { font-size: 13px; color: var(--text-1); }
.set-main small { color: var(--text-3); font-size: 10px; line-height: 1.45; }
.toggle { width: 42px; height: 24px; padding: 2px; border: 0; border-radius: 999px; background: var(--track); flex: none; }
.toggle::after { content: ''; display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, .2); transition: transform .25s ease; }
.toggle.on { background: var(--sp-accent); }
.toggle.on::after { transform: translateX(18px); }
.eq-block { padding: 12px 12px 10px; border-bottom: 1px solid var(--border); }
.eq-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.eq-head strong { font-size: 12px; color: var(--text-1); }
.eq-head span { font-size: 10px; color: var(--text-3); }
.eq-bars { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.eq-bar { display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 9px; color: var(--text-3); }
.eq-bar strong { font-size: 10px; color: var(--text-2); font-variant-numeric: tabular-nums; }
.eq-bar input { writing-mode: vertical-lr; direction: rtl; width: 22px; height: 96px; accent-color: var(--sp-accent); }
.reset-eq { margin: 8px auto 0; height: 28px; padding: 0 12px; border: 0; border-radius: 999px; display: flex; align-items: center; gap: 5px; background: var(--surface-2); color: var(--text-2); font-size: 10px; }
.slider-row { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-bottom: 1px solid var(--border); color: var(--text-2); font-size: 11px; }
.slider-row:last-child { border-bottom: 0; }
.slider-row span { width: 62px; flex: none; }
.slider-row input { flex: 1; min-width: 0; accent-color: var(--sp-accent); }
.slider-row strong { width: 46px; text-align: right; color: var(--text-1); font-size: 11px; font-variant-numeric: tabular-nums; }
.status-note { display: flex; gap: 9px; align-items: flex-start; padding: 11px 12px; border-radius: 14px; background: var(--surface-1); border: 1px solid var(--border); color: var(--text-3); }
.status-note.warn { border-color: rgba(255, 178, 107, .28); background: rgba(255, 178, 107, .08); color: #ffd7b0; }
.status-note svg { flex: none; margin-top: 1px; }
.status-note p { margin: 0; font-size: 10.5px; line-height: 1.55; }
.page-tail { height: calc(28px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px))); }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
