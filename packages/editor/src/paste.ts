/** Keep semantic formatting from Word/Docs while discarding their CSS, wrappers and remote media. */
export function cleanPastedHTML(html:string):string{
 const doc=new DOMParser().parseFromString(html,'text/html');
 doc.querySelectorAll('script,style,iframe,object,embed,img,svg,math,link,meta').forEach(e=>e.remove());
 for(const element of [...doc.body.querySelectorAll<HTMLElement>('*')]){
  if(!element.isConnected)continue;
  const style=element.getAttribute('style')||'',classes=element.getAttribute('class')||'';
  const wordHeading=classes.match(/\bMsoHeading([1-3])\b/i);
  if(element.tagName==='H1'||wordHeading){const heading=doc.createElement('h'+(wordHeading?Math.min(4,Number(wordHeading[1])+1):2));heading.append(...element.childNodes);element.replaceWith(heading);continue;}
  if(element.tagName==='P'&&/mso-list\s*:/i.test(style)){
   const marker=element.querySelector<HTMLElement>('[style*="mso-list:"]');const text=marker?.textContent||element.textContent||'',ordered=/^\s*\d+[.)]/.test(text);if(marker&&/mso-list\s*:\s*ignore/i.test(marker.getAttribute('style')||''))marker.remove();
   const listTag=ordered?'OL':'UL',previous=element.previousElementSibling,list=previous?.tagName===listTag?previous:doc.createElement(listTag.toLowerCase());const li=doc.createElement('li');li.append(...element.childNodes);list.append(li);if(!previous||previous!==list)element.replaceWith(list);else element.remove();continue;
  }
  // Google Docs frequently represents emphasis exclusively as span styles.
  const marks:string[]=[];if(/font-weight\s*:\s*(?:bold|[6-9]00)/i.test(style)&&!['B','STRONG'].includes(element.tagName))marks.push('strong');if(/font-style\s*:\s*italic/i.test(style)&&!['I','EM'].includes(element.tagName))marks.push('em');if(/text-decoration(?:-line)?\s*:[^;]*underline/i.test(style)&&element.tagName!=='U')marks.push('u');
  for(const mark of marks){const wrapper=doc.createElement(mark);wrapper.append(...element.childNodes);element.append(wrapper);}
 }
 for(const element of doc.body.querySelectorAll('*'))for(const attr of [...element.attributes])if(!['href','target','colspan','rowspan','start'].includes(attr.name))element.removeAttribute(attr.name);
 return doc.body.innerHTML;
}
