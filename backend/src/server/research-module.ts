import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { readConfig, type ConfigReader } from "./platform-config";
import { notFound } from "./http";
import type { AuthUser } from "./session";

export const RESEARCH_TYPES = ["Research paper", "Policy brief", "Emerging Scholars"] as const;
export const isResearchType = (type: string) => (RESEARCH_TYPES as readonly string[]).includes(type);
/** Missing configuration is deliberately OFF. No browser cookie or query parameter grants access. */
export const researchEnabled = async (reader: ConfigReader = db) => (await readConfig("modules", reader)).value.research.enabled;
export const researchEnabledSql = () => sql<boolean>`coalesce((select value->'research'->>'enabled' from platform_settings where key='modules'),'false')='true'`;
export async function requireResearchEnabled(reader: ConfigReader = db) {
  if (!await researchEnabled(reader)) throw notFound();
}
export function researchAdministration(actor: AuthUser) {
  return !actor.permissions.has("research.review") &&
    (actor.permissions.has("research.view_all") || actor.permissions.has("pipeline.view"));
}
export async function requireResearchWorkspace(actor: AuthUser, reader: ConfigReader = db) {
  if (!researchAdministration(actor)) await requireResearchEnabled(reader);
}

/** This supplements, never replaces, the endpoint's authentication/record-level permission checks. */
export async function researchOperationalGate(req: Request) {
  const url = new URL(req.url), path = url.pathname;
  if (/^\/v1\/(?:research|reviews)(?:\/|$)/.test(path) || path === "/v1/staff/reviewers" || /^\/v1\/me\/applications\/research(?:\/|$)/.test(path)) {
    await requireResearchEnabled(); return;
  }
  if (!/^\/v1\/submissions(?:\/|$)/.test(path)) return;
  if (await researchEnabled()) return;
  if (path === "/v1/submissions") {
    if (url.searchParams.get("family") !== "research" && !isResearchType(url.searchParams.get("type") || "")) return;
  } else {
    const match = path.match(/^\/v1\/submissions\/([0-9a-f-]{36})(?:\/|$)/i);
    if (!match) return;
    const [submission] = await db.select({ type: schema.submissions.type }).from(schema.submissions).where(eq(schema.submissions.id, match[1]));
    if (!submission || !isResearchType(submission.type)) return;
  }
  const { getUser } = await import("./session");
  const actor = await getUser(req);
  if (!actor || !researchAdministration(actor)) throw notFound();
}
