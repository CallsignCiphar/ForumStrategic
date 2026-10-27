"use client";
import {useState} from 'react';
import type {Topic} from '@psf/contracts';
export function TaxonomyFilters({topics,initialTopic='',initialSubtopic=''}:{topics:Topic[];initialTopic?:string;initialSubtopic?:string}){
 const [topic,setTopic]=useState(initialTopic),[subtopic,setSubtopic]=useState(initialSubtopic);
 return <><label>Topic<select name="topic" value={topic} onChange={e=>{setTopic(e.target.value);setSubtopic('');}}><option value="">All topics</option>{topics.map(t=><option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label><label>Subtopic<select name="subtopic" value={subtopic} disabled={!topic} onChange={e=>setSubtopic(e.target.value)}><option value="">{topic?'All subtopics':'Choose a topic first'}</option>{topics.find(t=>t.slug===topic)?.subtopics.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label></>;
}
