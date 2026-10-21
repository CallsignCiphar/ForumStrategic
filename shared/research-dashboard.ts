/** The six research states in the supplied status boards; reports never enter these counts. */
export const RESEARCH_BOARD_GROUPS=[
 {key:'submitted',label:'Submitted',statuses:['submitted']},
 {key:'screening',label:'Screening',statuses:['desk_review']},
 {key:'under_review',label:'Under review',statuses:['in_review']},
 {key:'changes_requested',label:'Revisions requested',statuses:['revisions_requested','returned_formatting','minor_edits']},
 {key:'awaiting_approval',label:'Awaiting final approval',statuses:['editor_decision','awaiting_approval','approved']},
 {key:'published',label:'Published',statuses:['published']},
] as const;
export type ResearchBoardKey=typeof RESEARCH_BOARD_GROUPS[number]['key'];
export type ResearchBoardCounts=Record<ResearchBoardKey,number>;
export function researchBoardCounts(rows:readonly {status:string;count?:number}[]):ResearchBoardCounts{
 return Object.fromEntries(RESEARCH_BOARD_GROUPS.map(group=>[group.key,rows.reduce((total,row)=>total+(group.statuses.some(status=>status===row.status)?row.count??1:0),0)])) as ResearchBoardCounts;
}
