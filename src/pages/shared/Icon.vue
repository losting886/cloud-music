<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" :aria-hidden="true" :style="{ color }">
    <path v-for="(d, index) in paths" :key="index" :d="d" :stroke="filled ? 'none' : 'currentColor'" :fill="filled ? 'currentColor' : 'none'" :stroke-width="strokeWidth" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ name: string; size?: number; color?: string; strokeWidth?: number }>(), {
  size: 22,
  color: 'currentColor',
  strokeWidth: 2.1
});

const icons: Record<string, string[]> = {
  home: ['M3.5 10.5 12 3.5l8.5 7', 'M5.5 9.5V20h13V9.5', 'M9.5 20v-6h5v6'],
  search: ['M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z', 'm16 16 4.5 4.5'],
  library: ['M4 4v16', 'M9 4v16', 'm14 5 5 14', 'M3 8h7', 'M3 16h7'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4.5 20c.8-3.4 3.5-5.2 7.5-5.2s6.7 1.8 7.5 5.2'],
  play: ['M8 5.5v13l10-6.5Z'],
  pause: ['M8 5.5v13', 'M16 5.5v13'],
  next: ['M6 6v12l9-6Z', 'M18 6v12'],
  prev: ['M18 6v12l-9-6Z', 'M6 6v12'],
  heart: ['M20.4 5.8c-2-2.1-5.3-1.8-7.1.3l-1.3 1.5-1.3-1.5c-1.8-2.1-5.1-2.4-7.1-.3-2.1 2.2-1.8 5.6.3 7.7L12 21l8.1-7.5c2.1-2.1 2.4-5.5.3-7.7Z'],
  heartFill: ['M20.4 5.8c-2-2.1-5.3-1.8-7.1.3l-1.3 1.5-1.3-1.5c-1.8-2.1-5.1-2.4-7.1-.3-2.1 2.2-1.8 5.6.3 7.7L12 21l8.1-7.5c2.1-2.1 2.4-5.5.3-7.7Z'],
  more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  back: ['m14.5 5-7 7 7 7'],
  close: ['m6 6 12 12', 'M18 6 6 18'],
  shuffle: ['M3 6h3c5 0 7 12 12 12h3', 'm18 15 3 3-3 3', 'M3 18h3c1.8 0 3.2-1.6 4.5-3.7', 'M13.5 9.7C14.8 7.6 16.2 6 18 6h3', 'm18 3 3 3-3 3'],
  repeat: ['M17 2.5 20.5 6 17 9.5', 'M20.5 6H7a3.5 3.5 0 0 0-3.5 3.5V11', 'M7 21.5 3.5 18 7 14.5', 'M3.5 18H17a3.5 3.5 0 0 0 3.5-3.5V13'],
  repeatOne: ['M17 2.5 20.5 6 17 9.5', 'M20.5 6H7a3.5 3.5 0 0 0-3.5 3.5V11', 'M7 21.5 3.5 18 7 14.5', 'M3.5 18H17a3.5 3.5 0 0 0 3.5-3.5V13', 'M10.5 9.5 13 12l-2.5 2.5'],
  volume: ['M4 9h4l5-4v14l-5-4H4Z', 'M16.5 8.5a5 5 0 0 1 0 7', 'M19 6a8.5 8.5 0 0 1 0 12'],
  mute: ['M4 9h4l5-4v14l-5-4H4Z', 'm17 9 5 6', 'm22 9-5 6'],
  download: ['M12 3v12', 'm7.5 10.5 4.5 4.5 4.5-4.5', 'M4 20h16'],
  comment: ['M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.2-4.2A8.5 8.5 0 1 1 20.5 11.5Z'],
  share: ['M12 15V3', 'm7.5 7.5 4.5-4.5 4.5 4.5', 'M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7'],
  add: ['M12 5v14', 'M5 12h14'],
  remove: ['M5 12h14'],
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3.5 2'],
  disc: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M12 3v2', 'M12 19v2'],
  mic: ['M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z', 'M5.5 11.5a6.5 6.5 0 0 0 13 0', 'M12 18v3'],
  lyric: ['M4 5h16', 'M4 10h11', 'M4 15h16', 'M4 20h8'],
  queue: ['M4 6h12', 'M4 12h12', 'M4 18h8', 'm17 15 4 3-4 3Z'],
  settings: ['M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z'],
  overlay: ['M3 5h18v14H3Z', 'M7 9h10', 'M7 13h6'],
  refresh: ['M20 7v5h-5', 'M4 17v-5h5', 'M6.1 7a7 7 0 0 1 11.6-1L20 9', 'M4 15l2.3 3A7 7 0 0 0 18 17'],
  warning: ['M12 3 2.5 20h19Z', 'M12 9v5', 'M12 17h.01'],
  trash: ['M4 6h16', 'M9 6V3h6v3', 'm6 6 1 15h10l1-15', 'M10 10v7', 'M14 10v7'],
  edit: ['m4 16 12-12 4 4L8 20H4Z', 'm14 6 4 4'],
  folder: ['M3 6h7l2 2h9v11H3Z'],
  qr: ['M3 3h7v7H3Z', 'M14 3h7v7h-7Z', 'M3 14h7v7H3Z', 'M14 14h3v3h-3Z', 'M20 14v3', 'M14 20h6'],
  moon: ['M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z'],
  sun: ['M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M12 2v2', 'M12 20v2', 'M2 12h2', 'M20 12h2', 'm5 5 1.5 1.5', 'm17.5 17.5L19 19', 'm5 19 1.5-1.5', 'm17.5 6.5L19 5'],
  sparkles: ['m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z', 'm19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z'],
  arrowRight: ['M4 12h16', 'm14 6 6 6-6 6'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
  grid: ['M3 3h7v7H3Z', 'M14 3h7v7h-7Z', 'M3 14h7v7H3Z', 'M14 14h7v7h-7Z'],
  headphones: ['M4 14v-2a8 8 0 0 1 16 0v2', 'M4 13h3v7H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 1-2Z', 'M20 13h-3v7h2a2 2 0 0 0 2-2v-3a2 2 0 0 0-1-2Z'],
  history: ['M3 11a9 9 0 1 1 2.6 7.4', 'M3 4v7h7', 'M12 7v5l3.5 2'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 11v6', 'M12 7h.01'],
  copy: ['M9 9h11v11H9Z', 'M15 9V4H4v11h5'],
  external: ['M14 3h7v7', 'm10 14 11-11', 'M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5'],
  lock: ['M6 10h12v11H6Z', 'M8 10V7a4 4 0 0 1 8 0v3'],
  unlock: ['M6 10h12v11H6Z', 'M8 10V7a4 4 0 0 1 7.5-2'],
  speed: ['M4 18a9 9 0 1 1 16 0', 'm12 13 4-4', 'M12 21h.01'],
  sleep: ['M18 3h-6v18h6Z', 'M6 7h4', 'M4 12h6', 'M6 17h4'],
  quality: ['M4 7h16v10H4Z', 'm10 10 4 2-4 2Z'],
  chevronDown: ['m6 9 6 6 6-6'],
  equalizer: ['M4 20V10', 'M9 20V4', 'M14 20v-7', 'M19 20V7', 'M2.5 10h3', 'M7.5 4h3', 'M12.5 13h3', 'M17.5 7h3'],
  wave: ['M3 12h2l2-6 3 12 3-9 3 7 2-4h3'],
  chevronRight: ['m9 6 6 6-6 6']
};

const paths = computed(() => icons[props.name] ?? icons.info);
const filled = computed(() => ['play', 'next', 'prev', 'heartFill'].includes(props.name));
</script>
