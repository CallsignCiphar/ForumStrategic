"use client";
import { RichEditor } from "@psf/editor";
import type { JSONContent } from "@psf/editor";
import { textDoc } from "@/lib/submissions";
export function Manuscript({doc,body}:{doc?:JSONContent|null;body:string}){return <RichEditor content={doc||textDoc(body)} onChange={()=>{}} pickImage={async()=>null} readOnly label="Manuscript"/>;}
