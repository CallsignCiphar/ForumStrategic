type DateRange = readonly [startKey: string, endKey: string, label: string];

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function safeWorkspaceDateFilters(input: URLSearchParams, ranges: readonly DateRange[]) {
  const query = new URLSearchParams(input);
  const errors: string[] = [];
  for (const [startKey, endKey, label] of ranges) {
    const start = query.get(startKey);
    const end = query.get(endKey);
    const invalid = (start && !isCalendarDate(start)) || (end && !isCalendarDate(end));
    if (invalid || (start && end && start > end)) {
      query.delete(startKey);
      query.delete(endKey);
      errors.push(invalid ? `${label}: enter a valid date.` : `${label}: the start date must be on or before the end date.`);
    }
  }
  return {query, errors};
}
