/** Read-only archive inventory. Run after packaging/import; no article, asset or database row is changed. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {sql} from 'drizzle-orm';
import {db,pool} from './client';
import {archiveArticles,postFolder,ARTICLES_DIR,POSTS_ROOT,CATALOG_IMAGES_DIR} from '@/lib/content';
import {LEGACY_CATEGORY_MAP} from '@/lib/taxonomy';
import type {Image} from '@psf/contracts';

const output=process.argv.find(v=>v.startsWith('--report='))?.slice(9);
const digest=async()=>(await db.execute<{rows:number;checksum:string}>(sql`select count(*)::int rows,md5(string_agg(row_to_json(p)::text,'' order by id)) checksum from posts p where source='archive'`)).rows[0];
try{
 const before=await digest();
 const rows=(await db.execute<{id:string;slug:string;topic:string;subtopic:string|null;published_at:Date;locations:number;format:string}>(sql`select p.id,p.slug,p.topic,p.subtopic,p.format,p.published_at,(select count(*)::int from content_locations c join locations l on l.id=c.location_id where c.content_kind='article' and c.content_slug=p.slug and c.confirmed and l.active) locations from posts p where p.source='archive' order by p.slug`)).rows;
 const records=new Map(rows.map(r=>[r.slug,r])),items=[];
 for(const article of archiveArticles()){
  const row=records.get(article.slug),folder=postFolder(article.slug);
  const raw=folder?JSON.parse(await fs.readFile(path.join(POSTS_ROOT,folder,'article.json'),'utf8')):null;
  const sourceCategories=(raw?.categories||[]).map((c:{name:string})=>c.name),mapped=sourceCategories.filter((n:string)=>LEGACY_CATEGORY_MAP[n]);
  const images:Image[]=[...(article.image?[article.image]:[]),...article.blocks.flatMap(b=>b.type==='image'?[b.image]:b.type==='gallery'?b.images:[])];
  const imageRows=[];
  for(const image of [...new Map(images.map(i=>[i.url,i])).values()]){
   const url=new URL(image.url),parts=url.pathname.split('/').filter(Boolean).map(decodeURIComponent);let file:string|null=null,expected:string|undefined;
   if(parts[0]==='media'&&parts[1]==='posts'&&parts.length===4){file=path.join(POSTS_ROOT,parts[2],parts[3]);const ref=JSON.parse(await fs.readFile(path.join(POSTS_ROOT,parts[2],'article.json'),'utf8'));expected=ref.assets?.find((a:{local_path:string})=>a.local_path==='assets/'+parts[3])?.sha256;file=path.join(POSTS_ROOT,parts[2],'assets',parts[3]);}
   if(parts[0]==='media'&&parts[1]==='catalog'&&parts.length===3)file=path.join(CATALOG_IMAGES_DIR,parts[2]);
   if(!file||!file.startsWith(ARTICLES_DIR+path.sep))throw Error('Unexpected archive image location: '+url.pathname);
   const bytes=await fs.readFile(file).catch(()=>null),sha=bytes?createHash('sha256').update(bytes).digest('hex'):null;
   imageRows.push({path:url.pathname,exists:!!bytes,checksumVerified:expected?sha===expected:null,altPresent:!!image.alt.trim(),credit:image.credit||null,caption:image.caption||null});
  }
  const unresolved=(raw?.assets||[]).filter((a:{status?:string})=>a.status==='missing').map((a:{id:string;original_url?:string})=>({id:a.id,sourceUrl:a.original_url||null}));
  items.push({id:row?.id||null,slug:article.slug,title:article.title,path:'/articles/'+article.slug,managePath:row?'/admin/articles/published/'+row.id:null,coveragePath:row?'/admin/global-watch?state=all&source=archive&q='+encodeURIComponent(article.slug):null,sourceFolder:folder||null,originalPublishedAt:article.publishedAt,storedPublishedAt:row?.published_at?new Date(row.published_at).toISOString():null,publicationKind:article.publicationKind,format:article.format,sourceCategories,mappedSourceCategories:mapped,currentTopic:row?.topic||article.topic.slug,currentSubtopic:row?.subtopic||article.topic.subtopic?.slug||null,confirmedLocations:row?.locations||0,classificationNeedsReview:!mapped.length,hasCardImage:!!article.image,missingSourceAssets:unresolved,images:imageRows});
 }
 const after=await digest();if(JSON.stringify(before)!==JSON.stringify(after))throw Error('Archive changed during the read-only audit; rerun on a stable snapshot.');
 const report={checkedAt:new Date().toISOString(),scope:'Read-only packaged archive and database inventory. Missing source media, credit and geography are editorial evidence gaps; no inferred assignments or synthetic credits were written.',productionChanged:false,archive:before,archiveChecksumUnchanged:true,summary:{articles:items.length,registered:items.filter(i=>i.id).length,legacyReportLabels:items.filter(i=>i.format==='Report').length,withoutCardImage:items.filter(i=>!i.hasCardImage).length,withoutConfirmedLocation:items.filter(i=>!i.confirmedLocations).length,classificationNeedsReview:items.filter(i=>i.classificationNeedsReview).length,missingSourceAssets:items.reduce((n,i)=>n+i.missingSourceAssets.length,0),renderedImagePlacements:items.reduce((n,i)=>n+i.images.length,0),brokenRenderedImages:items.flatMap(i=>i.images).filter(i=>!i.exists||i.checksumVerified===false).length,renderedImagesWithoutExplicitCredit:items.flatMap(i=>i.images).filter(i=>!i.credit).length},items};
 if(output)await fs.writeFile(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({summary:report.summary,archiveChecksumUnchanged:true,report:output||null}));
}finally{await pool.end();}
