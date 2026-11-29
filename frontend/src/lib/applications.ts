import type {ApplicationReapplication} from '../../../shared/application-reapplication';
import type {ProfilePhoto} from '@/components/workspace/ProfileFields';
import type {ContributorTrack} from '../../../shared/contributor-tracks';
export type {ContributorTrack};
export type ApplicationProfile={firstName:string;lastName:string;institution:string;designation:string;expertise:string[];affiliationType?:'independent'|'institution';track:ContributorTrack;photoId?:string|null};
export type ApplicationRecord={id:string;track:ContributorTrack;applicationModel?:string;kind:'signup'|'role_upgrade';status:string;reapplication?:ApplicationReapplication|null;version:number;attempt:number;profile:ApplicationProfile;details:Record<string,unknown>;decisionNote:string|null;submittedAt:string|null;decidedAt:string|null;createdAt?:string;updatedAt?:string;termsVersion?:string;agreementVersion?:string};
export type ApplicationInfoRequest={id:string;message:string;allowAttachments:boolean;askedAt:string;reply:string|null;repliedAt:string|null;replyFileId:string|null;hadAttachment:boolean;attachmentRemoved:boolean;closedAt:string|null};
export type ApplicationInfoReplyResult={item:ApplicationRecord;infoRequests:ApplicationInfoRequest[];infoRequestsHasMore:boolean};
export type ApplicationView={requiresLegalAcceptance?:boolean;infoRequests?:ApplicationInfoRequest[];infoRequestsHasMore?:boolean;item:ApplicationRecord;user:{name:string;email:string;emailVerified?:boolean};profileRevision?:string;photo?:ProfilePhoto|null;editableProfile?:ApplicationProfile|null;roleUpgradeEligible?:boolean;existingTrack?:ContributorTrack|null};
/** Display an existing application's stable reference without changing its internal identifier. */
export function applicationReference(item:Pick<ApplicationRecord,'id'|'createdAt'>) {
 const code=item.id.replaceAll('-','').slice(0,12).toUpperCase();
 const created=item.createdAt?new Date(item.createdAt):null;
 const year=created&&Number.isFinite(created.getTime())?new Intl.DateTimeFormat('en-GB',{year:'numeric',timeZone:'Asia/Karachi'}).format(created):null;
 return ['APP',year,code].filter(Boolean).join('-');
}
export function applicationDetails(form:FormData,track:ContributorTrack,profile:ApplicationProfile,model?:string){
 const value=(name:string)=>String(form.get(name)||'').trim(),urls=(name:string)=>form.getAll(name).flatMap(value=>String(value).split(/\r?\n/)).map(value=>value.trim()).filter(Boolean),legacy=model!=='november_2026';
 if(track==='photographer')return {socialLinks:JSON.parse(value('socialLinks')||'[]').filter((link:{url?:string})=>link.url?.trim()),declarations:Object.fromEntries(['ownWork','noSensitiveContent','licenceToPublish','contributorAgreement'].filter(key=>form.has(key)).map(key=>[key,true]))};
 if(track==='article')return {statement:value('statement'),publications:urls('publications'),profileUrl:value('profileUrl'),...legacy?{writingSampleFileId:value('writingSampleFileId')||null}:{}};
 const professional=value('graduationStatus')==='professional';
 return {institution:profile.institution||value('institution'),designation:profile.designation,department:value('department'),programme:value('programme'),graduationStatus:value('graduationStatus'),graduationYear:!professional&&value('graduationYear')?Number(value('graduationYear')):null,idFileId:value('idFileId')||null,registrationNumber:!legacy&&professional?'':value('registrationNumber'),...legacy?{orcid:value('orcid')}:{},profileUrls:urls('profileUrls'),interests:value('interests'),purpose:value('purpose'),publications:value('publications')};
}
