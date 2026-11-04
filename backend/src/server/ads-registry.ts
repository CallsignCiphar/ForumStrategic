const definitions=[
 ["home_leaderboard_1","Home leaderboard","Home, after Top Stories","Home",970,250,320,100],
 ["home_sponsor_carousel","Home sponsor carousel","Home, after Research","Home",1200,300,600,300],
 ["topic_banner","Topic banner","Topic and Subtopic pages, after Featured","Topics",970,90,320,100],
 ["article_inline","Article inline","Article and Report pages, after the fourth paragraph","Publications",728,90,300,250],
 ["article_sidebar","Article sidebar","Article and Report sidebar on wide screens","Publications",300,600,0,0],
 ["newsroom_sidebar","Newsroom sidebar","Newsroom sidebar; after the fifth post on mobile","Newsroom",300,250,300,250],
 ["reports_banner","Reports banner","Reports hub, after categories","Reports",970,250,320,100],
 ["global_watch_banner","Global Watch banner","Global Watch, below region cards","Global Watch",970,250,320,100],
] as const;
export const AD_SLOTS=definitions.map(([key,name,location,page,dw,dh,mw,mh])=>({key,name,location,page,desktop:`${dw} × ${dh}`,mobile:mw?`${mw} × ${mh}`:"Not shown",desktopSize:[dw,dh] as readonly number[],mobileSize:mw?[mw,mh] as readonly number[]:null,maxBytes:key==="home_sponsor_carousel"?400*1024:300*1024,maxSlides:key==="home_sponsor_carousel"?5:1}));
export const adSlot=(key:string)=>AD_SLOTS.find(s=>s.key===key);
/** Owner O17: targeting is an explicit deployment choice, never silently inferred. */
export const topicAdvertisingApproved=(scope:'all'|'selected'='all')=>process.env.ADS_TOPIC_TARGETING==="contextual"||scope==='all'&&process.env.ADS_TOPIC_TARGETING==="all_topics";
