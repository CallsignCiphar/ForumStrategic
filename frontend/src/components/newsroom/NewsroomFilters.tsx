"use client";

import Link from "next/link";
import {useRef,useState} from "react";
import type {CoverageLocation,Topic} from "@psf/contracts";
import {coverageRegions} from "@/lib/coverage";

export type NewsroomQuery = {q?:string;topic?:string;region?:string;country?:string;range?:string;from?:string;to?:string;breaking?:string;page?:string};
export function NewsroomFilters({query,countries,topics}:{query:NewsroomQuery;countries:CoverageLocation[];topics:Topic[]}) {
  const [region,setRegion]=useState(query.region||""),[country,setCountry]=useState(query.country||"");
  const [range,setRange]=useState(query.range||(query.from||query.to?"custom":"all"));
  const [error,setError]=useState("");
  const endDate=useRef<HTMLInputElement>(null);
  return <form method="get" className="publication-filters newsroom-public-filters" role="search" aria-label="Search the newsroom" onSubmit={e=>{
    const data=new FormData(e.currentTarget);
    if(range==="custom"&&String(data.get("from"))>String(data.get("to"))){e.preventDefault();setError("The end date must be on or after the start date.");endDate.current?.focus();}
    else setError("");
  }}>
    <label className="newsroom-filter-search">Search updates<input name="q" type="search" defaultValue={query.q} maxLength={100} placeholder="Search the newsroom"/></label>
    <label>Region<select name="region" value={region} onChange={e=>{setRegion(e.target.value);setCountry("");}}><option value="">All regions</option>{coverageRegions.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    <label>Country<select name="country" value={country} onChange={e=>setCountry(e.target.value)}><option value="">All countries</option>{countries.filter(c=>!region||c.region===region).map(c=><option key={c.id} value={c.countryCode}>{c.name}</option>)}</select></label>
    <label>Topic<select name="topic" defaultValue={query.topic||""}><option value="">All topics</option>{topics.map(t=><option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
    <label>Date range<select name="range" value={range} onChange={e=>{setRange(e.target.value);setError("");}}><option value="all">All dates</option><option value="today">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="custom">Custom dates</option></select></label>
    {range==="custom"&&<><label>From (PKT)<input type="date" name="from" required defaultValue={query.from}/></label><label>Through (PKT)<input ref={endDate} type="date" name="to" required defaultValue={query.to} aria-invalid={!!error} aria-describedby={error?"newsroom-date-error":undefined}/></label></>}
    <label className="newsroom-breaking-filter"><input type="checkbox" name="breaking" value="true" defaultChecked={query.breaking==="true"}/>Breaking only</label>
    {error&&<p id="newsroom-date-error" role="alert" className="auth-error">{error}</p>}
    <div className="newsroom-filter-buttons"><button className="btn btn-primary">Apply filters</button><Link className="btn btn-outline" href="/newsroom">Reset filters</Link></div>
  </form>;
}
