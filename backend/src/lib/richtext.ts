import type { Block, Image } from '@psf/contracts';
import { safeEditorialLink, parseEditorialEmbed, UUID_PATTERN, missingFootnotes, type EditorReference } from '../../../shared/editor-content';
export { missingFootnotes };
export type RichNode = { type: string; attrs?: Record<string, unknown>; content?: RichNode[]; marks?: { type: string; attrs?: Record<string, unknown> }[]; text?: string };
export class RichTextError extends Error {}
const INLINE = ['text', 'hardBreak', 'footnote'];
const BLOCK = ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote', 'pullQuote', 'callout', 'horizontalRule', 'image', 'gallery', 'embed', 'table'];
const CHILDREN: Record<string, string[]> = { doc: BLOCK, paragraph: INLINE, heading: INLINE, bulletList: ['listItem'], orderedList: ['listItem'], listItem: ['paragraph', 'bulletList', 'orderedList'], blockquote: ['paragraph'], pullQuote: INLINE, callout: ['paragraph'], gallery: ['image'], table: ['tableRow'], tableRow: ['tableHeader', 'tableCell'], tableHeader: ['paragraph'], tableCell: ['paragraph'] };
const LEAVES = new Set(['text', 'hardBreak', 'footnote', 'horizontalRule', 'image', 'embed']);
const MARKS = new Set(['bold', 'italic', 'underline', 'strike', 'code', 'link', 'superscript', 'subscript', 'highlight']);
const ALIGNMENTS = ['center', 'right', 'justify'] as const;
type Alignment = (typeof ALIGNMENTS)[number];
const fail = (message: string): never => { throw new RichTextError(message); };
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : fail('Invalid document attributes.');
const textAttr = (a: Record<string, unknown>, key: string, max: number, fallback = ''): string => a[key] == null ? fallback : typeof a[key] === 'string' && a[key].length <= max ? a[key] : fail('Invalid ' + key + '.');
const integer = (value: unknown, min: number, max: number, fallback: number): number => value == null ? fallback : Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= max ? Number(value) : fail('Invalid table or image dimensions.');
export function documentReferences(doc: RichNode): EditorReference[] { return Array.isArray(doc.attrs?.references) ? doc.attrs.references as EditorReference[] : []; }

/** Canonicalises JSON; strips unknown attributes and rejects unsupported structure before storage. */
export function validateDoc(doc: unknown): RichNode {
  let json: string; try { json = JSON.stringify(doc ?? null); } catch { return fail('Invalid document.'); }
  if (json.length > 800_000) fail('The article is too long (over 800 KB of content).');
  let count = 0;
  const walk = (value: unknown, depth: number, parent?: string): RichNode => {
    const n = record(value), type = String(n.type || '');
    if (++count > 20_000 || depth > 12) fail('The article has too many elements or is nested too deeply.');
    if (!(type in CHILDREN) && !LEAVES.has(type) || (!parent && type !== 'doc') || parent && !CHILDREN[parent]?.includes(type)) fail('Unsupported document structure.');
    const a = n.attrs == null ? {} : record(n.attrs), out: RichNode = { type }, attrs: Record<string, unknown> = {};
    if (n.content != null && !Array.isArray(n.content) || n.marks != null && !Array.isArray(n.marks)) fail('Invalid document content.');
    const content = (n.content || []) as unknown[];
    if (LEAVES.has(type) && content.length) fail('This element cannot contain other elements.');
    if (type in CHILDREN) out.content = content.map(c => walk(c, depth + 1, type));
    if (type === 'text') { if (typeof n.text !== 'string' || !n.text) fail('Invalid text.'); out.text = n.text as string; }
    if (type === 'heading') { if (![2, 3, 4].includes(Number(a.level))) fail('Headings must be level 2, 3 or 4.'); attrs.level = Number(a.level); }
    // Alignment is a reading-column choice, so it applies to top-level paragraphs and headings only.
    if ((type === 'paragraph' || type === 'heading') && a.textAlign != null && a.textAlign !== 'left') { if (!ALIGNMENTS.includes(a.textAlign as Alignment)) fail('Choose left, centre, right or justified text.'); if (parent === 'doc') attrs.textAlign = a.textAlign; }
    if (type === 'orderedList') attrs.start = integer(a.start, 1, 999999, 1);
    if (type === 'doc' && a.references != null) {
      if (!Array.isArray(a.references) || a.references.length > 200) fail('Use no more than 200 references.');
      const seen = new Set<string>();
      attrs.references = (a.references as unknown[]).map(r => { const v = record(r), id = v.id == null ? undefined : String(v.id); if (id && (!UUID_PATTERN.test(id) || seen.has(id))) fail('Each reference needs a unique identifier.'); if (id) seen.add(id); const url = textAttr(v, 'url', 1000); if (url && (!safeEditorialLink(url) || !/^https?:\/\//i.test(url))) fail('Use an http or https source URL.'); return { ...(id ? { id } : {}), text: textAttr(v, 'text', 2000), ...(url ? { url } : {}) }; });
    }
    if (type === 'footnote') { if (!UUID_PATTERN.test(String(a.referenceId))) fail('Choose a source for this footnote.'); attrs.referenceId = a.referenceId; attrs.number = integer(a.number, 0, 200, 0); }
    if (type === 'pullQuote') attrs.attribution = textAttr(a, 'attribution', 160);
    if (type === 'callout') { if (a.variant != null && !['info', 'note'].includes(String(a.variant))) fail('Choose an info or note callout.'); attrs.variant = a.variant || 'info'; attrs.title = textAttr(a, 'title', 120); if (!content.length) fail('A callout needs a paragraph.'); }
    if (type === 'image') {
      if (!UUID_PATTERN.test(String(a.mediaId))) fail('Images must come from the media library.');
      attrs.mediaId = a.mediaId; if (a.mediaVersion != null) attrs.mediaVersion = integer(a.mediaVersion, 1, Number.MAX_SAFE_INTEGER, 1);
      if (a.displaySize != null && !['column', 'wide', 'full'].includes(String(a.displaySize))) fail('Choose column, wide or full image width.');
      if (a.kind != null && !['body', 'infographic', 'gallery'].includes(String(a.kind))) fail('Invalid image field.');
      if (a.download != null && typeof a.download !== 'boolean') fail('Invalid download option.');
      attrs.kind = parent === 'gallery' ? 'gallery' : a.kind === 'infographic' ? 'infographic' : 'body';
      attrs.displaySize = attrs.kind === 'infographic' ? 'full' : a.displaySize || 'column';
      attrs.download = attrs.kind === 'infographic' && a.download === true;
      for (const [key, max] of [['alt', 300], ['caption', 500], ['credit', 200]] as const) attrs[key] = textAttr(a, key, max);
      attrs.src = '/api/v1/me/media/' + a.mediaId + '/file' + (attrs.mediaVersion ? '?version=' + attrs.mediaVersion : '');
    }
    if (type === 'gallery') { if (content.length < 2 || content.length > 8) fail('A gallery needs 2–8 images.'); attrs.caption = textAttr(a, 'caption', 500); }
    if (type === 'embed') { const embed = parseEditorialEmbed(a.url); if (!embed) fail('Use a YouTube video or X post URL.'); attrs.provider = embed!.provider; attrs.url = embed!.url; attrs.title = textAttr(a, 'title', 200); }
    if (['tableCell', 'tableHeader'].includes(type)) { attrs.colspan = integer(a.colspan, 1, 20, 1); attrs.rowspan = integer(a.rowspan, 1, 100, 1); if (!content.length) fail('A table cell needs a paragraph.'); }
    if (['table', 'tableRow', 'listItem', 'bulletList', 'orderedList', 'blockquote'].includes(type) && !content.length) fail('This element cannot be empty.');
    if (type === 'table') {
      if (content.length > 100) fail('Tables may contain at most 100 rows.');
      const occupied: boolean[][] = Array.from({ length: content.length }, () => []);
      for (const [r, row] of out.content!.entries()) { let col = 0; for (const cell of row.content!) { while (occupied[r][col]) col++; const width = Number(cell.attrs?.colspan), height = Number(cell.attrs?.rowspan); if (col + width > 20 || r + height > occupied.length) fail('Invalid table spans or column count.'); for (let y = r; y < r + height; y++) for (let x = col; x < col + width; x++) { if (occupied[y][x]) fail('Overlapping table cells.'); occupied[y][x] = true; } col += width; } }
      const width = occupied[0].length; if (occupied.some(row => row.length !== width || Array.from({ length: width }, (_, i) => row[i]).some(v => !v))) fail('Each table row must have the same number of columns.');
    }
    if (Object.keys(attrs).length) out.attrs = attrs;
    if (n.marks != null) {
      if (!INLINE.includes(type) || (n.marks as unknown[]).length > 8) fail('Invalid formatting.');
      const seen = new Set<string>(); out.marks = (n.marks as unknown[]).map(value => { const m = record(value), mark = String(m.type); if (!MARKS.has(mark) || seen.has(mark)) fail('Unsupported or duplicate formatting.'); seen.add(mark); if (mark !== 'link') return { type: mark }; const a = m.attrs == null ? {} : record(m.attrs), href = safeEditorialLink(a.href); if (!href) fail('Use an http, https, email, site path or section link.'); if (a.target != null && !['_blank', '_self', ''].includes(String(a.target))) fail('Invalid link target.'); return { type: mark, attrs: { href, target: a.target === '_blank' ? '_blank' : null } }; });
    }
    return out;
  };
  return walk(doc, 0);
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WRAP: Record<string, [string, string]> = { bold: ['<strong>', '</strong>'], italic: ['<em>', '</em>'], underline: ['<u>', '</u>'], strike: ['<s>', '</s>'], code: ['<code>', '</code>'], superscript: ['<sup>', '</sup>'], subscript: ['<sub>', '</sub>'], highlight: ['<mark>', '</mark>'] };
const alignment = (n: RichNode) => ALIGNMENTS.includes(n.attrs?.textAlign as Alignment) ? { align: n.attrs!.textAlign as Alignment } : {};
export const docText = (n: RichNode): string => n.type === 'text' ? n.text ?? '' : n.type === 'hardBreak' ? '\n' : (n.content ?? []).map(docText).join(['paragraph', 'heading', 'pullQuote'].includes(n.type) ? '' : '\n');
export const docWordCount = (doc: RichNode | null | undefined) => (doc ? docText(doc).split(/\s+/).filter(Boolean).length : 0);
export function docToBlocks(doc: RichNode, media: (id: string, version?: number) => Image | null, sources?: EditorReference[]): Block[] {
  const out: Block[] = [], references = sources ?? documentReferences(doc), cited = new Map<string, number>();
  const inline = (nodes: RichNode[] = []): { html: string; text: string } => {
    let html = '', text = '';
    for (const n of nodes) {
      if (n.type === 'hardBreak') { html += '<br>'; text += '\n'; continue; }
      if (n.type === 'footnote') { const id = String(n.attrs?.referenceId), index = references.findIndex(r => r.id === id); if (index >= 0) { const occurrence = (cited.get(id) || 0) + 1; cited.set(id, occurrence); html += `<sup><a id="citation-${id}${occurrence > 1 ? '-' + occurrence : ''}" href="#source-${id}" aria-label="Reference ${index + 1}">${index + 1}</a></sup>`; } continue; }
      if (n.type !== 'text') continue;
      let h = esc(n.text ?? ''), link: { href: string; target?: string } | null = null;
      for (const m of n.marks ?? []) { if (m.type === 'link') { const href = safeEditorialLink(m.attrs?.href); if (href) link = { href, target: m.attrs?.target === '_blank' ? '_blank' : undefined }; } else if (WRAP[m.type]) h = WRAP[m.type][0] + h + WRAP[m.type][1]; }
      if (link) h = `<a href="${esc(link.href)}"${link.target ? ' target="_blank" rel="noopener noreferrer"' : ''}>${h}</a>`;
      html += h; text += n.text ?? '';
    } return { html, text };
  };
  const image = (n: RichNode): Image | null => { const a = n.attrs || {}, found = media(String(a.mediaId), a.mediaVersion ? Number(a.mediaVersion) : undefined); return found ? { ...found, alt: String(a.alt || found.alt || ''), caption: String(a.caption || found.caption || ''), credit: String(a.credit || found.credit || ''), displaySize: (a.kind === 'infographic' ? 'full' : a.displaySize || 'column') as Image['displaySize'], ...(a.kind === 'infographic' ? { infographic: true, download: a.download === true } : {}) } : null; };
  const listItems = (list: RichNode, prefix = ''): { html: string; text: string }[] => (list.content ?? []).flatMap(li => { const paras = (li.content ?? []).filter(c => c.type === 'paragraph').map(p => inline(p.content)); return [...(paras.length ? [{ html: prefix + paras.map(p => p.html).join('<br>'), text: prefix + paras.map(p => p.text).join('\n') }] : []), ...(li.content ?? []).filter(c => ['bulletList', 'orderedList'].includes(c.type)).flatMap(l => listItems(l, prefix + '– '))]; });
  for (const n of doc.content ?? []) {
    switch (n.type) {
      case 'paragraph': { const p = inline(n.content); if (p.text.trim() || p.html.includes('citation-')) out.push({ type: 'paragraph', ...p, ...alignment(n) }); break; }
      case 'heading': { const text = docText(n).trim(); if (text) out.push({ type: 'heading', level: Number(n.attrs?.level) as 2 | 3 | 4, text,html:inline(n.content).html, ...alignment(n) }); break; }
      case 'bulletList': case 'orderedList': { const items = listItems(n).filter(i => i.text.trim()); if (items.length) out.push({ type: 'list', ordered: n.type === 'orderedList', items }); break; }
      case 'blockquote': case 'callout': { const paras = (n.content ?? []).map(p => inline(p.content)).filter(p => p.text.trim()), html = paras.map(p => p.html).join('<br><br>'), text = paras.map(p => p.text).join('\n\n'); if (paras.length) out.push(n.type === 'callout' ? { type: 'callout', html, text, title: String(n.attrs?.title || ''), variant: n.attrs?.variant === 'note' ? 'note' : 'info' } : { type: 'quote', html, text }); break; }
      case 'pullQuote': { const p = inline(n.content); if (p.text.trim()) out.push({ type: 'pullquote', ...p, attribution: String(n.attrs?.attribution || '') }); break; }
      case 'horizontalRule': out.push({ type: 'divider' }); break;
      case 'image': { const img = image(n); if (img) out.push({ type: 'image', image: img }); break; }
      case 'gallery': { const images = (n.content ?? []).map(image).filter((i): i is Image => !!i); if (images.length) out.push({ type: 'gallery', images, caption: String(n.attrs?.caption || '') }); break; }
      case 'embed': { const embed = parseEditorialEmbed(n.attrs?.url); if (embed) out.push({ type: 'embed', kind: embed.provider, url: embed.url, title: String(n.attrs?.title || '') }); break; }
      case 'table': { const rows = (n.content ?? []).map(r => (r.content ?? []).map(c => ({ text: docText(c).trim(), html:(c.content||[]).map(p=>inline(p.content).html).join('<br>'), header: c.type === 'tableHeader', ...(Number(c.attrs?.colspan) > 1 ? { colspan: Number(c.attrs?.colspan) } : {}), ...(Number(c.attrs?.rowspan) > 1 ? { rowspan: Number(c.attrs?.rowspan) } : {}) }))); if (rows.length) out.push({ type: 'table', rows }); break; }
    }
  }
  if (sources === undefined && references.length) out.push({ type: 'references', items: references.map(r => ({ ...r, cited: !!r.id && cited.has(r.id) })) });
  return out;
}
export function docMediaRefs(node: RichNode | null | undefined, gallery = false): { id: string; version?: number; kind: 'body' | 'infographic' | 'gallery' }[] { return node ? [...(node.type === 'image' && typeof node.attrs?.mediaId === 'string' ? [{ id: node.attrs.mediaId, ...(node.attrs.mediaVersion ? { version: Number(node.attrs.mediaVersion) } : {}), kind: (gallery ? 'gallery' : node.attrs.kind === 'infographic' ? 'infographic' : 'body') as 'body' | 'infographic' | 'gallery' }] : []), ...(node.content || []).flatMap(c => docMediaRefs(c, node.type === 'gallery'))] : []; }
export const docMediaIds = (doc: RichNode | null | undefined): string[] => docMediaRefs(doc).map(r => r.id);
