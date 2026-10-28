import {createHash} from 'node:crypto';

type MailState={id:string;createdAt:Date;attempts:number;nextAttemptAt:Date;sentAt:Date|null;deliveryState:string;lastError:string|null;providerId:string|null};
export const mailFailureRevision=(r:MailState)=>createHash('sha256').update(JSON.stringify([r.id,r.createdAt,r.attempts,r.nextAttemptAt,r.sentAt,r.deliveryState,r.lastError,r.providerId])).digest('hex');
export const canResolveExpiredMail=(r:MailState,now=Date.now())=>!r.sentAt&&!r.providerId&&r.attempts>=8&&r.lastError==='expired before delivery'&&r.deliveryState==='failed'&&r.createdAt.getTime()<now-86400000;
/** Trusted SQL fragment using alias m. A later state change invalidates the historical receipt. */
export const RESOLVED_MAIL_PREDICATE="exists(select 1 from audit_log review where review.action='mail.failure_resolved' and review.target_type='email_outbox' and review.target_id=m.id::text and review.after->>'attempts'=m.attempts::text and review.after->>'state'=m.delivery_state and review.after->>'disposition'='expired_not_sent' and m.sent_at is null and m.provider_id is null and m.attempts>=8 and m.delivery_state='failed' and m.last_error='expired before delivery' and m.created_at<now()-interval '24 hours')";
