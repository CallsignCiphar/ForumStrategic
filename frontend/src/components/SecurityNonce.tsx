"use client";
import {createContext,useContext} from 'react';
const Nonce=createContext<string|undefined>(undefined);
export function SecurityNonce({nonce,children}:{nonce:string;children:React.ReactNode}){return <Nonce.Provider value={nonce}>{children}</Nonce.Provider>;}
export const useSecurityNonce=()=>useContext(Nonce);
