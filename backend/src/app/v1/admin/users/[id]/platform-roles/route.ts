import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {AssignmentInput,RoleProfileInput,assignmentOptions,replaceAssignments} from '@/server/role-assignments';
export const GET=api<{id:string}>(async(req,{params})=>ok(await assignmentOptions(await requireUser(req,'users.assign_roles'),z.uuid().parse(params.id))));
export const PATCH=api<{id:string}>(async(req,{params})=>ok(await replaceAssignments(req,await requireUser(req,'users.assign_roles'),z.uuid().parse(params.id),await body(req,AssignmentInput))));
/** Compatibility for existing clients: the same fresh, atomic role/profile boundaries apply. */
export const POST=api<{id:string}>(async(req,{params})=>ok(await replaceAssignments(req,await requireUser(req,'users.assign_roles'),z.uuid().parse(params.id),await body(req,z.object({roleId:z.uuid(),grant:z.boolean(),profile:RoleProfileInput.optional(),reason:z.string().trim().max(500).optional()}).strict()))));
