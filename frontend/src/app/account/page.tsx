import { redirect } from "next/navigation";
import { PORTAL_URL } from "@/lib/demo";

/** Accounts live in the PSF workspace; the website links straight there. */
export default function AccountPage() {
  redirect(`${PORTAL_URL}/dashboard`);
}
