import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bad,notFound} from './http';
type Reader=Pick<typeof db,'select'>;
const definitions=[
 ['otp','Verification code','code'],
 ['application_received','Application received','firstName track'],
 ['application_approved','Application approved','firstName welcomeNote'],
 ['application_returned','Application returned','firstName comment'],
 ['application_rejected_permanent','Application not accepted','firstName comment'],
 ['invite','Account invitation','firstName inviterName roleNames'],
 ['password_reset','Password reset',''],
 ['security_notice','Security notice','event dateTime device location'],
 ['submission_received','Submission received','type title itemTitle refId'],
 ['content_live','Content published','type title itemTitle refId dateTime'],
 ['content_scheduled','Content scheduled','type title itemTitle refId dateTime'],
 ['changes_requested','Changes requested','type title itemTitle refId comment'],
 ['content_rejected','Content not accepted','type title itemTitle refId comment'],
 ['coauthor_request','Co-author invitation','authorName title itemTitle'],
 ['research_screened','Research screening outcome','refId outcome comment'],
 ['review_invitation','Review invitation','refId anonTitle abstract dueDate'],
 ['review_reminder','Review reminder','refId dueDate dueRelative'],
 ['revisions_requested','Research revisions requested','refId dueDate comment'],
 ['revised_ready','Revised paper ready','refId round'],
 ['research_published','Research published','title itemTitle refId doiLine dateTime'],
 ['research_rejected','Research not accepted','refId comment'],
 ['account_status','Account status','firstName status reasonLine'],
 ['form_autoreply','Form acknowledgement','reason days refId'],
 ['admin_digest','Daily editorial digest','date n'],
 ['data_export','Data export ready',''],
 ['admin_message','Contributor account message','firstName templateName'],
] as const;
export type EmailTemplateKey=typeof definitions[number][0];
export type EmailTemplateContext={key:EmailTemplateKey;variables?:Record<string,string>};
export const EmailCopy=z.object({subject:z.string().trim().min(3).max(220).refine(v=>!/[\r\n\u0000-\u001f\u007f]/.test(v),'Subject must be a single line.'),body:z.string().trim().min(11).max(12000).refine(v=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v),'Remove unsupported control characters.')}).strict();
export function templateDefinition(key:string){const d=definitions.find(d=>d[0]===key);if(!d)throw notFound('Email template not found.');return {key:d[0],label:d[1],variables:['subject','message','actionUrl',...d[2].split(' ').filter(Boolean)],defaults:{subject:'{{subject}}',body:'{{message}}'}};}
export function validateCopy(key:string,value:unknown){const definition=templateDefinition(key),copy=EmailCopy.parse(value);for(const field of ['subject','body'] as const){const text=copy[field],tokens=[...text.matchAll(/{{\s*([A-Za-z][A-Za-z0-9]*)\s*}}/g)];if(tokens.some(t=>!definition.variables.includes(t[1])))throw bad('Use only the variables listed for this template.',field);if(/[{}]/.test(text.replace(/{{\s*[A-Za-z][A-Za-z0-9]*\s*}}/g,'')))throw bad('Variables must use double braces, for example {{message}}.',field);if(field==='subject'&&tokens.some(t=>t[1]==='message'))throw bad('The full message belongs in the body, not the subject.','subject');}
 // The system message contains current decisions, secure links, expiry and preference information.
 if([...copy.body.matchAll(/{{\s*message\s*}}/g)].length!==1)throw bad('Keep {{message}} exactly once in the body. It includes required instructions and links.','body');return copy;
}
export function templateFields(context:EmailTemplateContext){const definition=templateDefinition(context.key),variables:Record<string,string>={};for(const [key,value] of Object.entries(context.variables||{})){if(!definition.variables.includes(key)||['subject','message'].includes(key))throw bad('Unknown email variable.');if(typeof value!=='string'||value.length>12000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw bad('Invalid email variable.');variables[key]=value;}return {templateKey:context.key,templateVariables:variables};}
export async function readEmailTemplate(key:string,reader:Reader=db){const d=templateDefinition(key),[row]=await reader.select().from(schema.platformSettings).where(eq(schema.platformSettings.key,'email_template:'+key));return {...d,value:row?validateCopy(key,row.value):d.defaults,version:row?.version??1,updatedAt:row?.updatedAt??null};}
export async function listEmailTemplates(reader:Reader=db){return Promise.all(definitions.map(d=>readEmailTemplate(d[0],reader)));}
export function renderCopy(key:string,copy:unknown,subject:string,message:string,variables:Record<string,string>={}){const valid=validateCopy(key,copy),context=templateFields({key:templateDefinition(key).key,variables}).templateVariables,values={...context,subject,message};const replace=(s:string)=>s.replace(/{{\s*([A-Za-z][A-Za-z0-9]*)\s*}}/g,(_,key:string)=>(values as Record<string,string>)[key]||'');return {subject:replace(valid.subject).replace(/[\r\n\u0000-\u001f\u007f]+/g,' ').slice(0,220),body:replace(valid.body)};}
export async function renderEmailTemplate(key:string|null|undefined,subject:string,body:string,variables:Record<string,string>|null|undefined,reader:Reader=db){if(!key)return {subject,body};const current=await readEmailTemplate(key,reader);return renderCopy(key,current.value,subject,body,variables||{});}
/** Only fixed example data is used in previews and tests; live tokens or recipients are never accepted. */
export function sampleEmail(key:string,value:unknown){const d=templateDefinition(key),samples:Record<string,string>={actionUrl:'https://www.forumstrategic.com/sign-in',firstName:'Example',code:'123456',track:'Contributor',welcomeNote:'Welcome to the publication.',comment:'Please review the requested changes in your workspace.',inviterName:'PSF editor',roleNames:'Contributor',event:'Account security updated',dateTime:'18 October 2026, 14:00 PKT',device:'Example browser',location:'Not available',type:'article',title:'Example publication',itemTitle:'Example publication',refId:'PSF-EXAMPLE',authorName:'Example author',outcome:'sent for review',anonTitle:'Anonymous example manuscript',abstract:'Example abstract for a preview only.',dueDate:'1 November 2026',dueRelative:'in seven days',round:'2',doiLine:'',status:'reactivated',reasonLine:'Example account decision.',reason:'General enquiry',days:'five',date:'18 October 2026',n:'3'};return renderCopy(key,value,'PSF · '+d.label,'This is a sample PSF message. No account action has been taken.\n\nIn a live message, this section includes the current decision, required security instructions, expiry and relevant links.\n\nhttps://www.forumstrategic.com/sign-in',Object.fromEntries(d.variables.filter(k=>!['subject','message'].includes(k)).map(k=>[k,samples[k]||''])));}
/** Legacy security events have no extra variables, but still receive the mandatory-message template. */
export function templateForMailKind(kind:string):EmailTemplateKey|null{if(['new_device','mfa_enabled','recovery_codes_changed','password_changed','mfa_changed','mfa_reset','email_changed','account_locked'].includes(kind))return 'security_notice';if(['account_status','account_banned'].includes(kind))return 'account_status';return null;}
