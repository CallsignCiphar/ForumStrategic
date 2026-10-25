import {and,eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {archiveAssetIsPublic} from './public-archive-assets';
import {mediaVersion} from './media';
/** The optimizer checks current authorization before serving its cached image bytes. */
export async function publicImageAvailable(path:string,version?:number){
 if(/^\/media\/(?:posts\/[\w.-]+\/[\w.-]+|catalog\/[\w.-]+)$/.test(path))return version===undefined&&archiveAssetIsPublic(path);
 const match=path.match(/^\/media\/uploads\/(\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif|svg))$/);
 if(!match)return false;
 const [parent]=await db.select({id:schema.media.id}).from(schema.media).where(and(eq(schema.media.storageKey,match[1]),eq(schema.media.isPublic,true)));
 return !!parent&&(await mediaVersion(parent.id,version))?.isPublic===true;
}
