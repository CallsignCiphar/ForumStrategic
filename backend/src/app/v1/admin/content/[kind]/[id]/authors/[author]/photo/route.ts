import {api} from '@/server/route';
import {contentAuthorPhoto} from '@/server/content-author-photo';
export const GET=api<{kind:string;id:string;author:string}>((req,{params})=>contentAuthorPhoto(req,params));
