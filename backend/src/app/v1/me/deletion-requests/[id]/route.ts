import {z} from 'zod';import {api} from '@/server/route';import {requireUser} from '@/server/session';import {body,ok} from '@/server/http';import {WithdrawDeletion,withdrawDeletion} from '@/server/account-requests';
export const POST=api<{id:string}>(async(req,{params})=>ok(await withdrawDeletion(req,await requireUser(req),z.uuid().parse(params.id),await body(req,WithdrawDeletion))));
