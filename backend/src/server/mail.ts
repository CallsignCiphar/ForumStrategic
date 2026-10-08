import { db, schema } from "@/db/client";

/**
 * Email is queued in the outbox. No provider is connected yet (needs the owner):
 * in development the message is printed to the server log so links can be used.
 */
export async function queueEmail(to: string, kind: string, subject: string, body: string) {
  await db.insert(schema.emailOutbox).values({ to, kind, subject, body });
  if (process.env.NODE_ENV !== "production") console.info(`\n[email:${kind}] to=${to}\n${subject}\n${body}\n`);
}
