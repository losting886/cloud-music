<template>
  <section class="comments-page" :style="pageStyle">
    <header class="cp-head">
      <button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button>
      <div class="cp-head__title">
        <strong>评论</strong>
        <span>{{ store.comments.total > 0 ? fmtCount(store.comments.total) + ' 条' : (route.track?.name || '') }}</span>
      </div>
      <button class="round-btn" aria-label="刷新评论" :disabled="store.comments.loading" @click="reload"><Icon name="refresh" :size="19" /></button>
    </header>

    <div v-if="route.track" class="cp-track">
      <img v-if="route.track.cover" :src="route.track.cover" alt="" referrerpolicy="no-referrer">
      <div class="cp-track__meta">
        <strong>{{ route.track.name }}</strong>
        <span>{{ route.track.artist }}</span>
      </div>
      <button class="cp-track__play" :aria-label="isCurrent && store.player.playing ? '暂停' : '播放'" @click="play">
        <Icon :name="isCurrent && store.player.playing ? 'pause' : 'play'" :size="18" />
      </button>
    </div>

    <div class="cp-tabs" role="tablist" aria-label="评论排序">
      <button v-for="tab in sortTabs" :key="tab.value" role="tab" :aria-selected="store.comments.sort === tab.value" :class="{ active: store.comments.sort === tab.value }" :disabled="store.comments.sortLoading" @click="changeSort(tab.value)">
        {{ tab.label }}<span v-if="tab.value === 'recommend' && store.comments.hot.length" class="cp-tabs__dot"></span>
      </button>
      <span v-if="store.comments.sortLoading" class="cp-tabs__loading"></span>
    </div>

    <div ref="scrollEl" class="cp-scroll" @scroll.passive="onScroll">
      <template v-if="store.comments.loading && !store.comments.items.length && !store.comments.hot.length">
        <div v-for="n in 4" :key="n" class="sk">
          <span class="sk__avatar"></span>
          <div class="sk__lines"><i></i><i></i><i></i></div>
        </div>
      </template>

      <div v-else-if="store.comments.error" class="cp-state">
        <Icon name="warning" :size="30" />
        <strong>评论加载失败</strong>
        <p>{{ store.comments.error }}</p>
        <button class="cp-btn" @click="reload">重新加载</button>
      </div>

      <template v-else>
        <p v-if="store.comments.fallback" class="cp-fallback">已切换到兼容接口，暂时只展示热门与最新评论</p>

        <section v-if="store.comments.sort !== 'new' && store.comments.hot.length" class="cp-section">
          <div class="cp-section__title"><i class="cp-section__flame"></i><strong>最热评论</strong><span>{{ store.comments.hot.length }}</span></div>
          <CommentItem
            v-for="item in store.comments.hot"
            :key="'hot-' + item.id"
            :item="item"
            :floor="store.comments.floors[item.id]"
            :confirm-id="confirmId"
            @like="onLike"
            @reply="onReply"
            @copy="onCopy"
            @remove="onRemove"
            @toggle-floor="onToggleFloor"
            @more-floor="onMoreFloor"
          />
        </section>

        <section class="cp-section">
          <div class="cp-section__title cp-section__title--plain">
            <strong>{{ store.comments.sort === 'new' ? '最新评论' : '全部评论' }}</strong>
            <span>{{ store.comments.total > 0 ? fmtCount(store.comments.total) : '' }}</span>
          </div>
          <CommentItem
            v-for="item in store.comments.items"
            :key="'cmt-' + item.id"
            :item="item"
            :floor="store.comments.floors[item.id]"
            :confirm-id="confirmId"
            @like="onLike"
            @reply="onReply"
            @copy="onCopy"
            @remove="onRemove"
            @toggle-floor="onToggleFloor"
            @more-floor="onMoreFloor"
          />
          <div v-if="!store.comments.items.length" class="cp-state cp-state--small">
            <Icon name="comment" :size="28" />
            <strong>还没有{{ store.comments.sort === 'new' ? '最新' : '' }}评论</strong>
            <p>来抢一个沙发吧</p>
          </div>
          <button v-if="store.comments.hasMore" class="cp-more" :disabled="store.comments.loadingMore" @click="loadMoreComments">
            {{ store.comments.loadingMore ? '正在加载更多评论…' : `加载更多评论（还有 ${Math.max(0, store.comments.total - store.comments.items.length)} 条）` }}
          </button>
          <p v-else-if="store.comments.items.length" class="cp-end">— 已经到底啦 —</p>
        </section>
      </template>
      <div class="cp-tail"></div>
    </div>

    <div class="cp-composer" :class="{ 'has-reply': Boolean(store.comments.replyTo) }">
      <div v-if="emojiOpen" class="cp-emoji-panel" aria-label="表情">
        <button v-for="emoji in emojiList" :key="emoji" class="cp-emoji-panel__item" @click="insertEmoji(emoji)">{{ emojiOf(emoji) || emoji }}</button>
      </div>
      <div v-if="store.comments.replyTo" class="cp-reply-bar">
        <span>回复 <b>@{{ store.comments.replyTo.user }}</b></span>
        <button aria-label="取消回复" @click="setReplyTarget(null)"><Icon name="close" :size="13" /></button>
      </div>
      <div class="cp-input-row">
        <button class="cp-icon-btn" :class="{ active: emojiOpen }" aria-label="表情" @click="emojiOpen = !emojiOpen"><Icon name="sparkles" :size="20" /></button>
        <div class="cp-input-wrap">
          <textarea ref="inputRef" v-model="draft" class="cp-input" rows="1" maxlength="140" :placeholder="placeholder" enterkeyhint="send" @input="autoGrow" @focus="onFocus"></textarea>
          <span v-if="draft.length > 100" class="cp-count" :class="{ near: draft.length > 130 }">{{ draft.length }}/140</span>
        </div>
        <button class="cp-send" :disabled="!draft.trim() || store.comments.sending" @click="send">
          {{ store.comments.sending ? '发送中' : (store.comments.replyTo ? '回复' : '发送') }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import CommentItem from '../components/CommentItem.vue';
import {
  backPage, command, currentTrack, deleteComment, loadComments, loadFloor, loadMoreComments, notify,
  playTrack, setCommentSort, setReplyTarget, store, submitComment, toggleCommentLike, toggleFloor
} from '../lib/store';
import { EMOJI_PANEL, emojiFor } from '../lib/comment';
import { errorText, fmtCount } from '../lib/format';
import type { Comment, CommentSort, PageRoute, Track } from '../lib/types';

const props = defineProps<{ route: PageRoute }>();
const track = computed<Track | null>(() => props.route.track ?? currentTrack());
const sortTabs: Array<{ value: CommentSort; label: string }> = [
  { value: 'recommend', label: '推荐' },
  { value: 'hot', label: '最热' },
  { value: 'new', label: '最新' }
];
const emojiList = EMOJI_PANEL;
const emojiOf = emojiFor;

const draft = ref('');
const emojiOpen = ref(false);
const confirmId = ref<number | null>(null);
const scrollEl = ref<HTMLElement | null>(null);
const inputRef = ref<HTMLTextAreaElement | null>(null);
let confirmTimer = 0;
let submittingBack = false;

const isCurrent = computed(() => Boolean(track.value && currentTrack()?.id === track.value.id));
const placeholder = computed(() => (store.comments.replyTo ? `回复 @${store.comments.replyTo.user}` : '说点什么…（最多 140 字）'));
const pageStyle = computed<Record<string, string>>(() => ({
  '--cp-accent': store.palette?.primary || 'var(--cover-primary, #ff6b6b)',
  '--cp-accent-rgb': store.palette?.primaryRgb || 'var(--cover-primary-rgb, 255, 107, 107)',
  '--cp-accent-2': store.palette?.secondary || 'var(--cover-secondary, #ffd166)'
}));

async function reload(): Promise<void> {
  if (!track.value) return;
  await loadComments(track.value.id, store.comments.sort, true);
}

async function changeSort(sort: CommentSort): Promise<void> {
  if (!track.value) return;
  if (store.comments.sort === sort && store.comments.items.length) return;
  await setCommentSort(sort);
  if (scrollEl.value) scrollEl.value.scrollTo({ top: 0, behavior: 'smooth' });
}

async function play(): Promise<void> {
  if (!track.value) return;
  if (isCurrent.value) await command({ action: 'toggle' });
  else await playTrack(track.value);
}

function onScroll(): void {
  const el = scrollEl.value;
  if (!el || store.comments.loadingMore || !store.comments.hasMore) return;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 240) void loadMoreComments();
}

async function onLike(item: Comment): Promise<void> {
  await toggleCommentLike(item);
}

function onReply(item: Comment): void {
  if (!store.account.loggedIn) {
    notify('登录后才能回复评论', 'warn');
    setReplyTarget({ commentId: item.id, user: item.user });
    void nextTick(() => focusInput());
    return;
  }
  setReplyTarget({ commentId: item.id, user: item.user });
  emojiOpen.value = false;
  focusInput();
}

async function onCopy(item: Comment): Promise<void> {
  const text = item.content;
  try {
    if (window.aicode?.clipboard?.write) await window.aicode.clipboard.write(text);
    else await navigator.clipboard.writeText(text);
    notify('评论已复制', 'ok');
  } catch {
    notify('复制失败，请长按评论手动复制', 'warn');
  }
}

function onRemove(item: Comment): void {
  window.clearTimeout(confirmTimer);
  if (confirmId.value !== item.id) {
    confirmId.value = item.id;
    confirmTimer = window.setTimeout(() => { confirmId.value = null; }, 2800);
    return;
  }
  confirmId.value = null;
  void deleteComment(item);
}

async function onToggleFloor(item: Comment): Promise<void> {
  await toggleFloor(item.id);
}

async function onMoreFloor(item: Comment): Promise<void> {
  const floor = store.comments.floors[item.id];
  if (!floor?.open) await toggleFloor(item.id);
  else await loadFloor(item.id, true);
}

function focusInput(): void {
  if (!store.account.loggedIn) {
    notify('登录后才能发表评论', 'warn');
    return;
  }
  void nextTick(() => {
    inputRef.value?.focus();
    scrollEl.value?.scrollTo({ top: scrollEl.value.scrollHeight, behavior: 'smooth' });
  });
}

function onFocus(): void {
  if (!store.account.loggedIn) {
    inputRef.value?.blur();
    notify('登录后才能发表评论', 'warn', 2600);
  }
}

function autoGrow(): void {
  const el = inputRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(92, Math.max(22, el.scrollHeight))}px`;
}

function insertEmoji(emoji: string): void {
  if (!store.account.loggedIn) { notify('登录后才能发表评论', 'warn', 2600); return; }
  if (draft.value.length + emoji.length > 140) { notify('已达到 140 字上限', 'warn'); return; }
  draft.value += emoji;
  void nextTick(() => { focusInput(); autoGrow(); });
}

async function send(): Promise<void> {
  if (store.comments.sending || submittingBack) return;
  if (!store.account.loggedIn) {
    notify('登录后才能发表评论', 'warn');
    return;
  }
  const text = draft.value.trim();
  if (!text) { notify('先写点内容吧', 'warn'); return; }
  submittingBack = true;
  try {
    const ok = await submitComment(text);
    if (ok) {
      draft.value = '';
      emojiOpen.value = false;
      await nextTick(() => { autoGrow(); const el = inputRef.value; if (el) el.style.height = '22px'; });
    }
  } catch (error) {
    notify(errorText(error), 'warn');
  } finally {
    submittingBack = false;
  }
}

onMounted(async () => {
  if (!track.value) return;
  if (store.comments.trackId !== track.value.id || (!store.comments.items.length && !store.comments.loading)) {
    await loadComments(track.value.id, store.comments.sort, true);
  }
  if (props.route.autoReply && store.account.loggedIn) {
    await nextTick(() => focusInput());
  }
});

onUnmounted(() => window.clearTimeout(confirmTimer));
</script>

<style scoped>
.comments-page {
  --cp-accent: var(--accent);
  --cp-accent-rgb: 255, 107, 107;
  --cp-accent-2: var(--accent-2);
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(120% 42% at 50% 0%, rgba(var(--cp-accent-rgb), .16), transparent 64%),
    var(--bg);
  color: var(--text-1);
}
.cp-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 16px 8px; flex: none; }
.cp-head__title { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; }
.cp-head__title strong { font-size: 15px; }
.cp-head__title span { max-width: 200px; color: var(--text-3); font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); flex: none; }
.round-btn:disabled { opacity: .5; }
.cp-track { display: flex; align-items: center; gap: 11px; margin: 2px 16px 8px; padding: 10px 12px; border-radius: 16px; background: var(--surface-1); border: 1px solid var(--border); flex: none; }
.cp-track img { width: 42px; height: 42px; border-radius: 11px; object-fit: cover; flex: none; }
.cp-track__meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.cp-track__meta strong { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp-track__meta span { font-size: 10.5px; color: var(--text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp-track__play { width: 36px; height: 36px; border: 0; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(140deg, var(--cp-accent), var(--cp-accent-2)); color: var(--cover-on-primary, #171017); flex: none; box-shadow: 0 6px 16px rgba(var(--cp-accent-rgb), .3); }
.cp-tabs { position: relative; display: flex; gap: 4px; margin: 0 16px; padding: 3px; border-radius: 12px; background: var(--surface-1); border: 1px solid var(--border); flex: none; }
.cp-tabs button { flex: 1; height: 32px; border: 0; border-radius: 9px; background: transparent; color: var(--text-3); font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; gap: 4px; }
.cp-tabs button.active { background: rgba(var(--cp-accent-rgb), .16); color: var(--cp-accent); }
.cp-tabs__dot { width: 5px; height: 5px; border-radius: 50%; background: #ff6b6b; }
.cp-tabs__loading { position: absolute; right: 8px; top: 50%; width: 12px; height: 12px; margin-top: -6px; border-radius: 50%; border: 2px solid var(--border); border-top-color: var(--cp-accent); animation: spin .8s linear infinite; }
.cp-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 0 16px; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.cp-fallback { margin: 10px 0 0; padding: 8px 10px; border-radius: 10px; background: rgba(215, 162, 74, .12); color: #d7a24a; font-size: 10.5px; }
.cp-section { margin-top: 6px; }
.cp-section__title { display: flex; align-items: center; gap: 7px; padding: 12px 0 2px; color: var(--text-1); }
.cp-section__title strong { font-size: 13px; }
.cp-section__title span { color: var(--text-3); font-size: 10px; }
.cp-section__flame { width: 8px; height: 8px; border-radius: 50%; background: linear-gradient(135deg, #ff8a5b, #ff4d6d); box-shadow: 0 0 10px rgba(255, 92, 122, .7); }
.cp-section__title--plain { padding-top: 14px; }
.sk { display: flex; gap: 11px; padding: 16px 0; }
.sk__avatar { width: 38px; height: 38px; border-radius: 50%; background: var(--surface-2); flex: none; }
.sk__lines { flex: 1; display: flex; flex-direction: column; gap: 8px; }
.sk__lines i { height: 11px; border-radius: 6px; background: linear-gradient(90deg, var(--surface-2) 25%, var(--surface-3) 50%, var(--surface-2) 75%); background-size: 200% 100%; animation: shimmer 1.3s linear infinite; }
.sk__lines i:first-child { width: 34%; }
.sk__lines i:last-child { width: 62%; }
.cp-state { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 64px 20px; text-align: center; color: var(--text-3); }
.cp-state strong { color: var(--text-1); font-size: 14px; }
.cp-state p { margin: 0; font-size: 11.5px; line-height: 1.55; color: var(--text-3); }
.cp-state--small { padding: 38px 20px; }
.cp-btn { height: 36px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--cp-accent); color: var(--cover-on-primary, #171017); font-size: 12px; font-weight: 700; margin-top: 4px; }
.cp-more { width: 100%; height: 40px; margin: 10px 0 4px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface-1); color: var(--text-2); font-size: 12px; font-weight: 600; }
.cp-more:disabled { opacity: .6; }
.cp-end { text-align: center; color: var(--text-3); font-size: 10.5px; padding: 16px 0 6px; }
.cp-tail { height: 14px; }
.cp-composer { flex: none; padding: 8px 12px calc(8px + var(--aicode-safe-area-bottom, env(safe-area-inset-bottom, 0px))); background: var(--nav-bg); border-top: 1px solid var(--border); backdrop-filter: blur(18px); }
.cp-emoji-panel { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; padding: 8px 4px; margin-bottom: 6px; border-radius: 14px; background: var(--surface-1); border: 1px solid var(--border); max-height: 132px; overflow-y: auto; animation: rise .2s var(--ease, ease) both; }
.cp-emoji-panel__item { height: 34px; border: 0; border-radius: 9px; background: transparent; font-size: 20px; line-height: 1; }
.cp-emoji-panel__item:active { background: var(--surface-2); transform: scale(.88); }
.cp-reply-bar { display: flex; align-items: center; justify-content: space-between; padding: 2px 6px 7px; color: var(--text-3); font-size: 11px; }
.cp-reply-bar b { color: var(--cp-accent); }
.cp-reply-bar button { width: 24px; height: 24px; border: 0; border-radius: 50%; background: var(--surface-2); color: var(--text-2); display: grid; place-items: center; }
.cp-input-row { display: flex; align-items: flex-end; gap: 8px; }
.cp-icon-btn { width: 38px; height: 38px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-1); color: var(--text-2); flex: none; }
.cp-icon-btn.active { color: var(--cp-accent); background: rgba(var(--cp-accent-rgb), .16); }
.cp-input-wrap { position: relative; flex: 1; min-width: 0; display: flex; align-items: flex-end; padding: 5px 46px 5px 12px; border-radius: 19px; background: var(--surface-1); border: 1px solid var(--border); }
.cp-input { width: 100%; height: 22px; max-height: 92px; resize: none; border: 0; outline: 0; background: transparent; color: var(--text-1); font-size: 13px; line-height: 22px; padding: 0; }
.cp-input::placeholder { color: var(--text-3); }
.cp-count { position: absolute; right: 11px; bottom: 9px; color: var(--text-3); font-size: 9px; font-variant-numeric: tabular-nums; }
.cp-count.near { color: #ff8a8a; }
.cp-send { height: 38px; padding: 0 15px; border: 0; border-radius: 19px; background: linear-gradient(140deg, var(--cp-accent), var(--cp-accent-2)); color: var(--cover-on-primary, #171017); font-size: 12px; font-weight: 700; flex: none; box-shadow: 0 6px 16px rgba(var(--cp-accent-rgb), .26); }
.cp-send:disabled { opacity: .45; box-shadow: none; }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes shimmer { to { background-position: -200% 0; } }
@keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .sk__lines i, .cp-tabs__loading { animation: none !important; } }
</style>
