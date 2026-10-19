/** Shared editorial input rules. Browser validation is repeated by the API. */
export type EditorReference = { id?: string; text: string; url?: string };
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function safeEditorialLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const href = value.trim();
  if (!href || href.length > 2000 || /[\u0000-\u0020\u007f\\<>"']/.test(href) || /%(?:0[ad]|5c)/i.test(href)) return null;
  if (/^\/(?!\/)/.test(href) || /^#[a-z0-9_-]+$/i.test(href)) return href;
  try {
    const url = new URL(href);
    if (['https:', 'http:'].includes(url.protocol) && url.hostname && !url.username && !url.password) return href;
    if (url.protocol === 'mailto:' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url.pathname)) return href;
  } catch { /* Relative paths other than site-root paths are not editorial links. */ }
  return null;
}

export type EditorialEmbed = { provider: 'youtube' | 'x'; url: string; id: string };
export function parseEditorialEmbed(value: unknown): EditorialEmbed | null {
  if (typeof value !== 'string' || !safeEditorialLink(value)) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.port) return null;
    const host = url.hostname.toLowerCase(), parts = url.pathname.split('/').filter(Boolean);
    let id: string | null = null;
    if (host === 'youtu.be' && parts.length === 1) id = parts[0];
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else if (parts.length === 2 && ['shorts', 'embed', 'live'].includes(parts[0])) id = parts[1];
    }
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return { provider: 'youtube', id, url: 'https://www.youtube.com/watch?v=' + id };
    if (['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'].includes(host) && parts.length === 3 && /^[a-zA-Z0-9_]{1,15}$/.test(parts[0]) && parts[1] === 'status' && /^\d{1,25}$/.test(parts[2])) return { provider: 'x', id: parts[2], url: 'https://x.com/' + parts[0] + '/status/' + parts[2] };
  } catch { /* Only a recognised, canonical provider URL is accepted. */ }
  return null;
}

export function missingFootnotes(doc: {type?:string;attrs?:Record<string,unknown>;content?:any[]}|null|undefined, references: EditorReference[] = []): string[] {
  const sourceIds = new Set(references.filter(r => r.id && r.text.trim()).map(r => r.id));
  const missing = new Set<string>();
  function walk(node: typeof doc) {
    if (!node) return;
    if (node.type === 'footnote' && !sourceIds.has(String(node.attrs?.referenceId))) missing.add(String(node.attrs?.referenceId));
    node.content?.forEach(walk);
  }
  walk(doc); return [...missing];
}
