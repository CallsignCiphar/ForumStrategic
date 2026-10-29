import { AuthFrame } from "@/components/auth/AuthFrame";
import { InvitationForm } from "@/components/auth/InvitationForm";
export const metadata={title:"Set up your account",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function SetPassword({searchParams}:{searchParams:Promise<{token?:string}>}){const q=await searchParams;return <AuthFrame kind="invitation"><InvitationForm key={q.token||''} token={q.token||""}/></AuthFrame>;}
