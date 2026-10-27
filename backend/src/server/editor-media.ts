import type {PublicationRecord} from '@psf/contracts';
import {and,eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {docMediaRefs,type RichNode} from '@/lib/richtext';
import {mediaVersion} from './media';
import {bad} from './http';
import {IMAGE_RULES,imageMatchesRule} from '../../../shared/image-rules';
type Reader=Pick<typeof db,'select'>;
/** A private historical version is usable publicly only if these exact bytes were published. */
export async function publicEditorImage(id:string,version:number|undefined,reader:Reader=db){
 const m=await mediaVersion(id,version,reader);if(!m)return null;
 const [parent]=await reader.select({public:schema.media.isPublic}).from(schema.media).where(eq(schema.media.id,id));if(!parent?.public)return null;if(m.isPublic)return m;
 const [published]=await reader.select({id:schema.mediaVersions.mediaId}).from(schema.mediaVersions).where(and(eq(schema.mediaVersions.mediaId,id),eq(schema.mediaVersions.sha256,m.sha256),eq(schema.mediaVersions.isPublic,true))).limit(1);
 return published?m:null;
}
export async function validateCmsMedia(doc:RichNode|null|undefined,featuredId:string|null|undefined,reader:Reader,previous?:{doc:RichNode|null|undefined;featuredId:string|null|undefined},featuredVersion?:number){
 const refs=[...docMediaRefs(doc),...(featuredId?[{id:featuredId,version:featuredVersion,kind:'card' as const}]:[])],old=[...docMediaRefs(previous?.doc),...(previous?.featuredId?[{id:previous.featuredId,version:featuredVersion,kind:'card' as const}]:[])];
 for(const ref of refs){const m=await publicEditorImage(ref.id,ref.version,reader);if(!m)throw bad('Choose a published image from the media library. That image version is not available.','doc');
  if(previous&&!old.some(p=>p.id===ref.id&&p.version===ref.version&&p.kind===ref.kind)&&!imageMatchesRule(m,IMAGE_RULES[ref.kind]))throw bad(IMAGE_RULES[ref.kind].label+' does not meet the format, dimensions or size requirements.','doc');
 }
}

/** Recheck saved artwork at publication/restore; a prior save does not grant future access. */
export async function validatePublicationArtwork(record:PublicationRecord|null|undefined,reader:Reader){
 if(!record)return;
 for(const kind of ['cover','hero','share'] as const){const id=record[kind+'MediaId' as 'coverMediaId'];if(!id)continue;const version=record[kind+'ImageVersion' as 'coverImageVersion'];if(!await publicEditorImage(id,version,reader))throw bad('A saved publication image is no longer public. Choose an available image.','details.'+kind+'MediaId');}
}
