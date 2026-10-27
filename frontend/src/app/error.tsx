"use client";
import {PublicationError} from '@/components/PublicationError';
export default function ErrorPage({retry}:{retry:()=>void}){return <PublicationError retry={retry}/>;}
