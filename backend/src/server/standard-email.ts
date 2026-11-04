import {STANDARD_EMAIL_HTML,STANDARD_EMAIL_SOURCE_SHA256} from './generated/email-template';
export {STANDARD_EMAIL_SOURCE_SHA256};
const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const site=()=>new URL(process.env.SITE_URL||'https://www.forumstrategic.com').origin;
function link(value:string){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
/** Input remains plain text. Only renderer-owned paragraphs, breaks and safe links become markup. */
function messageHtml(text:string){return text.trim().split(/\n{2,}/).map(paragraph=>'<p style="margin:0 0 16px;overflow-wrap:anywhere">'+paragraph.split(/(https?:\/\/[^\s<>"']+)/g).map((piece,index)=>{if(index%2===0)return escape(piece).replace(/\n/g,'<br>');const trimmed=piece.replace(/[).,;!?]+$/,''),suffix=piece.slice(trimmed.length),url=link(trimmed);return url?'<a href="'+escape(url)+'" style="color:#0a5a2d;word-break:break-all">'+escape(trimmed)+'</a>'+escape(suffix):escape(piece);}).join('')+'</p>').join('');}
function actionUrl(value:string|undefined){const parsed=value&&link(value);if(!parsed)return '';const url=new URL(parsed),allowed=new Set([new URL(site()).hostname,'www.forumstrategic.com','forumstrategic.com','portal.forumstrategic.com']);return allowed.has(url.hostname)&&(url.origin===site()||url.protocol==='https:')?parsed:'';}
/** One immutable code-managed frame for every outgoing email, including direct inbox replies. */
export function renderStandardEmail(subject:string,text:string,context:{label?:string;variables?:Record<string,string>}={}){
 const variables=context.variables||{},cta=actionUrl(variables.actionUrl),code=/^\d{6}$/.test(variables.code||'')?variables.code:'',details=Object.entries({Reference:variables.refId,Date:variables.dateTime,Type:variables.type}).filter((row):row is [string,string]=>!!row[1]).map(([label,value])=>({label,value}));
 const values:Record<string,string>={subject,preheader:text.replace(/\s+/g,' ').slice(0,110),eyebrow:context.label||'Pakistan Strategic Forum',heading:subject,greeting:'',code,cta_url:cta,cta_label:'Open your PSF workspace',footer_note:'You are receiving this message about your PSF account or a request you sent to Pakistan Strategic Forum.',year:String(new Date().getFullYear()),site_url:site()};
 let html=STANDARD_EMAIL_HTML.replace(/<!--[\s\S]*?-->/g,'');
 html=html.replace(/{{#if (code|cta_url|details)}}([\s\S]*?){{\/if}}/g,(_match,key:string,body:string)=>(key==='details'?details.length:values[key])?body:'');
 html=html.replace(/{{#each details}}([\s\S]*?){{\/each}}/g,(_match,body:string)=>details.map(row=>body.replace(/{{(label|value)}}/g,(_token,key:'label'|'value')=>escape(row[key]))).join(''));
 html=html.replace(/<p[^>]*>{{greeting}}<\/p>/,'');
 return html.replace(/{{{body_html}}}|{{([a-z_]+)}}/g,(token,key:string)=>token==='{{{body_html}}}'?messageHtml(text):escape(values[key]||''));
}
