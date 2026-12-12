const dayFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Karachi' });
const rateFormat = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function adDay(day: string) {
  return dayFormat.format(new Date(`${day}T00:00:00+05:00`));
}

export function adCtr(impressions: number, rate: number) {
  return impressions > 0 ? `${rateFormat.format(rate)}%` : 'None';
}

export function adCampaignStateLabel(state: string) {
  return state === 'paused' ? 'Inactive' : state.charAt(0).toUpperCase() + state.slice(1);
}
