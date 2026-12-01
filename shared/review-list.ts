/** Shared reviewer-list labels and truthful derived filters; no author data. */
export const REVIEW_LIST_TABS=[['','All'],['invited','Invitations'],['in-progress','In progress'],['accepted','To review'],['resubmitted','Re-submitted'],['completed-accept','Completed: approved'],['completed-revisions','Completed: revisions requested'],['completed-reject','Completed: rejected'],['submitted','All completed'],['declined','Declined'],['closed','Closed']] as const;
export const REVIEW_DUE_FILTERS=[['','All due dates'],['overdue','Overdue'],['this-week','Due this week'],['next-7-days','Due in the next 7 days'],['none','No deadline']] as const;
type Item={round:number;status:string;recommendation:string|null;availability:{state:string;canRespond:boolean}};
export function matchesReviewStatus(row:Item,key:string){
 if(!key)return true;
 if(key==='closed')return row.availability.state==='closed'&&row.status!=='declined';
 if(key==='declined')return row.status==='declined';
 if(key==='submitted')return row.status==='submitted';
 if(key.startsWith('completed-'))return row.status==='submitted'&&(key==='completed-revisions'?['minor_revisions','major_revisions'].includes(row.recommendation||''):row.recommendation===key.slice(10));
 if(!row.availability.canRespond)return false;
 if(key==='in-progress')return row.status==='accepted';
 return key==='resubmitted'?row.round>1&&row.status==='accepted':key==='accepted'?row.status==='accepted'&&row.round===1:row.status===key;
}
