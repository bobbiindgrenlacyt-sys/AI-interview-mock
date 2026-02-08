/**
 * 把从网页复制的 JD 整理成可读格式：去掉 HTML 标签、规整换行
 */
export function formatJobDescription(raw: string): string {
  if (!raw?.trim()) return raw || '';
  let s = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
  s = s
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  return s;
}
