import { AuthFrame } from "@/components/auth/AuthFrame";
import { PasswordRecoveryForm } from "@/components/auth/PasswordRecoveryForm";
export const metadata={title:"Reset password",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function Reset({searchParams}:{searchParams:Promise<{token?:string}>}){const q=await searchParams;return <AuthFrame kind="recovery"><PasswordRecoveryForm key={q.token||''} token={q.token||""}/></AuthFrame>;}
