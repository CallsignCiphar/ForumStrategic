import {statePage} from '@/lib/page-content';
import {PublicationFailurePage} from '@/components/PublicationFailurePage';
import {RetryPublication} from './RetryPublication';
export const metadata={title:'Publication unavailable',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{state?:string}>}){
 const state=(await searchParams).state,temporary=state==='temporary',page=await statePage(temporary?'server-error':state==='gone'?'gone':'not-found');
 return <PublicationFailurePage page={page} search={!temporary&&state!=='gone'} retry={temporary?<RetryPublication/>:undefined}/>;
}
