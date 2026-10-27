import type {PageTemplate} from './index';
/** Complete the supplied guidance frame while preserving saved editorial copy on read. */
export function researchGuidanceTemplate(source:PageTemplate):PageTemplate {
  if(source.key==='peer-review'){
    const template=structuredClone(source),fields=template.defaults.fields;
    fields.title='How peer review works';fields.eyebrow='';
    const sections=fields.sections as {title:string;body:string}[];
    const decision=sections.find(s=>s.title==='Decisions and revisions');
    fields.sections=[{title:'Submission',body:'Approved Research Writers submit an anonymised manuscript, abstract, keywords and declarations through their contributor workspace.'},...sections.flatMap(s=>s===decision?[{title:'Decision',body:'Reviewers may recommend acceptance, minor revisions, major revisions or rejection. The handling editor considers their reports and records a decision.'},{title:'Revision',body:'Answer a request for revisions with a revised manuscript and a point-by-point response. The workspace records the revision and its review stage.'}]:[s])];
    return template;
  }
  if(source.key!=='submit-paper')return source;
  const template=structuredClone(source);
  Object.assign(template.defaults.fields,{
    eyebrow:'Publish with PSF Research',title:'Submit a paper',accent:'',
    lede:'Submit research papers and policy briefs for double-blind peer review.',
    sections:[
      {title:'Manuscript requirements',body:'Bring an original argument backed by evidence, clear relevance to Pakistan or the region, sources editors and readers can check, and writing a non-specialist can follow. Explain the research question, method, findings and limitations.\n\nInclude an abstract, keywords and complete references. The submission editor shows the requirements for your selected research format. Prepare every figure with an accurate caption, alt text, credit and permission.'},
      {title:'Anonymisation and files',body:'**Anonymised manuscript**\n\nRemove names, affiliations, acknowledgements and identifying self-references from the review manuscript. Keep author information on a separate title page. Reviewers can access the anonymised manuscript and eligible supplementary material; the title page stays private from reviewers.\n\n> Check the PDF’s author metadata as well as its visible text before submitting. All uploaded documents undergo a security check before they can be used.\n\n| File | Accepted format and limit |\n| --- | --- |\n| Anonymised manuscript | PDF · Up to 20 MB |\n| Title page (optional) | PDF · Up to 10 MB · Hidden from reviewers |\n| Supplementary files | PDF, JPG, PNG, CSV, XLSX, DOCX · Up to 5 files · 20 MB each |\n| Card image | JPG, PNG, WebP · 1200 × 800 recommended · Up to 5 MB |\n| Cover image (optional) | JPG, PNG, WebP · 1920 × 1080 recommended · Up to 8 MB |'},
      {title:'Before you submit',body:'- Confirm that the work is original and is not under review elsewhere.\n- Obtain approval from every co-author and identify a corresponding author.\n- Complete funding, conflicts of interest, ethics and data-availability declarations, including any material use of AI tools.\n- Check that the review manuscript is anonymised and that all references are complete.\n- Read and accept the current [Contributor Agreement](/contributor-agreement). You retain copyright and grant PSF the publication rights described there.'},
      {title:'The process',body:'**Apply → Submit → Editorial screening → Double-blind review → Final approval and publication**\n\nApply as a Research Writer before submitting a manuscript. Editors assess scope and completeness, then assign independent reviewers. You can track every stage and respond to revision requests in your contributor workspace. Publication requires a separate final editorial decision.'},
    ],
    showLengths:false,lengthsTitle:'Formats and lengths',lengths:[],
    faqTitle:'Frequently asked questions',faqs:[
      {title:'Do I need an account?',body:'Yes. [Apply as a researcher](/join/research), verify your email and complete your research profile. PSF reviews every application before granting submission access.'},
      {title:'Can I write both articles and research?',body:'Yes. Once approved for one track, apply for the other from your contributor workspace. Your existing access continues while the additional application is reviewed.'},
      {title:'How long does peer review take?',body:'Timing depends on the manuscript, reviewer availability and any revisions. Track the current stage in your workspace and contact the editors if you need an update.'},
      {title:'Can I publish anonymously?',body:'Contact the editors before submitting if identification could put you at risk. Double-blind review hides identities during assessment; it does not mean that the final publication is anonymous.'},
    ],
    relatedLinks:[{action:{label:'How peer review works',href:'/research/peer-review'}},{action:{label:'Contributor Agreement',href:'/contributor-agreement'}}],
    primary:{label:'Sign in',href:'/sign-in?next=%2Fportal%2Fresearch%2Fnew'},secondary:{label:'Sign up',href:'/join/research'},
  });
  template.sections.push(
    {key:'lengths',label:'Approved format guidance',optional:true,fields:[{key:'showLengths',label:'Show approved length guidance',kind:'toggle'},{key:'lengthsTitle',label:'Heading',kind:'text',min:1,max:180},{key:'lengths',label:'Formats',kind:'list',min:0,max:12,fields:[{key:'format',label:'Format',kind:'text',min:1,max:180},{key:'length',label:'Approved guidance',kind:'text',min:1,max:300}]}]},
    {key:'faq',label:'Frequently asked questions',fields:[{key:'faqTitle',label:'Heading',kind:'text',min:1,max:180},{key:'faqs',label:'Questions',kind:'list',min:1,max:15,fields:[{key:'title',label:'Question',kind:'text',min:1,max:180},{key:'body',label:'Answer',kind:'richtext',min:1,max:10000}]}]},
    {key:'related',label:'Related guidance',fields:[{key:'relatedLinks',label:'Links',kind:'list',min:1,max:5,fields:[{key:'action',label:'Link',kind:'link'}]}]},
  );
  return template;
}
