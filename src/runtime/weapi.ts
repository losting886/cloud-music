import crypto from 'node:crypto';
import { httpRequest } from './net';

/**
 * 网易云 weapi 加密请求。
 *
 * 评论新版列表（支持推荐/热度/时间排序）、楼中楼、评论点赞/发表/回复/删除
 * 都只开放 weapi 入口：AES-128-CBC 两次加密 + 1024 位 RSA 无填充加密随机密钥。
 * 纯 Node crypto 实现，不依赖第三方库。
 */
const IV = '0102030405060708';
const PRESET_KEY = '0CoJUm6Qyw8W8jud';
const BASE62 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDgtQn2JZ34ZC28NWYpAUd98iZ37BUrX/aKzmFbt7clFSs6sXqHauqKWqdtLkF2KexO40H1YTX8z2lSgBBOAxLsvaklV8k4cBFK9snQXE9/DDaFt6Rr7iVZMldczhC0JNgTz+SHXT6CBHuX3e9SdB1Ua44oncaTWz7OBGLbCiK45wIDAQAB
-----END PUBLIC KEY-----`;
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function aesEncrypt(text: string, key: string): string {
  const cipher = crypto.createCipheriv('aes-128-cbc', Buffer.from(key, 'utf8'), Buffer.from(IV, 'utf8'));
  return Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]).toString('base64');
}

function rsaEncrypt(text: string): string {
  const buf = Buffer.from(text, 'utf8');
  const size = 128; // 1024-bit key
  if (buf.length > size) throw new Error('RSA 明文过长');
  const padded = Buffer.concat([Buffer.alloc(size - buf.length), buf]);
  return crypto
    .publicEncrypt({ key: PUBLIC_KEY, padding: crypto.constants.RSA_NO_PADDING }, padded)
    .toString('hex');
}

export function encodeWeapi(data: Record<string, unknown>): string {
  const text = JSON.stringify(data);
  let secret = '';
  for (let i = 0; i < 16; i += 1) secret += BASE62[crypto.randomInt(0, BASE62.length)];
  return new URLSearchParams({
    params: aesEncrypt(aesEncrypt(text, PRESET_KEY), secret),
    encSecKey: rsaEncrypt(secret.split('').reverse().join(''))
  }).toString();
}

function extractCsrf(cookie: string): string {
  const match = /(?:^|;\s*)__csrf=([^;]+)/.exec(cookie || '');
  return match ? match[1] : '';
}

export interface WeapiResult<T> {
  code: number;
  data?: T;
  message?: string;
  msg?: string;
  [key: string]: unknown;
}

/** 发送 weapi POST；path 形如 `/weapi/comment/resource/comments/get`。 */
export async function weapiRequest<T = Record<string, unknown>>(
  path: string,
  data: Record<string, unknown>,
  cookie = ''
): Promise<WeapiResult<T>> {
  const csrf = extractCsrf(cookie);
  const payload = { ...data };
  if (csrf && payload.csrf_token === undefined) payload.csrf_token = csrf;
  const url = `https://music.163.com${path}?csrf_token=${encodeURIComponent(csrf)}`;
  const response = await httpRequest(url, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      Referer: 'https://music.163.com/',
      Origin: 'https://music.163.com',
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(cookie ? { Cookie: cookie } : {})
    },
    body: encodeWeapi(payload),
    timeout: 18
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`网易云接口返回 HTTP ${response.status}`);
  }
  if (!response.body || !response.body.trim()) throw new Error('网易云接口返回为空');
  try {
    return JSON.parse(response.body) as WeapiResult<T>;
  } catch {
    throw new Error('网易云接口返回了无法解析的内容');
  }
}
