import {z} from 'zod';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {MediaChange,MediaDelete,editMedia,deleteMedia} from '@/server/media-library';
import {requireUser} from '@/server/session';
type P={id:string};
/** Compatibility routes share the version, reason and retained-history guards. */
export const PATCH=api<P>(async(req,{params})=>{await requireUser(req,'media.manage');const id=z.uuid().parse(params.id),result=await editMedia(req,id,await body(req,MediaChange));return ok({media:{...result.image,originalName:result.image.name}});});
export const DELETE=api<P>(async(req,{params})=>{await requireUser(req,'media.manage');return ok(await deleteMedia(req,z.uuid().parse(params.id),await body(req,MediaDelete)));});
