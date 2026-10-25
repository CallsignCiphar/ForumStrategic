import {pageMetadata} from '@/lib/page-content';
import {PolicyView} from '@/components/policy/PolicyView';
import {getPolicy} from '@/lib/policies';
import {notFound} from 'next/navigation';
export const infoPageMetadata=(slug:string)=>pageMetadata(slug);
export function InfoPage({slug}:{slug:string}){const policy=getPolicy(slug);if(!policy)notFound();return <PolicyView policy={policy}/>;}
