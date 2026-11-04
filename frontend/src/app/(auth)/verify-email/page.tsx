import {AuthFrame} from '@/components/auth/AuthFrame';
import {VerifyEmailPanel} from '@/components/auth/VerifyEmailPanel';
export const metadata={title:'Verify your email',robots:{index:false,follow:false}};
export default function Page(){return <AuthFrame kind="status"><VerifyEmailPanel/></AuthFrame>;}
