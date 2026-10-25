import {api} from "@/server/route";
import {ok} from "@/server/http";
import {receiveEnquiry} from "@/server/inbox";
export const POST=api(async req=>ok(await receiveEnquiry(req),{status:202}));
