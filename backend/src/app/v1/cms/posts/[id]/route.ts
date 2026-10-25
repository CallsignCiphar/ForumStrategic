import {z} from 'zod';
import {body,ok} from '@/server/http';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {editablePublicationBody,editingView,PublicationPatch,savePublicationDraft} from '@/server/publication-editing';
import {hasUnpublishedChanges} from '@/server/publication-snapshots';
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,'cms.access'),data=await editingView(u,z.uuid().parse(params.id));return ok({post:{...data.post,bodyEditable:data.bodyEditable},featured:data.featured});});
/** Legacy client adapter: the replacement Admin and CMS share all permission/version checks. */
export const PATCH=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,'posts.edit'),post=await savePublicationDraft(req,u,z.uuid().parse(params.id),await body(req,PublicationPatch,1000000));return ok({post:{...post,unpublishedChanges:hasUnpublishedChanges(post),bodyEditable:editablePublicationBody(post)}});});
