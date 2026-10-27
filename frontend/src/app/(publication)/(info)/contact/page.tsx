import {infoPageMetadata} from "@/components/info/InfoPage";
import {ContactPage} from "@/components/enquiries/EnquiryPages";
import {api} from "@/lib/api";
export const generateMetadata=()=>infoPageMetadata("contact");
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams,options=await api.formOptions();
 return <ContactPage options={options} reason={typeof q.reason==="string"&&options.reasons.includes(q.reason)?q.reason:""}/>;
}
