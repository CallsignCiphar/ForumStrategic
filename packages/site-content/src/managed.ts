import {ABOUT_SECTIONS} from './about-layout';
import type {ContentField,FieldValue,PageTemplate} from './index';
const text=(key:string,label:string,min=0,max=160):ContentField=>({key,label,kind:'text',min,max});
const rich=(key='body',label='Content',min=0):ContentField=>({key,label,kind:'richtext',min,max:30000,hint:'Paragraphs, **bold**, [links](https://…), lists and ## headings. HTML, scripts and embeds are not allowed.'});
const image=(key='image',label='Image',ratio=4/3):ContentField=>({key,label,kind:'image',ratio,minWidth:ratio===2?1600:800,minHeight:ratio===2?800:600,hint:ratio===2?'Recommended 2400 × 1200 px (2:1). JPEG, PNG or WebP; up to 8 MB.':'Recommended 1600 × 1200 px (4:3). JPEG, PNG or WebP; up to 5 MB.'});
const list=(key:string,label:string,fields:ContentField[],max=30,min=1):ContentField=>({key,label,kind:'list',fields,max,min});
export const BLOCK_TYPES=[{value:'HERO',label:'Hero'},{value:'RICH_TEXT',label:'Rich text'},{value:'IMAGE_TEXT',label:'Image and text'},{value:'CARDS',label:'Cards'},{value:'TIMELINE',label:'Timeline'},{value:'FAQS',label:'FAQs'},{value:'COLLABORATORS',label:'Collaborators'},{value:'CTA',label:'Call to action'}] as const;
export type BlockKind=typeof BLOCK_TYPES[number]['value']|'ABOUT_SECTION';
export function blockFields(kind:BlockKind):ContentField[]{switch(kind){
 case 'ABOUT_SECTION':return [{key:'section',label:'About section',kind:'select',options:ABOUT_SECTIONS.map(section=>({value:section.value,label:section.label}))}];
 case 'HERO':return [text('title','Heading',1),text('lede','Standfirst',0,600),image('image','Background image',2)];
 case 'RICH_TEXT':return [text('title','Heading'),rich('body','Content',1)];
 case 'IMAGE_TEXT':return [text('title','Heading'),rich('body','Content',1),image()];
 case 'CARDS':return [text('title','Heading'),list('items','Cards',[text('title','Title',1),rich('body','Text',1),text('href','Destination',0,500)],12)];
 case 'TIMELINE':return [text('title','Heading'),list('items','Milestones',[text('year','Year or period',1,60),text('title','Title',1),rich('body','Text')],40)];
 case 'FAQS':return [text('title','Heading'),list('items','Questions',[text('question','Question',1,300),rich('answer','Answer',1)],40)];
 case 'COLLABORATORS':return [text('title','Heading')];
 case 'CTA':return [text('title','Heading',1),rich(),{key:'action',label:'Button',kind:'link'}];
}}
export function emptyField(field:ContentField):FieldValue{return field.kind==='toggle'?false:field.kind==='number'?field.min||0:field.kind==='list'||field.kind==='blocks'?[]:field.kind==='image'?null:field.kind==='link'?{label:'',href:''}:field.kind==='select'?field.options?.[0]?.value||'':'';}
export function emptyBlock(kind:BlockKind,id:string){return {id,kind,...Object.fromEntries(blockFields(kind).map(f=>[f.key,emptyField(f)]))};}
export const customPageKey=(kind:'POLICY'|'SECTIONS',slug:string)=>'custom-'+kind.toLowerCase()+'--'+slug;
export function customTemplate(key:string):PageTemplate|undefined{
 const match=/^custom-(policy|sections)--([a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/.exec(key);if(!match||match[2].length>55)return;
 const policy=match[1]==='policy',title='New '+(policy?'policy':'section')+' page';
 return {key,name:title,path:'/'+match[2],policy,custom:true,sections:[{key:'details',label:'Page details',fields:[text('title','Page title',1),text('summary','Introduction',0,1000),{key:'showInHeader',label:'Show in header About menu',kind:'toggle'},{key:'showInFooter',label:'Show in footer',kind:'toggle'}]},policy?{key:'body',label:'Policy content',fields:[rich('body','Policy body',1)]}:{key:'blocks',label:'Page blocks',fields:[{key:'blocks',label:'Blocks',kind:'blocks',min:1,max:40}]}],defaults:{seo:{title,description:'Add an accurate description of this page.',shareImage:null},fields:{title,summary:'',showInHeader:false,showInFooter:false,...policy?{body:''}:{blocks:[]}}}};
}
export const CMS_SECTION_IMAGES=[
 ['home.hero','Home','Hero image, desktop and tablet',2400,1200],['home.hero-mobile','Home','Hero image, phone',1080,1350],['home.about','Home','About section image',1600,1200],['home.global-watch','Home','Global Watch band background',2400,1000],['home.write-cta','Home','Write for us band',1600,900],['about.hero','About us','Page hero',2400,1200],['about.story','About us','Our story image',1600,1200],['guide.hero','How to write for us','Page hero',2400,1200],['topics.hero','Topics','Page hero',2400,1200],['reports.hero','Reports','Page hero',2400,1200],['research.hero','Research','Page hero',2400,1200],['newsroom.hero','Newsroom','Page hero',2400,1200],['gallery.hero','Gallery','Page hero',2400,1200],['videos.hero','Videos','Page hero',2400,1200],['global-watch.hero','Global Watch','Page hero',2400,1200],['advertise.hero','Advertise','Page hero',2400,1200],['contact.hero','Contact','Page hero',2400,1200],['corrections.hero','Corrections','Page hero',2400,1200],['policies.hero','Policy pages','Page hero (shared)',2400,1200],['join.aside','Sign in and sign up','Side panel image',1200,1600],
].map(([key,page,section,width,height])=>({key:String(key),page:String(page),section:String(section),width:Number(width),height:Number(height)}));
/** Fixed read-only destinations for inspecting a section-image draft; never an arbitrary return URL. */
export const CMS_SECTION_PREVIEW_PATHS=[{value:'/',label:'Home'},{value:'/about',label:'About us'},{value:'/write-for-psf',label:'How to write for us'},{value:'/topics',label:'Topics'},{value:'/reports',label:'Reports'},{value:'/research',label:'Research (when enabled)'},{value:'/newsroom',label:'Newsroom'},{value:'/gallery',label:'Gallery'},{value:'/videos',label:'Videos'},{value:'/global-watch',label:'Global Watch'},{value:'/advertise',label:'Advertise'},{value:'/contact',label:'Contact'},{value:'/corrections',label:'Corrections'},{value:'/privacy',label:'Policy page'},{value:'/sign-in',label:'Sign in'}] as const;
const aboutImageSlots=new Set(['home.about','about.hero','about.story']);
export const MANAGED_TEMPLATES:PageTemplate[]=[
 {key:'section-images',name:'Section images',path:'/',sections:CMS_SECTION_IMAGES.map(s=>({key:s.key,label:s.page+' · '+s.section,fields:[{key:s.key,label:s.section,kind:'image',imageKind:'cms-flex',hint:`Recommended ${s.width} × ${s.height} px. JPEG, PNG or WebP, up to 16 MB; decoded images are bounded for safe processing. ${aboutImageSlots.has(s.key)?'Used when the matching field in the About page editor is empty.':'Leave empty for the PSF texture.'}`}]})),defaults:{seo:{title:'Section images',description:'Published images for the site’s heroes and banners.',shareImage:null},fields:Object.fromEntries(CMS_SECTION_IMAGES.map(s=>[s.key,null]))}},
 {key:'collaborators',name:'Collaborators',path:'/',sections:[{key:'collaborators',label:'Our collaborators',fields:[text('title','Section heading',1),list('items','Collaborators',[text('name','Name',1),text('href','Website',1,500),{key:'logo',label:'Logo',kind:'image',mimes:['image/png','image/svg+xml'],hint:'Upload the whole logo as a PNG or sanitised SVG, up to 2 MB. You can adjust its size and crop on the card.'},{key:'visible',label:'Show collaborator',kind:'toggle'}],50,0)]}],defaults:{seo:{title:'Collaborators',description:'Approved institutional collaborators.',shareImage:null},fields:{title:'Our collaborators',items:[]}}},
];
export function managedTemplate(t:PageTemplate):PageTemplate{
 if(t.key!=='navigation'&&t.key!=='footer')return t;
 const next=structuredClone(t),navFields=[text('label','Label',1,80),text('href','Destination',1,500),{key:'visible',label:'Show link',kind:'toggle'} as ContentField,{key:'module',label:'Module',kind:'select',options:[{value:'',label:'Always available'},{value:'research',label:'Research (hide when off)'}]} as ContentField];
 const upgrade=(f:ContentField):ContentField=>f.kind==='list'?{...f,fields:f.key==='columns'?(f.fields||[]).map(upgrade):(f.fields||[]).some(x=>x.key==='href')?[...navFields]:f.fields}:f;
 next.sections=next.sections.map(s=>({...s,fields:s.fields.map(upgrade)}));
 if(t.key==='navigation'){
  const main:ContentField={key:'mainLinks',label:'Main menu',kind:'list',max:12,min:0,fields:[...navFields,{key:'autoSource',label:'Dropdown content',kind:'select',options:[{value:'',label:'No dropdown'},{value:'topics',label:'Topics from taxonomy'},{value:'report_categories',label:'Report categories'},{value:'research',label:'Research categories and guidance'},{value:'gallery_categories',label:'Gallery categories'},{value:'about',label:'About links'}]}]};
  next.sections.unshift({key:'main',label:'Header navigation',fields:[main]});next.sections.find(s=>s.key==='actions')!.fields.push(text('writeHref','Header button destination',1,500));next.defaults.fields.writeHref='/join';
  next.defaults.fields.mainLinks=[['Topics','/topics','topics'],['Reports','/reports','report_categories'],['Research','/research','research'],['Global Watch','/global-watch',''],['Fact check','/fact-check',''],['Gallery','/gallery','gallery_categories'],['Newsroom','/newsroom',''],['About','/about','about'],['Videos','/videos','']].map(([label,href,autoSource])=>({label,href,autoSource,module:href==='/research'?'research':'',visible:href!=='/videos'}));
 }
 if(t.key==='navigation')next.defaults.fields.aboutLinks=[['About us','/about'],['How to write for us','/write-for-psf'],['Editorial policy','/editorial-policy'],['Contact','/contact'],['Advertise','/advertise']].map(([label,href])=>({label,href,visible:true,module:''}));
 if(t.key==='footer'){
  const columns=next.defaults.fields.columns as {title:string;links:Record<string,FieldValue>[]}[];
  for(const column of columns){column.links=column.links.filter(link=>link.label!=='Where we are').map(link=>({...link,label:link.label==='Publish with us'?'Contributor guide':link.label,module:String(link.href).startsWith('/research')?'research':link.module||''}));if(column.title==='Publications'&&!column.links.some(link=>link.href==='/gallery'))column.links.splice(column.links.findIndex(link=>link.href==='/videos'),0,{label:'Gallery',href:'/gallery',visible:true,module:''});if(column.title==='Work with us'&&!column.links.some(link=>link.href==='/join/photographer'))column.links.push({label:'Share photographs',href:'/join/photographer',visible:true,module:''});}
 }
 const fill=(f:ContentField,v:FieldValue):FieldValue=>f.kind==='list'&&Array.isArray(v)?v.map(item=>{const row={...(item as Record<string,FieldValue>)};for(const sub of f.fields||[]){if(row[sub.key]===undefined)row[sub.key]=sub.key==='visible'?true:emptyField(sub);else row[sub.key]=fill(sub,row[sub.key]);}return row;}):v;
 for(const f of next.sections.flatMap(s=>s.fields))next.defaults.fields[f.key]=fill(f,next.defaults.fields[f.key]);
 return next;
}

/** Derive stable unique anchors from supported Markdown headings, never from injected HTML. */
export function policySections(body:string){const rows:{id:string;title:string;body:string}[]=[];let current={id:'introduction',title:'',body:''};const counts=new Map<string,number>();for(const line of body.split('\n')){const heading=/^#{2,3} +(.+?) *$/.exec(line);if(heading){if(current.title||current.body.trim())rows.push({...current,body:current.body.trim()});const base=heading[1].normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'section',n=(counts.get(base)||0)+1;counts.set(base,n);current={id:'section-'+base+(n>1?'-'+n:''),title:heading[1],body:''};}else current.body+=line+'\n';}if(current.title||current.body.trim())rows.push({...current,body:current.body.trim()});return rows;}

export function withPageNavigation(template:PageTemplate):PageTemplate{if(template.path==='/'||template.path.startsWith('/cms-state/')||template.path==='/maintenance')return template;return {...template,sections:[...template.sections,{key:'page-navigation',label:'Automatic navigation links',fields:[{key:'showInHeader',label:'Show in header About menu',kind:'toggle'},{key:'showInFooter',label:'Show in footer',kind:'toggle'}]}],defaults:{...template.defaults,fields:{...template.defaults.fields,showInHeader:false,showInFooter:false}}};}
