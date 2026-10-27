import {statePage} from '@/lib/page-content';
import {PublicationFailurePage} from '@/components/PublicationFailurePage';
export default async function NotFound(){return <PublicationFailurePage page={await statePage('not-found')} search/>;}
