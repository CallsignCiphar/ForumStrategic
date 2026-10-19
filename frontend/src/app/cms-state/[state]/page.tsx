import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {sitePage} from '@/lib/page-content';
import {PageFailure} from '@/components/PageFailure';
export const metadata={title:'Staff page preview',robots:{index:false,follow:false}};
export default async function StatePreview({params}:{params:Promise<{state:string}>}){const {state}=await params;if(!['not-found','gone','server-error'].includes(state)||(await headers()).get('x-psf-cms-page')!==state)notFound();return <main id="main"><PageFailure page={await sitePage(state)} search={state==='not-found'}/></main>;}
