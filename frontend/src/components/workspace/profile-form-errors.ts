import {AccountError} from '@/lib/auth-client';

export type ProfileIssue = {message:string;field?:string;stale?:boolean};

export function profileSaveIssue(error:unknown):ProfileIssue {
 if(error instanceof AccountError) {
  return {message:error.message,field:error.field?.split('.')[0],stale:error.code==='conflict'&&error.field==='revision'};
 }
 return {message:'Your profile could not be saved. Please try again.'};
}

export function firstInvalidProfileField(form:HTMLFormElement):ProfileIssue|undefined {
 for(const control of form.elements) {
  if(!(control instanceof HTMLInputElement||control instanceof HTMLTextAreaElement||control instanceof HTMLSelectElement))continue;
  if(control.willValidate&&!control.validity.valid) {
   const field=control.dataset.profileField||control.name;
   const message=field==='username'&&control.validity.patternMismatch
    ?'Use lowercase letters, numbers and single hyphens.'
    :control.validationMessage;
   return {field,message};
  }
 }
}

export function focusProfileIssue(issue:ProfileIssue,form:HTMLFormElement|null,summary:HTMLElement|null) {
 const control=issue.field?form?.querySelector<HTMLElement>(
  `[name="${CSS.escape(issue.field)}"][aria-invalid="true"]:not([type="hidden"]), [data-profile-field="${CSS.escape(issue.field)}"][aria-invalid="true"]`
 ):null;
 const closed=control?.closest('details:not([open])');
 if(closed)closed.setAttribute('open','');
 const destination=control||summary;
 destination?.focus({preventScroll:true});
 const region=control?.closest('label')||destination;
 if(region)requestAnimationFrame(()=>{
  if(region.isConnected)region.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 });
}
