"use client";
export function DraftRecovery({draft,name}:{draft:unknown;name:string}){
 return <button type="button" className="btn btn-outline" onClick={()=>{
  const blob=new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=name+'-entered-draft.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }}>Download entered draft</button>;
}
