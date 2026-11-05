import {createCipheriv,createDecipheriv,hkdfSync,randomBytes} from 'node:crypto';
import {INTEGRATION_SECRET_KEYS,type IntegrationKind} from '../../../shared/provider-integrations';
const key=()=>{const root=process.env.SESSION_SECRET;if(!root||root.length<32)throw Error('Provider encryption is unavailable.');return Buffer.from(hkdfSync('sha256',root,'psf-salt','psf-provider-integration-v1',32));};
const aad=(kind:IntegrationKind)=>Buffer.from('psf-provider-integration:v1:'+kind,'utf8');
function validated(kind:IntegrationKind,value:unknown):Record<string,string>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Provider credentials need review.');
 const allowed:readonly string[]=INTEGRATION_SECRET_KEYS[kind],entries=Object.entries(value);
 if(!entries.length||entries.some(([name,text])=>!allowed.includes(name)||typeof text!=='string'||!text.length||text.length>8192||/[\u0000-\u001f\u007f]/.test(text)))throw Error('Provider credentials need review.');
 return Object.fromEntries(entries) as Record<string,string>;
}
/** Dedicated HKDF purpose and authenticated provider identity leave existing MFA ciphertext untouched. */
export function sealIntegrationSecrets(kind:IntegrationKind,value:Record<string,string>){
 const plain=JSON.stringify(validated(kind,value)),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);cipher.setAAD(aad(kind));
 const encrypted=Buffer.concat([cipher.update(plain,'utf8'),cipher.final()]);return ['v1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),encrypted.toString('base64url')].join('.');
}
export function openIntegrationSecrets(kind:IntegrationKind,payload:string):Record<string,string>{
 try{if(payload.length>32768)throw Error();const [version,ivText,tagText,dataText,...extra]=payload.split('.');if(version!=='v1'||extra.length||![ivText,tagText,dataText].every(value=>!!value&&/^[A-Za-z0-9_-]+$/.test(value)))throw Error();const iv=Buffer.from(ivText,'base64url'),tag=Buffer.from(tagText,'base64url'),encrypted=Buffer.from(dataText,'base64url');if(iv.length!==12||tag.length!==16||!encrypted.length)throw Error();const cipher=createDecipheriv('aes-256-gcm',key(),iv);cipher.setAAD(aad(kind));cipher.setAuthTag(tag);return validated(kind,JSON.parse(Buffer.concat([cipher.update(encrypted),cipher.final()]).toString('utf8')));}catch{throw Error('Provider credentials need review. Reconnect this provider.');}
}
export function redactIntegrationReason(reason:string,...sources:Record<string,string>[]){let safe=reason;for(const value of sources.flatMap(source=>Object.values(source)))if(value.length>=4)safe=safe.split(value).join('[redacted]');return safe;}
