import { notFound } from "next/navigation";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignupForm } from "@/components/auth/SignupForm";
import { api } from "@/lib/api";
export const metadata={title:"Apply to contribute",robots:{index:false,follow:false}};
export default async function Signup({params}:{params:Promise<{track:string}>}){const {track}=await params;if(track!=="article"&&track!=="research")notFound();return <AuthFrame panel={false}><SignupForm key={track} track={track} topics={await api.topics()}/></AuthFrame>;}
