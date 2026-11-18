"use client";

import {PublicAd} from "@/components/PublicAd";
import {NewsroomTypeLabel} from './NewsroomTypeLabel';
import {ArrowRight, RefreshCw} from "lucide-react";
import {Fragment,useEffect,useRef,useState} from "react";
import Link from "next/link";
import Image from "next/image";
import type {NewsroomFeed,NewsroomPost} from "@psf/contracts";
import {ShareMenu} from "@/components/ShareMenu";
import {coverageRegions} from "@/lib/coverage";

const time=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Karachi"});
const date=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Karachi"});
const day=(value:string)=>new Date(new Date(value).getTime()+5*3600000).toISOString().slice(0,10);
export function NewsroomStream({initial,query,newsroomUrl}:{initial:NewsroomFeed;query:string;newsroomUrl:string}){
  const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const abort=useRef<AbortController|null>(null),focusItem=useRef<string|null>(null),alert=useRef<HTMLParagraphElement>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);
  useEffect(()=>{if(error)alert.current?.focus();},[error]);
  useEffect(()=>{if(focusItem.current){document.getElementById("news-update-"+focusItem.current)?.focus();focusItem.current=null;}},[data]);
  const today=day(initial.asOf),yesterday=day(new Date(new Date(initial.asOf).getTime()-86400000).toISOString());
  const groups:{label:string;items:NewsroomPost[]}[]=[];
  const pinned=data.items.filter(n=>n.pinned);if(pinned.length)groups.push({label:"Pinned updates",items:pinned});
  for(const item of data.items.filter(n=>!n.pinned)){
    const value=day(item.publishedAt),label=value===today?"Today":value===yesterday?"Yesterday":date.format(new Date(item.publishedAt));
    let group=groups.find(g=>g.label===label);if(!group){group={label,items:[]};groups.push(group);}group.items.push(item);
  }
  const nextQuery=new URLSearchParams(query);nextQuery.set("page",String(data.page+1));nextQuery.set("pageSize",String(data.pageSize));
  async function more(){
    if(busy)return;setBusy(true);setError("");const controller=new AbortController();abort.current=controller;
    try{
      const res=await fetch("/api/v1/newsroom?"+nextQuery,{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
      if(!res.ok)throw new Error("More updates could not be loaded. Please try again.");
      const next=await res.json() as NewsroomFeed;
      if(controller.signal.aborted)return;
      const fresh=next.items.filter(n=>!data.items.some(old=>old.id===n.id));
      focusItem.current=fresh[0]?.id||null;
      setData({...next,items:[...data.items,...fresh]});
      setNotice(fresh.length?`${fresh.length} more updates loaded.`:"You have reached the end of the available updates.");
    }catch(e){if(!controller.signal.aborted)setError(e instanceof Error&&e.name!=="TimeoutError"?e.message:"The request took too long. Please try again.");}
    finally{if(!controller.signal.aborted)setBusy(false);}
  }
  const fifth=groups.flatMap(g=>g.items)[4]?.id;
  return <div className="newsroom-stream">
    <h2 className="sr-only">Newsroom updates</h2>
    {groups.map(group=><section className="newsroom-day" key={group.label} aria-label={group.label}>
      <h2 className="newsroom-day-heading">{group.label}</h2>
      <ol role="list" className="newsroom-updates">{group.items.map(n=>{
        const l=n.locationDetails,location=l?[...new Set([coverageRegions.find(r=>r.id===l.region)?.name,l.countryName,l.name].filter(Boolean))].join(" › "):n.location;
        return <Fragment key={n.id}><li><article className={"newsroom-update card"+(n.pinned?" newsroom-update-pinned":"")} data-breaking={n.breaking||undefined}>
          <div className="newsroom-update-copy">
            <div className="newsroom-meta">
              <time dateTime={n.publishedAt} title={date.format(new Date(n.publishedAt))+" · PKT"}>{time.format(new Date(n.publishedAt))} PKT</time>
              {n.breaking&&<span className="breaking-label">Breaking</span>}{n.pinned&&<span className="status-label">Pinned</span>}
              <NewsroomTypeLabel type={n.type}/>{location&&<span>{location}</span>}{n.topic&&<Link href={"/topics/"+n.topic.slug}>{n.topic.name}</Link>}
            </div>
            {n.image&&<Link className="newsroom-update-image" href={"/newsroom/"+n.slug} tabIndex={-1} aria-hidden="true"><Image src={n.image.url} width={n.image.width} height={n.image.height} alt="" sizes="96px"/></Link>}
            <h3 id={"news-update-"+n.id} tabIndex={-1}><Link href={"/newsroom/"+n.slug}>{n.headline}</Link></h3>
            <div className="newsroom-summary" dangerouslySetInnerHTML={{__html:n.summary}}/>
            <div className="newsroom-update-actions">{n.sourceUrl&&<a href={n.sourceUrl} target="_blank" rel="noopener noreferrer">Source: {n.sourceLabel||"Original statement"}</a>}<Link href={"/newsroom/"+n.slug} className="newsroom-read-update">Read update<ArrowRight size={16} aria-hidden /></Link><ShareMenu title={n.headline} url={newsroomUrl+n.slug}/></div>
          </div>
        </article></li>{n.id===fifth&&<li className="newsroom-ad-item"><PublicAd slotKey="newsroom_sidebar" display="mobile"/></li>}</Fragment>;
      })}</ol>
    </section>)}
    {error&&<p ref={alert} tabIndex={-1} role="alert" className="auth-error">{error}</p>}
    <p role="status" className="sr-only">{busy?"Loading more updates…":notice}</p>
    {data.page<data.pageCount&&<Link className="btn btn-outline newsroom-load-more" href={"/newsroom?"+nextQuery} aria-disabled={busy} onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();void more();}}><RefreshCw size={16} aria-hidden />{busy?"Loading…":error?"Try loading again":"Load older updates"}</Link>}
  </div>;
}
