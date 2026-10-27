export const ANALYTICS_DONUT_RADIUS=78;
export const analyticsDonutColours=['#04411F','#91B99A','#1F4A7A','#5A6169','#DCE5E0'] as const;
export function analyticsDonut(rows:Record<string,string|number|null>[],label:string,value:string){
 const circumference=2*Math.PI*ANALYTICS_DONUT_RADIUS,items=rows.slice(0,10).map(r=>({label:String(r[label]??'Unknown'),value:Math.max(0,Number.isFinite(Number(r[value]))?Number(r[value]):0)})),total=items.reduce((n,r)=>n+r.value,0);let offset=0;
 const segments=items.map((r,i)=>{const length=total?r.value/total*circumference:0,result={...r,colour:analyticsDonutColours[i%analyticsDonutColours.length],length,offset,percent:total?r.value/total*100:0};offset+=length;return result;});return {total,circumference,segments};
}
