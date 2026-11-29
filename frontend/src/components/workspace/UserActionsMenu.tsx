"use client";
import { useEffect,useId,useRef,useState } from "react";
import Link from "next/link";
import {UserRolesEditor} from "./UserRolesEditor";
import { MoreHorizontal } from "lucide-react";
export function UserActionsMenu({id,name,email,canEdit,canChangeEmail,canAssign,canDeactivate,canBan,status,roleSignature,invited=false,canInvite=false,canRemove=false,deleted=false}:{id:string;name:string;email:string;canEdit:boolean;canChangeEmail:boolean;canAssign:boolean;canDeactivate:boolean;canBan:boolean;status:string;roleSignature:string;invited?:boolean;canInvite?:boolean;canRemove?:boolean;deleted?:boolean}){
 const actionTrigger=useRef<HTMLButtonElement>(null);const menuId=useId(),menu=useRef<HTMLDivElement>(null),[message,setMessage]=useState("");
 useEffect(()=>{if(!message.startsWith("Roles updated."))return;const frame=requestAnimationFrame(()=>actionTrigger.current?.focus());return()=>cancelAnimationFrame(frame);},[message,roleSignature]);
 function anchor(button:HTMLButtonElement){
  const panel=menu.current;
  if(!panel)return;
  const gap=8,edge=12,rect=button.getBoundingClientRect(),width=Math.min(304,window.innerWidth-edge*2);
  const below=window.innerHeight-rect.bottom-edge-gap,above=rect.top-edge-gap;
  const useAbove=below<240&&above>below;
  panel.style.left=Math.max(edge,Math.min(window.innerWidth-width-edge,rect.right-width))+'px';
  panel.style.top=useAbove?'auto':rect.bottom+gap+'px';
  panel.style.bottom=useAbove?window.innerHeight-rect.top+gap+'px':'auto';
  panel.style.maxHeight=Math.max(88,useAbove?above:below)+'px';
 }
 return <><button ref={actionTrigger} onClick={event=>anchor(event.currentTarget)} className="workspace-user-trigger" type="button" popoverTarget={menuId} aria-label={"Actions for "+name}><MoreHorizontal size={20}/></button><div ref={menu} id={menuId} popover="auto" className="workspace-user-menu" data-anchored><h2>{name}</h2><ul role="list"><li><Link href={"/admin/users/"+id} onClick={()=>menu.current?.hidePopover()}>View account</Link></li>{canEdit&&!deleted&&status!=="banned"&&<li><Link href={"/admin/users/"+id+"#user-profile-edit"} onClick={()=>menu.current?.hidePopover()}>Edit profile</Link></li>}{canEdit&&!deleted&&<li><Link href={"/admin/users/"+id+"#user-security-reset"} onClick={()=>menu.current?.hidePopover()}>Review two-factor reset</Link></li>}{canAssign&&!deleted&&status!=="banned"&&<li><UserRolesEditor id={id} name={name} compact returnFocus={()=>actionTrigger.current} onComplete={()=>setMessage("Roles updated. Existing sessions have ended.")} onOpen={()=>menu.current?.hidePopover()}/></li>}{invited&&canInvite&&!deleted&&<li><Link href={"/admin/users/"+id+"#user-invitation"} onClick={()=>menu.current?.hidePopover()}>Resend or revoke invitation</Link></li>}{canDeactivate&&!deleted&&!invited&&status!=="banned"&&<li><Link href={"/admin/users/"+id+"#user-access"} onClick={()=>menu.current?.hidePopover()}>{status==="suspended"?"Reactivate account":"Deactivate account"}</Link></li>}{canBan&&!deleted&&status!=="banned"&&<li><Link href={"/admin/users/"+id+"#user-ban"} onClick={()=>menu.current?.hidePopover()}>Review permanent ban</Link></li>}{canChangeEmail&&!deleted&&<li><Link href={"/admin/users/"+id+"#user-email-change"} onClick={()=>menu.current?.hidePopover()}>Change email</Link></li>}{canRemove&&<li><Link href={"/admin/users/"+id+"#user-removal"} onClick={()=>menu.current?.hidePopover()}>{deleted?"Restore account record":"Delete account"}</Link></li>}<li><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(email);setMessage("Email address copied.");}catch{setMessage("Copy is unavailable. Open the account to select its email address.");}}}>Copy email</button></li></ul>{message&&<p role="status">{message}</p>}<button className="btn btn-outline" popoverTarget={menuId} popoverTargetAction="hide">Close actions</button></div><span className="sr-only" role="status">{message}</span></>;
}
