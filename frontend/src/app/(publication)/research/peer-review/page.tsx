import {GuidancePage} from '@/components/info/GuidancePage';
import {pageMetadata} from '@/lib/page-content';
export const generateMetadata=()=>pageMetadata('peer-review');
export default function Page(){return <GuidancePage pageKey="peer-review" research />;}
