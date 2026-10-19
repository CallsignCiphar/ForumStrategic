import {InfoPage,infoPageMetadata} from "@/components/info/InfoPage";
export const generateMetadata=()=>infoPageMetadata("terms");
export default function Page(){return <InfoPage slug="terms"/>;}
