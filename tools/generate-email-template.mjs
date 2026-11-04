import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const source=new URL('../emails/psf-general.html',import.meta.url),destination=new URL('../backend/src/server/generated/email-template.ts',import.meta.url),html=await fs.readFile(source,'utf8');
const output='// Generated from emails/psf-general.html by tools/generate-email-template.mjs. Do not edit.\nexport const STANDARD_EMAIL_SOURCE_SHA256='+JSON.stringify(createHash('sha256').update(html).digest('hex'))+';\nexport const STANDARD_EMAIL_HTML='+JSON.stringify(html)+';\n';
if(process.argv.includes('--check')){if(await fs.readFile(destination,'utf8')!==output)throw Error('Generated standard email is stale. Run tools/generate-email-template.mjs.');console.log('Standard email source and compiled template match.');}
else await fs.writeFile(destination,output);
