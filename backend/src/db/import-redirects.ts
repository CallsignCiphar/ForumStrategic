/** Generate only evidence-backed legacy paths; dry-run by default, --apply adds absent mappings. */
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {eq,sql} from 'drizzle-orm';
import {db,pool,schema} from './client';
import {archiveArticles} from '@/lib/content';
import {currentPublicArticles} from '@/server/public-visibility';
import {redirectPath} from '../../../shared/public-paths';
import {appendAudit} from '@/server/audit';
import {reservedSource,currentPublicPath} from '@/server/redirects';
const apply=process.argv.includes('--apply'),out=process.argv.find(v=>v.startsWith('--report='))?.slice(9);
const uuid=(path:string)=>{const h=createHash('sha256').update('psf-legacy-redirect:'+path).digest('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);};
try{
 const published=new Map((await currentPublicArticles()).map(a=>[a.slug,a])),plan:{legacyUrl:string;fromPath:string;toPath:string}[]=[],skipped:{slug:string;reason:string}[]=[],conflicts:{fromPath:string;existing:string;proposed:string}[]=[];
 for(const old of archiveArticles().filter(a=>a.status==='full')){
  const a=published.get(old.slug);if(!a){skipped.push({slug:old.slug,reason:'Not currently public'});continue;}
  let source:URL;try{source=new URL(old.provenance.legacyUrl);}catch{skipped.push({slug:old.slug,reason:'Missing verified original URL'});continue;}
  if(!['pakstrategic.com','www.pakstrategic.com','forumstrategic.com','www.forumstrategic.com'].includes(source.hostname)||!['https:','http:'].includes(source.protocol)||source.username||source.password||source.search||source.hash){skipped.push({slug:old.slug,reason:'Original URL needs explicit review'});continue;}
  const fromPath=redirectPath(source.pathname),toPath='/'+(a.publicationKind==='research'?'research':a.publicationKind==='report'?'reports':'articles')+'/'+a.slug;
  if(!fromPath){skipped.push({slug:old.slug,reason:'Original path needs explicit review'});continue;}
  if(fromPath===toPath){skipped.push({slug:old.slug,reason:'Already canonical'});continue;}
  const existing=plan.find(p=>p.fromPath===fromPath);if(existing&&existing.toPath!==toPath){conflicts.push({fromPath,existing:existing.toPath,proposed:toPath});continue;}
  if(!existing)plan.push({legacyUrl:source.href,fromPath,toPath});
 }
 let added=0,retained=0;
 await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-public-redirects'))`);
  for(const p of plan){const [before]=await tx.select().from(schema.siteRedirects).where(eq(schema.siteRedirects.fromPath,p.fromPath));
   if(before){if(before.toPath!==p.toPath||!before.enabled)conflicts.push({fromPath:p.fromPath,existing:before.enabled?before.toPath:'Disabled: '+before.toPath,proposed:p.toPath});else retained++;continue;}
   if(await reservedSource(p.fromPath,tx)||!await currentPublicPath(p.toPath,tx)){conflicts.push({fromPath:p.fromPath,existing:'Reserved source or unavailable destination',proposed:p.toPath});continue;}
   if(!apply)continue;
   const id=uuid(p.fromPath);await tx.insert(schema.siteRedirects).values({id,fromPath:p.fromPath,toPath:p.toPath,reason:'Verified original archive address mapped to its retained public article; original content and date unchanged.'});
   await appendAudit(null,{action:'settings.redirect_imported',targetType:'redirect',targetId:id,after:p},tx);added++;
  }
 });
 const result={checkedAt:new Date().toISOString(),mode:apply?'apply':'dry-run',planned:plan.length,added,retained,skipped,conflicts,mappings:plan};if(out)await writeFile(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({mode:result.mode,planned:plan.length,added,retained,skipped:skipped.length,conflicts:conflicts.length}));if(conflicts.length)process.exitCode=1;
}finally{await pool.end();}
