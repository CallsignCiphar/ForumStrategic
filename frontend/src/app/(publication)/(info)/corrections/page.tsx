import {infoPageMetadata} from "@/components/info/InfoPage";
import {CorrectionsPage} from "@/components/enquiries/EnquiryPages";
import {api} from "@/lib/api";
export const generateMetadata=()=>infoPageMetadata("corrections");
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams,options=await api.formOptions();
 const page=typeof q.page==="string"&&/^\d{1,6}$/.test(q.page)?Math.max(1,Math.min(100000,Number(q.page))):1;
 const log=await api.corrections(page);
 return <CorrectionsPage options={options} log={log} itemUrl={typeof q.item==="string"?q.item.slice(0,2000):""}/>;
}
