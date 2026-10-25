import {api} from '@/server/route';import {requireUser} from '@/server/session';import {ok} from '@/server/http';import {deletionQueue,RequestQuery} from '@/server/account-requests';
export const GET=api(async req=>ok(await deletionQueue(await requireUser(req,'users.edit'),RequestQuery.parse(Object.fromEntries(new URL(req.url).searchParams)))));
