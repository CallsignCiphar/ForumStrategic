import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignInForm } from "@/components/auth/SignInForm";
export const metadata={title:"Sign in",robots:{index:false,follow:false}};
export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthFrame panel={false} wide={false}><SignInForm next={next || null} /></AuthFrame>;
}
