/** Local readiness regression: a readable archive cannot mask a failed database. */
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const database = new URL(process.env.DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(database.hostname) && database.port === "5433" && database.pathname === "/psf_platform_v1");
const ready = await fetch("http://localhost:4000/v1/health");
assert.equal(ready.status, 200);
const body = await ready.json();
assert.equal(body.ok, true);
assert.ok(body.articles >= 421 && body.full >= 421);
assert.equal(ready.headers.get("cache-control"), "no-store");
// A separate process-local pool connects to a closed local port. No running database is stopped or changed.
process.env.DATABASE_URL = "postgresql://health_fixture:unused@127.0.0.1:1/psf_platform_v1";
const { GET } = await import("../backend/src/app/v1/health/route.ts");
const { pool } = await import("../backend/src/db/client.ts");
try {
  const started = Date.now(), unavailable = await GET();
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get("cache-control"), "no-store");
  assert.deepEqual(await unavailable.json(), { ok: false, error: "Service temporarily unavailable." });
  assert.ok(Date.now() - started < 6000);
  const receipt = { passed: true, checks: 8, checkedAt: new Date().toISOString(), coverage: ["healthy API readiness", "archive count retained", "no-store on success and failure", "failed database returns 503 without credentials or driver details"], databaseMutated: false };
  await writeFile("/tmp/psf-health-results.json", JSON.stringify(receipt, null, 2) + "\n");
  console.log(JSON.stringify(receipt));
} finally { await pool.end(); }
