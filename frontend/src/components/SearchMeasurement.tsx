'use client';
import {useEffect,useRef} from 'react';
import {useConsent} from './CookieConsent';
import {rememberSearch} from '@/lib/search-history';
import {readerEvent} from '@/lib/reader-events';
export function SearchMeasurement({term,total}:{term:string;total:number}){useEffect(()=>{rememberSearch(term);},[term]);const {ready,record}=useConsent(),sent=useRef('');useEffect(()=>{const key=term+'\n'+total+'\n'+record?.chosenAt;if(ready&&record?.analytics&&term.trim().length>=2&&sent.current!==key){sent.current=key;readerEvent('search',term,total);}},[ready,record?.analytics,record?.chosenAt,term,total]);return null;}
