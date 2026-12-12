import {STATUS_LABEL} from './workspace';

/** The states the prototype groups under "Pending review". */
export const PENDING_STATUSES=['submitted','desk_review','in_review','editor_decision','awaiting_approval','approved','under_review'];
export const CHANGE_STATUSES=['revisions_requested','returned_formatting','minor_edits'];
export const EDITABLE_STATUSES=['draft',...CHANGE_STATUSES];
/** The prototype's short status wording for a content record. */
export const editorialStatus=(status:string)=>status==='published'?'Live':status==='scheduled'?'Scheduled':PENDING_STATUSES.includes(status)?'Pending review':CHANGE_STATUSES.includes(status)?'Changes requested':['inactive','pending_reactivation','unpublished'].includes(status)?'Inactive':status==='draft'?'Draft':status==='rejected'?'Rejected':['deleted','removed_ban'].includes(status)?'Deleted':STATUS_LABEL[status]||status.replaceAll('_',' ');
