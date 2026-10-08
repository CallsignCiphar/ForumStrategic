import type { Block, Image } from "@psf/contracts";

/**
 * CMS rich text: Tiptap/ProseMirror JSON in, public Block[] out.
 * Only the node and mark types below are accepted; anything else is rejected on save, so
 * the website never receives editor HTML or unknown structures. See docs/CMS-PLAN.md.
 */
export type RichNode = { type: string; attrs?: Record<string, unknown>; content?: RichNode[]; marks?: { type: string; attrs?: Record<string, unknown> }[]; text?: string };

const NODES = new Set(["doc", "paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote", "horizontalRule", "image", "table", "tableRow", "tableHeader", "tableCell", "hardBreak", "text"]);
const MARKS = new Set(["bold", "italic", "underline", "strike", "code", "link", "superscript", "subscript"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_HREF = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;

export class RichTextError extends Error {}

/** Throws RichTextError if the document contains anything outside the allow-list or limits. */
export function validateDoc(doc: unknown): RichNode {
  const json = JSON.stringify(doc ?? null);
  if (json.length > 800_000) throw new RichTextError("The article is too long (over 800 KB of content).");
  let count = 0;
  const walk = (n: unknown, depth: number) => {
    if (!n || typeof n !== "object") throw new RichTextError("Invalid document.");
    const node = n as RichNode;
    if (++count > 20_000) throw new RichTextError("The article has too many elements.");
    if (depth > 12) throw new RichTextError("The article is nested too deeply.");
    if (!NODES.has(node.type)) throw new RichTextError(`Unsupported element “${node.type}”.`);
    if (node.type === "text" && typeof node.text !== "string") throw new RichTextError("Invalid text.");
    if (node.type === "heading" && ![2, 3, 4].includes(Number(node.attrs?.level))) throw new RichTextError("Headings must be level 2, 3 or 4.");
    if (node.type === "image" && !UUID.test(String(node.attrs?.mediaId ?? ""))) throw new RichTextError("Images must come from the media library.");
    for (const m of node.marks ?? []) {
      if (!MARKS.has(m.type)) throw new RichTextError(`Unsupported formatting “${m.type}”.`);
      if (m.type === "link" && !SAFE_HREF.test(String(m.attrs?.href ?? ""))) throw new RichTextError(`Links must start with https://, http://, mailto: or /.`);
    }
    for (const c of node.content ?? []) walk(c, depth + 1);
  };
  walk(doc, 0);
  if ((doc as RichNode).type !== "doc") throw new RichTextError("Invalid document.");
  return doc as RichNode;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const WRAP: Record<string, [string, string]> = { bold: ["<strong>", "</strong>"], italic: ["<em>", "</em>"], underline: ["<u>", "</u>"], strike: ["<s>", "</s>"], code: ["<code>", "</code>"], superscript: ["<sup>", "</sup>"], subscript: ["<sub>", "</sub>"] };

/** Inline content → limited HTML (the API sanitises it again before sending). */
function inline(nodes: RichNode[] = []): { html: string; text: string } {
  let html = "", text = "";
  for (const n of nodes) {
    if (n.type === "hardBreak") { html += "<br>"; text += "\n"; continue; }
    if (n.type !== "text") continue;
    let h = esc(n.text ?? "");
    let href: string | null = null;
    for (const m of n.marks ?? []) {
      if (m.type === "link") href = String(m.attrs?.href ?? "");
      else if (WRAP[m.type]) h = WRAP[m.type][0] + h + WRAP[m.type][1];
    }
    if (href && SAFE_HREF.test(href)) h = `<a href="${esc(href)}">${h}</a>`;
    html += h;
    text += n.text ?? "";
  }
  return { html, text };
}

const plain = (n: RichNode): string => (n.type === "text" ? n.text ?? "" : n.type === "hardBreak" ? "\n" : (n.content ?? []).map(plain).join(n.type === "paragraph" ? "\n" : ""));

/** Convert a validated document into public blocks. `media` resolves library images to public URLs. */
export function docToBlocks(doc: RichNode, media: (id: string) => Image | null): Block[] {
  const out: Block[] = [];
  const listItems = (list: RichNode, prefix = ""): { html: string; text: string }[] =>
    (list.content ?? []).flatMap((li) => {
      const paras = (li.content ?? []).filter((c) => c.type === "paragraph").map((p) => inline(p.content));
      const own = paras.length ? [{ html: prefix + paras.map((p) => p.html).join("<br>"), text: prefix + paras.map((p) => p.text).join("\n") }] : [];
      const nested = (li.content ?? []).filter((c) => c.type === "bulletList" || c.type === "orderedList").flatMap((l) => listItems(l, prefix + "– "));
      return [...own, ...nested];
    });
  for (const n of doc.content ?? []) {
    switch (n.type) {
      case "paragraph": {
        const p = inline(n.content);
        if (p.text.trim()) out.push({ type: "paragraph", html: p.html, text: p.text });
        break;
      }
      case "heading": {
        const t = plain(n).trim();
        if (t) out.push({ type: "heading", level: Number(n.attrs?.level) as 2 | 3 | 4, text: t });
        break;
      }
      case "bulletList": case "orderedList": {
        const items = listItems(n).filter((i) => i.text.trim());
        if (items.length) out.push({ type: "list", ordered: n.type === "orderedList", items });
        break;
      }
      case "blockquote": {
        const paras = (n.content ?? []).filter((c) => c.type === "paragraph").map((p) => inline(p.content)).filter((p) => p.text.trim());
        if (paras.length) out.push({ type: "quote", html: paras.map((p) => p.html).join("<br><br>"), text: paras.map((p) => p.text).join("\n\n") });
        break;
      }
      case "horizontalRule":
        out.push({ type: "divider" });
        break;
      case "image": {
        const img = media(String(n.attrs?.mediaId));
        if (img) out.push({ type: "image", image: { ...img, alt: String(n.attrs?.alt || img.alt || ""), caption: String(n.attrs?.caption || img.caption || "") } });
        break;
      }
      case "table": {
        const rows = (n.content ?? []).map((r) => (r.content ?? []).map((c) => ({
          text: plain(c).trim(), header: c.type === "tableHeader",
          ...(Number(c.attrs?.colspan) > 1 ? { colspan: Number(c.attrs?.colspan) } : {}),
          ...(Number(c.attrs?.rowspan) > 1 ? { rowspan: Number(c.attrs?.rowspan) } : {}),
        })));
        if (rows.length) out.push({ type: "table", rows });
        break;
      }
    }
  }
  return out;
}

/** Every media id referenced by a document (images). */
export function docMediaIds(doc: RichNode | null | undefined): string[] {
  const ids: string[] = [];
  const walk = (n: RichNode) => { if (n.type === "image" && n.attrs?.mediaId) ids.push(String(n.attrs.mediaId)); (n.content ?? []).forEach(walk); };
  if (doc) walk(doc);
  return ids;
}

export const docWordCount = (doc: RichNode | null | undefined) => (doc ? plain(doc).split(/\s+/).filter(Boolean).length : 0);
