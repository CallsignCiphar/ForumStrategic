export const USER_DIRECTORY_VIEWS=[
 ['All',''],
 ['Article Writers','role=article_writer'],
 ['Research Writers','role=research_writer'],
 ['Reviewers','role=academic_reviewer&role=psf_reviewer&role=approver&role=reviewer'],
 ['Experts','role=expert'],
 ['Photographers','role=photographer'],
 ['Staff and admins','access=staff'],
 ['Invited','status=invited'],
 ['Invitation revoked','status=invite_revoked'],
 ['Deactivated','status=deactivated'],
 ['Deleted','status=deleted'],
 ['Banned','status=banned'],
 ['Permanently rejected','status=permanently_rejected'],
] as const;

/** Address key for a directory tab; "All" has none. A tab narrows the list independently of the filter dropdowns. */
export const userTabKey=(name:string)=>name==='All'?'':name.toLowerCase().replaceAll(' ','-');
