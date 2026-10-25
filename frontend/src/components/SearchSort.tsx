"use client";
export function SearchSort({value,formId,invalid=false}:{value:string;formId:string;invalid?:boolean}){
 return <div className="search-results-toolbar"><label htmlFor="search-sort">Sort by</label><select id="search-sort" name="sort" form={formId} defaultValue={value} aria-invalid={invalid||undefined} aria-describedby={invalid?'search-error':undefined} onChange={e=>e.currentTarget.form?.requestSubmit()}>{!['relevance','newest','most-read'].includes(value)&&<option value={value}>Choose a sort order</option>}<option value="relevance">Relevance</option><option value="newest">Newest first</option><option value="most-read">Most read</option></select></div>;
}
