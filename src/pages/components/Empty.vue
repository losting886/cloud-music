<template>
  <div class="empty">
    <span class="empty__icon"><Icon :name="icon" :size="30" /></span>
    <strong>{{ title }}</strong>
    <p>{{ text }}</p>
    <button v-if="actionLabel" class="btn btn--soft" @click="$emit('action')">{{ actionLabel }}</button>
  </div>
</template>

<script setup lang="ts">
import Icon from '../shared/Icon.vue';
withDefaults(defineProps<{ icon?: string; title: string; text?: string; actionLabel?: string }>(), { icon: 'info', text: '' });
defineEmits<{ (event: 'action'): void }>();
</script>

<style scoped>
.empty { min-height: 250px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; padding: 24px; }
.empty__icon { width: 64px; height: 64px; border-radius: 22px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
.empty strong { font-size: 16px; }
.empty p { max-width: 260px; margin: 0; color: var(--text-2); font-size: 12px; line-height: 1.6; }
</style>
