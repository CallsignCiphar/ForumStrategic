import { z } from "zod";
import { api } from "@/server/route";
import { body,clientIp,ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { resendSignup } from "@/server/signup";
export const POST=api(async req=>{await limit("signup:resend:ip:"+clientIp(req),20,3600);const {challenge}=await body(req,z.object({challenge:z.string().min(40).max(100)}));return ok(await resendSignup(challenge,req));});
