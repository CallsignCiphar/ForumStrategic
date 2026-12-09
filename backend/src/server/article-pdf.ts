import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {PDFDocument,PDFString,rgb,type PDFFont,type PDFImage,type PDFPage} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import sharp from 'sharp';
import QRCode from 'qrcode';
import {and,eq} from 'drizzle-orm';
import type {ArticleDetail,Block,Image} from '@psf/contracts';
import {db,schema} from '@/db/client';
import {POSTS_ROOT} from '@/lib/content';
import {HttpError} from './http';
import {MEDIA_DIR,mediaVersion} from './media';
import {archiveAssetIsPublic} from './public-archive-assets';
import {publicSocial} from './social';

/** Bump when the layout changes so cached files are rebuilt. */
const FORMAT_VERSION=1;
const assetDirectory=path.join(process.cwd(),'assets/pdf');
const cacheDirectory=path.join(MEDIA_DIR,'cache','article-pdf');
const PAGE:[number,number]=[595.28,841.89],MARGIN=48,WIDTH=PAGE[0]-MARGIN*2,TOP=PAGE[1]-84,BOTTOM=64;
const INK=rgb(20/255,23/255,26/255),GREEN=rgb(4/255,65/255,31/255),MUTED=rgb(90/255,97/255,105/255),LINE=rgb(228/255,226/255,220/255),MINT=rgb(232/255,239/255,234/255),RED=rgb(.6,.08,.08);
const PLATFORMS=['x','facebook','instagram','youtube','linkedin'] as const;
const inFlight=new Map<string,Promise<Buffer>>();

type Run={text:string;bold:boolean;link:boolean};
type Token={text:string;font:PDFFont;link:boolean;width:number;space:boolean};

const entities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',hellip:'…',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“'};
const decode=(value:string)=>value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi,(whole,name:string)=>{
 if(name[0]==='#'){const code=name[1].toLowerCase()==='x'?parseInt(name.slice(2),16):parseInt(name.slice(1),10);return Number.isFinite(code)&&code>31&&code<0x110000?String.fromCodePoint(code):'';}
 return entities[name.toLowerCase()]??whole;});
const dateLabel=(value:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(value));

/** Sanitised inline HTML (links, emphasis) to styled runs. Anything else is plain text. */
export function inlineRuns(html:string,fallback=''):Run[]{
 const out:Run[]=[];let bold=false,link=false;
 for(const part of html.split(/(<\/?[a-z][^>]*>)/i)){
  const tag=/^<(\/?)([a-z0-9]+)/i.exec(part);
  if(tag){const name=tag[2].toLowerCase(),close=!!tag[1];if(name==='strong'||name==='b')bold=!close;else if(name==='a')link=!close;else if(name==='br')out.push({text:'\n',bold,link});continue;}
  const text=decode(part);if(text)out.push({text,bold,link});
 }
 return out.length?out:fallback?[{text:fallback,bold:false,link:false}]:[];
}

type Fonts={regular:PDFFont;semibold:PDFFont;serif:PDFFont};
type Social={platform:string;url:string;handle:string};

class Layout{
 page!:PDFPage;y=TOP;pages:PDFPage[]=[];supported=new Map<PDFFont,Set<number>>();
 constructor(readonly pdf:PDFDocument,readonly fonts:Fonts,readonly emblem:PDFImage,readonly kicker:string){}
 clean(font:PDFFont,value:string){
  let set=this.supported.get(font);if(!set){set=new Set(font.getCharacterSet());this.supported.set(font,set);}
  return [...value.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u2028\u2029\ufeff]/g,'').replace(/[\u00a0\u2009\u202f]/g,' ')].map(c=>c==='\n'||set!.has(c.codePointAt(0)!)?c:'?').join('');
 }
 width(font:PDFFont,size:number,value:string){return font.widthOfTextAtSize(this.clean(font,value),size);}
 begin(){this.newPage();}
 newPage(){
  const page=this.pdf.addPage(PAGE);this.page=page;this.pages.push(page);
  page.drawImage(this.emblem,{x:MARGIN,y:PAGE[1]-62,width:30,height:30});
  page.drawText('PAKISTAN STRATEGIC FORUM',{x:MARGIN+40,y:PAGE[1]-45,font:this.fonts.semibold,size:10,color:GREEN});
  page.drawText('forumstrategic.com',{x:MARGIN+40,y:PAGE[1]-58,font:this.fonts.regular,size:8,color:MUTED});
  const label=this.clean(this.fonts.semibold,this.kicker);page.drawText(label,{x:PAGE[0]-MARGIN-this.fonts.semibold.widthOfTextAtSize(label,8),y:PAGE[1]-50,font:this.fonts.semibold,size:8,color:GREEN});
  page.drawLine({start:{x:MARGIN,y:PAGE[1]-72},end:{x:PAGE[0]-MARGIN,y:PAGE[1]-72},thickness:1,color:LINE});
  this.y=TOP;
 }
 ensure(height:number){if(this.y-height<BOTTOM)this.newPage();}
 gap(value:number){this.y-=value;}
 /** Wrap runs into lines no wider than `max`. */
 wrap(runs:Run[],size:number,max:number,base:PDFFont,boldFont:PDFFont){
  const lines:Token[][]=[];let line:Token[]=[],used=0;
  const push=()=>{while(line.length&&line[line.length-1].space)line.pop();lines.push(line);line=[];used=0;};
  for(const run of runs){
   const font=run.bold?boldFont:base;
   for(const piece of this.clean(font,run.text).split(/(\n|[ \t]+)/)){
    if(!piece)continue;
    if(piece==='\n'){push();continue;}
    const space=/^[ \t]+$/.test(piece);
    if(space){if(!line.length)continue;const w=font.widthOfTextAtSize(' ',size);line.push({text:' ',font,link:run.link,width:w,space:true});used+=w;continue;}
    let rest=piece;
    while(rest){
     const whole=font.widthOfTextAtSize(rest,size);
     if(used+whole<=max||!line.length&&whole<=max){line.push({text:rest,font,link:run.link,width:whole,space:false});used+=whole;rest='';break;}
     if(line.length){push();continue;}
     // A single word wider than the line is broken by characters.
     let take=rest.length;while(take>1&&font.widthOfTextAtSize(rest.slice(0,take),size)>max)take--;
     const chunk=rest.slice(0,take);line.push({text:chunk,font,link:run.link,width:font.widthOfTextAtSize(chunk,size),space:false});push();rest=rest.slice(take);
    }
   }
  }
  if(line.length)push();
  return lines;
 }
 /** Draw a paragraph, breaking pages between lines. */
 paragraph(runs:Run[],opts:{size?:number;lead?:number;x?:number;max?:number;font?:PDFFont;bold?:PDFFont;color?:ReturnType<typeof rgb>;after?:number}={}){
  const size=opts.size??10.5,lead=opts.lead??size*1.55,x=opts.x??MARGIN,max=opts.max??WIDTH-(x-MARGIN),font=opts.font??this.fonts.regular,bold=opts.bold??this.fonts.semibold;
  for(const line of this.wrap(runs,size,max,font,bold)){
   this.ensure(lead);let cursor=x;
   for(const token of line){
    if(!token.space)this.page.drawText(token.text,{x:cursor,y:this.y-size,font:token.font,size,color:token.link?GREEN:opts.color??INK});
    cursor+=token.width;
   }
   this.y-=lead;
  }
  this.y-=opts.after??8;
 }
 text(value:string,opts:Parameters<Layout['paragraph']>[1]={}){this.paragraph([{text:value,bold:false,link:false}],opts);}
 heading(value:string,level:number){
  const size=level<=2?15:level===3?12.5:11;this.ensure(size*3.2);this.gap(level<=2?10:6);
  this.paragraph([{text:value,bold:false,link:false}],{size,lead:size*1.3,font:this.fonts.serif,color:INK,after:5});
 }
 rule(){this.ensure(16);this.y-=6;this.page.drawLine({start:{x:MARGIN,y:this.y},end:{x:PAGE[0]-MARGIN,y:this.y},thickness:.8,color:LINE});this.y-=10;}
 quote(runs:Run[],attribution=''){
  const start=this.y;this.ensure(34);const top=this.y;
  this.paragraph(runs,{size:11.5,lead:17,x:MARGIN+14,max:WIDTH-14,after:attribution?2:6,color:INK});
  if(attribution)this.text('— '+attribution,{size:9,x:MARGIN+14,max:WIDTH-14,font:this.fonts.semibold,color:MUTED,after:6});
  // The bar follows the text on the page where it started.
  if(this.page===this.pages[this.pages.length-1]&&top<=start)this.page.drawRectangle({x:MARGIN,y:this.y+6,width:3,height:Math.max(0,top-this.y-4),color:GREEN});
 }
 callout(title:string,runs:Run[]){
  const lines=this.wrap(runs,10,WIDTH-24,this.fonts.regular,this.fonts.semibold),height=(title?20:6)+lines.length*15+10;
  if(height<TOP-BOTTOM){this.ensure(height);this.page.drawRectangle({x:MARGIN,y:this.y-height,width:WIDTH,height,color:MINT});this.y-=10;
   if(title){this.page.drawText(this.clean(this.fonts.semibold,title),{x:MARGIN+12,y:this.y-9,font:this.fonts.semibold,size:9,color:GREEN});this.y-=18;}
   for(const line of lines){let cursor=MARGIN+12;for(const token of line){if(!token.space)this.page.drawText(token.text,{x:cursor,y:this.y-10,font:token.font,size:10,color:token.link?GREEN:INK});cursor+=token.width;}this.y-=15;}
   this.y-=14;return;}
  this.paragraph(runs,{after:10});
 }
 list(items:{html:string;text:string}[],ordered:boolean){
  items.forEach((item,index)=>{
   const marker=ordered?(index+1)+'.':'•';this.ensure(18);
   this.page.drawText(marker,{x:MARGIN+4,y:this.y-10.5,font:this.fonts.semibold,size:10.5,color:GREEN});
   this.paragraph(inlineRuns(item.html,item.text),{x:MARGIN+22,max:WIDTH-22,after:3});
  });
  this.y-=5;
 }
 /** Cells share the width equally; long cells wrap inside their column. */
 table(rows:{text:string;html?:string;header:boolean;colspan?:number}[][]){
  const columns=Math.max(1,...rows.map(row=>row.reduce((n,cell)=>n+(cell.colspan||1),0))),col=WIDTH/columns,size=9,lead=12.5;
  for(const row of rows){
   let x=MARGIN,tall=0;const cells=row.map(cell=>{const span=Math.min(columns,cell.colspan||1),w=col*span,lines=this.wrap(inlineRuns(cell.html||'',cell.text),size,w-10,cell.header?this.fonts.semibold:this.fonts.regular,this.fonts.semibold);tall=Math.max(tall,lines.length);return {cell,lines,w};});
   const height=Math.max(1,tall)*lead+8;this.ensure(height);
   for(const {cell,lines,w} of cells){
    this.page.drawRectangle({x,y:this.y-height,width:w,height,borderColor:LINE,borderWidth:.8,color:cell.header?MINT:undefined});
    let y=this.y-4-size;for(const line of lines){let cursor=x+5;for(const token of line){if(!token.space)this.page.drawText(token.text,{x:cursor,y,font:token.font,size,color:INK});cursor+=token.width;}y-=lead;}
    x+=w;
   }
   this.y-=height;
  }
  this.y-=10;
 }
 /** Place a picture at full column width unless it would be taller than `limit`; a caption follows. */
 picture(image:PDFImage,caption:string,limit=360){
  const scale=Math.min(WIDTH/image.width,limit/image.height,1.6),w=image.width*scale,h=image.height*scale,captionLines=caption?this.wrap([{text:caption,bold:false,link:false}],8.5,WIDTH,this.fonts.regular,this.fonts.semibold).length:0;
  this.ensure(h+captionLines*12+14);this.page.drawImage(image,{x:MARGIN+(WIDTH-w)/2,y:this.y-h,width:w,height:h});this.y-=h+6;
  if(caption)this.text(caption,{size:8.5,lead:12,color:MUTED,after:12});else this.y-=8;
 }
}

/** Read the bytes behind a public media URL straight from storage. Only the two public media roots are served. */
export async function readPublicImage(url:string):Promise<Buffer|null>{
 let target:URL;try{target=new URL(url,'http://localhost');}catch{return null;}
 const media=/^\/media\/uploads\/(\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif|svg))$/.exec(target.pathname);
 try{
  if(media){
   const [row]=await db.select({id:schema.media.id}).from(schema.media).where(and(eq(schema.media.storageKey,media[1]),eq(schema.media.isPublic,true)));if(!row)return null;
   const raw=target.searchParams.get('v'),version=await mediaVersion(row.id,raw&&/^[1-9][0-9]{0,8}$/.test(raw)?Number(raw):undefined);if(!version?.isPublic)return null;
   const full=path.join(MEDIA_DIR,version.fileKey);if(!full.startsWith(MEDIA_DIR+path.sep))return null;return await fs.readFile(full);
  }
  const post=/^\/media\/posts\/([\w.-]+)\/([\w.-]+)$/.exec(target.pathname);
  if(post){
   if(!/\.(jpe?g|png|webp|gif)$/i.test(post[2]))return null;
   const full=path.join(POSTS_ROOT,post[1],'assets',post[2]);if(!full.startsWith(POSTS_ROOT+path.sep))return null;
   if(!await archiveAssetIsPublic('/media/posts/'+encodeURIComponent(post[1])+'/'+encodeURIComponent(post[2])))return null;
   return await fs.readFile(full);
  }
 }catch{return null;}
 return null;
}
/** Re-encode to a bounded JPEG so large originals do not bloat the PDF. Anything unreadable is skipped. */
async function embedPicture(pdf:PDFDocument,cache:Map<string,PDFImage|null>,url:string){
 if(cache.has(url))return cache.get(url)!;
 let result:PDFImage|null=null;
 try{
  const bytes=await readPublicImage(url);
  if(bytes){const out=await sharp(bytes,{limitInputPixels:40_000_000,density:150}).rotate().flatten({background:'#ffffff'}).resize({width:1400,height:1800,fit:'inside',withoutEnlargement:true}).jpeg({quality:82}).toBuffer();result=await pdf.embedJpg(out);}
 }catch{result=null;}
 cache.set(url,result);return result;
}

const channelUrl=(url:string)=>{try{const u=new URL(url);return u.protocol==='https:'?u.href:null;}catch{return null;}};
/** Render a published article or report as a branded PDF: logo header, full body with pictures, link, QR code and social icons. */
async function build(detail:ArticleDetail,canonical:string,kind:'article'|'report',social:Social[]):Promise<Buffer>{
 const pdf=await PDFDocument.create({updateMetadata:false});pdf.registerFontkit(fontkit);
 const [regular,semibold,serif,emblem]=await Promise.all([
  pdf.embedFont(await fs.readFile(path.join(assetDirectory,'Inter-Regular.ttf')),{subset:false}),
  pdf.embedFont(await fs.readFile(path.join(assetDirectory,'Inter-SemiBold.ttf')),{subset:false}),
  pdf.embedFont(await fs.readFile(path.join(assetDirectory,'SourceSerif4-Semibold.ttf')),{subset:false}),
  fs.readFile(path.join(assetDirectory,'psf-emblem-300.png')).then(bytes=>pdf.embedPng(bytes)),
 ]);
 const section=[detail.topic?.name,detail.topic?.subtopic?.name].filter(Boolean).join(' · ');
 const layout=new Layout(pdf,{regular,semibold,serif},emblem,kind==='report'?'REPORT':(detail.format||'ARTICLE').toUpperCase());layout.begin();
 const images=new Map<string,PDFImage|null>(),published=detail.publishedAt,archived=detail.provenance?.source==='pakstrategic-archive';
 const retraction=(detail as ArticleDetail&{retraction?:{at:string;text:string}}).retraction;
 if(retraction){layout.text('RETRACTED — '+dateLabel(retraction.at),{size:11,font:semibold,color:RED,after:2});layout.text(retraction.text,{size:10,after:12});}
 const eyebrow=[kind==='report'?'REPORT':(detail.format||'ARTICLE'),section].filter(Boolean).join('  ·  ').toUpperCase();
 layout.text(eyebrow,{size:8.5,font:semibold,color:GREEN,after:8});
 layout.paragraph([{text:detail.title,bold:false,link:false}],{size:24,lead:30,font:serif,after:10});
 const authors=detail.publication?.authors?.map(a=>a.name)||(detail.author?.name?[detail.author.name]:[]);
 const byline=[authors.join(', '),archived?'':dateLabel(published),detail.publication?.reportNumber||''].filter(Boolean).join('  ·  ');
 if(byline)layout.text(byline,{size:9.5,font:semibold,color:MUTED,after:12});
 if(detail.summary&&!archived)layout.text(detail.summary,{size:12,lead:18,color:MUTED,after:12});
 const hero=detail.heroImage||detail.coverImage||detail.image||null,heroPicture=hero?await embedPicture(pdf,images,hero.url):null;
 if(hero&&heroPicture)layout.picture(heroPicture,[hero.caption,hero.credit?'Credit: '+hero.credit:''].filter(Boolean).join(' · '),280);
 layout.rule();
 const blocks:Block[]=detail.blocks||[];
 for(let index=0;index<blocks.length;index++){
  const block=blocks[index];
  switch(block.type){
   case 'paragraph':layout.paragraph(inlineRuns(block.html,block.text),{after:9});break;
   case 'heading':layout.heading(block.text,block.level);break;
   case 'list':layout.list(block.items,block.ordered);break;
   case 'quote':layout.quote(inlineRuns(block.html,block.text));break;
   case 'pullquote':layout.quote(inlineRuns(block.html,block.text),block.attribution);break;
   case 'callout':layout.callout(block.title,inlineRuns(block.html,block.text));break;
   case 'divider':layout.rule();break;
   case 'table':layout.table(block.rows);break;
   case 'image':{
    if(index===0&&hero&&block.image.url===hero.url)break;
    const picture=await embedPicture(pdf,images,block.image.url);if(!picture)break;
    layout.picture(picture,[block.image.caption,block.image.credit?'Credit: '+block.image.credit:''].filter(Boolean).join(' · '));break;
   }
   case 'gallery':{
    for(const image of block.images){const picture=await embedPicture(pdf,images,image.url);if(picture)layout.picture(picture,[image.caption,image.credit?'Credit: '+image.credit:''].filter(Boolean).join(' · '),300);}
    if(block.caption)layout.text(block.caption,{size:8.5,color:MUTED});break;
   }
   case 'references':{
    layout.heading('References',3);
    block.items.forEach((item,n)=>layout.paragraph([{text:(n+1)+'. '+item.text+(item.url?' '+item.url:''),bold:false,link:false}],{size:9,lead:13,after:3,color:MUTED}));break;
   }
   case 'embed':layout.text('Embedded content: '+(block.title||block.kind)+' ('+block.url+')',{size:9,color:MUTED});break;
  }
 }
 if(detail.corrections?.length){
  layout.heading('Corrections and updates',3);
  for(const note of detail.corrections)layout.paragraph([{text:dateLabel(note.at)+' · '+note.kind+': '+note.text,bold:false,link:false}],{size:9.5,lead:14,after:4});
 }

 // Closing panel: where to read the original, the QR code to open it, and the official channels.
 const qr=await pdf.embedPng(await QRCode.toBuffer(canonical,{type:'png',margin:1,width:360,errorCorrectionLevel:'M',color:{dark:'#04411f',light:'#ffffff'}}));
 const icons=new Map<string,PDFImage>();
 for(const item of social){
  const file=path.join(assetDirectory,'social',item.platform+'.svg');
  try{const raw=await fs.readFile(file,'utf8'),svg=/fill="none"/.test(raw)?raw.replace(/currentColor/g,'#04411f'):raw.replace('<svg ','<svg fill="#04411f" width="48" height="48" ').replace(/<path /g,'<path fill="#04411f" ');icons.set(item.platform,await pdf.embedPng(await sharp(Buffer.from(svg),{density:300}).resize(96,96,{fit:'contain',background:'#ffffff00'}).png().toBuffer()));}catch{/* a missing icon is skipped */}
 }
 const panel=icons.size?168:124;layout.y-=10;layout.ensure(panel+10);
 const top=layout.y,page=layout.page;
 page.drawRectangle({x:MARGIN,y:top-panel,width:WIDTH,height:panel,color:MINT});
 page.drawImage(qr,{x:MARGIN+16,y:top-16-92,width:92,height:92});
 page.drawText('Scan to read online',{x:MARGIN+16,y:top-16-92-13,font:semibold,size:8,color:GREEN});
 const textX=MARGIN+128;
 page.drawText(layout.clean(serif,'Read this '+kind+' online'),{x:textX,y:top-30,font:serif,size:15,color:INK});
 const shown=canonical.replace(/^https?:\/\//,''),linkWidth=Math.min(WIDTH-140,semibold.widthOfTextAtSize(shown,9.5));
 page.drawText(shown.length>70?shown.slice(0,67)+'…':shown,{x:textX,y:top-50,font:semibold,size:9.5,color:GREEN});
 const annotation=pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:[textX,top-54,textX+linkWidth,top-40],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(canonical)}});
 page.node.addAnnot(pdf.context.register(annotation));
 const note=layout.wrap([{text:'The online version carries the latest corrections and related coverage. Pakistan Strategic Forum publishes analysis, reports and research on the defence, security and strategic affairs of Pakistan.',bold:false,link:false}],9,WIDTH-140,regular,semibold);
 note.forEach((line,n)=>{let cursor=textX;for(const token of line){if(!token.space)page.drawText(token.text,{x:cursor,y:top-70-n*13,font:regular,size:9,color:MUTED});cursor+=token.width;}});
 if(icons.size){
  let x=textX;const y=top-panel+22;page.drawText('Follow Pakistan Strategic Forum',{x:textX,y:y+30,font:semibold,size:8,color:GREEN});
  for(const item of social){
   const icon=icons.get(item.platform);if(!icon)continue;
   page.drawImage(icon,{x,y,width:20,height:20});
   const href=channelUrl(item.url);if(href)page.node.addAnnot(pdf.context.register(pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,y,x+20,y+20],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(href)}})));
   x+=30;
  }
 }
 layout.y=top-panel-12;

 const pages=pdf.getPages();
 pages.forEach((p,n)=>{p.drawLine({start:{x:MARGIN,y:48},end:{x:PAGE[0]-MARGIN,y:48},thickness:.8,color:LINE});
  p.drawText('Pakistan Strategic Forum  ·  '+shown.slice(0,80),{x:MARGIN,y:32,font:regular,size:7.5,color:MUTED});
  const label='Page '+(n+1)+' of '+pages.length;p.drawText(label,{x:PAGE[0]-MARGIN-regular.widthOfTextAtSize(label,7.5),y:32,font:regular,size:7.5,color:MUTED});});
 const clean=(value:string)=>value.replace(/[\u0000-\u001f]/g,' ').trim();
 pdf.setTitle(clean((retraction?'[Retracted] ':'')+detail.title));pdf.setAuthor(clean(authors.join(', ')||'Pakistan Strategic Forum'));pdf.setSubject(clean(kind==='report'?'PSF report':'PSF article'));
 pdf.setCreator('Pakistan Strategic Forum');pdf.setProducer('Pakistan Strategic Forum');pdf.setLanguage('en');
 return Buffer.from(await pdf.save());
}

export type ArticlePdfInput={detail:ArticleDetail;canonical:string;kind:'article'|'report';revision:string};
/** Cached by content, so an edit or correction produces a new file. Two builds at a time, so a burst of requests cannot exhaust memory. */
export async function articlePdf(input:ArticlePdfInput):Promise<Buffer>{
 const {detail,canonical,kind}=input;
 const hash=createHash('sha256').update(JSON.stringify({format:FORMAT_VERSION,kind,canonical,revision:input.revision,title:detail.title,blocks:detail.blocks,modified:detail.modifiedAt,retraction:(detail as {retraction?:unknown}).retraction||null,corrections:detail.corrections||[]})).digest('hex');
 const cache=path.join(cacheDirectory,hash+'.pdf');
 try{return await fs.readFile(cache);}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw new HttpError(503,'pdf_unavailable','The PDF is temporarily unavailable. Please try again.');}
 if(inFlight.has(hash))return inFlight.get(hash)!;
 if(inFlight.size>=2)throw new HttpError(503,'pdf_busy','PDFs are being prepared. Please try again shortly.');
 const work=(async()=>{
  const channels=(await publicSocial().catch(()=>({channels:[]}))).channels.filter(c=>(PLATFORMS as readonly string[]).includes(c.platform)).map(c=>({platform:c.platform,url:c.url,handle:c.handle}));
  const ordered=PLATFORMS.map(p=>channels.find(c=>c.platform===p)).filter(Boolean) as Social[];
  const bytes=await build(detail,canonical,kind,ordered);
  await fs.mkdir(cacheDirectory,{recursive:true});
  const temp=cache+'.'+randomUUID()+'.tmp';
  try{await fs.writeFile(temp,bytes,{mode:0o600,flag:'wx'});await fs.rename(temp,cache);}finally{await fs.unlink(temp).catch(()=>{});}
  void pruneCache();
  return bytes;
 })();
 inFlight.set(hash,work);try{return await work;}finally{inFlight.delete(hash);}
}
/** Keep the cache bounded: the newest 300 files stay. */
async function pruneCache(){
 try{
  const names=(await fs.readdir(cacheDirectory)).filter(name=>name.endsWith('.pdf'));if(names.length<=300)return;
  const stats=await Promise.all(names.map(async name=>({name,time:(await fs.stat(path.join(cacheDirectory,name))).mtimeMs})));
  stats.sort((a,b)=>b.time-a.time);for(const old of stats.slice(300))await fs.unlink(path.join(cacheDirectory,old.name)).catch(()=>{});
 }catch{/* pruning is best effort */}
}
export type {Image};
