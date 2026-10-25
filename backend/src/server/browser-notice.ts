import {and,eq,gte} from "drizzle-orm";
import {db,schema} from "@/db/client";
import {randomToken,sha256,signValue} from "./crypto";

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Identity=Pick<typeof schema.users.$inferSelect,"id"|"email"|"passwordChangedAt"|"mfaEnabled"|"mfaSecret">;
const DAY=86_400_000;
const production=process.env.NODE_ENV==="production";
const domain=process.env.COOKIE_DOMAIN?.trim()||"";
export const BROWSER_COOKIE=!production?"psf_browser":domain?"__Secure-psf_browser":"__Host-psf_browser";
/** This marker only avoids repeat security notices. It never grants access or bypasses MFA. */
export function browserMarker(req:Request):string|null{
 const values=(req.headers.get("cookie")||"").split(";").map(v=>v.trim()).filter(v=>v.split("=")[0]===BROWSER_COOKIE);
 if(values.length!==1)return null;
 const value=values[0].slice(BROWSER_COOKIE.length+1);
 return /^[A-Za-z0-9_-]{43}$/.test(value)?value:null;
}
/** Call after successful password/MFA verification, while holding the user's row lock. */
export async function recogniseBrowser(tx:Tx,req:Request,user:Identity){
 const incoming=browserMarker(req),marker=incoming||randomToken();
 const key=signValue("browser-notice",JSON.stringify([user.id,user.email,user.passwordChangedAt?.toISOString()||null,user.mfaEnabled,sha256(user.mfaSecret||""),marker]));
 const [seen]=incoming?await tx.select({id:schema.sessions.id}).from(schema.sessions).where(and(eq(schema.sessions.userId,user.id),eq(schema.sessions.browserKeyHash,key),gte(schema.sessions.createdAt,new Date(Date.now()-30*DAY)))).limit(1):[];
 const cookie=[`${BROWSER_COOKIE}=${marker}`,"Path=/",production&&domain?`Domain=${domain}`:"","HttpOnly","SameSite=Lax",production?"Secure":"","Max-Age=2592000"].filter(Boolean).join("; ");
 return {hash:key,cookie,isNew:!seen};
}
