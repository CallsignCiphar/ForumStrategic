export const STATUS_LABEL:Record<string,string>={inactive:"Inactive",pending_reactivation:"Awaiting reactivation",content_deactivated:"Publication deactivated",content_reactivation_requested:"Reactivation requested",content_reactivated:"Publication reactivated",content_reactivation_declined:"Reactivation declined",created:"Draft created",editor_assigned:"Editor assigned",sent_to_review:"Review started",review_submit:"Review received",resubmitted:"Revision submitted",coauthor_added:"Co-author added",coauthor_invited:"Co-author invited",coauthor_accepted:"Co-author accepted",coauthor_declined:"Co-author declined",coauthor_removed:"Co-author removed",coauthors_reordered:"Author order changed",retracted:"Retracted",returned_formatting:"Formatting changes requested",minor_edits:"Final minor edits requested",editor_decision:"Editorial decision required",version_restored:"Version restored",draft_deleted:"Draft deleted",draft_restored:"Draft restored",reviews_completed:"Reviews completed",closed:"Closed",declined:"Declined",accept:"Approve",minor_revisions:"Minor revisions",major_revisions:"Major revisions",reject:"Reject",draft:"Draft",scheduled:"Scheduled",unpublished:"Unpublished",archived:"Unpublished",under_review:"Under moderation",deleted:"Deleted",republished:"Republished",schedule_cancelled:"Schedule cancelled",correction_added:"Correction added",pending:"Pending",info_requested:"More information requested",info_replied:"Information supplied",returned:"Changes requested",approved:"Approved",temporarily_rejected:"Temporarily rejected",reapplied:"Application reopened",permanently_rejected:"Permanently rejected",withdrawn:"Withdrawn",submitted:"Submitted",desk_review:"Editorial screening",in_review:"In review",revisions_requested:"Revisions requested",awaiting_approval:"Awaiting final approval",published:"Published",rejected:"Rejected",invited:"Invited",invite_revoked:"Invitation revoked",accepted:"Accepted",cancelled:"Cancelled",active:"Active",deactivated:"Deactivated",suspended:"Deactivated",removed_ban:"Removed — account ban",banned:"Banned"};
const workspaceMonths=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sept','Oct','Nov','Dec'];
/** Explicit punctuation keeps server and browser ICU versions hydration-compatible. */
export function workspaceDate(date:string|Date|null):string{
 if(!date)return '—';
 const fields:Record<string,string>={};
 for(const part of new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Karachi'}).formatToParts(new Date(date)))fields[part.type]=part.value;
 return `${Number(fields.day)} ${workspaceMonths[Number(fields.month)-1]} ${fields.year}, ${fields.hour}:${fields.minute} PKT`;
}
const workspaceLongMonths=['January','February','March','April','May','June','July','August','September','October','November','December'];
/** Use one supplied snapshot and explicit punctuation for server/browser day headings. */
export function workspaceFullDate(date:string|Date|null):string{
 if(!date)return '—';
 const fields:Record<string,string>={};
 for(const part of new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'2-digit',year:'numeric',timeZone:'Asia/Karachi'}).formatToParts(new Date(date)))fields[part.type]=part.value;
 return `${fields.weekday}, ${Number(fields.day)} ${workspaceLongMonths[Number(fields.month)-1]} ${fields.year}`;
}
export const contentFamily=(type:string)=>["Research paper","Policy brief","Emerging Scholars"].includes(type)?"research":["Report","OSINT report"].includes(type)?"reports":"articles";
export const contentPath=(item:{id:string;type:string})=>`/portal/${contentFamily(item.type)}/${item.id}`;

export const IN_REVIEW_STATUSES=["submitted","desk_review","in_review","editor_decision","awaiting_approval","approved"] as const;
