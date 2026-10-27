import {contentFamily} from './submission-access';

type PublicationClass = {source?:string;format:string;publication?:{kind?:string}|null;live?:{format?:string;publication?:{kind?:string}|null}|null};
/** Recovered WordPress format labels never move an original article into a new product family. */
export function postFamily(post:PublicationClass,submissionType?:string){
 if(post.source==='archive')return 'articles';
 const kind=post.publication?.kind||post.live?.publication?.kind;
 return kind==='research'?'research':kind==='report'?'reports':kind==='article'?'articles':contentFamily(submissionType||post.format);
}
