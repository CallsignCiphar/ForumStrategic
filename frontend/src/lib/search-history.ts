const KEY='psf:recent-searches';
function safe(value:unknown):value is string{return typeof value==='string'&&value.trim().length>=2&&value.length<=120&&!/[<>\x00-\x1f\x7f@]|https?:\/\/|\d[\d\s()+-]{8,}\d/i.test(value);}
export function recentSearches():string[]{try{const raw:unknown=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(raw)?raw.filter(safe).slice(0,5):[];}catch{return[];}}
export function rememberSearch(value:string){const term=value.trim().replace(/\s+/g,' ');if(!safe(term))return;try{localStorage.setItem(KEY,JSON.stringify([term,...recentSearches().filter(v=>v.toLowerCase()!==term.toLowerCase())].slice(0,5)));}catch{/* Search remains usable when browser storage is unavailable. */}}
export function clearSearches(){try{localStorage.removeItem(KEY);}catch{/* Browser may block storage. */}}
