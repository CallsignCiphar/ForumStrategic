import {GuidancePage} from '@/components/info/GuidancePage';
import {pageMetadata} from '@/lib/page-content';
export const generateMetadata=()=>pageMetadata('submit-paper');
export default function Page(){return <GuidancePage pageKey="submit-paper" research actionsAtTop/>;}
