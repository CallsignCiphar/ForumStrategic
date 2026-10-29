/** Fit the globe to its actual frame, reserving room for controls in compact, shallow panels. */
export function globeFrame({w,h}:{w:number;h:number}){
 const compact=w<640&&h<w+80;
 return {radius:Math.min(w,Math.max(1,h-(compact?64:0)))*.43,center:[w/2,compact?(h-56)/2:h/2] as [number,number]};
}
