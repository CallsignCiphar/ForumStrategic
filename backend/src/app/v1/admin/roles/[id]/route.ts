import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {EditRoleInput,DeleteRoleInput,editRole,deleteRole,roleDeletePreview} from '@/server/role-catalogue';
export const GET=api<{id:string}>(async(req,{params})=>ok(await roleDeletePreview(await requireUser(req,'roles.manage'),z.uuid().parse(params.id))));
export const PATCH=api<{id:string}>(async(req,{params})=>ok(await editRole(req,await requireUser(req,'roles.manage'),z.uuid().parse(params.id),await body(req,EditRoleInput))));
export const DELETE=api<{id:string}>(async(req,{params})=>ok(await deleteRole(req,await requireUser(req,'roles.manage'),z.uuid().parse(params.id),await body(req,DeleteRoleInput))));
