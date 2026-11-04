export type PublicationAvailability={version:number;status:string;active:boolean;deactivatedAt:string|null;requestedAt:string|null;canDeactivate:boolean;canReactivate:boolean;canRequestReactivation:boolean;canDecline:boolean};
/** Display-only states never replace the underlying reviewed workflow status. */
export function availabilityStatus(post:{status:string;active?:boolean;reactivationRequestedAt?:unknown}){return post.status==='published'&&post.active===false?post.reactivationRequestedAt?'pending_reactivation':'inactive':post.status;}
