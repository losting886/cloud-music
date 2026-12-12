<template>
  <svg
    class="ico"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    :stroke="color"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-for="(d, index) in paths" :key="index">
      <path v-if="d" :d="d" />
    </template>
    <circle v-if="circle" :cx="circle[0]" :cy="circle[1]" :r="circle[2]" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    name: string;
    size?: number | string;
    color?: string;
    strokeWidth?: number;
  }>(),
  { size: 20, color: 'currentColor', strokeWidth: 1.8 }
);

/** 单线条图标集，风格对齐 Material Symbols Outlined，避免 emoji 造成的平台差异。 */
const ICONS: Record<string, string[]> = {
  play: ['M8 5.2v13.6a.6.6 0 0 0 .92.51l10.4-6.8a.6.6 0 0 0 0-1.02L8.92 4.69A.6.6 0 0 0 8 5.2z'],
  pause: ['M9 5.5v13', 'M15 5.5v13'],
  next: ['M6 5.5v13', 'M18 5.5v13', 'M6 12l8-6.5', 'M6 12l8 6.5'],
  prev: ['M18 5.5v13', 'M6 5.5v13', 'M18 12l-8-6.5', 'M18 12l-8 6.5'],
  'repeat-all': ['M4 10a6 6 0 0 1 6-6h9', 'M19 4l-2.5-2.5', 'M19 4l-2.5 2.5', 'M20 14a6 6 0 0 1-6 6H5', 'M5 20l2.5 2.5', 'M5 20l2.5-2.5'],
  'repeat-one': ['M4 10a6 6 0 0 1 6-6h9', 'M19 4l-2.5-2.5', 'M19 4l-2.5 2.5', 'M20 14a6 6 0 0 1-6 6H5', 'M5 20l2.5 2.5', 'M5 20l2.5-2.5', 'M12 9.5v5', 'M11 10.2l1-.7'],
  order: ['M4 6h10', 'M4 12h10', 'M4 18h10', 'M18 5v14', 'M15.5 16.5L18 19l2.5-2.5'],
  shuffle: ['M3 7h4l10 10h4', 'M21 7h-4L7 17H3', 'M18 4l3 3-3 3', 'M18 14l3 3-3 3'],
  search: ['M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z', 'M15.5 15.5L20 20'],
  heart: ['M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9z'],
  'heart-fill': ['M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9z'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  check: ['M5 12.5l4.5 4.5L19 7'],
  chevronRight: ['M9 5l7 7-7 7'],
  chevronDown: ['M5 9l7 7 7-7'],
  chevronUp: ['M5 15l7-7 7 7'],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  home: ['M4 11l8-7 8 7', 'M6.5 9.5V20h11V9.5'],
  library: ['M4 5h4v14H4z', 'M11 5h4v14h-4z', 'M18 5l2.5 13.5-3.4.6L17 5z'],
  queue: ['M4 6h11', 'M4 12h11', 'M4 18h7', 'M18 10v8', 'M15.5 16l2.5 2 2.5-2'],
  settings: ['M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z', 'M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.06a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.06a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.06a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.06a1.7 1.7 0 0 0-1.56 1z'],
  volume: ['M4 9.5h3.5L13 5v14L7.5 14.5H4z', 'M16.5 8.5a5 5 0 0 1 0 7', 'M19 6a8.5 8.5 0 0 1 0 12'],
  mute: ['M4 9.5h3.5L13 5v14L7.5 14.5H4z', 'M16.5 9.5l5 5', 'M21.5 9.5l-5 5'],
  download: ['M12 4v10', 'M8 10.5l4 4 4-4', 'M4.5 19h15'],
  lyrics: ['M5 6h9', 'M5 11h14', 'M5 16h7', 'M17.5 13.5v5.2', 'M20 14.2v3.8'],
  overlay: ['M4 5h16v11H4z', 'M8 20h8', 'M12 16v4'],
  refresh: ['M20 12a8 8 0 1 1-2.34-5.66', 'M20 4v4.5h-4.5'],
  trash: ['M4.5 7h15', 'M9.5 7V4.8h5V7', 'M6.5 7l1 13h9l1-13', 'M10.5 11v5.5', 'M13.5 11v5.5'],
  list: ['M4 6.5h2', 'M4 12h2', 'M4 17.5h2', 'M9 6.5h11', 'M9 12h11', 'M9 17.5h11'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 2'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  qr: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h2v2h-2z', 'M18 14h2v2h-2z', 'M14 18h2v2h-2z', 'M18 18h2v2h-2z'],
  disc: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  mic: ['M12 15a3.5 3.5 0 0 0 3.5-3.5V6a3.5 3.5 0 1 0-7 0v5.5A3.5 3.5 0 0 0 12 15z', 'M5.5 11.5a6.5 6.5 0 0 0 13 0', 'M12 18v3'],
  comment: ['M4.5 5.5h15v10h-9L6 19v-3.5H4.5z'],
  spectrum: ['M4 14v4', 'M7.5 10v8', 'M11 6v12', 'M14.5 9v9', 'M18 12v6', 'M21 15v3'],
  folder: ['M4 6.5h6l2 2.5h8v10H4z'],
  share: ['M12 4v10', 'M8 7.5L12 4l4 3.5', 'M5 13v6h14v-6'],
  more: ['M6 12h.01', 'M12 12h.01', 'M18 12h.01'],
  fire: ['M12 3.5s5.5 4 5.5 9a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1.5 0 1.5-4 1.5-7.5z'],
  star: ['M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.7l5.4-.8z'],
  'star-fill': ['M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.7l5.4-.8z'],
  edit: ['M4.5 19.5h4L19 9a2.1 2.1 0 0 0-3-3L5.5 16.5z', 'M14.5 7.5l2 2'],
  login: ['M14 4h5v16h-5', 'M10 8l-4 4 4 4', 'M6 12h9'],
  logout: ['M10 4H5v16h5', 'M14 8l4 4-4 4', 'M18 12H9'],
  collapse: ['M6 9l6 6 6-6'],
  expand: ['M6 15l6-6 6 6'],
  headphones: ['M4.5 15v-3a7.5 7.5 0 0 1 15 0v3', 'M4.5 14h2.5v6H4.5z', 'M17 14h2.5v6H17z'],
  equalizer: ['M5 19V9', 'M5 6.5v.5', 'M10 19v-6', 'M10 10.5v-.5', 'M15 19v-9', 'M15 7.5v-.5', 'M20 19v-4', 'M20 12.5v-.5']
};

const paths = computed(() => ICONS[props.name] ?? ICONS.more);
const circle = computed<[number, number, number] | null>(() => {
  if (props.name === 'more') return null;
  return null;
});
</script>

<style scoped>
.ico {
  display: block;
  flex: none;
  overflow: visible;
}
</style>
