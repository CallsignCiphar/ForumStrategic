import {listingMetadata} from '@/lib/listing-metadata';
import {shareMetadata} from '@/lib/share-metadata';
import type {Metadata} from 'next';
import {notFound,permanentRedirect} from 'next/navigation';
import {AuthorProfile} from '@/components/AuthorProfile';
import {JsonLd} from '@/components/JsonLd';
import {api,ApiRequestError} from '@/lib/api';
import {breadcrumbSchema,graph,personSchema} from '@/lib/schema';
import {authorHref} from '@/lib/site';
export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
async function load(slug:string,q:Record<string,string|string[]|undefined>={}){try{return await api.author(slug,{family:typeof q.family==='string'?q.family:'all',page:typeof q.page==='string'?q.page:'1'});}catch(e){if(e instanceof ApiRequestError&&[404,410].includes(e.status))notFound();throw e;}}
export async function generateMetadata({params,searchParams}:Props):Promise<Metadata>{const slug=(await params).slug;return listingMetadata(authorHref(slug),await searchParams,await shareMetadata('author',slug));}
export default async function AuthorPage({params,searchParams}:Props){const p=await load((await params).slug,await searchParams);if(p.redirect)permanentRedirect(authorHref(p.redirect));return <><AuthorProfile profile={p}/><JsonLd data={graph(personSchema(p.name,authorHref(p.slug),p.kind,p),breadcrumbSchema([{name:'Home',href:'/'},{name:p.name,href:authorHref(p.slug)}]))}/></>;}
