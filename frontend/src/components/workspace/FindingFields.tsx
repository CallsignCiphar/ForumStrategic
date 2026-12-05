"use client";
import {useRef} from 'react';
import {EditorList} from './EditorList';
export function FindingFields({value,onChange,report=false,legacyReport=false,id}:{value:string[];onChange:(value:string[])=>void;report?:boolean;legacyReport?:boolean;id?:string}){
 const findings=report&&legacyReport,noun=findings?'Finding':'Takeaway',maximum=findings?7:5,limit=report?300:200;
 // Stable row keys keep focus and cursor position while the saved value is a plain list of strings.
 const keys=useRef<string[]>([]),next=useRef(0);
 while(keys.current.length<value.length)keys.current.push('row-'+next.current++);
 return <EditorList id={id} title={findings?'Key findings':'Key takeaways'} hint={findings?`${value.length} of 7 · minimum 3`:report?'Optional · up to 5':`Optional · ${value.length} of 5`}
  items={value.map((text,i)=>({key:keys.current[i],text}))} max={maximum} textMax={limit} noun={noun} placeholder={findings?'Add finding':'Add takeaway'}
  itemId={id?index=>`takeaway-${index}`:undefined} newItem={text=>({key:'row-'+next.current++,text})}
  onChange={items=>{keys.current=items.map(item=>item.key);onChange(items.map(item=>item.text));}}/>;
}
