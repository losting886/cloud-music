<template>
  <section class="edit-page page-scroll">
    <header class="page-head"><button class="round-btn" aria-label="返回" @click="backPage"><Icon name="back" :size="21" /></button><span>{{ editing ? '编辑歌单' : '新建歌单' }}</span><button class="round-btn" aria-label="保存" :disabled="!name.trim()" @click="save"><Icon name="check" :size="21" /></button></header>
    <div class="edit-preview"><span><Icon name="folder" :size="42" /></span><strong>{{ name || '未命名歌单' }}</strong><small>自建歌单 · 仅保存在本机</small></div>
    <label class="field"><span>歌单名称</span><input v-model="name" maxlength="40" placeholder="给这份心情起个名字" @keyup.enter="save"></label>
    <p class="tip">歌单用于整理收藏与下载音乐，不会上传到网易云账号。</p>
    <button v-if="editing" class="delete-btn" @click="remove"><Icon name="trash" :size="17" />删除这个歌单</button>
    <div class="page-tail"></div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from '../shared/Icon.vue';
import { backPage, createPlaylist, notify, refreshLibrary, store } from '../lib/store';
import type { PageRoute } from '../lib/types';

const props = defineProps<{ route: PageRoute }>();
const editing = computed(() => Boolean(props.route.id));
const existing = computed(() => store.library.playlists.find((item) => item.id === props.route.id));
const name = ref(existing.value?.name ?? '');
async function save(): Promise<void> {
  if (!name.value.trim()) return;
  if (editing.value && props.route.id) await aicode.invoke('library.renamePlaylist', { id: props.route.id, name: name.value });
  else await createPlaylist(name.value);
  await refreshLibrary();
  notify(editing.value ? '歌单已更新' : '歌单已创建', 'ok');
  backPage();
}
async function remove(): Promise<void> { if (!props.route.id) return; await aicode.invoke('library.deletePlaylist', { id: props.route.id }); await refreshLibrary(); notify('歌单已删除', 'ok'); backPage(); }
</script>

<style scoped>
.edit-page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow-y: auto; padding: 0 20px; background: var(--bg); }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: calc(10px + env(safe-area-inset-top, 0px)) 0 14px; }
.page-head > span { font-size: 12px; color: var(--text-2); }
.round-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-1); }
.round-btn:disabled { opacity: .35; }
.edit-preview { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 28px 0; }
.edit-preview > span { width: 108px; height: 108px; border-radius: 28px; display: grid; place-items: center; color: var(--accent); background: linear-gradient(145deg, var(--accent-soft), var(--surface-2)); box-shadow: var(--shadow-1); }
.edit-preview strong { font-size: 17px; }
.edit-preview small { color: var(--text-3); font-size: 10px; }
.field { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.field span { font-size: 11px; color: var(--text-2); }
.field input { height: 50px; padding: 0 16px; border: 1px solid var(--border); border-radius: 15px; outline: 0; background: var(--surface-2); color: var(--text-1); font-size: 15px; }
.field input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.tip { margin: 12px 4px; color: var(--text-3); font-size: 10px; line-height: 1.6; }
.delete-btn { display: flex; align-items: center; gap: 6px; margin: 28px auto; padding: 10px 16px; border: 0; border-radius: 999px; background: rgba(229,72,77,.1); color: #e5484d; font-size: 12px; }
.page-tail { height: 80px; }
</style>
