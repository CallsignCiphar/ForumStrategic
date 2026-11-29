import assert from 'node:assert/strict';
import {test} from 'node:test';
import {safeWorkspaceDateFilters} from '../frontend/src/lib/workspace-date-filters.ts';

const ranges = [['from', 'to', 'Publication date'], ['joinedFrom', 'joinedTo', 'Joined date']];

test('keeps a reversed date range visible to the form and omits it from the API query', () => {
  const input = new URLSearchParams('from=2026-11-30&to=2026-11-29&joinedTo=2026-11-30&q=archive');
  const result = safeWorkspaceDateFilters(input, ranges);
  assert.equal(input.get('from'), '2026-11-30');
  assert.equal(result.query.toString(), 'joinedTo=2026-11-30&q=archive');
  assert.deepEqual(result.errors, ['Publication date: the start date must be on or before the end date.']);
});

test('accepts equal dates and rejects malformed or impossible calendar dates', () => {
  const input = new URLSearchParams('from=2024-02-29&to=2024-02-29&joinedFrom=2026-02-29');
  const result = safeWorkspaceDateFilters(input, ranges);
  assert.equal(result.query.toString(), 'from=2024-02-29&to=2024-02-29');
  assert.deepEqual(result.errors, ['Joined date: enter a valid date.']);
});
