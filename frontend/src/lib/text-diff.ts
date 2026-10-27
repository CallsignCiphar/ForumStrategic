export type TextChange={kind:"same"|"removed"|"added";text:string};
/** Paragraph LCS with a bounded allocation; very large manuscripts use a faithful coarse middle comparison. */
export function textChanges(before:string,after:string):TextChange[]{
 const a=before.replace(/\r\n/g,"\n").split(/\n+/),b=after.replace(/\r\n/g,"\n").split(/\n+/);
 const out:TextChange[]=[];
 const push=(kind:TextChange["kind"],text:string)=>{const last=out[out.length-1];if(last?.kind===kind)last.text+="\n"+text;else out.push({kind,text});};
 let prefix=0;while(prefix<a.length&&prefix<b.length&&a[prefix]===b[prefix]){push("same",a[prefix]);prefix++;}
 let ai=a.length,bi=b.length;while(ai>prefix&&bi>prefix&&a[ai-1]===b[bi-1]){ai--;bi--;}
 const left=a.slice(prefix,ai),right=b.slice(prefix,bi);
 if(left.length*right.length>120000){if(left.length)push("removed",left.join("\n"));if(right.length)push("added",right.join("\n"));}
 else{
  const width=right.length+1,grid=new Uint32Array((left.length+1)*width);
  for(let i=left.length-1;i>=0;i--)for(let j=right.length-1;j>=0;j--)grid[i*width+j]=left[i]===right[j]?1+grid[(i+1)*width+j+1]:Math.max(grid[(i+1)*width+j],grid[i*width+j+1]);
  let i=0,j=0;while(i<left.length||j<right.length){if(i<left.length&&j<right.length&&left[i]===right[j]){push("same",left[i]);i++;j++;}else if(i<left.length&&(j===right.length||grid[(i+1)*width+j]>=grid[i*width+j+1]))push("removed",left[i++]);else push("added",right[j++]);}
 }
 for(let i=ai;i<a.length;i++)push("same",a[i]);
 return out.filter(x=>x.text);
}
