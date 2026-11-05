import { z } from "zod";
import {CONTRIBUTOR_TRACKS, CONTRIBUTOR_PERMISSIONS, PHOTO_PLATFORMS, NOVEMBER_APPLICATION, type ContributorTrack} from '../../../shared/contributor-tracks';
import {profileLinkProblem} from '../../../shared/profile-links';
export {CONTRIBUTOR_PERMISSIONS,NOVEMBER_APPLICATION};
export const ContributorTrackInput=z.enum(CONTRIBUTOR_TRACKS);
export const ApplicationProfile=z.object({firstName:z.string().trim().min(2).max(50).regex(/^[\p{L}\p{M} '\u2019-]+$/u,'Use letters, spaces, apostrophes or hyphens.'),lastName:z.string().trim().min(2).max(50).regex(/^[\p{L}\p{M} '\u2019-]+$/u,'Use letters, spaces, apostrophes or hyphens.'),expertise:z.array(z.string().max(100)).max(5).default([]),institution:z.string().trim().max(120).default(''),designation:z.string().trim().max(80).default(''),affiliationType:z.enum(['independent','institution']).default('independent')}).strict();
/** All new applications use track-specific requirements; historical records retain their validators. */
export function profileRequirements(profile:z.infer<typeof ApplicationProfile>,track:ContributorTrack,ctx:z.RefinementCtx,prefix:string[]=[]){
 const issue=(key:string,message:string)=>ctx.addIssue({code:'custom',path:[...prefix,key],message});
 if(track==='photographer'){
  if(profile.expertise.length||profile.institution||profile.designation||profile.affiliationType!=='independent')issue('track','Photographer applications collect only your name and account details.');
  return;
 }
 if(profile.expertise.length<1)issue('expertise','Choose at least one area of expertise.');
 if(track==='research'||profile.affiliationType==='institution')if(profile.institution.length<2)issue('institution','Enter your institution or university.');
 if(track==='research'&&profile.designation.length<2)issue('designation','Enter your academic or professional designation.');
 if(track==='article'&&profile.affiliationType==='independent'&&profile.institution)issue('institution','Independent writers do not need an institution.');
 if(new Set(profile.expertise).size!==profile.expertise.length)issue('expertise','Choose each area of expertise once.');
}
export const PhotoApplicationDeclarations=z.object({ownWork:z.literal(true),noSensitiveContent:z.literal(true),licenceToPublish:z.literal(true),contributorAgreement:z.literal(true)}).strict();
const PhotoLink=z.object({platform:z.enum(PHOTO_PLATFORMS),url:z.string().trim().max(1000)}).strict().superRefine((value,ctx)=>{const problem=profileLinkProblem(value);if(problem)ctx.addIssue({code:'custom',path:['url'],message:problem});});
const PhotoLinks=z.array(PhotoLink).max(4).superRefine((value,ctx)=>{const platforms=value.filter(v=>v.platform!=='other').map(v=>v.platform),urls=value.map(v=>v.url.replace(/\/$/,''));if(new Set(platforms).size!==platforms.length||new Set(urls).size!==urls.length)ctx.addIssue({code:'custom',message:'Add each profile once.'});});
export const PhotographerApplication=z.object({socialLinks:PhotoLinks.min(1,'Add at least one profile showing your photographs.'),declarations:PhotoApplicationDeclarations}).strict();
export const PhotographerApplicationDraft=z.object({socialLinks:PhotoLinks.optional(),declarations:PhotoApplicationDeclarations.partial().optional()}).strict();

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
import {applicationReapplication} from '../../../shared/application-reapplication';
export function publicApplication(row:Record<string,unknown>){const {ip:_ip,userAgent:_ua,signupContext:_signup,submissionContext:_submission,decidedBy:_staff,...safe}=row;return {...safe,reapplication:applicationReapplication({status:row.status,decidedAt:row.decidedAt})};}

const NovemberArticle=ArticleApplication.omit({writingSampleFileId:true}).strict();
const NovemberArticleDraft=ArticleApplicationDraft.omit({writingSampleFileId:true}).strict();
const NovemberResearchBase=ResearchApplicationDraft.omit({orcid:true}).required({institution:true,designation:true,programme:true,graduationStatus:true,interests:true,purpose:true}).extend({idFileId:z.uuid('Upload your student or institutional ID.'),institution:z.string().trim().min(2).max(120),designation:z.string().trim().min(2).max(80),programme:z.string().trim().min(2).max(120),interests:z.string().trim().min(50).max(1000),purpose:z.string().trim().min(50).max(1000)}).strict();
const NovemberResearch=NovemberResearchBase.superRefine((value,ctx)=>{
 const year=new Date().getFullYear(),issue=(key:string,message:string)=>ctx.addIssue({code:'custom',path:[key],message});
 if(value.graduationStatus!=='professional'&&!value.graduationYear)issue('graduationYear','Enter your graduation or expected graduation year.');
 if(value.graduationStatus==='enrolled'){
  if(value.graduationYear&&value.graduationYear<year)issue('graduationYear','Expected graduation cannot be before the current year.');
  if(!value.registrationNumber?.trim())issue('registrationNumber','Enter your university registration or roll number.');
 }
 if(value.graduationStatus==='graduated'&&value.graduationYear&&value.graduationYear>year)issue('graduationYear','A completed graduation year cannot be in the future.');
 if(value.graduationStatus==='professional'&&(value.graduationYear||value.registrationNumber))issue('graduationStatus','Graduation year and registration number do not apply to faculty or professionals.');
});
const NovemberResearchDraft=ResearchApplicationDraft.omit({orcid:true}).strict();
export function applicationDetailsSchema(track:ContributorTrack,model:string,submit:boolean){
 if(track==='photographer')return submit?PhotographerApplication:PhotographerApplicationDraft;
 if(model===NOVEMBER_APPLICATION)return track==='article'?(submit?NovemberArticle:NovemberArticleDraft):(submit?NovemberResearch:NovemberResearchDraft);
 return track==='article'?(submit?ArticleApplication:ArticleApplicationDraft):(submit?ResearchApplication:ResearchApplicationDraft);
}
