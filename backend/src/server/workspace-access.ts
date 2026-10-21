import {hasWorkspacePermissions} from '../../../shared/workspace-access';
import {forbidden} from './http';
/** A pending/returned signup has account rights, but no contributor/admin notification centre. */
export function assertWorkspaceAccess(user:{permissions:Iterable<string>}){if(!hasWorkspacePermissions(user.permissions))throw forbidden('Contributor workspace access is available after an application is approved. You can view your application and account settings.');}
