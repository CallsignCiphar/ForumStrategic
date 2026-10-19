import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { signedEmail, statusPage } from "@/lib/newsletter";

/** Double opt-in: the link in the confirmation email lands here, then on the website's status page. */
export async function GET(req: Request) {
  const email = signedEmail(req, "newsletter-confirm");
  if (!email) return statusPage("invalid");
  // A replayed old confirmation must never reverse a later unsubscribe.
  const changed=await db.update(schema.newsletterSubscribers).set({ status: "confirmed", confirmedAt: new Date() }).where(and(eq(schema.newsletterSubscribers.email,email),eq(schema.newsletterSubscribers.status,"pending"))).returning({status:schema.newsletterSubscribers.status});
  if(changed.length)return statusPage("confirmed");
  const [existing]=await db.select({status:schema.newsletterSubscribers.status}).from(schema.newsletterSubscribers).where(eq(schema.newsletterSubscribers.email,email)).limit(1);
  return statusPage(existing?.status==="confirmed"?"confirmed":existing?.status==="unsubscribed"?"unsubscribed":"invalid");
}
