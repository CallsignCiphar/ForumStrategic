import {infoPageMetadata} from "@/components/info/InfoPage";
import {CorrectionsPage} from "@/components/enquiries/EnquiryPages";
import {api} from "@/lib/api";
export const generateMetadata=()=>infoPageMetadata("corrections");
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams,options=await api.formOptions();
 return <CorrectionsPage options={options} itemUrl={typeof q.item==="string"?q.item.slice(0,2000):""}/>;
}
