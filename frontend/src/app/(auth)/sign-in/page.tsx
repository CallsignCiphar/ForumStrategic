import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignInForm } from "@/components/auth/SignInForm";
export const metadata={title:"Sign in",robots:{index:false,follow:false}};
export default async function SignIn({searchParams}:{searchParams:Promise<{next?:string}>}){const q=await searchParams;return <AuthFrame><SignInForm next={q.next||null}/></AuthFrame>;}
