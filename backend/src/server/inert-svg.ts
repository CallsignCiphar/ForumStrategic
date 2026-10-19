import {bad} from './http';
/** Icons accept only inert geometry; the original SVG is never stored or served. */
export function inertSvg(source:string,maxBytes=200*1024) {
 if(Buffer.byteLength(source)>maxBytes||/<!|&|\b(?:href|style|on[a-z]+)\s*=|url\s*\(/i.test(source))throw bad('Use a plain SVG with paths and shapes, or export a 96 × 96 PNG.','file');
 const tags=new Set(['svg','g','path','rect','circle','ellipse','line','polyline','polygon']);
 const attrs=new Set(['xmlns','viewBox','width','height','x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','d','points','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','fill-rule','clip-rule','opacity','fill-opacity','stroke-opacity','transform']);
 const stack:string[]=[],out:string[]=[];let roots=0;
 for(const part of source.trim().replace(/^<\?xml[^?]*\?>\s*/, '').match(/<[^>]*>|[^<]+/g)||[]) {
  if(!part.startsWith('<')){if(part.trim())throw bad('SVG icons may contain shapes only.','file');continue;}
  const m=part.match(/^<(\/)?([A-Za-z]+)([\s\S]*?)(\/?)>$/);if(!m||!tags.has(m[2]))throw bad('SVG icons may contain paths and basic shapes only.','file');
  const [,end,name,raw,self]=m;
  if(end){if(raw.trim()||self||stack.pop()!==name)throw bad('The SVG structure is invalid.','file');out.push('</'+name+'>');continue;}
  if(!stack.length){if(name!=='svg'||++roots>1)throw bad('The SVG must have one root element.','file');}
  else if(name==='svg')throw bad('Nested SVG icons are not supported.','file');
  let rest=raw,clean='';const used=new Set<string>();
  while(rest.trim()){
   const a=rest.match(/^\s+([A-Za-z][A-Za-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/);if(!a)throw bad('The SVG contains an invalid attribute.','file');
   const key=a[1],value=a[2]??a[3];if(!attrs.has(key)||used.has(key))throw bad('Export an SVG containing only paths and basic shapes.','file');used.add(key);
   const valid=key==='xmlns'?value==='http://www.w3.org/2000/svg':key==='fill'||key==='stroke'?/^(?:none|currentColor|#[0-9a-f]{3,8}|[a-z]{1,20})$/i.test(value):key==='d'?/^[MmZzLlHhVvCcSsQqTtAaEe0-9+.,\s-]+$/.test(value):key==='transform'?/^(?:(?:translate|scale|rotate|matrix|skewX|skewY)\([0-9+.,eE\s-]+\)\s*)+$/.test(value):['stroke-linecap','stroke-linejoin','fill-rule','clip-rule'].includes(key)?/^(?:butt|round|square|miter|bevel|nonzero|evenodd)$/.test(value):/^[0-9+.,eE\s-]+(?:px)?$/.test(value);
   if(!valid)throw bad('The SVG contains an unsupported value. Export a PNG instead.','file');
   clean+=' '+key+'="'+(value==='currentColor'?'#04411F':value)+'"';rest=rest.slice(a[0].length);
  }
  out.push('<'+name+clean+(self?'/':'')+'>');if(!self)stack.push(name);
 }
 if(roots!==1||stack.length)throw bad('The SVG structure is invalid.','file');return out.join('');
}
