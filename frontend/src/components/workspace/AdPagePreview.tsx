import type {ReactNode} from 'react';

type Block={t:'nav'|'hero'|'cards'|'lines'|'title'|'ad'|'map'|'rows'|'chips';n?:number};
type Layout={page:string;where:string;blocks:Block[];side?:boolean};
/** Simple page sketches that show where each advertising slot sits. */
const LAYOUTS:Record<string,Layout>={
 home_leaderboard_1:{page:'Home page',where:'Right after Top stories',blocks:[{t:'nav'},{t:'hero'},{t:'cards',n:3},{t:'ad'},{t:'rows',n:3}]},
 home_sponsor_carousel:{page:'Home page',where:'After In-depth reports',blocks:[{t:'nav'},{t:'cards',n:3},{t:'hero'},{t:'ad'},{t:'rows',n:2}]},
 topic_banner:{page:'Topic and subtopic pages',where:'After the featured stories',blocks:[{t:'nav'},{t:'hero'},{t:'cards',n:3},{t:'ad'},{t:'rows',n:3}]},
 article_inline:{page:'Article and report pages',where:'After the fourth paragraph',blocks:[{t:'nav'},{t:'title'},{t:'lines',n:4},{t:'ad'},{t:'lines',n:5}]},
 article_sidebar:{page:'Article and report pages',where:'Sidebar on wide screens',blocks:[{t:'nav'},{t:'title'},{t:'lines',n:6},{t:'lines',n:5}],side:true},
 newsroom_sidebar:{page:'Newsroom',where:'Sidebar, or after the fifth post on mobile',blocks:[{t:'nav'},{t:'title'},{t:'rows',n:5}],side:true},
 reports_banner:{page:'Reports hub',where:'After the report categories',blocks:[{t:'nav'},{t:'hero'},{t:'chips'},{t:'ad'},{t:'cards',n:3}]},
 global_watch_banner:{page:'Global Watch',where:'Below the region cards',blocks:[{t:'nav'},{t:'map'},{t:'cards',n:3},{t:'ad'},{t:'rows',n:2}]},
};
const GREY='#dfe7e2',DARK='#b9c7be',AD='#198348';

export function AdPagePreview({slotKey,image,alt='Advertisement',size,mobile=false}:{slotKey:string;image?:string|null;alt?:string;size?:readonly number[]|null;mobile?:boolean}){
 const layout=LAYOUTS[slotKey];if(!layout)return null;
 const W=mobile?240:720,pad=mobile?12:24,inner=W-pad*2,[sw,sh]=size&&size[0]?size:mobile?[320,100]:[970,250];
 const side=layout.side&&!mobile,mainW=side?inner-(Math.min(sw,300)*0.62)-16:inner;
 const adW=side?Math.min(sw,300)*0.62:Math.min(inner,sw*(mobile?0.7:0.62)),adH=adW*sh/sw;
 let y=0;const nodes:ReactNode[]=[];
 const rect=(x:number,yy:number,w:number,h:number,fill=GREY,r=4,key?:string)=><rect key={key||x+'-'+yy+'-'+w} x={x} y={yy} width={w} height={h} rx={r} fill={fill}/>;
 const adNode=(x:number,yy:number,w:number,h:number)=><g key={'ad'+x+yy}>
  <rect x={x-3} y={yy-3} width={w+6} height={h+6} rx={6} fill="none" stroke={AD} strokeWidth={2} strokeDasharray="5 4"/>
  {image?<image href={image} x={x} y={yy} width={w} height={h} preserveAspectRatio="xMidYMid slice"><title>{alt}</title></image>:<><rect x={x} y={yy} width={w} height={h} rx={3} fill="#e6f3ec"/><text x={x+w/2} y={yy+h/2+4} textAnchor="middle" fontSize={11} fill={AD} fontFamily="Inter,sans-serif">Your ad</text></>}
  <text x={x} y={yy-8} fontSize={9} fill={AD} fontFamily="Inter,sans-serif" fontWeight={600}>ADVERTISEMENT</text></g>;
 for(const b of layout.blocks){
  const x=pad,w=b.t==='nav'?inner:mainW;
  if(b.t==='nav'){nodes.push(rect(0,y,W,22,'#0b4a26',0,'nav'));nodes.push(rect(pad,y+7,40,8,'#9fd9b6',3,'logo'));y+=34;}
  else if(b.t==='hero'){nodes.push(rect(x,y,w,mobile?60:84,DARK,6,'h'+y));y+=(mobile?60:84)+14;}
  else if(b.t==='map'){nodes.push(rect(x,y,w,mobile?70:100,'#cfe0d6',6,'m'+y));y+=(mobile?70:100)+14;}
  else if(b.t==='title'){nodes.push(rect(x,y,w*0.7,12,DARK,3,'t'+y));nodes.push(rect(x,y+18,w*0.4,7,GREY,3,'ts'+y));y+=38;}
  else if(b.t==='chips'){for(let i=0;i<4;i++)nodes.push(rect(x+i*(mobile?52:76),y,mobile?46:70,12,GREY,6,'c'+y+i));y+=26;}
  else if(b.t==='lines'){for(let i=0;i<(b.n||3);i++){nodes.push(rect(x,y,i%4===3?w*0.6:w,6,GREY,3,'l'+y));y+=13;}y+=8;}
  else if(b.t==='rows'){for(let i=0;i<(b.n||3);i++){nodes.push(rect(x,y,mobile?36:48,mobile?28:34,DARK,4,'ri'+y));nodes.push(rect(x+(mobile?44:58),y+4,(w-(mobile?44:58))*0.8,7,DARK,3,'rt'+y));nodes.push(rect(x+(mobile?44:58),y+16,(w-(mobile?44:58))*0.5,6,GREY,3,'rs'+y));y+=(mobile?36:44);}y+=4;}
  else if(b.t==='cards'){const n=mobile?2:b.n||3,gap=8,cw=(w-gap*(n-1))/n;for(let i=0;i<n;i++){nodes.push(rect(x+i*(cw+gap),y,cw,mobile?50:60,DARK,5,'cd'+y+i));nodes.push(rect(x+i*(cw+gap),y+(mobile?56:66),cw*0.8,6,GREY,3,'cl'+y+i));}y+=(mobile?72:84);}
  else if(b.t==='ad'){const aw=mobile?Math.min(inner,adW):Math.min(w,adW),ah=aw*sh/sw;nodes.push(adNode(x+(w-aw)/2,y+12,aw,ah));y+=ah+34;}
 }
 const total=Math.max(y,side?pad+34+adH+80:0)+8;
 if(side){const sx=pad+mainW+16,sy=34+38;nodes.push(adNode(sx,sy+12,adW,adH));}
 return <figure className="ad-page-preview" style={{margin:0}}>
  <svg role="img" aria-label={`Sketch of the ${layout.page} showing the ad ${layout.where.toLowerCase()}`} viewBox={`0 0 ${W} ${total}`} width="100%" style={{maxWidth:mobile?240:720,height:'auto',display:'block',background:'#fff',border:'1px solid #d4ddd7',borderRadius:10}}>{nodes}</svg>
  <figcaption style={{fontSize:12.5,color:'#5b6b62',marginTop:6}}><strong>{layout.page}</strong>: {layout.where}. {mobile?'Phone view.':'Desktop view.'}</figcaption>
 </figure>;
}
