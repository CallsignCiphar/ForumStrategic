import {statePage} from '@/lib/page-content';
import {PageFailure} from '@/components/PageFailure';
/** The enclosing publication layout already supplies the single header, main and footer. */
export default async function NotFound(){return <PageFailure page={await statePage('not-found')} search showBrand={false}/>;}
