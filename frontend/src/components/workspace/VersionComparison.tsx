import { textChanges } from "@/lib/text-diff";
export function VersionComparison({before,after,compactUnchanged=false}:{before:string;after:string;compactUnchanged?:boolean}){
 const changes=textChanges(before,after),changed=changes.some(c=>c.kind!=="same");
 return <div className="version-comparison"><p className="editor-help">{changed?"Removed text is marked −; added text is marked +. Unmarked text is unchanged.":"The text is unchanged."}</p>{(!compactUnchanged||changed)&&changes.map((c,i)=><div key={i} className={"version-change version-change-"+c.kind}><span aria-hidden="true">{c.kind==="added"?"+":c.kind==="removed"?"−":" "}</span>{c.kind==="removed"?<del>{c.text}</del>:c.kind==="added"?<ins>{c.text}</ins>:<p>{c.text}</p>}</div>)}</div>;
}
