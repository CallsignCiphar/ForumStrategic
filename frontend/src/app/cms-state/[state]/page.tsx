import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {sitePage} from '@/lib/page-content';
import {PublicationFailurePage} from '@/components/PublicationFailurePage';
import {RetryPublication} from '@/app/content-unavailable/RetryPublication';
export const metadata={title:'Staff page preview',robots:{index:false,follow:false}};
export default async function StatePreview({params}:{params:Promise<{state:string}>}){const {state}=await params;if(!['not-found','gone','server-error'].includes(state)||(await headers()).get('x-psf-cms-page')!==state)notFound();return <PublicationFailurePage page={await sitePage(state)} search={state==='not-found'} retry={state==='server-error'?<RetryPublication/>:undefined}/>;}
