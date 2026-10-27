import {InfoPage,infoPageMetadata} from "@/components/info/InfoPage";
export const generateMetadata=()=>infoPageMetadata("disclaimer");
export default function Page(){return <InfoPage slug="disclaimer"/>;}
