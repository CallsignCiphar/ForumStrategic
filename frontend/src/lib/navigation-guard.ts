/** Only position metadata is kept in history; form values never leave component memory. */
type Stamp = {scope:string; index:number};
type Position = {stamp:Stamp|null; nativeIndex:number|null; href:string};
type Blocker = {dirty:()=>boolean; ask:(resume:()=>void)=>void};
type NavigationWindow = Window & {navigation?:{currentEntry?:{index:number}}};
const key='__psfHistoryPosition';
let controller:ReturnType<typeof createController>|undefined;

function createController(){
 const blockers=new Set<Blocker>(),scope=crypto.randomUUID();
 const originalPush=history.pushState.bind(history),originalReplace=history.replaceState.bind(history);
 const nativeIndex=()=>{const n=(window as NavigationWindow).navigation?.currentEntry?.index;return typeof n==='number'&&n>=0?n:null;};
 const stamp=(state:unknown):Stamp|null=>{const v=(state as Record<string,unknown>|null)?.[key] as Stamp|undefined;return v&&typeof v.scope==='string'&&Number.isSafeInteger(v.index)?v:null;};
 const position=(state:unknown=history.state):Position=>({stamp:stamp(state),nativeIndex:nativeIndex(),href:location.href});
 let current=position(),sequence=current.stamp||{scope,index:0};
 // Preserve the router's own state and mark the entry on which hydration finished.
 originalReplace({...history.state,[key]:sequence},'',location.href);current=position();
 const decorate=(state:unknown,s:Stamp)=>({...((state&&typeof state==='object')?state:{}),[key]:s});
 history.pushState=function(state,unused,url){const next={scope:sequence.scope,index:sequence.index+1};originalPush(decorate(state,next),unused,url);sequence=next;current=position();};
 history.replaceState=function(state,unused,url){originalReplace(decorate(state,sequence),unused,url);current=position();};
 const delta=(from:Position,to:Position)=>from.nativeIndex!==null&&to.nativeIndex!==null?to.nativeIndex-from.nativeIndex:from.stamp&&to.stamp&&from.stamp.scope===to.stamp.scope?to.stamp.index-from.stamp.index:null;
 const same=(a:Position,b:Position)=>delta(a,b)===0&&a.href===b.href;
 const accept=(target:Position)=>{current=target;if(target.stamp)sequence=target.stamp;};
 let restore:{origin:Position; target:Position; blocker:Blocker; x:number; y:number}|null=null;
 let permitted:Position|null=null;
 window.addEventListener('popstate',(event:PopStateEvent)=>{
  const target=position(event.state);
  if(permitted&&same(permitted,target)){permitted=null;accept(target);return;}
  if(restore){
   event.stopImmediatePropagation();
   if(same(restore.origin,target)){
    const pending=restore;restore=null;accept(target);window.scrollTo(pending.x,pending.y);
    if(!blockers.has(pending.blocker))return;
    pending.blocker.ask(()=>{const distance=delta(current,pending.target);if(distance===null||!distance)return;permitted=pending.target;history.go(distance);});
   }else{const distance=delta(target,restore.origin);if(distance!==null&&distance)history.go(distance);}
   return;
  }
  const blocker=[...blockers].reverse().find(item=>item.dirty());
  const from=new URL(current.href),to=new URL(target.href);
  if(!blocker||(from.pathname===to.pathname&&from.search===to.search)){accept(target);return;}
  const distance=delta(current,target);
  // Cross-document traversal is protected by beforeunload. Every app-router entry
  // is stamped; modern browsers also provide exact positions for fragment entries.
  if(distance===null||distance===0){accept(target);return;}
  event.stopImmediatePropagation();restore={origin:current,target,blocker,x:window.scrollX,y:window.scrollY};history.go(-distance);
 },true);
 window.addEventListener('hashchange',()=>{if(restore||permitted)return;const target=position();if(target.stamp)accept(target);else{sequence={scope:sequence.scope,index:sequence.index+1};originalReplace(decorate(history.state,sequence),'',location.href);current=position();}});
 return{register(blocker:Blocker){blockers.add(blocker);return()=>{blockers.delete(blocker);};}};
}

/** Install once per document, including pages with no editable form. */
export function trackNavigationHistory(){if(typeof window==='undefined')return;return controller??=createController();}
export function guardHistory(blocker:Blocker){return trackNavigationHistory()!.register(blocker);}
