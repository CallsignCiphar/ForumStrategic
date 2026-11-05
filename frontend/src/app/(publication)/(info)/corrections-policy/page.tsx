import {PolicyView} from '@/components/policy/PolicyView';
import {getPolicy} from '@/lib/policies';
import {pageMetadata} from '@/lib/page-content';
import {siteUrl} from '@/lib/site';
export async function generateMetadata(){return {...await pageMetadata('corrections'),title:'Corrections policy',alternates:{canonical:siteUrl('/corrections-policy')}};}
export default function Page(){return <PolicyView policy={getPolicy('corrections')!} path="/corrections-policy"/>;}
