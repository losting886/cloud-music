<template>
  <article class="cmt" :class="{ 'cmt--floor': inFloor, 'cmt--owner': item.owner }">
    <img v-if="item.avatar && !avatarBroken" class="cmt__avatar" :src="item.avatar" alt="" loading="lazy" referrerpolicy="no-referrer" @error="avatarBroken = true">
    <span v-else class="cmt__avatar cmt__avatar--fallback" aria-hidden="true">{{ (item.user || '?').slice(0, 1) }}</span>
    <div class="cmt__body">
      <div class="cmt__meta">
        <strong class="cmt__name">{{ item.user }}</strong>
        <span v-if="item.vip" class="badge badge--vip">VIP</span>
        <span v-if="item.owner" class="badge badge--me">我</span>
        <span v-if="item.location" class="cmt__loc">{{ item.location }}</span>
      </div>
      <p class="cmt__content"><template v-for="(seg, index) in item.segments" :key="index"><span v-if="seg.type === 'emoji'" class="cmt__emoji" :class="{ 'is-raw': !emojiOf(seg.text) }">{{ emojiOf(seg.text) || seg.text }}</span><template v-else>{{ seg.text }}</template></template></p>
      <div v-if="item.beReplied && item.beReplied.length" class="cmt__quote">
        <p v-for="(reply, index) in item.beReplied.slice(0, 2)" :key="index"><b>@{{ reply.user }}</b>：{{ reply.content }}</p>
      </div>
      <div class="cmt__actions">
        <time>{{ fmtCommentTime(item.time, item.timeStr) }}</time>
        <span class="cmt__flex"></span>
        <button v-if="!inFloor" class="act" :class="{ on: item.replyCount > 0 }" :aria-label="item.replyCount > 0 ? `查看 ${item.replyCount} 条回复` : '回复'" @click="$emit('toggleFloor', item)">
          <Icon name="comment" :size="14" />{{ item.replyCount > 0 ? fmtCount(item.replyCount) : '回复' }}
        </button>
        <button class="act" :class="{ liked: item.likedByMe }" aria-label="点赞评论" @click="$emit('like', item)">
          <Icon :name="item.likedByMe ? 'heartFill' : 'heart'" :size="14" />{{ item.liked > 0 ? fmtCount(item.liked) : '赞' }}
        </button>
        <button class="act" aria-label="回复" @click="$emit('reply', item)"><Icon name="edit" :size="13" /></button>
        <button class="act" aria-label="复制评论" @click="$emit('copy', item)"><Icon name="copy" :size="13" /></button>
        <button v-if="item.owner" class="act act--danger" @click="$emit('remove', item)">{{ confirmId === item.id ? '确认删除' : '删除' }}</button>
      </div>

      <div v-if="!inFloor && item.replyCount > 0" class="floor">
        <button v-if="!floor?.open" class="floor__open" @click="$emit('toggleFloor', item)">
          展开 {{ fmtCount(item.replyCount) }} 条回复<Icon name="chevronDown" :size="13" />
        </button>
        <template v-else>
          <div class="floor__box">
            <div v-if="floor.loading && !floor.items.length" class="floor__state"><span class="spinner"></span>正在加载回复…</div>
            <div v-else-if="floor.error && !floor.items.length" class="floor__state">
              <span>{{ floor.error }}</span><button class="floor__retry" @click="$emit('moreFloor', item)">重试</button>
            </div>
            <template v-else>
              <CommentItem
                v-for="child in floor.items"
                :key="child.id"
                :item="child"
                :in-floor="true"
                :confirm-id="confirmId"
                @like="$emit('like', $event)"
                @reply="$emit('reply', $event)"
                @copy="$emit('copy', $event)"
                @remove="$emit('remove', $event)"
                @toggle-floor="$emit('toggleFloor', $event)"
                @more-floor="$emit('moreFloor', $event)"
              />
              <div v-if="floor.error" class="floor__state"><span>{{ floor.error }}</span><button class="floor__retry" @click="$emit('moreFloor', item)">重试</button></div>
              <button v-if="floor.hasMore" class="floor__more" :disabled="floor.loading" @click="$emit('moreFloor', item)">{{ floor.loading ? '正在加载…' : `查看更多回复（${Math.max(0, floor.total - floor.items.length)}）` }}</button>
              <button class="floor__close" @click="$emit('toggleFloor', item)">收起回复</button>
            </template>
          </div>
        </template>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Icon from '../shared/Icon.vue';
import { emojiFor } from '../lib/comment';
import { fmtCommentTime, fmtCount } from '../lib/format';
import type { Comment, FloorState } from '../lib/types';

defineOptions({ name: 'CommentItem' });

withDefaults(defineProps<{
  item: Comment;
  inFloor?: boolean;
  floor?: FloorState;
  confirmId?: number | null;
}>(), {
  inFloor: false,
  floor: undefined,
  confirmId: null
});

defineEmits<{
  (e: 'like', item: Comment): void;
  (e: 'reply', item: Comment): void;
  (e: 'copy', item: Comment): void;
  (e: 'remove', item: Comment): void;
  (e: 'toggleFloor', item: Comment): void;
  (e: 'moreFloor', item: Comment): void;
}>();

const avatarBroken = ref(false);
const emojiOf = emojiFor;
</script>

<style scoped>
.cmt { display: flex; gap: 11px; padding: 14px 0 10px; border-bottom: 1px solid var(--border); }
.cmt--floor { padding: 10px 0 6px; border-bottom: 0; }
.cmt__avatar { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; flex: none; background: var(--surface-3); }
.cmt--floor .cmt__avatar { width: 28px; height: 28px; }
.cmt__avatar--fallback { display: grid; place-items: center; font-size: 13px; font-weight: 700; color: var(--text-2); }
.cmt__body { flex: 1; min-width: 0; }
.cmt__meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.cmt__name { color: var(--text-2); font-size: 12px; font-weight: 600; }
.badge { height: 16px; padding: 0 5px; border-radius: 5px; display: inline-flex; align-items: center; font-size: 9px; font-weight: 700; line-height: 1; }
.badge--vip { color: #d7a24a; background: rgba(215, 162, 74, .16); }
.badge--me { color: var(--accent); background: var(--accent-soft); }
.cmt__loc { color: var(--text-3); font-size: 10px; }
.cmt__loc::before { content: 'IP '; opacity: .65; }
.cmt__content { margin: 7px 0 8px; color: var(--text-1); font-size: 13.5px; line-height: 1.68; white-space: pre-wrap; word-break: break-word; }
.cmt--floor .cmt__content { font-size: 12.5px; line-height: 1.6; margin: 5px 0 6px; }
.cmt__emoji { display: inline-block; margin: 0 1px; font-size: 1.16em; line-height: 1; vertical-align: -0.12em; }
.cmt__emoji.is-raw { font-size: 0.86em; padding: 1px 5px; border-radius: 6px; background: var(--surface-2); color: var(--text-2); vertical-align: 0; }
.cmt__quote { margin: 0 0 8px; padding: 7px 10px; border-radius: 10px; background: var(--surface-2); color: var(--text-2); font-size: 11.5px; line-height: 1.55; }
.cmt__quote p { margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cmt__quote b { color: var(--text-1); font-weight: 600; }
.cmt__actions { display: flex; align-items: center; gap: 2px; min-height: 28px; }
.cmt__actions time { color: var(--text-3); font-size: 10px; margin-right: 4px; }
.cmt__flex { flex: 1; }
.act { border: 0; background: transparent; color: var(--text-3); height: 30px; padding: 0 7px; border-radius: 8px; display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; }
.act:active { background: var(--surface-2); transform: scale(.94); }
.act.on { color: var(--text-2); }
.act.liked { color: #ff5c7a; }
.act--danger { color: #ff8a8a; font-weight: 600; }
.floor { margin-top: 2px; }
.floor__open { border: 0; background: transparent; color: var(--accent); font-size: 11.5px; font-weight: 600; display: inline-flex; align-items: center; gap: 3px; padding: 5px 0; }
.floor__box { margin-top: 2px; padding: 4px 12px 6px; border-radius: 12px; background: var(--surface-1); border: 1px solid var(--border); }
.floor__box .cmt:last-of-type { border-bottom: 0; }
.floor__state { display: flex; align-items: center; gap: 8px; padding: 10px 0; color: var(--text-3); font-size: 11px; }
.floor__retry { border: 0; background: var(--surface-2); color: var(--text-1); border-radius: 999px; height: 24px; padding: 0 10px; font-size: 10px; }
.floor__more { border: 0; background: transparent; color: var(--accent); font-size: 11px; font-weight: 600; padding: 8px 0 6px; }
.floor__close { border: 0; background: transparent; color: var(--text-3); font-size: 10.5px; padding: 4px 0 2px; }
.spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--border); border-top-color: var(--accent); animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
