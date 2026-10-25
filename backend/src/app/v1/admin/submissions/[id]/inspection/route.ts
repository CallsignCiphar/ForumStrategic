import {z} from 'zod';
import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {editorialInspection} from '@/server/editorial-inspection';
export const GET=api<{id:string}>(async(req,{params})=>ok(await editorialInspection(await requireUser(req),z.uuid().parse(params.id))));
