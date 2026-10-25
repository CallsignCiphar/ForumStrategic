import {z} from 'zod';import {ok} from '@/server/http';import {api} from '@/server/route';import {requireUser} from '@/server/session';import {readPublicationRevision} from '@/server/publication-editing';
export const GET=api<{id:string;rid:string}>(async(req,{params})=>ok(await readPublicationRevision(await requireUser(req),z.uuid().parse(params.id),z.uuid().parse(params.rid))));
