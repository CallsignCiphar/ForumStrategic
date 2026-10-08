/**
 * Background work for the single API process (one instance per deployment — see docs/DEPLOYMENT.md):
 *   every minute  retry outbound email
 *   daily         delete expired sessions, tokens, rate-limit rows, old email and unconfirmed sign-ups
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { flushOutbox, mailConfigured } = await import("@/server/mail");
  const { runRetention } = await import("@/server/cleanup");
  const warn = (what: string) => (e: unknown) => console.warn(`[${what}] failed:`, (e as Error).message);

  if (mailConfigured()) {
    const flush = () => flushOutbox().catch(warn("mail"));
    setInterval(flush, 60_000).unref();
    setTimeout(flush, 5_000).unref();
  }
  const retention = () => runRetention().then((r) => console.info("[retention]", JSON.stringify(r))).catch(warn("retention"));
  setInterval(retention, 24 * 3_600_000).unref();
  setTimeout(retention, 60_000).unref();
}
