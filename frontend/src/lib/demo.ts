import type { ArticleSummary } from "@psf/contracts";
import { allSummaries } from "./llms";

export const STUDIO_URL = (process.env.NEXT_PUBLIC_STUDIO_URL || "http://localhost:3002").replace(/\/+$/, "");

/** Map of archive articles by slug, for resolving mock data references. */
export async function articleMap(): Promise<Map<string, ArticleSummary>> {
  const items = await allSummaries().catch(() => []);
  return new Map(items.map((a) => [a.slug, a]));
}
