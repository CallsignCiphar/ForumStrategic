'use client';
import {isEventReportCategory} from '../../../../shared/authoring-rules';
export type ReportEventValue={reportCategory?:string;eventDate?:string;eventCity?:string;venue?:string;partners?:string};
export function ReportEventFields({value,onChange}:{value:ReportEventValue;onChange:(patch:Partial<ReportEventValue>)=>void}){
 const required=isEventReportCategory(value.reportCategory),star=required&&<span aria-hidden className="text-danger-700 ml-0.5">*</span>;
 return <details id="draft-event" className="workspace-panel" data-step="1" open><summary>Event details</summary><div className="auth-form">
  <div className="location-pair"><label><span>Event date{star}</span><input id="draft-event-date" type="date" aria-required={required} value={value.eventDate||""} onInput={e=>onChange({eventDate:e.currentTarget.value})} onChange={e=>onChange({eventDate:e.target.value})}/></label><label><span>City{star}</span><input id="draft-event-city" aria-required={required} value={value.eventCity||""} maxLength={150} onChange={e=>onChange({eventCity:e.target.value})}/></label></div>
  <label><span>Venue</span><input value={value.venue||""} maxLength={200} onChange={e=>onChange({venue:e.target.value})}/><small>Optional.</small></label>
  <label><span>Partner organisations</span><input value={value.partners||""} maxLength={1000} onChange={e=>onChange({partners:e.target.value})}/><small>Optional.</small></label>
  {!required&&<p className="editor-help">Date and city are required for conferences, roundtables and seminars.</p>}
 </div></details>;
}
