<template>
  <DualSpectrum
    :sampler="sampler"
    :values="values"
    :playing="playing"
    :height="height"
    :compact="compact"
    :show-labels="showLabels"
  />
</template>

<script setup lang="ts">
import DualSpectrum from './DualSpectrum.vue';

// 兼容旧调用：统一升级为「左人声 / 右节奏」双轨音轨
withDefaults(defineProps<{
  values?: number[];
  playing?: boolean;
  bars?: number;
  height?: number;
  rounded?: boolean;
  compact?: boolean;
  showLabels?: boolean;
  sampler?: (() => { values: number[]; live: boolean } | null) | null;
}>(), {
  values: () => [],
  playing: false,
  height: 24,
  rounded: true,
  compact: true,
  showLabels: false,
  sampler: null
});
</script>
