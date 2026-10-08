import { redirect } from "next/navigation";
import { STUDIO_URL } from "@/lib/demo";

/** Accounts live in the PSF workspace; the website links straight there. */
export default function AccountPage() {
  redirect(`${STUDIO_URL}/dashboard`);
}
