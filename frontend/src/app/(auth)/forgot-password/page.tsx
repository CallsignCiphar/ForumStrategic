import { AuthFrame } from "@/components/auth/AuthFrame";
import { PasswordRecoveryForm } from "@/components/auth/PasswordRecoveryForm";
export const metadata={title:"Forgot password",robots:{index:false,follow:false}};
export default function Forgot(){return <AuthFrame kind="recovery"><PasswordRecoveryForm/></AuthFrame>;}
