import {AboutPage} from '@/components/info/InstitutionalPages';
import {pageMetadata} from '@/lib/page-content';
import {JsonLd} from '@/components/JsonLd';
import {breadcrumbSchema,graph} from '@/lib/schema';
export const dynamic='force-dynamic';
export const generateMetadata=()=>pageMetadata('about');
export default function Page(){return <><AboutPage/><JsonLd data={graph({'@type':'AboutPage',name:'About Pakistan Strategic Forum'},breadcrumbSchema([{name:'Home',href:'/'},{name:'About',href:'/about'}]))}/></>;}
