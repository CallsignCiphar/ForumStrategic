export const INBOX_ATTACHMENT_MAX_MB=10;
export const INBOX_ATTACHMENT_MAX_BYTES=INBOX_ATTACHMENT_MAX_MB*1024*1024;
export const ADVERTISING_INDUSTRY_MAX=120;
export function isInternationalPhone(value:string){const phone=value.trim(),digits=phone.replace(/\D/g,'');return phone.length<=30&&/^\+[1-9][0-9 ()-]*$/.test(phone)&&digits.length>=7&&digits.length<=15;}
