"use client";
import {useEffect,useId,useRef,useState} from 'react';
export function ConflictDeclaration({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const none=/^none[.]?$/i.test(value.trim()),[describe,setDescribe]=useState(!!value&&!none),previous=useRef(none?'':value),name=useId();
 useEffect(()=>{if(none)setDescribe(false);else if(value){previous.current=value;setDescribe(true);}},[value,none]);
 return <fieldset className="editor-conflicts" id="draft-conflicts"><legend>Conflict of interest</legend><label className="auth-check"><input type="radio" name={name} checked={none&&!describe} onChange={()=>{setDescribe(false);onChange('None');}}/>None</label><label className="auth-check"><input type="radio" name={name} checked={describe} onChange={()=>{setDescribe(true);onChange(previous.current);}}/>I have interests to declare</label>{describe&&<label>Describe your interests<textarea value={none?'':value} maxLength={2000} onChange={e=>{previous.current=e.target.value;onChange(e.target.value);}}/></label>}</fieldset>;
}
