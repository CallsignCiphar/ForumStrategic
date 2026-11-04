/** Shared timing and acceptance thresholds for the single-API background workers. */
export const JOB_SPECS=[
 {key:'public_search',label:'Public search index',intervalMs:60000,startAfterMs:2000,maxRunMs:120000,required:true},
 {key:'private_files',label:'Document security scans',intervalMs:30000,startAfterMs:3000,maxRunMs:180000,required:true,configuration:'CLAMD_HOST'},
 {key:'gallery_publications',label:'Gallery publication',intervalMs:30000,startAfterMs:4500,maxRunMs:240000,required:true,configuration:'CLAMD_HOST'},
 {key:'gallery_files',label:'Gallery storage cleanup',intervalMs:300000,startAfterMs:28000,maxRunMs:120000,required:true},
 {key:'admin_exports',label:'Staff Excel exports',intervalMs:30000,startAfterMs:4300,maxRunMs:240000,required:true},
 {key:'account_exports',label:'Account data exports',intervalMs:60000,startAfterMs:4000,maxRunMs:240000,required:true},
 {key:'email_outbox',label:'Email queue',intervalMs:60000,startAfterMs:5000,maxRunMs:240000,required:true,configuration:'mail'},
 {key:'scheduled_publications',label:'Scheduled publications',intervalMs:60000,startAfterMs:6000,maxRunMs:120000,required:true},
 {key:'scheduled_newsroom',label:'Scheduled newsroom',intervalMs:60000,startAfterMs:7000,maxRunMs:120000,required:true},
 {key:'featured',label:'Featured placements',intervalMs:60000,startAfterMs:8000,maxRunMs:120000,required:true},
 {key:'security_audit',label:'Security event aggregation',intervalMs:60000,startAfterMs:10000,maxRunMs:60000,required:true},
 {key:'mfa_setups',label:'Inactive authenticator cleanup',intervalMs:60000,startAfterMs:12000,maxRunMs:60000,required:true},
 {key:'research_deadlines',label:'Review deadlines',intervalMs:300000,startAfterMs:15000,maxRunMs:180000,required:true},
 {key:'campaign_notices',label:'Campaign reminders',intervalMs:300000,startAfterMs:20000,maxRunMs:120000,required:true},
 {key:'notification_digests',label:'Editorial digests',intervalMs:300000,startAfterMs:22000,maxRunMs:180000,required:true},
 {key:'monthly_read_summaries',label:'Monthly contributor reads',intervalMs:300000,startAfterMs:26000,maxRunMs:180000,required:true},
 {key:'editorial_reminders',label:'Editorial reminders',intervalMs:300000,startAfterMs:24000,maxRunMs:120000,required:true},
 {key:'videos',label:'Video catalogue',intervalMs:1800000,startAfterMs:35000,maxRunMs:180000,required:false},
 {key:'card_scan_aggregation',label:'Card scan aggregation',intervalMs:900000,startAfterMs:45000,maxRunMs:120000,required:true},
 {key:'retention',label:'Retention and analytics aggregation',intervalMs:86400000,startAfterMs:60000,maxRunMs:1800000,required:true},
] as const;
export type JobSpec={key:string;label:string;intervalMs:number;startAfterMs:number;maxRunMs:number;required:boolean;configuration?:string};
export function jobEnabled(spec:JobSpec){return spec.configuration==='mail'?!!(process.env.RESEND_API_KEY||process.env.SMTP_URL):spec.configuration?!!process.env[spec.configuration]:true;}
