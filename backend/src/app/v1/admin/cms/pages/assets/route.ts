import {api} from '@/server/route';import {ok} from '@/server/http';import {uploadPageAsset} from '@/server/page-assets';export const POST=api(async req=>ok(await uploadPageAsset(req),{status:201}));
