import { signValue } from "@/server/crypto";
import { apiUrl } from "./site";

const SITE = () => (process.env.SITE_URL || "http://localhost:3001").replace(/\/+$/, "");

/** Read and verify ?e=&t= from an emailed newsletter link. */
export function signedEmail(req: Request, purpose: string) {
  const u = new URL(req.url);
  const email = (u.searchParams.get("e") ?? "").trim().toLowerCase();
  const t = u.searchParams.get("t") ?? "";
  return email && t === signValue(purpose, email) ? email : null;
}

export const statusPage = (status: string) => Response.redirect(`${SITE()}/newsletter?status=${status}`, 303);

/** Headers for every newsletter issue: one-click unsubscribe (RFC 8058), required by Gmail and Yahoo for bulk mail. */
export function unsubscribeHeaders(email: string) {
  const link = apiUrl(`/v1/newsletter/unsubscribe?e=${encodeURIComponent(email)}&t=${signValue("newsletter-unsubscribe", email)}`);
  return { "List-Unsubscribe": `<${link}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}
