// Pure helpers for loading and syncing household data. Kept free of React and
// Supabase so they can be unit tested in Node.
import { addDays, weekStart } from './logic.mjs';

// Plan history older than this is not fetched. Suggestions stop caring about
// recency after 60 days, so six months is plenty and keeps reloads small.
export const HISTORY_DAYS = 182;

export function historyStart(week, today = weekStart()) {
  return addDays(week < today ? week : today, -HISTORY_DAYS);
}

// A queued shopping-state change. One row/field can only have one pending
// value: a newer tap replaces the older one.
export const opKey = (op) => `${op.week}|${op.item_id}|${op.unit}|${op.field}`;

export const sameRow = (row, op) => row.week === op.week && row.item_id === op.item_id && row.unit === op.unit;

export function enqueue(queue, op) {
  const key = opKey(op);
  return [...queue.filter((q) => opKey(q) !== key), op];
}

// Shows pending (unsynced) changes on top of the last server snapshot.
export function applyPending(rows, queue) {
  if (!queue.length) return rows;
  return rows.map((row) => queue.reduce((r, op) => (sameRow(r, op) ? { ...r, [op.field]: op.value } : r), row));
}

// Network failures are retried later; anything else (permissions, bad data)
// is reported and dropped.
export function isNetworkError(error) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const message = String(error?.message || error || '');
  return /failed to fetch|load failed|network|fetch failed|timed? ?out/i.test(message);
}
