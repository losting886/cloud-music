/**
 * 宿主页面桥（/__aicode/aicode.js）的安全加载器。
 *
 * 之前页面用 `<script src="/__aicode/aicode.js">` 同步引入，一旦宿主版本缺少该资源、
 * 路径变化或请求挂起，HTML 解析会被阻塞：界面不绘制、连启动护盾都不出现。
 * 现在改为运行时动态插入 <script>，并带超时兜底：
 * - 桥在几十毫秒内就绪时，页面与数据加载体验不变；
 * - 桥缺失或超时时，界面依然完整渲染（只是业务数据加载失败并给出可读提示）。
 */

export interface PageBridge {
  invoke?: <R>(handler: string, args?: Record<string, unknown>) => Promise<R>;
  context?: () => Promise<Record<string, unknown>>;
  events?: { on?: (handler: (event: { name?: string; payload?: unknown }) => void) => () => void };
  overlay?: {
    postMessage?: (payload: unknown) => Promise<unknown>;
    onMessage?: (handler: (message: unknown) => void) => () => void;
    setDragRegion?: (rect: { left: number; top: number; width: number; height: number }) => Promise<unknown>;
    close?: () => Promise<unknown>;
    [key: string]: unknown;
  };
  ui?: {
    openUrl?: (url: string) => Promise<unknown>;
    close?: () => Promise<unknown>;
    [key: string]: unknown;
  };
  share?: { text?: (value: string, options?: { title?: string }) => Promise<unknown> };
  clipboard?: { write?: (value: string) => Promise<unknown> };
  [key: string]: unknown;
}

const SCRIPT_SRC = '/__aicode/aicode.js';
let loading: Promise<void> | null = null;

/** 安全读取 window.aicode；脚本未注入时返回 null，不会抛 ReferenceError。 */
export function hostBridge(): PageBridge | null {
  const value = (window as unknown as { aicode?: PageBridge }).aicode;
  return value && typeof value === 'object' ? value : null;
}

/**
 * 动态加载宿主桥脚本。永不 reject：加载失败、超时都只是 resolve，
 * 由调用方通过 hostBridge() 判断是否可用。
 */
export function loadHostBridge(timeoutMs = 1500): Promise<void> {
  if (loading) return loading;
  loading = new Promise<void>((resolve) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      resolve();
    };
    if (hostBridge()) {
      finish();
      return;
    }
    try {
      const doc = document;
      const existing = doc.querySelector('script[data-aurora-host="aicode"]');
      if (existing) {
        existing.addEventListener('load', finish, { once: true });
        existing.addEventListener('error', finish, { once: true });
        window.setTimeout(finish, timeoutMs);
        return;
      }
      const script = doc.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.setAttribute('data-aurora-host', 'aicode');
      script.onload = finish;
      script.onerror = finish;
      (doc.head || doc.documentElement).appendChild(script);
    } catch {
      finish();
      return;
    }
    window.setTimeout(finish, timeoutMs);
  });
  return loading;
}

/** 等待宿主桥出现（给 initStore 用）：桥已就绪立即返回，否则最多等 timeoutMs。 */
export function waitForBridge(timeoutMs = 1600): Promise<void> {
  return new Promise<void>((resolve) => {
    if (hostBridge()) {
      resolve();
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (hostBridge() || Date.now() - started >= timeoutMs) {
        window.clearInterval(timer);
        resolve();
      }
    }, 40);
  });
}
