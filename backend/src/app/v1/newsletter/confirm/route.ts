import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { signedEmail, statusPage } from "@/lib/newsletter";

/** Double opt-in: the link in the confirmation email lands here, then on the website's status page. */
export async function GET(req: Request) {
  const email = signedEmail(req, "newsletter-confirm");
  if (!email) return statusPage("invalid");
  await db.update(schema.newsletterSubscribers).set({ status: "confirmed", confirmedAt: new Date() }).where(eq(schema.newsletterSubscribers.email, email));
  return statusPage("confirmed");
}
