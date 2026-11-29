import {galleryVisible} from './gallery-domain';
import {PROFILE_PLATFORMS} from '../../../shared/profile-links';
import {accessFor} from './access';
import {and,eq,isNull,or,sql} from 'drizzle-orm';
import type {PublicAuthorProfile} from '@psf/contracts';
import {db,schema} from '@/db/client';
import {slugify,toSummary} from '@/lib/content';
import {currentPublicArticles} from './public-visibility';
import {activeTopics} from './taxonomy';
import {HttpError,notFound} from './http';

type Reader=Pick<typeof db,'select'>;
export async function profileReady(user:typeof schema.users.$inferSelect,reader:Reader=db){
 if(user.deletedAt)return false;
 if(!user.emailVerifiedAt||user.passwordHash==='!invited'||user.mfaRecoveryReceiptHash)return false;
 const roles=await reader.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,user.id));
 const access=await accessFor(user.id,['reader',...roles.map(r=>r.role)],reader);return !access.mfaRequired||user.mfaEnabled;
}
export async function publishedUserSlugs(id:string,reader:Reader=db){
 const p=schema.posts,a=schema.postAuthors;
 const rows=await reader.select({slug:p.slug}).from(p).where(and(eq(p.status,'published'),or(isNull(p.publishedAt),sql`${p.publishedAt}<=now()`),or(eq(p.authorId,id),sql`exists(select 1 from ${a} where ${a.postId}=${p.id} and ${a.userId}=${id} and ${a.removedAt} is null)`)));
 return new Set(rows.map(r=>r.slug));
}
/** Being listed without published work needs the account's opt-in and a staff approval for eligible roles. */
export async function publicPhoto(id:string,reader:Reader=db){
 const [row]=await reader.select({photo:schema.profilePhotos,profile:schema.profiles,user:schema.users}).from(schema.profilePhotos).innerJoin(schema.profiles,or(eq(schema.profiles.photoId,schema.profilePhotos.id),eq(schema.profiles.coverPhotoId,schema.profilePhotos.id))).innerJoin(schema.users,eq(schema.users.id,schema.profiles.userId)).where(and(eq(schema.profilePhotos.id,id),eq(schema.profiles.isPublic,true)));
 if(!row||row.user.status==='banned'||!await profileReady(row.user,reader))return null;
 const [publishedPhoto]=await reader.select({id:schema.galleryPhotos.id}).from(schema.galleryPhotos).where(and(eq(schema.galleryPhotos.ownerId,row.user.id),galleryVisible())).limit(1);
 if(publishedPhoto)return row.photo;
 const published=await publishedUserSlugs(row.user.id,reader);
 if(published.size&&(await currentPublicArticles()).some(a=>published.has(a.slug)))return row.photo;
 if(row.user.status!=='active'||!row.profile.publicListingApproved)return null;
 const roles=await reader.select().from(schema.platformRoles).innerJoin(schema.platformRoleGrants,eq(schema.platformRoleGrants.roleId,schema.platformRoles.id)).where(eq(schema.platformRoleGrants.userId,row.user.id));
 return roles.some(r=>r.platform_roles.key==='expert'||r.platform_roles.permissions.includes('research.review'))?row.photo:null;
}
export async function publicAuthor(slug:string,query:URLSearchParams,options:{previewUserId?:string}={}):Promise<PublicAuthorProfile>{
 const [alias]=await db.select().from(schema.profileAliases).where(eq(schema.profileAliases.slug,slug));
 let [row]:({profile:typeof schema.profiles.$inferSelect;user:typeof schema.users.$inferSelect}|undefined)[]=await db.select({profile:schema.profiles,user:schema.users}).from(schema.profiles).innerJoin(schema.users,eq(schema.users.id,schema.profiles.userId)).where(options.previewUserId?eq(schema.profiles.userId,options.previewUserId):alias?eq(schema.profiles.userId,alias.userId):eq(schema.profiles.slug,slug));
 if(row?.user.status==='banned')throw new HttpError(410,'gone','This author page is unavailable.');
 const all=await currentPublicArticles(),owned=row?await publishedUserSlugs(row.user.id):null;
 let items=all.filter(a=>row?owned!.has(a.slug):a.author.slug===slug||slugify(a.author.name)===slug||a.publication?.authors.some(p=>p.profileSlug===slug||slugify(p.name)===slug));
 // A matching account URL is not a verified claim to an original archive byline.
 // Preserve the public bibliography without borrowing that account's name, bio or photo.
 if(row&&!options.previewUserId&&!items.length){const archive=all.filter(a=>a.provenance.source==='pakstrategic-archive'&&(a.author.slug===slug||slugify(a.author.name)===slug));if(archive.length){items=archive;row=undefined;}}
 const ready=row?await profileReady(row.user):false;
 let listed=false,badges:string[]=[];
 if(row){
  const roleRows=await db.select().from(schema.platformRoles).innerJoin(schema.platformRoleGrants,eq(schema.platformRoleGrants.roleId,schema.platformRoles.id)).where(eq(schema.platformRoleGrants.userId,row.user.id));
  const expert=roleRows.some(r=>r.platform_roles.key==='expert'),reviewer=roleRows.some(r=>r.platform_roles.permissions.includes('research.review'));
  listed=!!(ready&&row.user.status==='active'&&row.profile.isPublic&&row.profile.publicListingApproved&&(expert||reviewer));
  if(row.profile.isPublic&&ready){if(expert)badges.push('PSF Expert');if(roleRows.some(r=>r.platform_roles.key==='research_writer'))badges.push('Research Writer');} // Reviewer badge wording awaits O7; assignments are never disclosed.
 }
 const eligible=items.length>0||listed;
 if(!eligible&&!options.previewUserId)throw notFound();
 const full=!!(row?.profile.isPublic&&ready),p=row?.profile;
 const names=[p?.slug,slug,...row?(await db.select().from(schema.profileAliases).where(eq(schema.profileAliases.userId,row.user.id))).map(a=>a.slug):[]];
 const publicName=items.flatMap(i=>i.publication?.authors||[]).find(a=>a.profileSlug&&names.includes(a.profileSlug))?.name||items[0]?.author.name;
 const name=full||options.previewUserId&&!publicName?row?.profile.displayName||row?.user.name||publicName||'Contributor':publicName||'Contributor';
 const family=(['article','report','research'].includes(query.get('family')||'')?query.get('family'):'all') as PublicAuthorProfile['family'];
 const kind=(a:typeof items[number])=>a.publicationKind||(a.format==='Report'?'report':'article');
 const counts={all:items.length,article:items.filter(a=>kind(a)==='article').length,report:items.filter(a=>kind(a)==='report').length,research:items.filter(a=>kind(a)==='research').length};
 const [photos]=options.previewUserId?await db.select({count:sql<number>`count(*)::int`}).from(schema.galleryPhotos).where(and(eq(schema.galleryPhotos.ownerId,options.previewUserId),galleryVisible())):[];
 const filtered=family==='all'?items:items.filter(a=>kind(a)===family),pageCount=Math.max(1,Math.ceil(filtered.length/12)),page=Math.min(pageCount,Math.max(1,Math.floor(Number(query.get('page'))||1)));
 const topics=full?await activeTopics():[],labels=new Map(topics.flatMap(t=>[[t.slug,t.name],...t.subtopics.map(s=>[t.slug+'/'+s.slug,t.name+' / '+s.name])] as [string,string][]));
 const [photo]=full&&p?.photoId?await db.select({id:schema.profilePhotos.id,alt:schema.profilePhotos.alt,credit:schema.profilePhotos.credit}).from(schema.profilePhotos).where(eq(schema.profilePhotos.id,p.photoId)):[];
 const [cover]=full&&p?.coverPhotoId?await db.select({id:schema.profilePhotos.id,alt:schema.profilePhotos.alt,credit:schema.profilePhotos.credit}).from(schema.profilePhotos).where(eq(schema.profilePhotos.id,p.coverPhotoId)):[];
 const links=full&&p?.socialLinks?p.socialLinks.map(link=>({label:PROFILE_PLATFORMS[link.platform],url:link.url})):full&&p?[{label:'Google Scholar',url:p.scholarUrl},{label:'LinkedIn',url:p.linkedInUrl},{label:'X',url:p.xUrl},{label:'Website',url:p.website}].filter((v):v is {label:string;url:string}=>!!v.url):[];
 return {slug:p?.slug||slug,name,cover:cover?{url:'/api/v1/profile-photos/'+cover.id,alt:cover.alt,credit:cover.credit}:null,fullBio:full?p?.fullBio||null:null,email:full&&p?.showEmail?row?.user.email||null:null,kind:!row&&items[0]?.author.kind==='desk'?'desk':'person',publicDetails:full,title:full?p?.title||null:null,affiliation:full?p?.affiliation||null:null,department:full?p?.department||null:null,bio:full?p?.bio||null:null,expertise:full?(p?.expertise||[]).map(slug=>({slug,name:labels.get(slug)||slug})):[],links,badges,photo:photo?{url:'/api/v1/profile-photos/'+photo.id,alt:photo.alt,credit:photo.credit}:null,counts,items:filtered.slice((page-1)*12,page*12).map(toSummary),family,page,pageCount,total:filtered.length,eligible,...photos?{photoCount:photos.count}:{},...alias&&p?{redirect:p.slug}:{}};
}
