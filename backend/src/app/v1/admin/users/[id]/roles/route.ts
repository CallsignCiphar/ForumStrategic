import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {ROLES} from '@/server/permissions';
import {RoleProfileInput,replaceAssignments} from '@/server/role-assignments';
/** Existing Portal clients share current rank, union, profile, MFA and transaction checks. */
export const POST=api<{id:string}>(async(req,{params})=>ok(await replaceAssignments(req,await requireUser(req,'users.assign_roles'),z.uuid().parse(params.id),await body(req,z.object({role:z.enum(ROLES).exclude(['reader']),grant:z.boolean(),profile:RoleProfileInput.optional(),reason:z.string().trim().max(500).optional()}).strict()))));
