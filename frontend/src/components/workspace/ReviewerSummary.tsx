import type {PortalReviewSummary} from '@psf/contracts';
export function ReviewerSummary({data}:{data:PortalReviewSummary}){
 const date=(value:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(value+'T12:00:00+05:00'));
 return <section className="reviewer-dashboard-summary" aria-labelledby="reviewer-summary-heading"><h2 id="reviewer-summary-heading">Your reviews</h2><dl>
  <div><dt>Assigned</dt><dd>{data.assigned.toLocaleString('en-GB')}</dd><small>Available assignment history</small></div>
  <div><dt>Pending</dt><dd>{data.pending.toLocaleString('en-GB')}</dd><small>{data.invitations} invitations · {data.accepted} accepted</small></div>
  <div><dt>Completed</dt><dd>{data.completed.toLocaleString('en-GB')}</dd><small>All time</small></div>
  <div><dt>Average days to complete</dt><dd>{data.completionDays===null?'—':data.completionDays===0&&data.completionSamples>0?'<0.1':data.completionDays.toLocaleString('en-GB',{maximumFractionDigits:1})}</dd><small>{data.completionSamples?data.completionSamples+' reviews with recorded acceptance and completion times':'No timed completions yet'}</small></div>
  <div><dt>Due this week</dt><dd>{data.dueThisWeek.toLocaleString('en-GB')}</dd><small>{date(data.period.from)}–{date(data.period.to)} · PKT</small></div>
 </dl></section>;
}
