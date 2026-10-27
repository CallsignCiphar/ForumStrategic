import {richTextToBlocks} from '@psf/site-content';
import {PolicyBlockView} from './policy/PolicyView';
export function PageCopy({text}:{text:string}){return <>{richTextToBlocks(text).map((b,i)=><PolicyBlockView key={i} b={b}/>)}</>;}
