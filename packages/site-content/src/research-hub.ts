import type {PageTemplate} from './index';

/** Match the supplied research landing frame without changing saved page revisions. */
export function researchHubTemplate(source:PageTemplate):PageTemplate {
  if (source.key !== 'research') return source;
  const template=structuredClone(source);
  Object.assign(template.defaults.fields, {
    eyebrow:'', title:'PSF Research', accent:'',
    lede:'Peer-reviewed research on defence, security and strategy',
    formatsTitle:'Categories', processTitle:'How to publish with PSF', latestLede:'', processLede:'',
    steps:[
      {title:'Apply as a Research Writer',body:'Create an account and send your research background for review.'},
      {title:'Submit your manuscript',body:'Prepare the manuscript, references, supporting files and declarations.'},
      {title:'Editorial screening',body:'Editors check scope, completeness and research ethics.'},
      {title:'Academic and PSF peer review',body:'One academic reviewer and one PSF reviewer assess the argument, evidence and methods.'},
      {title:'Final approval and publication',body:'Respond to review and receive the final editorial decision.'},
    ],
    standardsTitle:'Our standards',
    principles:[
      {title:'Independent peer review',body:'Assigned reviewers of new submissions can see author names and institutions. Reviewer identities remain confidential to authors; earlier manuscripts retain their recorded confidentiality rules.'},
      {title:'Authors keep copyright',body:'You grant PSF the publication rights described in the Contributor Agreement.'},
      {title:'Free to read',body:'Published research is accessible to every reader.'},
      {title:'Every stage tracked',body:'Follow editorial decisions, review and revisions in your contributor workspace.'},
    ],
    standardsLink:{label:'Contributor Agreement',href:'/contributor-agreement'},
    ctaTitle:'Ready to submit?',
    ctaBody:'Bring your research to PSF’s community of scholars and readers.',
    bottomPrimary:{label:'Sign in',href:'/sign-in?next=%2Fportal%2Fresearch%2Fnew'},
    bottomSecondary:{label:'Sign up',href:'/join/research'},
  });
  for(const section of template.sections)for(const field of section.fields)if(['latestLede','processLede'].includes(field.key))field.min=0;
  const principles=template.sections.find(section=>section.key==='principles')!;
  principles.fields.unshift({key:'standardsTitle',label:'Heading',kind:'text',min:1,max:180});
  principles.fields.push({key:'standardsLink',label:'Agreement link',kind:'link'});
  template.sections.push({key:'closing',label:'Closing invitation',fields:[
    {key:'ctaTitle',label:'Heading',kind:'text',min:1,max:180},
    {key:'ctaBody',label:'Description',kind:'text',min:1,max:600},
  ]});
  return template;
}
