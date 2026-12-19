import { hostCall } from '@jieapi/plugin-sdk';

/**
 * 宿主代理 HTTP。
 *
 * 宿主不跟随重定向（见 PluginHttpService：followRedirects=false），所以 302 会被原样返回，
 * location 需要自己解析。响应头统一小写化后再查，避免大小写差异导致取不到。
 */
export interface ProxyResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export async function httpRequest(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeout?: number;
  } = {}
): Promise<ProxyResponse> {
  const result = await hostCall('host.http.request', {
    url,
    method: options.method ?? 'GET',
    headers: options.headers ?? {},
    ...(options.body === undefined ? {} : { body: options.body }),
    timeout: options.timeout ?? 15
  });
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(result.headers ?? {})) {
    headers[name.toLowerCase()] = String(value);
  }
  return { status: result.status, headers, body: result.body };
}

/**
 * 给 cookie 补上网易云客户端指纹字段。
 *
 * 2026.12 真机反馈：浏览器复制的「新版加密 MUSIC_U」直接请求账号接口会返回
 * `code:200 但 account:null`（被判为未登录），实测在 cookie 前补
 * `os=pc; appver=8.9.70;`（网易云官方 Web 端同一套指纹字段）后即可正确识别登录态。
 * 用户 cookie 里如果已经带了 os= 字段则原样保留，避免重复或覆盖。
 */
export function withCookieFingerprint(cookie: string): string {
  const value = (cookie ?? '').trim();
  if (!value) return '';
  if (/(^|;\s*)os=/.test(value)) return value;
  return `os=pc; appver=8.9.70; ${value}`;
}

export async function requestJson<T>(
  url: string,
  options: { headers?: Record<string, string>; cookie?: string; timeout?: number } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
    Referer: 'https://music.163.com/',
    ...(options.headers ?? {})
  };
  if (options.cookie) headers.Cookie = withCookieFingerprint(options.cookie);
  const response = await httpRequest(url, { headers, ...(options.timeout ? { timeout: options.timeout } : {}) });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (typeof response.body !== 'string' || !response.body.trim()) {
    throw new Error('接口返回为空');
  }
  try {
    return JSON.parse(response.body) as T;
  } catch {
    throw new Error('接口返回不是有效 JSON');
  }
}
