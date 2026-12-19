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

// ---------------------------------------------------------------------------
// 常用内建方法补齐（Chrome 61 ~ 98 之间陆续加入，旧 WebView 可能缺失）
// 只在缺失时定义；全部是规范行为的简化实现，压缩后总计约 1.5 KiB。
// ---------------------------------------------------------------------------
const objectCtor = Object as unknown as Record<string, unknown>;
if (typeof objectCtor.fromEntries !== 'function') {
  objectCtor.fromEntries = function fromEntries(entries: Iterable<readonly [PropertyKey, unknown]>): Record<PropertyKey, unknown> {
    const result: Record<PropertyKey, unknown> = {};
    Array.from(entries).forEach((pair) => {
      result[pair[0]] = pair[1];
    });
    return result;
  };
}
if (typeof objectCtor.hasOwn !== 'function') {
  objectCtor.hasOwn = function hasOwn(target: object, key: PropertyKey): boolean {
    return Object.prototype.hasOwnProperty.call(target, key);
  };
}

const arrayProto = Array.prototype as unknown as Record<string, unknown>;
if (typeof arrayProto.flat !== 'function') {
  arrayProto.flat = function flat(this: unknown[], depth?: number): unknown[] {
    const max = typeof depth === 'number' ? depth : 1;
    const out: unknown[] = [];
    const walk = (list: unknown[], level: number): void => {
      list.forEach((item) => {
        if (Array.isArray(item) && level < max) walk(item, level + 1);
        else out.push(item);
      });
    };
    walk(this, 0);
    return out;
  };
}
if (typeof arrayProto.flatMap !== 'function') {
  arrayProto.flatMap = function flatMap(this: unknown[], mapper: (value: unknown, index: number, array: unknown[]) => unknown): unknown[] {
    const out: unknown[] = [];
    this.forEach((item, index, list) => {
      const mapped = mapper(item, index, list);
      if (Array.isArray(mapped)) out.push(...mapped);
      else out.push(mapped);
    });
    return out;
  };
}
if (typeof arrayProto.at !== 'function') {
  arrayProto.at = function at(this: unknown[], index: number): unknown {
    const i = Math.trunc(index) || 0;
    return this[i < 0 ? this.length + i : i];
  };
}
if (typeof arrayProto.findLast !== 'function') {
  arrayProto.findLast = function findLast(this: unknown[], predicate: (value: unknown, index: number, array: unknown[]) => unknown): unknown {
    for (let i = this.length - 1; i >= 0; i -= 1) {
      if (predicate(this[i], i, this)) return this[i];
    }
    return undefined;
  };
}
if (typeof arrayProto.findLastIndex !== 'function') {
  arrayProto.findLastIndex = function findLastIndex(this: unknown[], predicate: (value: unknown, index: number, array: unknown[]) => unknown): number {
    for (let i = this.length - 1; i >= 0; i -= 1) {
      if (predicate(this[i], i, this)) return i;
    }
    return -1;
  };
}

const stringProto = String.prototype as unknown as Record<string, unknown>;
if (typeof stringProto.replaceAll !== 'function') {
  stringProto.replaceAll = function replaceAll(this: string, search: string | RegExp, replacement: string): string {
    if (search instanceof RegExp) {
      const flags = search.flags.indexOf('g') >= 0 ? search.flags : `${search.flags}g`;
      return this.replace(new RegExp(search.source, flags), replacement);
    }
    return this.split(String(search)).join(replacement);
  };
}
if (typeof stringProto.matchAll !== 'function') {
  stringProto.matchAll = function matchAll(this: string, regexp: RegExp): Iterable<RegExpMatchArray> {
    const flags = regexp.flags.indexOf('g') >= 0 ? regexp.flags : `${regexp.flags}g`;
    const re = new RegExp(regexp.source, flags);
    const out: RegExpMatchArray[] = [];
    let match: RegExpExecArray | null = re.exec(this);
    while (match) {
      out.push(match);
      if (match.index === re.lastIndex) re.lastIndex += 1;
      match = re.exec(this);
    }
    return out;
  };
}
if (typeof stringProto.trimStart !== 'function') {
  stringProto.trimStart = function trimStart(this: string): string {
    return this.replace(/^\s+/, '');
  };
}
if (typeof stringProto.trimEnd !== 'function') {
  stringProto.trimEnd = function trimEnd(this: string): string {
    return this.replace(/\s+$/, '');
  };
}
if (typeof stringProto.at !== 'function') {
  stringProto.at = function at(this: string, index: number): string | undefined {
    const i = Math.trunc(index) || 0;
    const pos = i < 0 ? this.length + i : i;
    return pos < 0 || pos >= this.length ? undefined : this.charAt(pos);
  };
}

if (typeof Promise !== 'undefined' && typeof Promise.prototype.finally !== 'function') {
  (Promise.prototype as unknown as Record<string, unknown>).finally = function finallyFn<T>(
    this: Promise<T>,
    onFinally?: (() => void) | null
  ): Promise<T> {
    const Ctor = this.constructor as PromiseConstructor;
    return this.then(
      (value) => Ctor.resolve(onFinally ? onFinally() : undefined).then(() => value),
      (reason) => Ctor.resolve(onFinally ? onFinally() : undefined).then(() => {
        throw reason;
      })
    );
  };
}

const winCompat = window as unknown as { queueMicrotask?: (cb: () => void) => void; globalThis?: unknown };
if (typeof winCompat.queueMicrotask !== 'function') {
  winCompat.queueMicrotask = function queueMicrotask(cb: () => void): void {
    Promise.resolve().then(cb);
  };
}
if (typeof winCompat.globalThis === 'undefined') {
  winCompat.globalThis = window;
}

if (typeof Element !== 'undefined' && typeof (Element.prototype as unknown as Record<string, unknown>).replaceChildren !== 'function') {
  (Element.prototype as unknown as Record<string, unknown>).replaceChildren = function replaceChildren(this: Element, ...nodes: Array<Node | string>): void {
    while (this.firstChild) this.removeChild(this.firstChild);
    nodes.forEach((node) => {
      this.appendChild(typeof node === 'string' ? document.createTextNode(node) : node);
    });
  };
}
