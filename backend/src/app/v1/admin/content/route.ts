import {freshAdmin} from "@/server/admin-overview";
import { managedContent } from "@/server/content-management";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const GET = api(async req => {const u=await requireUser(req);const result=await managedContent(u,new URL(req.url).searchParams);await freshAdmin(req,u);return ok(result);});
