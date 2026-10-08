/** Deliver queued email now (also runs automatically every minute inside the API). */
import { pool } from "@/db/client";
import { flushOutbox, mailConfigured } from "@/server/mail";

if (!mailConfigured()) { console.error("✗ No mail provider configured (RESEND_API_KEY or SMTP_URL)."); process.exit(1); }
const r = await flushOutbox(200);
console.log(`✓ sent ${r.sent}, failed ${r.failed}`);
await pool.end();
