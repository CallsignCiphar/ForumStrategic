import {z} from 'zod';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {DuplicateSubmission,duplicateSubmission} from '@/server/submission-duplication';
export const POST=api<{id:string}>(async(req,{params})=>ok(await duplicateSubmission(req,z.uuid().parse(params.id),await body(req,DuplicateSubmission))));
