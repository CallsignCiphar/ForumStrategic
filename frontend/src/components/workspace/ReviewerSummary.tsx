import {formatShortDate} from '../../lib/format';
import type {PortalReviewSummary} from '@psf/contracts';
export function ReviewerSummary({data}:{data:PortalReviewSummary}){
 const date=(value:string)=>formatShortDate(value+'T12:00:00+05:00');
 return <section className="reviewer-dashboard-summary" aria-labelledby="reviewer-summary-heading"><h2 id="reviewer-summary-heading">Your reviews</h2><dl>
  <div><dt>Assigned</dt><dd>{data.assigned.toLocaleString('en-GB')}<small>Available assignment history</small></dd></div>
  <div><dt>Pending</dt><dd>{data.pending.toLocaleString('en-GB')}<small>{data.invitations} invitations · {data.accepted} accepted</small></dd></div>
  <div><dt>Completed</dt><dd>{data.completed.toLocaleString('en-GB')}<small>All time</small></dd></div>
  <div><dt>Average days to complete</dt><dd>{data.completionDays===null?'None':data.completionDays===0&&data.completionSamples>0?'<0.1':data.completionDays.toLocaleString('en-GB',{maximumFractionDigits:1})}<small>{data.completionSamples?data.completionSamples+' reviews with recorded acceptance and completion times':'No timed completions yet'}</small></dd></div>
  <div><dt>Due this week</dt><dd>{data.dueThisWeek.toLocaleString('en-GB')}<small>{date(data.period.from)}–{date(data.period.to)} · PKT</small></dd></div>
 </dl></section>;
}
