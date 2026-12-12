import type {CoverageLocation,Topic} from '@psf/contracts';
import {ListFilters} from '@/components/proto/ListFilters';
import {coverageRegions} from '@/lib/coverage';
import {NEWSROOM_TYPES} from '../../../../shared/newsroom-types';
import {newsroomSelections,type NewsroomQuery} from '../../../../shared/newsroom-filters';
export type {NewsroomQuery} from '../../../../shared/newsroom-filters';

export function NewsroomFilters({query,countries,topics,count}:{query:NewsroomQuery;countries:CoverageLocation[];topics:Topic[];count?:number}){
 const params=new URLSearchParams(query as Record<string,string>),regions=newsroomSelections(params,'region'),picked=newsroomSelections(params,'country');
 const multi=(key:string,label:string,options:{value:string;label:string}[],searchable=false)=>({key,label,multi:true,searchable,options:options.map(o=>({label:o.label,params:{[key]:o.value}}))});
 const today=new Date(Date.now()+5*3600000).toISOString().slice(0,10);
 return <ListFilters search={{placeholder:'Search the newsroom',maxLength:100}} count={count} noun="updates"
  selects={[
   multi('region','Region',coverageRegions.map(r=>({value:r.id,label:r.name}))),
   multi('country','Country',countries.map(c=>({value:c.countryCode||c.id,label:c.countryName,region:c.region})).filter(c=>!regions.length||regions.includes(c.region)||picked.includes(c.value)),true),
   multi('topic','Topic',topics.map(t=>({value:t.slug,label:t.name}))),
   multi('type','Type',NEWSROOM_TYPES.map(t=>({value:t,label:t}))),
  ]}
  dates={{today,from:'from',to:'to'}} toggles={[{key:'breaking',label:'Breaking only',param:'breaking'}]}/>;
}
