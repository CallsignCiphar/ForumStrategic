/** Keep keyboard focus within the visible, enabled controls of an open modal. */
export function trapModalTab(dialog:HTMLDialogElement,e:KeyboardEvent){
if(e.defaultPrevented||e.key!=='Tab'||e.altKey||e.ctrlKey||e.metaKey)return;
   const items=Array.from(dialog.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[tabindex],[contenteditable="true"]')).filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&!el.closest('[inert]')&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden');
   const first=items[0],last=items.at(-1),active=document.activeElement,atStop=items.includes(active as HTMLElement);
   if(!first){e.preventDefault();dialog.focus();return;}
   if(e.shiftKey&&(active===first||!atStop)){e.preventDefault();last?.focus();}
   else if(!e.shiftKey&&(active===last||!atStop)){e.preventDefault();first.focus();}
}

const scrollLocks=new WeakMap<HTMLElement,{count:number;previous:string}>();
/** Nested dialogs may unmount together in either order; restore scrolling after the final release. */
export function lockModalScroll(body:HTMLElement=document.body){
 let state=scrollLocks.get(body);
 if(!state){state={count:0,previous:body.style.overflow};scrollLocks.set(body,state);}
 state.count++;body.style.overflow='hidden';
 let released=false;
 return()=>{if(released)return;released=true;state.count--;if(state.count===0){body.style.overflow=state.previous;scrollLocks.delete(body);}};
}
