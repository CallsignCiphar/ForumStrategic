/** Download only the server-approved framed copy; never synthesize a private/original download. */
export async function downloadPhotograph(slug:string){
 const response=await fetch('/api/v1/gallery/photos/'+encodeURIComponent(slug)+'/download',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!response.ok){const failure=await response.json().catch(()=>null);throw Error(failure?.error?.message||'The photograph could not be downloaded. Please try again.');}
 const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');
 try{link.href=url;link.download=slug+'-pakistan-strategic-forum.jpg';document.body.append(link);link.click();}
 finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
