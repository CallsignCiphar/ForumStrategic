import { redirect } from "next/navigation";
export default function SignupPage() { redirect((process.env.NEXT_PUBLIC_SITE_URL || "http://www.localhost:3001").replace(/\/$/, "") + "/join"); }
