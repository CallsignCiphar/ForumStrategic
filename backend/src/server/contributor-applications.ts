import { z } from "zod";
const url=z.string().trim().url().max(1000).refine(v=>/^https?:\/\//.test(v),"Use a complete http or https URL.");
const optionalUrl=z.union([url,z.literal("")]).default("");
export function validOrcid(value:string){
  if(!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(value))return false;
  const text=value.replaceAll("-","");let total=0;for(const c of text.slice(0,15))total=(total+Number(c))*2;
  const check=(12-total%11)%11;return text[15]===(check===10?"X":String(check));
}
export const ArticleApplication=z.object({writingSampleFileId:z.string().uuid().nullable().default(null),statement:z.string().trim().min(100,"Tell us about your writing in at least 100 characters.").max(1500),publications:z.array(url).max(3).default([]),profileUrl:optionalUrl});
export const ResearchApplication=z.object({idFileId:z.string().uuid().nullable().default(null),institution:z.string().trim().min(2).max(160),designation:z.string().trim().min(2).max(120),department:z.string().trim().max(120).default(""),programme:z.string().trim().min(2).max(120),graduationStatus:z.enum(["enrolled","graduated","professional"]),graduationYear:z.number().int().min(1950).max(new Date().getFullYear()+15).nullable().default(null),registrationNumber:z.string().trim().max(40).default(""),orcid:z.string().trim().refine(v=>!v||validOrcid(v),"Enter a valid ORCID iD, including its check digit.").default(""),profileUrls:z.array(url).max(3).default([]),interests:z.string().trim().min(50).max(1000),purpose:z.string().trim().min(50).max(1000),publications:z.string().trim().max(2000).default("")}).superRefine((d,ctx)=>{
  if(d.graduationStatus!=="professional"&&!d.graduationYear)ctx.addIssue({code:"custom",path:["graduationYear"],message:"Enter your graduation or expected graduation year."});
  if(d.graduationStatus==="graduated"&&d.graduationYear&&d.graduationYear>new Date().getFullYear())ctx.addIssue({code:"custom",path:["graduationYear"],message:"A completed graduation year cannot be in the future."});
  if(d.graduationStatus==="enrolled"&&!d.registrationNumber)ctx.addIssue({code:"custom",path:["registrationNumber"],message:"Enter your university registration or roll number."});
});
export const ArticleApplicationDraft = ArticleApplication.extend({statement:z.string().trim().max(1500)}).partial();
export const ResearchApplicationDraft = z.object({idFileId:z.string().uuid().nullable(),institution:z.string().trim().max(160),designation:z.string().trim().max(120),department:z.string().trim().max(120),programme:z.string().trim().max(120),graduationStatus:z.enum(["enrolled","graduated","professional"]),graduationYear:z.number().int().min(1950).max(new Date().getFullYear()+15).nullable(),registrationNumber:z.string().trim().max(40),orcid:z.string().trim().max(19),profileUrls:z.array(url).max(3),interests:z.string().trim().max(1000),purpose:z.string().trim().max(1000),publications:z.string().trim().max(2000)}).partial();
export function publicApplication(row:Record<string,unknown>){const {ip:_ip,userAgent:_ua,signupContext:_signup,submissionContext:_submission,decidedBy:_staff,...safe}=row;return safe;}
