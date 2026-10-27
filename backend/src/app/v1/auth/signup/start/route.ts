import { api } from "@/server/route";
import { body,clientIp,ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { SignupInput,startSignup } from "@/server/signup";
export const POST=api(async req=>{const ip=clientIp(req);await limit("signup:start:ip:"+ip,20,3600);return ok(await startSignup(await body(req,SignupInput),req),{status:202});});
