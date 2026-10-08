/**
 * Register the article archive after new files are placed in ARTICLES_DIR.
 *   tsx src/db/import-archive.ts            validate, create a database row for every new article, refresh the website
 *   tsx src/db/import-archive.ts --dry-run  validate and report only (no database needed)
 * Safe to run repeatedly: existing rows (and any moderation/edits on them) are left untouched.
 */
import { ARTICLES_DIR, archiveArticles } from "@/lib/content";

const dry = process.argv.includes("--dry-run");
const items = archiveArticles();
const full = items.filter((a) => a.status === "full");
const count = (f: (a: (typeof items)[number]) => string) =>
  Object.entries(items.reduce<Record<string, number>>((m, a) => ((m[f(a)] = (m[f(a)] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);

console.log(`Archive: ${ARTICLES_DIR}`);
console.log(`  ${items.length} articles (${full.length} full text, ${items.length - full.length} listing only)`);
console.log(`  ${items.filter((a) => !a.image).length} without a featured image, ${items.filter((a) => a.author.name === "PSF Desk").length} attributed to PSF Desk`);
console.log(`  dates ${items.at(-1)?.publishedAt.slice(0, 10)} → ${items[0]?.publishedAt.slice(0, 10)}`);
console.log("  by topic:", count((a) => a.topic.slug + (a.topic.subtopic ? "/" + a.topic.subtopic.slug : "")).map(([k, v]) => `${k} ${v}`).join(", "));
if (!items.length) { console.error("✗ No articles found. Check ARTICLES_DIR and that posts/<folder>/article.json exists."); process.exit(1); }

if (dry) { console.log("Dry run — database not touched."); process.exit(0); }

const { syncArchive } = await import("@/server/archive-sync");
const { revalidateSite } = await import("@/server/revalidate");
const { pool } = await import("@/db/client");
const added = await syncArchive();
console.log(`✓ ${added} new article rows created (${items.length - added} already registered).`);
await revalidateSite(["articles", "home", "topics"]);
console.log("✓ Website cache refresh requested.");
await pool.end();
