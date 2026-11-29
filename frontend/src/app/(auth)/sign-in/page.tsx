import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignInForm } from "@/components/auth/SignInForm";
export const metadata={title:"Sign in",robots:{index:false,follow:false}};
export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; ready?: string; deactivated?: string }> }) {
  const { next, ready, deactivated } = await searchParams;
  return <AuthFrame panel={false} wide={false}><SignInForm next={next || null} accountReady={ready==='1'} accountDeactivated={deactivated==='1'} /></AuthFrame>;
}
