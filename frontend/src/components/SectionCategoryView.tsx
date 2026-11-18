import {listingCanonicalPath,listingMetadata} from '@/lib/listing-metadata';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {api} from '@/lib/api';
import {loadBrowse,type BrowseParams} from '@/lib/public-browse';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {ResearchCatalogue} from './research/ResearchCatalogue';
import {JsonLd} from './JsonLd';
import {breadcrumbSchema,browseCollectionSchema,graph} from '@/lib/schema';

export async function sectionCategoryMetadata(path:string,query:BrowseParams={}){
 const {category}=await api.taxonomyResolve(path);
 return category?listingMetadata(category.path,query,{title:category.seoTitle||category.name,description:category.seoDescription||category.description,alternates:{canonical:category.path}},{kind:'research',category:category.slug}):{};
}

export async function SectionCategoryView({path,query}:{path:string;query:BrowseParams}){
 const result=await api.taxonomyResolve(path),category=result.category;
 if(result.state!=='available'||!category)notFound();
 const slug=category.path.split('/category/')[1],locked={kind:'research',category:slug};
 const [taxonomy,catalogue,mostRead]=await Promise.all([api.taxonomy(),loadBrowse(query,locked),api.mostRead({kind:'research',category:slug}).catch(()=>({items:[]}))]);
 const categories=taxonomy.researchCategories,children=categories.filter(c=>c.parentId===category.id),parent=categories.find(c=>c.id===category.parentId);
 const crumbs=[{name:'Home',href:'/'},{name:'Research',href:'/research'},...parent?[{name:parent.name,href:parent.path}]:[],{name:category.name,href:category.path}];
 return <>
  <PageHero compact tone="mint" crumbs={crumbs} eyebrow="PSF Research" title={category.name} lede={category.description} backgroundImage={category.hero||undefined}>
   {children.length>0&&<ul role="list" className="chips">{children.map(c=><li key={c.id}><Link className="chip" href={c.path}>{c.name}</Link></li>)}</ul>}
  </PageHero>
  <ResearchCatalogue path={category.path} {...catalogue} locked={locked} topics={taxonomy.topics} categories={categories} mostRead={mostRead.items} mostReadTitle={'Most read in '+category.name}/>
  {!catalogue.error&&<JsonLd data={graph(browseCollectionSchema(category.name,category.description,listingCanonicalPath(category.path,query,locked),catalogue.data.items),breadcrumbSchema(crumbs))}/>}
 </>;
}
