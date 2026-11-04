import {db} from '@/db/client';
import {bad,notFound} from './http';
type Reader=Pick<typeof db,'select'>;
const definitions=[
 ['otp','Verification code','code'],
 ['application_received','Application received','firstName track'],
 ['application_approved','Application approved','firstName welcomeNote'],
 ['application_returned','Application returned','firstName comment'],
 ['application_rejected_temporary','Application temporarily not accepted','firstName comment reapplyDate'],
 ['application_info_requested','Application information requested','firstName comment'],
 ['application_info_received','Application response received','firstName'],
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
 ['coauthor_added','Co-author added','authorName title itemTitle'],
 ['coauthor_removed','Co-author removed','title itemTitle'],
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
 ['monthly_reads_summary','Monthly reads summary','month'],
 ['data_export','Data export ready',''],
 ['admin_message','Contributor account message','firstName templateName'],
] as const;
export type EmailTemplateKey=typeof definitions[number][0];
export type EmailTemplateContext={key:EmailTemplateKey;variables?:Record<string,string>};
export function templateDefinition(key:string){const d=definitions.find(d=>d[0]===key);if(!d)throw notFound('Email template not found.');return {key:d[0],label:d[1],variables:['subject','message','actionUrl',...d[2].split(' ').filter(Boolean)],defaults:{subject:'{{subject}}',body:'{{message}}'}};}
export function templateFields(context:EmailTemplateContext){const definition=templateDefinition(context.key),variables:Record<string,string>={};for(const [key,value] of Object.entries(context.variables||{})){if(!definition.variables.includes(key)||['subject','message'].includes(key))throw bad('Unknown email variable.');if(typeof value!=='string'||value.length>12000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw bad('Invalid email variable.');variables[key]=value;}return {templateKey:context.key,templateVariables:variables};}
export async function readEmailTemplate(key:string,_reader:Reader=db){const d=templateDefinition(key);return {...d,value:d.defaults,version:1,updatedAt:null,locked:true,codeManaged:true};}
export async function listEmailTemplates(reader:Reader=db){return Promise.all(definitions.map(d=>readEmailTemplate(d[0],reader)));}
/** Message copy is code managed; retained historical overrides never alter a queued message. */
export async function renderEmailTemplate(_key:string|null|undefined,subject:string,body:string,_variables:Record<string,string>|null|undefined,_reader:Reader=db){return {subject:subject.replace(/[\r\n\u0000-\u001f\u007f]+/g,' ').slice(0,220),body};}
/** Only fixed example data is used in previews and tests; live tokens or recipients are never accepted. */
export function sampleEmail(key:string){
 const definition=templateDefinition(key),site=new URL(process.env.SITE_URL||'https://www.forumstrategic.com').origin;
 const variables={actionUrl:site+'/sign-in',...key==='otp'?{code:'123456'}:{},refId:'PSF-EXAMPLE',dateTime:'3 November 2026, 09:00 PKT',type:'sample'};
 const body='This is a sample PSF message. No account action has been taken.'+(key==='otp'?' Your sample verification code is 123456.':'')+'\n\nLive messages include the current decision, required security instructions, expiry and relevant links.\n\n'+site+'/sign-in';
 return {subject:'PSF · '+definition.label,body,variables};
}
/** Legacy security events have no extra variables, but still receive the mandatory-message template. */
export function templateForMailKind(kind:string):EmailTemplateKey|null{if(['new_device','mfa_enabled','recovery_codes_changed','password_changed','mfa_changed','mfa_reset','email_changed','account_locked'].includes(kind))return 'security_notice';if(['account_status','account_banned'].includes(kind))return 'account_status';return null;}
