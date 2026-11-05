import type {PageStatistics} from '@psf/site-content';
/** Existing privacy-preserving live audience/statistics projection, shared by About and Advertising. */
export function PublicNumbers({statistics,title}:{statistics:PageStatistics|null|undefined;title:string}){
 if(!statistics?.items.length)return null;
 return <section><h2 className="font-serif text-[28px] sm:text-[38px] leading-tight font-semibold mb-7">{title}</h2><dl className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-5">{statistics.items.map(item=><div key={item.label} className="card p-6 flex flex-col-reverse justify-end gap-3"><dt className="text-sm text-ink-600">{item.label}</dt><dd className="font-serif font-semibold text-3xl [overflow-wrap:anywhere]">{item.value}</dd></div>)}</dl>{statistics.period&&<p className="mt-6 text-sm text-ink-600">{statistics.period}</p>}<p className="mt-4 text-xs leading-relaxed text-ink-600">{statistics.source}</p></section>;
}
