import type {FieldValue,LinkValue,PageSnapshot} from '@psf/site-content';
/** Typed access to the API-validated fixed template fields. */
export function pageValues(page:PageSnapshot){const f=page.content.fields;return{text:(key:string)=>f[key] as string,flag:(key:string)=>f[key]===true,link:(key:string)=>f[key] as LinkValue,rows:<T extends Record<string,FieldValue>>(key:string)=>f[key] as T[]};}
export type CopySection={title:string;body:string};
