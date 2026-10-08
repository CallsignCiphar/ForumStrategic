import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { signedEmail, statusPage } from "@/lib/newsletter";

async function unsubscribe(email: string) {
  await db.update(schema.newsletterSubscribers).set({ status: "unsubscribed" }).where(eq(schema.newsletterSubscribers.email, email));
}

/** Link in the email footer. */
export async function GET(req: Request) {
  const email = signedEmail(req, "newsletter-unsubscribe");
  if (!email) return statusPage("invalid");
  await unsubscribe(email);
  return statusPage("unsubscribed");
}

/** One-click unsubscribe from the mail client's own button (RFC 8058). */
export async function POST(req: Request) {
  const email = signedEmail(req, "newsletter-unsubscribe");
  if (!email) return new Response("Invalid link", { status: 400 });
  await unsubscribe(email);
  return new Response("Unsubscribed", { status: 200 });
}
