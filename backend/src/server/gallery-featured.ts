import {and,desc,eq,ilike,or,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {lockRoleManagement} from './role-management';
import {galleryVisible,publicGalleryPhotos} from './gallery-domain';
import type {AuthUser} from './session';
/** The gallery keeps its existing single selection and lifecycle; no post IDs or duplicate placement records. */
export async function featuredGallery(actor:AuthUser,q=''){
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'featured.manage');
  if(!current.permissions.has('gallery.view_all'))return null;
  const g=schema.galleryPhotos,term=q.trim().slice(0,100).replace(/[\\%_]/g,'\\$&'),visible=galleryVisible();
  const [rows,lead]=await Promise.all([tx.select().from(g).where(and(visible,term?or(ilike(g.title,'%'+term+'%'),ilike(g.reference,'%'+term+'%')):undefined)).orderBy(desc(g.publishedAt),desc(g.id)).limit(25),tx.select().from(g).where(visible).orderBy(desc(g.featuredHome),desc(g.publishedAt),desc(g.id)).limit(1)]);
  const combined=[...new Map([...lead,...rows].map(row=>[row.id,row])).values()],cards=await publicGalleryPhotos(combined,tx),view=(row:typeof g.$inferSelect)=>({id:row.id,version:row.version,card:cards.find(card=>card.slug===row.slug)!});
  return {key:'gallery_featured_photo',name:'Gallery featured photo',page:'Gallery',current:lead[0]?.featuredHome?view(lead[0]):null,fallback:lead[0]?view(lead[0]):null,items:rows.map(view)};
 });
}
