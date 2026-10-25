/** Unicode-aware, bounded search terms. Search never reads working drafts. */
export function tokenize(query: string): string[] {
  return [...new Set(normalize(query).split(/[^\p{L}\p{N}]+/u).filter(term => term.length > 1))].slice(0, 24);
}
export function normalize(value: string): string {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}
