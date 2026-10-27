import {api} from "@/server/route";import {body,ok} from "@/server/http";import {AdImpressions,recordAdImpressions} from "@/server/ad-measurement";
export const POST=api(async req=>ok(await recordAdImpressions(req,await body(req,AdImpressions,15000))));
