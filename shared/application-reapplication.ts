/** Owner-approved elapsed-time rule. Eligibility is always enforced again by the server. */
export const APPLICATION_REAPPLICATION_DAYS = 30;
export type ApplicationReapplication = {availableAt: string | null; eligible: boolean; checkedAt: string; waitingDays: 30};
export function applicationReapplication(item: {status: unknown; decidedAt?: unknown}, now = new Date()): ApplicationReapplication | null {
  if (item.status !== 'temporarily_rejected') return null;
  const decision = item.decidedAt instanceof Date ? item.decidedAt.getTime() : typeof item.decidedAt === 'string' ? Date.parse(item.decidedAt) : NaN;
  const instant = decision + APPLICATION_REAPPLICATION_DAYS * 86_400_000;
  const valid = Number.isFinite(instant) && Number.isFinite(now.getTime());
  return {availableAt: valid ? new Date(instant).toISOString() : null, eligible: valid && now.getTime() >= instant, checkedAt: now.toISOString(), waitingDays: APPLICATION_REAPPLICATION_DAYS};
}
export function applicationReapplicationDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Asia/Karachi'}).format(new Date(value)) + ' PKT';
}
