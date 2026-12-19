<template>
  <div class="page search no-tab">
    <header class="search-bar">
      <button class="icon-btn" aria-label="返回" @click="back">
        <Icon name="back" :size="22" />
      </button>
      <div class="search-field" :class="{ focusing: focusing }">
        <Icon name="search" :size="19" class="search-ico" />
        <input
          ref="inputEl"
          v-model="keyword"
          class="search-input"
          type="search"
          enterkeyhint="search"
          placeholder="歌名、歌手、专辑、歌单"
          autocomplete="off"
          @focus="focusing = true"
          @blur="onBlur"
          @input="onInput"
          @keyup.enter="submit()"
        />
        <button v-if="keyword" class="search-clear" aria-label="清空" @click="clearKeyword">
          <Icon name="close" :size="14" />
        </button>
      </div>
      <button class="search-go" :disabled="!keyword.trim()" @click="submit()">搜索</button>
    </header>

    <!-- 联想词 -->
    <Transition name="pop">
      <div v-if="showSuggest && suggestions.length" class="suggest card">
        <button v-for="word in suggestions" :key="word" class="suggest-item" @click="pickWord(word)">
          <Icon name="search" :size="15" />
          <span class="grow ellipsis">{{ word }}</span>
          <Icon name="arrowUp" :size="14" class="suggest-arrow" />
        </button>
      </div>
    </Transition>

    <!-- 未搜索：历史与热搜 -->
    <template v-if="!searched">
      <section v-if="library.recentSearches.length" class="section">
        <div class="sec-head">
          <h2>最近搜索</h2>
          <button class="sec-more" @click="clearRecent"><Icon name="trash" :size="13" /> 清空</button>
        </div>
        <div class="chip-wrap">
          <span v-for="word in library.recentSearches" :key="word" class="recent-chip">
            <button class="recent-word" @click="pickWord(word)">{{ word }}</button>
            <button class="recent-del" aria-label="删除记录" @click="removeRecent(word)">
              <Icon name="close" :size="11" />
            </button>
          </span>
        </div>
      </section>

      <section class="section">
        <div class="sec-head">
          <h2>热门搜索 <span class="sec-badge">实时</span></h2>
        </div>
        <div class="hot-grid">
          <button v-for="(word, i) in hotWords" :key="word" class="hot-item" @click="pickWord(word)">
            <span class="hot-rank t-num" :class="{ top: i < 3 }">{{ i + 1 }}</span>
            <span class="grow ellipsis">{{ word }}</span>
            <span v-if="i < 3" class="hot-flag">HOT</span>
          </button>
        </div>
      </section>

      <section class="section">
        <div class="sec-head"><h2>试试这些</h2></div>
        <div class="chip-wrap">
          <button v-for="word in surprises" :key="word" class="surprise-chip" @click="pickWord(word)">
            <Icon name="sparkles" :size="14" /> {{ word }}
          </button>
        </div>
      </section>
    </template>

    <!-- 搜索结果 -->
    <template v-else>
      <nav class="result-tabs">
        <button
          v-for="item in tabs"
          :key="item.key"
          class="result-tab"
          :class="{ active: tab === item.key }"
          @click="switchResultTab(item.key)"
        >
          {{ item.label }}
          <span v-if="countOf(item.key) >= 0" class="result-count t-num">{{ countOf(item.key) }}</span>
        </button>
        <span class="result-indicator" :style="{ transform: `translateX(${tabIndex * 100}%)` }"></span>
      </nav>

      <div v-if="loading" class="result-loading">
        <div v-for="i in 5" :key="i" class="skeleton row-skel"></div>
      </div>

      <!-- 单曲 -->
      <template v-else-if="tab === 'songs'">
        <template v-if="songs.length">
          <div class="result-bar">
            <span class="t-muted">找到 {{ songs.length }} 首相关歌曲</span>
            <button class="pill-btn primary sm" @click="playAllSongs">
              <Icon name="play" :size="15" /> 播放全部
            </button>
          </div>
          <div class="result-list card stagger">
            <TrackRow
              v-for="(item, index) in songs"
              :key="item.id"
              :track="item"
              :index="index"
              :active="item.id === currentId"
              :playing="isPlaying"
              @play="(t) => playSong(t)"
              @more="emitTrackMenu"
            />
          </div>
        </template>
        <div v-else class="empty">
          <div class="empty-orb"><Icon name="search" :size="34" /></div>
          <p class="empty-title">没有找到「{{ lastKeyword }}」相关的歌曲</p>
          <p class="t-muted">检查一下拼写，或换个关键词试试</p>
        </div>
      </template>

      <!-- 歌单 / 专辑 -->
      <template v-else-if="tab === 'playlists' || tab === 'albums'">
        <div v-if="(tab === 'playlists' ? playlists : albums).length" class="res-grid">
          <button
            v-for="pl in (tab === 'playlists' ? playlists : albums)"
            :key="pl.id"
            class="res-card"
            @click="openDetail({ kind: tab === 'playlists' ? 'playlist' : 'album', id: pl.id, title: pl.name, cover: pl.cover, subtitle: pl.creator })"
          >
            <div class="res-art">
              <Cover :src="pl.cover" :size="162" :radius="22" :shadow="true" :gloss="true" :request-size="512" />
              <span v-if="pl.playCount" class="res-count"><Icon name="headphones" :size="11" /> {{ formatCount(pl.playCount) }}</span>
            </div>
            <span class="res-name clamp-2">{{ pl.name }}</span>
            <span class="res-sub ellipsis">{{ pl.creator || '云音乐' }}</span>
          </button>
        </div>
        <div v-else class="empty">
          <div class="empty-orb"><Icon :name="tab === 'playlists' ? 'album' : 'disc'" :size="34" /></div>
          <p class="empty-title">暂无相关{{ tab === 'playlists' ? '歌单' : '专辑' }}</p>
          <p class="t-muted">去「单曲」里看看有没有想听的版本</p>
        </div>
      </template>

      <!-- 歌手 -->
      <template v-else>
        <div v-if="artists.length" class="artist-grid">
          <button
            v-for="artist in artists"
            :key="artist.id"
            class="artist-cell"
            @click="openDetail({ kind: 'artist', id: artist.id, title: artist.name, cover: artist.cover })"
          >
            <Cover :src="artist.cover" :size="92" round :shadow="true" :bordered="true" />
            <span class="artist-name ellipsis">{{ artist.name }}</span>
            <span class="artist-meta">{{ artist.musicSize ? `${artist.musicSize} 首歌` : '歌手' }}</span>
          </button>
        </div>
        <div v-else class="empty">
          <div class="empty-orb"><Icon name="mic" :size="34" /></div>
          <p class="empty-title">暂无相关歌手</p>
          <p class="t-muted">换个关键词再找找</p>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import Cover from '../shared/Cover.vue';
import TrackRow from '../shared/TrackRow.vue';
import { formatCount } from '../shared/format';
import type { ArtistRef, PlaylistRef, Track } from '../shared/types';
import {
  back,
  currentId,
  emitTrackMenu,
  invoke,
  isPlaying,
  library,
  openDetail,
  playQueue,
  refreshLibrary,
  searchSeed,
  toast
} from '../shared/store';

/**
 * 搜索页（SearchView）。
 *
 * 输入时防抖联想，回车后按「单曲 / 歌单 / 专辑 / 歌手」四类检索，
 * 每类结果独立缓存，切 Tab 不重复请求；搜索历史自动记忆，可单条删除或清空。
 * 热词接口不可用时回退到内置常驻热词，搜索入口永远有内容。
 */
type ResultTab = 'songs' | 'playlists' | 'albums' | 'artists';

const tabs: Array<{ key: ResultTab; label: string }> = [
  { key: 'songs', label: '单曲' },
  { key: 'playlists', label: '歌单' },
  { key: 'albums', label: '专辑' },
  { key: 'artists', label: '歌手' }
];

const inputEl = ref<HTMLInputElement | null>(null);
const keyword = ref('');
const focusing = ref(false);
const suggestions = ref<string[]>([]);
const showSuggest = ref(false);
const searched = ref(false);
const lastKeyword = ref('');
const tab = ref<ResultTab>('songs');
const loading = ref(false);

const songs = ref<Track[]>([]);
const playlists = ref<PlaylistRef[]>([]);
const albums = ref<PlaylistRef[]>([]);
const artists = ref<ArtistRef[]>([]);

const hotWords = ref<string[]>(['晴天', '夜曲', '起风了', '孤勇者', '晴天周杰伦', '光年之外', '稻香', '后来', '演员', '平凡之路']);
const surprises = ['每日推荐 30 首', '华语新歌', '深夜 emo', '学习专注', '古风戏腔', '治愈系女声'];

const cache = reactive<Record<string, unknown>>({});
let suggestTimer = 0;
let suggestSeq = 0;

const tabIndex = computed(() => tabs.findIndex((item) => item.key === tab.value));
const counts = computed<Record<ResultTab, number>>(() => ({
  songs: searched.value && lastKeyword.value ? (cache[`songs:${lastKeyword.value}`] ? songs.value.length : -1) : -1,
  playlists: searched.value && lastKeyword.value && cache[`playlists:${lastKeyword.value}`] ? playlists.value.length : -1,
  albums: searched.value && lastKeyword.value && cache[`albums:${lastKeyword.value}`] ? albums.value.length : -1,
  artists: searched.value && lastKeyword.value && cache[`artists:${lastKeyword.value}`] ? artists.value.length : -1
}));

// 在模板里通过函数形式读取数量，避免依赖变更时的时序问题。
function countOf(key: ResultTab): number {
  return counts.value[key];
}

function onInput(): void {
  showSuggest.value = true;
  const word = keyword.value.trim();
  window.clearTimeout(suggestTimer);
  if (!word) {
    suggestions.value = [];
    return;
  }
  suggestTimer = window.setTimeout(() => void fetchSuggest(word), 240);
}

async function fetchSuggest(word: string): Promise<void> {
  const seq = (suggestSeq += 1);
  try {
    const result = await invoke<{ words: string[] }>('search.suggest', { keyword: word });
    if (seq !== suggestSeq) return;
    suggestions.value = Array.isArray(result?.words) ? result.words.slice(0, 8) : [];
  } catch {
    if (seq === suggestSeq) suggestions.value = [];
  }
}

function onBlur(): void {
  focusing.value = false;
  // 延迟关闭，保证点击联想词时先触发 click。
  window.setTimeout(() => (showSuggest.value = false), 160);
}

function clearKeyword(): void {
  keyword.value = '';
  suggestions.value = [];
  searched.value = false;
  inputEl.value?.focus();
}

function pickWord(word: string): void {
  keyword.value = word;
  showSuggest.value = false;
  suggestions.value = [];
  void submit();
}

function remember(keywordText: string): void {
  void invoke<{ recent: string[] }>('search.remember', { keyword: keywordText })
    .then((result) => {
      if (Array.isArray(result?.recent)) {
        library.value = { ...library.value, recentSearches: result.recent };
      }
    })
    .catch(() => undefined);
}

async function fetchTab(kind: ResultTab, word: string): Promise<void> {
  const key = `${kind}:${word}`;
  if (cache[key]) {
    applyResults(kind, cache[key]);
    return;
  }
  loading.value = true;
  try {
    if (kind === 'songs') {
      const result = await invoke<{ tracks: Track[] }>('search.songs', { keyword: word, limit: 40 });
      cache[key] = Array.isArray(result?.tracks) ? result.tracks : [];
    } else if (kind === 'playlists') {
      const result = await invoke<{ playlists: PlaylistRef[] }>('search.playlists', { keyword: word, limit: 20 });
      cache[key] = Array.isArray(result?.playlists) ? result.playlists : [];
    } else if (kind === 'albums') {
      const result = await invoke<{ albums: PlaylistRef[] }>('search.albums', { keyword: word, limit: 20 });
      cache[key] = Array.isArray(result?.albums) ? result.albums : [];
    } else {
      const result = await invoke<{ artists: ArtistRef[] }>('search.artists', { keyword: word, limit: 20 });
      cache[key] = Array.isArray(result?.artists) ? result.artists : [];
    }
    if (lastKeyword.value === word) applyResults(kind, cache[key]);
  } catch (error) {
    cache[key] = [];
    if (lastKeyword.value === word) applyResults(kind, []);
    toast(error instanceof Error ? error.message : '搜索失败，请稍后再试', 'warning', 'error');
  } finally {
    if (lastKeyword.value === word && tab.value === kind) loading.value = false;
  }
}

function applyResults(kind: ResultTab, data: unknown): void {
  if (kind === 'songs') songs.value = (data as Track[]) ?? [];
  else if (kind === 'playlists') playlists.value = (data as PlaylistRef[]) ?? [];
  else if (kind === 'albums') albums.value = (data as PlaylistRef[]) ?? [];
  else artists.value = (data as ArtistRef[]) ?? [];
}

async function submit(explicit?: string): Promise<void> {
  const word = (explicit ?? keyword.value).trim();
  if (!word) return;
  keyword.value = word;
  showSuggest.value = false;
  suggestions.value = [];
  searched.value = true;
  lastKeyword.value = word;
  remember(word);
  loading.value = true;
  await fetchTab(tab.value, word);
}

function switchResultTab(next: ResultTab): void {
  if (tab.value === next) return;
  tab.value = next;
  if (!lastKeyword.value) return;
  void fetchTab(next, lastKeyword.value);
}

function playAllSongs(): void {
  if (songs.value.length) void playQueue(songs.value.slice(), 0);
}

function playSong(track: Track): void {
  const index = songs.value.findIndex((item) => item.id === track.id);
  void playQueue(songs.value.slice(), Math.max(0, index));
}

function removeRecent(word: string): void {
  void invoke<{ recent: string[] }>('search.removeRecent', { keyword: word })
    .then((result) => {
      if (Array.isArray(result?.recent)) {
        library.value = { ...library.value, recentSearches: result.recent };
      }
    })
    .catch(() => undefined);
}

async function clearRecent(): Promise<void> {
  try {
    await invoke('library.clearSearches');
    library.value = { ...library.value, recentSearches: [] };
    toast('已清空搜索历史', 'trash');
  } catch {
    toast('清空失败，请重试', 'warning', 'error');
  }
}

async function loadHot(): Promise<void> {
  try {
    const result = await invoke<{ words: string[] }>('search.hot');
    if (Array.isArray(result?.words) && result.words.length) hotWords.value = result.words.slice(0, 12);
  } catch {
    // 保留内置常驻热词。
  }
}

onMounted(() => {
  void loadHot();
  // 由其他页面带着关键词跳转过来时自动检索。
  const seed = searchSeed.value;
  if (seed) {
    searchSeed.value = '';
    void nextTick(() => submit(seed));
  } else {
    window.setTimeout(() => inputEl.value?.focus(), 260);
  }
  void refreshLibrary;
});

onUnmounted(() => {
  window.clearTimeout(suggestTimer);
});

// 模板中使用的计数函数（避免未使用告警）。
void countOf;
</script>

<style scoped>
.page.search {
  position: relative;
  gap: 16px;
}
.search-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 0;
}
.search-field {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 8px 0 14px;
  border-radius: 999px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  box-shadow: var(--shadow-xs);
  transition: border-color var(--dur-2) ease, box-shadow var(--dur-2) ease, background var(--dur-2) ease;
  min-width: 0;
}
.search-field.focusing {
  border-color: var(--p-primary);
  background: var(--surface-solid);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--p-primary) 12%, transparent);
}
.search-ico {
  color: var(--muted);
  flex: none;
  transition: color var(--dur-2) ease, transform var(--dur-3) var(--ease-spring);
}
.search-field.focusing .search-ico {
  color: var(--p-primary);
  transform: scale(1.1);
}
.search-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  background: transparent;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}
.search-input::placeholder {
  color: var(--muted-2);
  font-weight: 500;
}
.search-input::-webkit-search-cancel-button {
  display: none;
}
.search-clear {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 50%;
  color: var(--muted);
  background: var(--surface-4);
  transition: transform var(--dur-2) var(--ease-spring);
}
.search-clear:active {
  transform: scale(0.82) rotate(90deg);
}
.search-go {
  flex: none;
  height: 44px;
  padding: 0 8px;
  font-size: 14.5px;
  font-weight: 800;
  color: var(--p-primary);
  transition: opacity var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
}
.search-go:active {
  transform: scale(0.92);
}
.search-go:disabled {
  opacity: 0.4;
}

.suggest {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  padding: 6px;
  border-radius: 22px;
  margin-top: -6px;
}
.suggest-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 16px;
  font-size: 14px;
  color: var(--ink-2);
  text-align: left;
  transition: background var(--dur-1) ease;
}
.suggest-item:active {
  background: var(--surface-3);
}
.suggest-item .ico {
  color: var(--muted-2);
}
.suggest-arrow {
  transform: rotate(-45deg);
  color: var(--muted-2);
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
.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.recent-chip {
  display: inline-flex;
  align-items: center;
  height: 36px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-xs);
  overflow: hidden;
  animation: popIn 0.3s var(--ease-spring) both;
}
.recent-word {
  padding: 0 6px 0 14px;
  height: 100%;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-2);
}
.recent-del {
  display: grid;
  place-items: center;
  width: 30px;
  height: 100%;
  color: var(--muted-2);
  transition: color var(--dur-2) ease, transform var(--dur-2) var(--ease-spring);
}
.recent-del:active {
  color: var(--danger);
  transform: scale(0.8);
}
.hot-grid {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  border-radius: 24px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-sm);
}
.hot-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 8px;
  border-radius: 14px;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--ink-2);
  text-align: left;
  transition: background var(--dur-1) ease, transform var(--dur-2) var(--ease-spring);
}
.hot-item:active {
  background: var(--surface-3);
  transform: translateX(3px);
}
.hot-rank {
  width: 22px;
  flex: none;
  text-align: center;
  font-size: 14px;
  font-weight: 900;
  font-style: italic;
  color: var(--muted-2);
}
.hot-rank.top {
  color: #ff5a4d;
  font-size: 16px;
}
.hot-flag {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: #ff5a4d;
  padding: 2px 5px;
  border-radius: 6px;
  background: color-mix(in srgb, #ff5a4d 12%, transparent);
}
.surprise-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-2);
  background: color-mix(in srgb, var(--p-primary) 7%, var(--surface));
  border: 1px dashed color-mix(in srgb, var(--p-primary) 34%, transparent);
  transition: transform var(--dur-2) var(--ease-spring), background var(--dur-2) ease;
}
.surprise-chip:active {
  transform: scale(0.94);
  background: color-mix(in srgb, var(--p-primary) 14%, var(--surface));
}
.surprise-chip .ico {
  color: var(--p-primary);
}

.result-tabs {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding: 4px;
  border-radius: 999px;
  background: var(--surface-3);
  isolation: isolate;
}
.result-tab {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 38px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 700;
  color: var(--muted);
  transition: color var(--dur-2) ease;
}
.result-tab.active {
  color: var(--ink);
}
.result-count {
  font-size: 10.5px;
  font-weight: 700;
  opacity: 0.72;
}
.result-indicator {
  position: absolute;
  z-index: 0;
  top: 4px;
  left: 4px;
  width: calc((100% - 8px) / 4);
  height: 38px;
  border-radius: 999px;
  background: var(--surface-solid);
  box-shadow: var(--shadow-sm);
  transition: transform var(--dur-3) var(--ease-spring);
}
.result-loading {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.row-skel {
  height: 66px;
  border-radius: 20px;
}
.result-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 2px;
}
.result-list {
  padding: 6px 12px;
  border-radius: 26px;
}
.res-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 12px;
}
.res-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  animation: riseIn 0.4s var(--ease-out) both;
  transition: transform var(--dur-2) var(--ease-spring);
}
.res-card:active {
  transform: scale(0.96);
}
.res-art {
  position: relative;
  margin-bottom: 8px;
}
.res-art :deep(.cover) {
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1 / 1;
}
.res-count {
  position: absolute;
  top: 9px;
  right: 9px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 23px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: #fff;
  background: rgba(10, 12, 28, 0.42);
  backdrop-filter: blur(8px);
}
.res-name {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--ink);
}
.res-sub {
  font-size: 11.5px;
  color: var(--muted);
}
.artist-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 10px;
}
.artist-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  animation: popIn 0.4s var(--ease-spring) both;
  transition: transform var(--dur-2) var(--ease-spring);
}
.artist-cell:active {
  transform: scale(0.94);
}
.artist-name {
  max-width: 100%;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.artist-meta {
  font-size: 11px;
  color: var(--muted);
}
</style>
