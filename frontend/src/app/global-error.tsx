"use client";
import {PublicationError} from '@/components/PublicationError';
import {fontVariables} from '@/lib/fonts';
import './globals.css';
export default function GlobalError({retry}:{retry:()=>void}){return <html lang="en-GB" className={fontVariables}><head><title>Temporarily unavailable | Pakistan Strategic Forum</title><meta name="robots" content="noindex,nofollow"/></head><body><main id="main"><PublicationError retry={retry}/></main></body></html>;}
