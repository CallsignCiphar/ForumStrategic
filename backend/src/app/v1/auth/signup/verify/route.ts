import {securityContext} from "@/server/security-context";
import { z } from "zod";
import { api } from "@/server/route";
import { body,clientIp,ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { verifySignup } from "@/server/signup";
import { createSession } from "@/server/session";
import { audit } from "@/server/audit";
export const POST=api(async req=>{
  await limit("signup:verify:ip:"+clientIp(req),30,900);
  const {challenge,code}=await body(req,z.object({challenge:z.string().min(40).max(100),code:z.string().regex(/^\d{6}$/,"Enter the 6-digit code.")}));
  const user=await verifySignup(challenge,code,await securityContext(req),req);const session=await createSession(req,user.id,["reader"],true);
  await audit(req,user,"auth.email_verified",{type:"user",id:user.id});
  return ok({user,next:"/join/"+user.track+"?step=about"},{status:201,headers:{"Set-Cookie":session.cookie}});
});
