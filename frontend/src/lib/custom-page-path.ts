import {PUBLIC_PAGE_PATHS,PRIVATE_ROUTE} from '../../../shared/public-paths';
const builtins=new Set([...PUBLIC_PAGE_PATHS,'/gallery','/search','/opengraph-image']);
/** Match the single-segment custom-CMS route without shadowing registered routes, assets or private paths. */
export function customPageCandidate(path:string):string|null{
 if(!/^\/[^/.]+$/.test(path)||builtins.has(path)||PRIVATE_ROUTE.test(path))return null;
 return path.slice(1);
}
