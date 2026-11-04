import {templateFields} from './email-templates';
import {db,schema} from "@/db/client";
import {clientIp} from "./http";
import {countryForIp} from "./geoip";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export type SecurityEvent="new_device"|"mfa_enabled"|"recovery_codes_changed"|"mfa_replaced";
/** Only fixed, human-readable labels enter mail; raw user-agent strings are never interpolated. */
export function browserDescription(raw:string|null){
 const ua=(raw||"").slice(0,300);
 const browser=/Edg(?:e|A|iOS)?\//i.test(ua)?"Edge":/OPR\//i.test(ua)?"Opera":/(Firefox|FxiOS)\//i.test(ua)?"Firefox":/(Chrome|CriOS)\//i.test(ua)?"Chrome":/Version\/.*Safari\//i.test(ua)?"Safari":"Unrecognised browser";
 const os=/iPhone|iPad|iPod/i.test(ua)?"iOS":/Android/i.test(ua)?"Android":/Windows/i.test(ua)?"Windows":/Macintosh|Mac OS X/i.test(ua)?"macOS":/Linux/i.test(ua)?"Linux":null;
 return browser+(os?` on ${os}`:"");
}
const events={
 mfa_replaced:{subject:"Your PSF authenticator was replaced",message:"A replacement authenticator was confirmed for your PSF account. Your previous authenticator and recovery codes no longer work. Other signed-in sessions and trusted-device credentials have been revoked. Save your new recovery codes; they are not included in this email."},
 new_device:{subject:"New browser sign-in to your PSF account",message:"Your PSF account was signed in from a browser we have not recognised for this account in the past 30 days. Clearing cookies or changing your account security can also cause this notice."},
 mfa_enabled:{subject:"Two-factor authentication was turned on",message:"Two-factor authentication was enabled for your PSF account. Other signed-in sessions have been ended. Keep the recovery codes from setup in a safe place; they are not included in this email."},
 recovery_codes_changed:{subject:"Your PSF recovery codes were replaced",message:"New two-factor recovery codes were generated for your PSF account. All previous recovery codes are now invalid. The new codes are not included in this email."},
} satisfies Record<SecurityEvent,{subject:string;message:string}>;
/** Email only and mandatory; queue in the same transaction as the protected action. */
export async function queueSecurityNotice(tx:Tx,req:Request,user:{email:string},event:SecurityEvent){
 const notice=events[event],at=new Date(),country=await countryForIp(clientIp(req));
 const location=country?new Intl.DisplayNames(["en"],{type:"region"}).of(country)||country:"Not available";
 const when=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Karachi"}).format(at)+" PKT";
 const site=new URL(process.env.SITE_URL||"https://www.forumstrategic.com").origin;
 const [mail]=await tx.insert(schema.emailOutbox).values({...templateFields({key:"security_notice",variables:{event:notice.subject,dateTime:when,device:browserDescription(req.headers.get("user-agent")),location,actionUrl:site+"/portal/account"}}),to:user.email,kind:event,subject:notice.subject,body:`${notice.message}\n\nTime: ${when}\nBrowser: ${browserDescription(req.headers.get("user-agent"))}\nApproximate country: ${location}\n\nIf this was you, no action is needed. If you do not recognise it, reset your password and review your signed-in sessions. Contact PSF through the website if you need help.\n\nReview account: ${site}/portal/account\nReset password: ${site}/forgot-password\n\nThis is a mandatory security notice. Optional email preferences do not turn these notices off.`}).returning({id:schema.emailOutbox.id});
 return mail.id;
}
