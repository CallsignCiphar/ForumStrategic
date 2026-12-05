import {ArticleEmbed} from "./ArticleMedia";
import {PublicationSources} from "./PublicationSources";
import {Fragment,type ReactNode} from "react";
import {StaticImage as Image} from "./StaticImage";
import type { Block } from "@psf/contracts";

export function isArticleHeading(b: Block): boolean {
  if (b.type !== "paragraph") return false;
  const html = b.html.trim();
  const text = b.text.trim();
  // Archive posts encode sub-headings as short paragraphs wrapped entirely in bold.
  return text.length > 0 && text.length < 90 && /^<(strong|b)>[\s\S]*<\/(strong|b)>$/i.test(html) && !/[.!?]$/.test(text.replace(/:$/, ""));
}

const aligned=(align?:"center"|"right"|"justify")=>align?{textAlign:align}:undefined;

/** Render the API's sanitised publication blocks identically in public and editorial views. */
export function ArticleBlocks({blocks,omitLeadingImage=false,numberedFigures=false,legacyHeadings=false,headingIds=new Map<number,string>(),baseLevel=Math.min(...blocks.filter(b=>b.type==="heading").map(b=>b.type==="heading"?b.level:2),4),afterFourthParagraph,firstParagraph=blocks.findIndex(b=>b.type==="paragraph"&&!(legacyHeadings&&isArticleHeading(b)))}:{blocks:Block[];omitLeadingImage?:boolean;numberedFigures?:boolean;legacyHeadings?:boolean;afterFourthParagraph?:ReactNode;headingIds?:Map<number,string>;baseLevel?:number;firstParagraph?:number}) {
  const fourth=blocks.flatMap((b,i)=>b.type==="paragraph"&&!(legacyHeadings&&isArticleHeading(b))?[i]:[])[3];
  const figureStarts=new Map<number,number>();let figureCount=0;blocks.forEach((b,i)=>{if(b.type==='image'||b.type==='gallery'){figureStarts.set(i,figureCount+1);figureCount+=b.type==='gallery'?b.images.length:1;}});
  const rendered=blocks.map((b, i) => {
                // Keep original indexes so contents links and paragraph/ad positions do not move.
                if(omitLeadingImage&&i===0&&b.type==="image")return null;
                switch (b.type) {
                  case "image":
                    return (
                      <figure key={i} className={"article-image image-size-"+(b.image.displaySize||"column")+(b.image.infographic?" article-infographic":"")}>
                        <Image src={b.image.url} unoptimized={b.image.url.startsWith("/api/v1/")} alt={b.image.alt || ""} width={b.image.width} height={b.image.height} sizes={b.image.displaySize==='full'?'(max-width: 760px) 100vw, 850px':b.image.displaySize==='wide'?'(max-width: 760px) 100vw, 784px':'(max-width: 760px) 100vw, 720px'} />
                        {(numberedFigures||b.image.caption||b.image.credit)&&<figcaption>{numberedFigures&&<strong className="figure-number">Figure {figureStarts.get(i)}. </strong>}{b.image.caption}{b.image.caption&&b.image.credit?' ':null}{b.image.credit&&<span className="image-credit">{numberedFigures?'Source: ':''}{b.image.credit}</span>}</figcaption>}
                        {b.image.download&&<a className="infographic-download btn btn-outline" href={b.image.url+(b.image.url.includes("?")?"&":"?")+"download=1"} download>Download infographic</a>}
                      </figure>
                    );
                  case "gallery":
                    return (
                      <figure key={i} className={`prose-gallery n${Math.min(b.images.length, 4)}`}>
                        <div>
                          {b.images.map((g, j) => (
                            <figure key={j}><Image src={g.url} unoptimized={g.url.startsWith("/api/v1/")} alt={g.alt || g.caption || ""} width={g.width} height={g.height} sizes="(max-width: 480px) 100vw, (max-width: 760px) 50vw, 360px" />{(numberedFigures||g.caption||g.credit)&&<figcaption>{numberedFigures&&<strong className="figure-number">Figure {figureStarts.get(i)!+j}. </strong>}{g.caption}{g.caption&&g.credit?" ":null}{g.credit&&<span className="image-credit">{numberedFigures?'Source: ':''}{g.credit}</span>}</figcaption>}</figure>
                          ))}
                        </div>
                        {b.caption && <figcaption>{b.caption}</figcaption>}
                      </figure>
                    );
                  case "heading": {
                    const H = `h${Math.min(4, b.level - baseLevel + 2)}` as "h2" | "h3" | "h4";
                    return b.html?<H key={i} id={headingIds.get(i)} tabIndex={-1} style={aligned(b.align)} dangerouslySetInnerHTML={{__html:b.html}}/>:<H key={i} id={headingIds.get(i)} tabIndex={-1} style={aligned(b.align)}>{b.text}</H>;
                  }
                  case "list": {
                    const L = b.ordered ? "ol" : "ul";
                    return <L key={i}>{b.items.map((it, j) => <li key={j} dangerouslySetInnerHTML={{ __html: it.html }} />)}</L>;
                  }
                  case "quote":
                    return <blockquote key={i} dangerouslySetInnerHTML={{ __html: b.html }} />;
                  case "table":
                    return (
                      <div key={i} className="prose-table" role="region" aria-label="Table" tabIndex={0}>
                        <p className="table-scroll-hint">Scroll horizontally to read the table.</p>
                        <table>
                          <tbody>
                            {b.rows.map((r, j) => (
                              <tr key={j}>{r.map((c, k) => { const C = c.header ? "th" : "td"; return c.html?<C key={k} colSpan={c.colspan} rowSpan={c.rowspan} dangerouslySetInnerHTML={{__html:c.html}}/>:<C key={k} colSpan={c.colspan} rowSpan={c.rowspan}>{c.text}</C>; })}</tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  case "pullquote": return <figure key={i} className="article-pullquote"><blockquote dangerouslySetInnerHTML={{__html:b.html}}/>{b.attribution&&<figcaption>{b.attribution}</figcaption>}</figure>;
                  case "callout": return <aside key={i} className={"article-callout callout-"+b.variant}><h3>{b.title||(b.variant==="note"?"Note":"Information")}</h3><div dangerouslySetInnerHTML={{__html:b.html}}/></aside>;
                  case "references": return <PublicationSources key={i} references={b.items} cited={b.items.filter(r=>r.cited&&r.id).map(r=>r.id!)}/>;
                  case "embed": return <ArticleEmbed key={i} url={b.url} title={b.title}/>;
                  case "divider":
                    return <hr key={i} />;
                  case "paragraph":
                    if (legacyHeadings&&isArticleHeading(b)) return <h2 key={i} id={headingIds.get(i)} tabIndex={-1}>{b.text.replace(/:\s*$/, "")}</h2>;
                    return <p key={i} style={aligned(b.align)} className={[i===firstParagraph?"lead-para":"",legacyHeadings&&b.text.includes("\n")&&b.html.includes("\n")?"archive-line-breaks":""].filter(Boolean).join(" ")||undefined} dangerouslySetInnerHTML={{ __html: b.html }} />;
                  default:
                    return null;
                }
              });
  return <>{rendered.map((node,i)=><Fragment key={i}>{node}{i===fourth&&afterFourthParagraph}</Fragment>)}</>;
}
