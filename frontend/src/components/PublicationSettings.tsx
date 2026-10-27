'use client';
import {createContext,useContext} from 'react';
import type {PublicPlatformConfig} from '@/lib/platform-config';
type General=PublicPlatformConfig['general'];
const Context=createContext<General|null>(null);
export function PublicationSettingsProvider({value,children}:{value:General;children:React.ReactNode}){return <Context.Provider value={value}>{children}</Context.Provider>;}
export function PublicationDate({value,compact=false,withTime=false}:{value:string;compact?:boolean;withTime?:boolean}){const config=useContext(Context);return <>{new Intl.DateTimeFormat('en-GB',{day:'numeric',month:compact?'short':config?.dateFormat||'long',year:'numeric',timeZone:'Asia/Karachi',...(withTime?{hour:'2-digit' as const,minute:'2-digit' as const,hour12:false}:{})}).format(new Date(value))}{withTime?' PKT':''}</>;}
export function PublicationContact({source}:{source:keyof General['contactEmails']}){const email=useContext(Context)?.contactEmails[source];return email?<p className="enquiry-public-email">Email: <a href={'mailto:'+email}>{email}</a></p>:null;}
