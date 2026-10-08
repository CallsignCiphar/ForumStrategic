import type { Block } from "@psf/contracts";

/** Plain-text rendering of any block (search, Markdown twins, LLM text). */
export function blockText(b: Block): string {
  switch (b.type) {
    case "paragraph": case "quote": return b.text;
    case "heading": return b.text;
    case "list": return b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : "-"} ${it.text}`).join("\n");
    case "image": return b.image.caption || b.image.alt || "";
    case "gallery": return b.caption || "";
    case "table": return b.rows.map((r) => r.map((c) => c.text).join(" | ")).join("\n");
    case "embed": return b.url ? `${b.title || b.kind}: ${b.url}` : "";
    case "divider": return "";
  }
}
