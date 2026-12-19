import { definePlugin } from '@jieapi/plugin-sdk';
import { handlers, tools } from './handlers/index';
import { onBoot } from './runtime/hooks';

/**
 * 宿主对所有插件都会注入 AICODE_IPC_SOCKET / AICODE_IPC_TOKEN 并建立 UDS 通道，
 * 但它构造 PluginProcessTransport 时没有传 onBinaryRequest / onBinaryEvent。
 * SDK 一旦连上 UDS 就把全部 hostCall 改走该通道，于是每个宿主请求都返回
 * `BINARY_UNSUPPORTED: 未绑定二进制 host 请求`。
 *
 * 在 definePlugin 之前清掉这两个变量，SDK 会保持在 NDJSON 上，hostCall 才能正常往返。
 * definePlugin 只读取一次环境，所以必须放在它前面。
 */
delete process.env.AICODE_IPC_SOCKET;
delete process.env.AICODE_IPC_TOKEN;

definePlugin({
  handlers: {
    ...handlers,
    ...tools,
    'hooks.boot': async () => onBoot()
  }
});
