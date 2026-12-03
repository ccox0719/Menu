import test from 'node:test';
import assert from 'node:assert/strict';
import { weekStart, addDays, deriveGroceries, suggest } from '../src/logic.mjs';
import { applyPending, enqueue, historyStart, isNetworkError, opKey } from '../src/sync.mjs';
import { groceryCases, sortRows, week } from './grocery-cases.mjs';

test('Saturday weeks work across months and years', () => {
  assert.equal(weekStart(new Date('2026-10-13T12:00:00')), '2026-10-10');
  assert.equal(weekStart(new Date('2027-01-01T12:00:00')), '2026-12-26');
  assert.equal(addDays('2026-12-26', 6), '2027-01-01');
});

for (const { name, fixture: f, expect } of groceryCases) {
  test(`JS derive: ${name}`, () => {
    const rows = deriveGroceries(
      f.plan.map((p, i) => ({ id: `p${i}`, kind: 'meal', ...p })),
      f.meals,
      f.links,
      f.items,
      f.manual,
      f.states,
      week,
    );
    assert.deepEqual(sortRows(rows), sortRows(expect));
  });
}

test('suggestions exclude already planned meals and respect group sizes', () => {
  const meals = [
    { id: 'a', name: 'Tacos', base_servings: 4, rating: 5, group_size: 'Family' },
    { id: 'b', name: 'Salad', base_servings: 2, rating: 4, group_size: 'Company' },
  ];
  assert.deepEqual(
    suggest(meals, [], ['a'], 'All', () => 0).map((x) => x.meal.id),
    ['b'],
  );
  assert.deepEqual(
    suggest(meals, [], [], 'Family', () => 0).map((x) => x.meal.id),
    ['a'],
  );
});

test('plan history window starts six months before the earlier of the viewed and current week', () => {
  assert.equal(historyStart('2026-10-10', '2026-10-10'), '2026-04-11');
  assert.equal(historyStart('2026-12-26', '2026-10-10'), '2026-04-11');
  assert.equal(historyStart('2026-01-03', '2026-10-10'), '2025-07-05');
});

test('a newer tap on the same row and field replaces the queued one', () => {
  const row = { week, item_id: 'milk', unit: '' };
  let q = enqueue([], { ...row, id: 1, field: 'checked', value: true });
  q = enqueue(q, { ...row, id: 2, field: 'have_it', value: true });
  q = enqueue(q, { ...row, id: 3, field: 'checked', value: false });
  assert.deepEqual(
    q.map((op) => op.id),
    [2, 3],
  );
  assert.notEqual(opKey(q[0]), opKey(q[1]));
});

test('pending changes show on top of the server snapshot, only on matching rows', () => {
  const rows = [
    { week, item_id: 'milk', unit: '', checked: false },
    { week, item_id: 'milk', unit: 'gal', checked: false },
  ];
  const shown = applyPending(rows, [{ week, item_id: 'milk', unit: '', field: 'checked', value: true }]);
  assert.equal(shown[0].checked, true);
  assert.equal(shown[1].checked, false);
  assert.equal(rows[0].checked, false, 'snapshot is not mutated');
});

test('network failures are retried; other errors are not', () => {
  assert.equal(isNetworkError(new TypeError('Failed to fetch')), true);
  assert.equal(isNetworkError({ message: 'TypeError: Load failed' }), true);
  assert.equal(isNetworkError({ message: 'new row violates row-level security policy' }), false);
});
