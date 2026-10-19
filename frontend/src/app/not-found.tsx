import {statePage} from '@/lib/page-content';
import {PageFailure} from '@/components/PageFailure';
export default async function NotFound(){return <PageFailure page={await statePage('not-found')} search/>;}
