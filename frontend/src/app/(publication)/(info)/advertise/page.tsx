import {infoPageMetadata} from "@/components/info/InfoPage";
import {AdvertisePage} from "@/components/enquiries/EnquiryPages";
import {api} from "@/lib/api";
export const generateMetadata=()=>infoPageMetadata("advertise");
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams,options=await api.formOptions();
 return <AdvertisePage options={options}/>;
}
