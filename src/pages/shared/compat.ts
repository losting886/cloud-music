/**
 * 旧版 Android System WebView 兼容垫片（Aurora Compat）。
 *
 * 必须在页面任何业务模块之前加载。AiCode 的 minSdk 为 26（Android 8.0），
 * 出厂或长期未更新的系统 WebView 可能停留在 Chrome 61 ~ 98：
 * 本文件只补齐 2.0 页面实际用到、且这些版本缺失的少量 API，
 * 全部为纯 JS 实现，不引入第三方依赖，压缩后不足 2 KiB。
 */

const win = window as unknown as {
  Promise?: PromiseConstructor;
  ResizeObserver?: unknown;
  CanvasRenderingContext2D?: typeof CanvasRenderingContext2D;
};

// ---------------------------------------------------------------------------
// Promise.allSettled（Chrome 76+）
// ---------------------------------------------------------------------------
if (typeof Promise !== 'undefined' && typeof Promise.allSettled !== 'function') {
  (Promise as unknown as Record<string, unknown>).allSettled = function allSettled(
    iterable: Iterable<unknown>
  ): Promise<Array<{ status: 'fulfilled'; value: unknown } | { status: 'rejected'; reason: unknown }>> {
    const items = Array.from(iterable);
    return Promise.all(
      items.map((item) =>
        Promise.resolve(item).then(
          (value) => ({ status: 'fulfilled' as const, value }),
          (reason) => ({ status: 'rejected' as const, reason })
        )
      )
    );
  };
}

// ---------------------------------------------------------------------------
// CanvasRenderingContext2D.roundRect（Chrome 99+）
// 频谱条与迷你波形圆角矩形依赖它，缺失时退化为等圆角路径。
// ---------------------------------------------------------------------------
const canvasProto = win.CanvasRenderingContext2D && win.CanvasRenderingContext2D.prototype;
if (canvasProto && typeof (canvasProto as unknown as Record<string, unknown>).roundRect !== 'function') {
  (canvasProto as unknown as Record<string, unknown>).roundRect = function roundRect(
    this: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radii?: number | number[]
  ): void {
    const raw = typeof radii === 'number' ? radii : Array.isArray(radii) ? Number(radii[0]) || 0 : 0;
    const radius = Math.max(0, Math.min(raw, Math.abs(width) / 2, Math.abs(height) / 2));
    this.moveTo(x + radius, y);
    this.arcTo(x + width, y, x + width, y + height, radius);
    this.arcTo(x + width, y + height, x, y + height, radius);
    this.arcTo(x, y + height, x, y, radius);
    this.arcTo(x, y, x + width, y, radius);
    this.closePath();
  };
}

// ---------------------------------------------------------------------------
// ResizeObserver（Chrome 64+）
// 只在绘制频谱 / 测量歌词容器高度时使用；缺失时退化为窗口尺寸变化驱动。
// ---------------------------------------------------------------------------
interface ObservedTarget {
  el: Element;
  callback: ResizeObserverCallback;
}

if (typeof win.ResizeObserver !== 'function') {
  const targets: ObservedTarget[] = [];
  let resizeBound = false;

  const notify = (entries: ObservedTarget[]): void => {
    entries.forEach((entry) => {
      const rect = entry.el.getBoundingClientRect();
      try {
        entry.callback(
          [{ target: entry.el, contentRect: rect, borderBoxSize: [], contentBoxSize: [], devicePixelContentBoxSize: [] } as unknown as ResizeObserverEntry],
          undefined as unknown as ResizeObserver
        );
      } catch {
        // 监听器内部错误不应影响页面。
      }
    });
  };

  const onResize = (): void => notify(targets.slice());

  class ResizeObserverShim {
    private readonly callback: ResizeObserverCallback;

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }

    observe(el: Element): void {
      if (!targets.some((item) => item.el === el && item.callback === this.callback)) {
        targets.push({ el, callback: this.callback });
      }
      if (!resizeBound) {
        resizeBound = true;
        window.addEventListener('resize', onResize, { passive: true });
      }
    }

    unobserve(el: Element): void {
      for (let i = targets.length - 1; i >= 0; i -= 1) {
        if (targets[i].el === el && targets[i].callback === this.callback) targets.splice(i, 1);
      }
    }

    disconnect(): void {
      for (let i = targets.length - 1; i >= 0; i -= 1) {
        if (targets[i].callback === this.callback) targets.splice(i, 1);
      }
    }
  }

  win.ResizeObserver = ResizeObserverShim;
}
