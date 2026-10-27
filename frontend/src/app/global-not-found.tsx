import {headers} from 'next/headers';
import {siteUrl} from '@/lib/site';
import {SecurityNonce} from '@/components/SecurityNonce';
import type {Metadata} from "next";
import {fontVariables} from "@/lib/fonts";
import NotFound from "./not-found";
import "./globals.css";
export const metadata:Metadata={metadataBase:new URL(siteUrl('/')),title:"Page not found | Pakistan Strategic Forum",description:"This page could not be found. Browse the latest reporting, research and analysis from Pakistan Strategic Forum.",robots:{index:false,follow:false}};
export default async function GlobalNotFound(){const nonce=(await headers()).get('x-nonce')||'';return <html lang="en-GB" className={fontVariables}><body><SecurityNonce nonce={nonce}><NotFound/></SecurityNonce></body></html>;}
