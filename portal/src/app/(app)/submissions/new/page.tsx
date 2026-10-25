import {redirect} from "next/navigation";
import {SITE_URL} from "@/lib/api";
export default async function NewSubmission({searchParams}:{searchParams:Promise<{type?:string}>}){
 const {type}=await searchParams;
 const family=type==="osint"||type==="report"?"reports":["article","opinion"].includes(type||"")?"articles":"research";
 redirect(SITE_URL+"/portal/"+family+"/new");
}
