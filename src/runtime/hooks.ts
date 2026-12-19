import { log } from '@jieapi/plugin-sdk';
import * as overlay from './overlay';
import * as player from './player';

/**
 * 宿主生命周期 Hook。
 *
 * `hooks.boot` 在 App 启动时运行：
 * - 恢复上次的播放队列与进度；
 * - 若用户开启了悬浮歌词且上次已授权（或至少没被明确关闭），尝试自动拉起浮层。
 *   失败（未授权 / 缺系统权限）只记录日志，不抛错，避免拖慢启动；
 *   下次用户在面板里开启时会再次走引导与重试。
 */
export async function onBoot(): Promise<{ logs: string[] }> {
  const logs: string[] = [];
  try {
    await player.restore();
    const state = player.getState();
    logs.push(`player restored: queue=${state.queue.length} index=${state.index}`);
  } catch (error) {
    logs.push(`player restore failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    const settings = await overlay.readSettings();
    if (settings.enabled && settings.preferred === 'overlay') {
      const result = await overlay.ensureOverlay(false);
      if (result.mode === 'overlay') {
        const state = player.getState();
        state.overlayVisible = true;
        logs.push('overlay auto-created');
      } else if (result.error) {
        logs.push(`overlay skipped: ${result.error}`);
      }
    }
  } catch (error) {
    logs.push(`overlay boot failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  for (const line of logs) log(`[cloud-music] ${line}`);
  return { logs };
}
