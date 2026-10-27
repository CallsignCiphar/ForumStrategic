"use client";
import {useState} from 'react';
import type {Image as PublicationImage} from '@psf/contracts';
/** A withdrawn PDF must never survive through the shared Next image optimiser cache. */
export function ReportCover({cover,title,year,number,priority=false,decorative=false}:{cover?:PublicationImage|null;title:string;year:number;number?:string;priority?:boolean;decorative?:boolean}){
 const [failed,setFailed]=useState<string|null>(null);
 return cover&&failed!==cover.url?<img src={cover.url} alt={decorative?'':cover.alt||'Cover of '+title} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover"}} loading={priority?"eager":"lazy"} fetchPriority={priority?"high":undefined} onError={()=>setFailed(cover.url)}/>:<span className="report-cover-type" aria-hidden={decorative||undefined}><span>Pakistan Strategic Forum</span><strong>{title}</strong><span>{number||'PSF Report · '+year}</span></span>;
}
