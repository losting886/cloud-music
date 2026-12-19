import { computed, onUnmounted, ref, watch, type ComputedRef, type Ref } from 'vue';
import { player } from './store';

/**
 * 平滑播放进度。
 *
 * 运行时进度按约 200ms 的节奏推送，直接拿来渲染进度条与逐字歌词会「一跳一跳」。
 * 这里在两次推送之间用 rAF 按倍速线性外推，拿到 60fps 的连续时间；
 * 每次收到新进度就校准一次，避免累计误差。暂停时直接使用真实进度。
 */
export function useSmoothPosition(): { position: ComputedRef<number>; seeking: Ref<boolean> } {
  let basePos = player.value.position;
  let baseAt = performance.now();
  const tick = ref(0);
  let raf = 0;
  let lastTick = 0;
  const seeking = ref(false);

  function loop(): void {
    raf = requestAnimationFrame(loop);
    if (!player.value.playing || seeking.value) return;
    // 性能：进度外推/逐字扫光按约 30fps 刷新即可，避免每帧触发整个歌词视图重新渲染。
    const now = performance.now();
    if (now - lastTick < 32) return;
    lastTick = now;
    tick.value = now;
  }
  raf = requestAnimationFrame(loop);

  watch(
    () => [player.value.position, player.value.playing, player.value.rate, player.value.index] as const,
    ([pos, playing]) => {
      basePos = pos;
      baseAt = performance.now();
      if (!playing) tick.value = 0;
    }
  );

  const position = computed<number>(() => {
    const p = player.value;
    if (!p.playing || seeking.value) return p.position;
    const elapsed = Math.max(0, (performance.now() - baseAt) / 1000);
    // tick 让依赖它的模板在每帧重新求值。
    void tick.value;
    const estimated = basePos + elapsed * (p.rate || 1);
    if (p.duration > 0) return Math.min(p.duration, estimated);
    return estimated;
  });

  onUnmounted(() => {
    cancelAnimationFrame(raf);
  });

  return { position, seeking };
}
