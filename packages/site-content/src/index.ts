import {legacyAboutLayout} from './about-layout';
import type {LogoFrame} from './logo-frame';
export * from './logo-frame';
export * from './about-layout';
export * from './public-policy';
import {customTemplate,MANAGED_TEMPLATES,managedTemplate,withPageNavigation} from './managed';
export * from './managed';
import {researchHubTemplate} from './research-hub';
import {researchGuidanceTemplate} from './research-guidance';
import {ABOUT_TEMPLATE,institutionalTemplate} from './institutional';
import {ADDITIONAL_PAGE_TEMPLATES} from './templates';
import {POLICIES,type PolicyBlock} from './policies';
export type ImageValue={mediaId:string;alt:string;mediaVersion?:number;frame?:LogoFrame};
export type LinkValue={label:string;href:string};
export type FieldValue=string|number|boolean|ImageValue|null|{[key:string]:FieldValue}|FieldValue[];
export type ContentField={key:string;label:string;kind:'text'|'richtext'|'image'|'link'|'list'|'toggle'|'number'|'select'|'blocks';aboutSections?:boolean;imageKind?:'cms-flex';options?:{value:string;label:string}[];hint?:string;min?:number;max?:number;fields?:ContentField[];ratio?:number;minWidth?:number;minHeight?:number;exactWidth?:number;exactHeight?:number;mimes?:string[]};
export type ContentSection={key:string;label:string;optional?:boolean;fields:ContentField[]};
export type PageDocument={seo:{title:string;description:string;shareImage:ImageValue|null};fields:Record<string,FieldValue>};
export type PageTemplate={key:string;name:string;path:string;policy?:boolean;custom?:boolean;sections:ContentSection[];defaults:PageDocument};
export type PageStatistics={items:{label:string;value:string}[];period:string;source:string};
export type PageSnapshot={statistics?:PageStatistics|null;key:string;version:number;content:PageDocument;publishedAt:string|null;preview:boolean;media:Record<string,{url:string;width:number|null;height:number|null;focalPoint?:{x:number;y:number}}>};
const text=(key:string,label:string,max=200,min=1):ContentField=>({key,label,kind:'text',max,min});
const rich=(key:string,label:string):ContentField=>({key,label,kind:'richtext',min:1,max:60000,hint:'Paragraphs, **bold**, [links](https://…), bullet lists, > notes and tables. HTML and scripts are not supported.'});
const list=(key:string,label:string,fields:ContentField[],max=30,min=0):ContentField=>({key,label,kind:'list',fields,max,min});
const heroFields=[text('eyebrow','Eyebrow',80,0),text('title','Title',160),text('accent','Title accent',160,0),text('lede','Introduction',600)];
export function blocksToRichText(blocks:PolicyBlock[]):string{return blocks.map(b=>typeof b==='string'?b:'list'in b?b.list.map(v=>'- '+v).join('\n'):'note'in b?'> '+b.note:'| '+b.table.head.join(' | ')+' |\n| '+b.table.head.map(()=>'---').join(' | ')+' |\n'+b.table.rows.map(row=>'| '+row.join(' | ')+' |').join('\n')).join('\n\n');}
export function richTextToBlocks(value:string):PolicyBlock[]{return value.split(/\n\s*\n/).filter(Boolean).map(group=>{const lines=group.split('\n');if(lines.every(v=>v.startsWith('- ')))return{list:lines.map(v=>v.slice(2))};if(group.startsWith('> '))return{note:group.slice(2)};if(lines.length>=2&&lines[0].startsWith('|')&&/^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(lines[1])){const cells=(s:string)=>s.replace(/^\||\|$/g,'').split('|').map(v=>v.trim());const head=cells(lines[0]),rows=lines.slice(2).map(cells);if(rows.every(row=>row.length===head.length))return{table:{head,rows}};}return group;});}
function simple(key:string,name:string,path:string,eyebrow:string,title:string,lede:string,extra:ContentSection[]=[],values:Record<string,FieldValue>={}):PageTemplate{return{key,name,path,sections:[{key:'hero',label:'Page introduction',fields:heroFields},...extra],defaults:{seo:{title:name,description:lede,shareImage:null},fields:{eyebrow,title,accent:'',lede,...values}}};}
const policyTemplates:PageTemplate[]=POLICIES.map(p=>({key:p.slug,name:p.title,path:'/'+p.slug,policy:true,sections:[{key:'intro',label:'Policy introduction',fields:[text('title','Title',160),{...text('kicker','Metadata category',80),hint:'Used in page metadata; the reading layout shows the title and update date.'},text('summary','Summary',1000)]},{key:'inShort',label:'At a glance',fields:[list('inShort','Summary points',[text('text','Point',1000)],12,1)]},{key:'body',label:'Policy text',fields:[list('sections','Sections',[text('id','Section anchor',80),text('title','Heading',180),rich('body','Content')],60,1)]}],defaults:{seo:{title:p.title,description:p.summary,shareImage:null},fields:{title:p.title,kicker:p.kicker,summary:p.summary,inShort:p.inShort.map(text=>({text})),sections:p.sections.map(s=>({id:s.id,title:s.title,body:blocksToRichText(s.body)}))}}}));
export const PAGE_TEMPLATES:PageTemplate[]=[
 ...MANAGED_TEMPLATES,
 ...policyTemplates,
 ...ADDITIONAL_PAGE_TEMPLATES.map(template=>managedTemplate(researchGuidanceTemplate(researchHubTemplate(institutionalTemplate(template))))),
 ABOUT_TEMPLATE,
 simple('fact-check','Fact check','/fact-check','PSF Fact Check','Busting propaganda.','We take the claims aimed at Pakistan, show the myth as it spread, and set out what the evidence says.',[
  {key:'how',label:'How we check',fields:[text('howTitle','Heading',120),list('steps','Steps',[text('title','Step title',80),text('body','Step text',300)],6,1)]},
  {key:'home',label:'Homepage section',fields:[text('homeEyebrow','Eyebrow',80,0),text('homeTitle','Heading',120),text('homeLede','Introduction',300),text('homeLink','Link label',60)]},
 ],{accent:'Showing the truth behind it.',howTitle:'How we check',steps:[{title:'Find the claim',body:'We track claims about Pakistan that spread online and in the media.'},{title:'Test the evidence',body:'We trace each claim to its source and check it against records, data and reporting.'},{title:'Publish the truth',body:'We show the myth next to the truth, with sources, so readers can judge for themselves.'}],homeEyebrow:'PSF Fact Check',homeTitle:'Busting propaganda. Showing the truth behind it.',homeLede:'See the claim, then the evidence.',homeLink:'See all fact checks'}),
 simple('videos','Videos','/videos','','Videos','Explainers, interviews and discussions.',[{key:'actions',label:'Channel action',fields:[text('subscribeLabel','Subscribe label',60)]}],{subscribeLabel:'Subscribe on YouTube'}),
].map(withPageNavigation);
export const CMS_SYSTEM_TEMPLATE_KEYS=['not-found','gone','server-error','verification','maintenance'] as const;
const CMS_UTILITY_KEYS=new Set<string>(['navigation','footer','section-images','collaborators','branding',...CMS_SYSTEM_TEMPLATE_KEYS]);
export const isCMSCataloguePage=(key:string)=>!CMS_UTILITY_KEYS.has(key);
export const pageTemplate=(key:string)=>PAGE_TEMPLATES.find(t=>t.key===key)||customTemplate(key);
export const copyDocument=(key:string):PageDocument=>{const template=pageTemplate(key);if(!template)throw Error('Unknown page template');return structuredClone(template.defaults);};
export function pageMediaIds(content:PageDocument):string[]{const ids=new Set<string>();function visit(v:unknown){if(!v||typeof v!=='object')return;if('mediaId'in v&&typeof v.mediaId==='string')ids.add(v.mediaId);for(const x of Object.values(v))visit(x);}visit(content);return [...ids].sort();}
export function changedPageFields(before:PageDocument,after:PageDocument){return [...new Set([...Object.keys(before.fields),...Object.keys(after.fields)])].filter(k=>JSON.stringify(before.fields[k])!==JSON.stringify(after.fields[k])).concat(JSON.stringify(before.seo)!==JSON.stringify(after.seo)?['SEO']:[]);}

/** Navigation and footer have a separate permission from editorial page copy. */
export const pageEditPermission=(key:string):'cms.edit'|'navigation.manage'=>key==='navigation'||key==='footer'?'navigation.manage':'cms.edit';

export const pageImageKey=(value:ImageValue)=>value.mediaId+(value.mediaVersion?':'+value.mediaVersion:'');
export function pageMediaRefs(content:PageDocument):ImageValue[]{const refs=new Map<string,ImageValue>();function visit(v:unknown){if(!v||typeof v!=='object')return;if('mediaId'in v&&typeof v.mediaId==='string'){const image=v as ImageValue;refs.set(pageImageKey(image),image);}for(const x of Object.values(v))visit(x);}visit(content);return [...refs.values()];}

/** Add new template fields to old saved documents without rewriting their historical content. */
export function completePageDocument(key:string,stored:PageDocument|null|undefined):PageDocument{
 const defaults=copyDocument(key);if(!stored)return defaults;
 const fields={...defaults.fields,...stored.fields};
 // Preserve an editor's existing custom action when reading a Home revision saved before the visibility switch.
 if(key==='home'&&stored.fields.showSocialLink===undefined&&stored.fields.socialLink){
  const savedLink=stored.fields.socialLink as LinkValue,defaultLink=defaults.fields.socialLink as LinkValue;
  fields.showSocialLink=savedLink.href!==defaultLink.href||savedLink.label!==defaultLink.label;
 }
 if(key==='about'&&stored.fields.aboutBlocks===undefined)fields.aboutBlocks=legacyAboutLayout();
 // Images added to an existing repeatable list are optional, including historical revisions.
 const complete=(f:ContentField,v:FieldValue):FieldValue=>f.kind==='list'&&Array.isArray(v)?v.map(row=>{const item={...(row as Record<string,FieldValue>)};for(const child of f.fields||[]){if(item[child.key]===undefined&&child.kind==='image')item[child.key]=null;else if(item[child.key]===undefined&&child.key==='visible')item[child.key]=true;else if(item[child.key]===undefined&&child.kind==='select')item[child.key]=child.options?.[0]?.value||'';else if(child.kind==='list')item[child.key]=complete(child,item[child.key]);}return item;}):v;
 for(const f of pageTemplate(key)!.sections.flatMap(s=>s.fields))fields[f.key]=complete(f,fields[f.key]);
 return{...stored,fields};
}
