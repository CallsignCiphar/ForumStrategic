const labels:Record<string,string>={firstName:'First name',lastName:'Last name',institution:'Institution',designation:'Designation',expertise:'Expertise',statement:'Writing background',publications:'Previous publications',profileUrl:'Professional profile',department:'Department',programme:'Programme / degree',graduationStatus:'Graduation status',graduationYear:'Graduation year',registrationNumber:'Registration / roll number',orcid:'ORCID',profileUrls:'Professional profiles',interests:'Research interests',purpose:'Why PSF'};
function Value({value}:{value:unknown}){
 if(Array.isArray(value))return value.length?<ul>{value.map((v,i)=><li key={i}><Value value={v}/></li>)}</ul>:<>Not provided</>;
 if(typeof value!=='string'&&typeof value!=='number')return <>Not provided</>;
 const text=String(value);
 return /^https?:\/\//i.test(text)?<a className="application-profile-link" href={text} target="_blank" rel="noopener noreferrer">{text}<span className="sr-only"> (opens in a new tab)</span></a>:<>{text||'Not provided'}</>;
}
export function ApplicationFields({data}:{data:Record<string,unknown>}){return <dl className="workspace-record">{Object.keys(labels).filter(key=>key in data).map(key=><div key={key}><dt>{labels[key]}</dt><dd><Value value={key==='graduationStatus'?({enrolled:'Currently enrolled',graduated:'Graduated',professional:'Not applicable (faculty / professional)'} as Record<string,string>)[String(data[key])]||data[key]:data[key]}/></dd></div>)}</dl>;}
