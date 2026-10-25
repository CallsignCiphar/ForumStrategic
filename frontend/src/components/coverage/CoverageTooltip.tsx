import type {CoveragePoint} from "@psf/contracts";
import {coverageKinds} from "@/lib/coverage";
import {workspaceDate} from "@/lib/workspace";
export function CoverageTooltip({point}:{point:CoveragePoint}) {
 const flag=/^[A-Z]{2}$/.test(point.countryCode)?String.fromCodePoint(...[...point.countryCode].map(c=>127397+c.charCodeAt(0))):"";
 return <div className="coverage-tooltip" role="status">
  <strong><span className="coverage-country-flag" aria-hidden="true">{flag}</span>{point.name}{point.name!==point.countryName?", "+point.countryName:""}</strong>
  <dl className="coverage-tooltip-counts">{Object.entries(coverageKinds).filter(([kind])=>point.counts[kind as keyof typeof coverageKinds]>0).map(([kind,label])=><div key={kind}><dt>{label}</dt><dd>{point.counts[kind as keyof typeof coverageKinds]}</dd></div>)}</dl>
  <p>{point.latest.title}</p><time dateTime={point.latest.publishedAt}>{workspaceDate(point.latest.publishedAt)}</time>
 </div>;
}
