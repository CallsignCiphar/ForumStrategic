"use client";
import {useEffect,useState} from 'react';
type Heading={id:string;text:string};
export function ArticleContents({headings,title,mobile=false}:{headings:Heading[];title:string;mobile?:boolean}){
 const [active,setActive]=useState(headings[0]?.id||'');
 const ids=headings.map(h=>h.id).join('|');
 useEffect(()=>{
  const nodes=ids.split('|').map(id=>document.getElementById(id)).filter((node):node is HTMLElement=>!!node);let frame=0;
  const update=()=>{frame=0;const header=document.querySelector('[data-public-header]'),offset=Math.max(header?.getBoundingClientRect().bottom||0,parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)+8;let current=nodes[0]?.id||'';for(const node of nodes){if(node.getBoundingClientRect().top<=offset)current=node.id;else break;}setActive(current);};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  update();window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);window.addEventListener('hashchange',schedule);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);window.removeEventListener('hashchange',schedule);};
 },[ids]);
 const links=<ol role="list">{headings.map(h=><li key={h.id}><a href={'#'+h.id} aria-current={active===h.id?'location':undefined}>{h.text}</a></li>)}</ol>;
 return mobile?<details className="mobile-toc"><summary>{title} <span>{headings.length} sections</span></summary><nav aria-label={title}>{links}</nav></details>:<nav className="toc" aria-label={title}><p className="toc-title">{title}</p>{links}</nav>;
}
