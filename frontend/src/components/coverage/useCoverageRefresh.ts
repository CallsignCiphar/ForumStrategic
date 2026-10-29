"use client";
import {useCallback,useEffect,useRef,useState,type RefObject} from "react";
import type {CoverageData} from "@psf/contracts";
import {coverageQuery,coverageRevision} from "@/lib/coverage";

/** Probe only an on-screen, visible coverage view. A changed public projection refreshes its owner. */
export function useCoverageRefresh({data,element,enabled=true,onChange}:{data:CoverageData|null;element:RefObject<HTMLElement|null>;enabled?:boolean;onChange:(next:CoverageData)=>void}){
 const current=useRef({data,onChange}),probe=useRef<(manual:boolean)=>void>(()=>{});
 current.current={data,onChange};
 const [refreshing,setRefreshing]=useState(false),[error,setError]=useState(false);
 const query=data?coverageQuery(data.filters).toString():"range=90";
 useEffect(()=>{
  setRefreshing(false);setError(false);
  if(!enabled)return;
  let visible=false,disposed=false,lastCheck=Date.now(),active:AbortController|null=null;
  const check=async(manual=false)=>{
   if(disposed||active||document.visibilityState!=="visible"||(!manual&&(!visible||Date.now()-lastCheck<5000)))return;
   const controller=new AbortController();active=controller;lastCheck=Date.now();setRefreshing(true);
   const timeout=setTimeout(()=>controller.abort(new Error("Coverage refresh timed out")),15000);
   try{
    const response=await fetch("/api/v1/globe?"+query,{cache:"no-store",signal:controller.signal});
    if(!response.ok)throw new Error("Coverage refresh failed");
    const next=await response.json() as CoverageData;
    if(!next.filters||!Array.isArray(next.points)||!next.config?.settings||!next.totals)throw new Error("Coverage refresh failed");
    if(disposed||controller.signal.aborted)return;
    setError(false);
    if(!current.current.data||coverageRevision(next)!==coverageRevision(current.current.data))current.current.onChange(next);
   }catch{if(!disposed)setError(true);}
   finally{clearTimeout(timeout);if(active===controller)active=null;if(!disposed)setRefreshing(false);}
  };
  probe.current=manual=>{void check(manual);};
  const observer="IntersectionObserver" in window?new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);},{rootMargin:"120px"}):null;
  if(element.current&&observer)observer.observe(element.current);else visible=true;
  const resume=()=>{void check();},interval=setInterval(resume,60000);
  window.addEventListener("focus",resume);window.addEventListener("online",resume);document.addEventListener("visibilitychange",resume);
  return()=>{disposed=true;probe.current=()=>{};active?.abort();observer?.disconnect();clearInterval(interval);window.removeEventListener("focus",resume);window.removeEventListener("online",resume);document.removeEventListener("visibilitychange",resume);};
 },[query,enabled,element]);
 const refresh=useCallback(()=>probe.current(true),[]);
 return {refresh,refreshing,error};
}
