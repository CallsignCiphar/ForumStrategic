"use client";
import {PublicationError} from '@/components/PublicationError';
export default function ErrorPage({error,retry}:{error:Error&{digest?:string};retry:()=>void}){return <PublicationError retry={retry} digest={error.digest}/>;}
