import { resolveLegacyLink } from "./content";

const ALLOWED = new Set(["a", "strong", "b", "em", "i", "u", "s", "br", "sup", "sub", "code"]);

/**
 * Allow-list sanitiser for migrated paragraph HTML. Keeps inline emphasis and
 * links, drops every attribute except a safe href, and rewrites legacy
 * pakstrategic.com links to their new or archived location.
 */
export function sanitizeInline(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|noscript)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (tag, name: string, attrs: string) => {
      const n = name.toLowerCase();
      if (!ALLOWED.has(n)) return "";
      if (tag.startsWith("</")) return `</${n}>`;
      if (n !== "a") return `<${n}>`;
      const m = attrs.match(/\shref\s*=\s*"([^"]*)"/i) || attrs.match(/\shref\s*=\s*'([^']*)'/i);
      const raw = m ? m[1].replace(/&amp;/g, "&") : "";
      if (!/^(https?:|mailto:|\/)/i.test(raw)) return "<a>";
      const href = resolveLegacyLink(raw);
      if (!href) return "<a>";
      const external = /^https?:/i.test(href);
      const safe = href.replace(/"/g, "%22").replace(/&/g, "&amp;");
      return external ? `<a href="${safe}" rel="noopener nofollow">` : `<a href="${safe}">`;
    });
}

export function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}
