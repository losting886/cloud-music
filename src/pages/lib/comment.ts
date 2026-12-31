/** 网易云评论里常见的 [文字] 表情映射；未收录的表情保留原文显示为柔和徽章。 */
const EMOJI_MAP: Record<string, string> = {
  '[大笑]': '😆', '[开心]': '😄', '[哈哈]': '😆', '[嘻嘻]': '😁', '[偷笑]': '🤭', '[捂脸]': '🤦',
  '[流泪]': '😢', '[泪]': '😭', '[大哭]': '😭', '[哭]': '😢', '[感动]': '🥹', '[可怜]': '🥺',
  '[爱心]': '❤️', '[心碎]': '💔', '[喜欢]': '😍', '[色]': '😍', '[花痴]': '😍', '[害羞]': '☺️',
  '[亲亲]': '😘', '[飞吻]': '😘', '[嘟嘴]': '😗', '[思考]': '🤔', '[疑问]': '❓', '[晕]': '😵',
  '[无语]': '😑', '[黑线]': '😓', '[汗]': '😅', '[囧]': '😅', '[怒]': '😠', '[生气]': '😡',
  '[惊讶]': '😲', '[惊恐]': '😱', '[害怕]': '😨', '[睡着]': '😴', '[困]': '🥱', '[打哈欠]': '🥱',
  '[赞]': '👍', '[强]': '👍', '[鼓掌]': '👏', '[握手]': '🤝', '[抱拳]': '🙏', '[OK]': '👌',
  '[胜利]': '✌️', '[加油]': '💪', '[比心]': '🫰', '[玫瑰]': '🌹', '[花]': '🌹', '[礼物]': '🎁',
  '[蛋糕]': '🎂', '[啤酒]': '🍺', '[干杯]': '🥂', '[咖啡]': '☕', '[音乐]': '🎵', '[唱歌]': '🎤',
  '[耶]': '✌️', '[星星]': '⭐', '[月亮]': '🌙', '[太阳]': '☀️', '[彩虹]': '🌈',
  '[给力]': '💪', '[威武]': '😎', '[酷]': '😎', '[斜眼]': '😏', '[奸笑]': '😏', '[坏笑]': '😏',
  '[微笑]': '🙂', '[可爱]': '🥰', '[拜托]': '🙏', '[求]': '🙏', '[谢谢]': '🙏', '[再见]': '👋'
};

/** 表情面板常用项（点击后以 [文字] 插入，发送后按上表渲染为表情） */
export const EMOJI_PANEL: string[] = [
  '[大笑]', '[开心]', '[偷笑]', '[捂脸]', '[流泪]', '[大哭]', '[感动]', '[爱心]',
  '[喜欢]', '[害羞]', '[亲亲]', '[思考]', '[疑问]', '[无语]', '[怒]', '[惊讶]',
  '[惊恐]', '[睡着]', '[赞]', '[鼓掌]', '[握手]', '[抱拳]', '[胜利]', '[加油]',
  '[比心]', '[玫瑰]', '[礼物]', '[啤酒]', '[咖啡]', '[音乐]', '[酷]', '[微笑]'
];

export function emojiFor(token: string): string | null {
  return EMOJI_MAP[token] ?? null;
}

/** 把纯文本按 [文字] 拆成片段（本地发送后即时渲染 / 兜底） */
export function splitContent(text: string): Array<{ type: 'text' | 'emoji'; text: string }> {
  const out: Array<{ type: 'text' | 'emoji'; text: string }> = [];
  const pattern = /(\[[^\[\]]{1,8}\])/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push({ type: 'text', text: text.slice(last, match.index) });
    out.push({ type: EMOJI_MAP[match[1]] ? 'emoji' : 'text', text: match[1] });
    last = match.index + match[1].length;
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) });
  return out.length ? out : [{ type: 'text', text }];
}

export function commentPreview(comment: { user: string; segments: Array<{ type: string; text: string }> }): string {
  return `${comment.user}: ${comment.segments.map((s) => (s.type === 'emoji' ? (EMOJI_MAP[s.text] || s.text) : s.text)).join('')}`;
}
