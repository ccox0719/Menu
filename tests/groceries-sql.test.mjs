// Runs the shared grocery cases against the real family_table_groceries view
// definition from database/*.sql, inside an in-process Postgres (PGlite).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { groceryCases, sortRows, week } from './grocery-cases.mjs';

const MIGRATIONS = ['schema.sql', 'refinements.sql', 'privileges.sql'];

// The latest definition of the view across the applied migrations.
function viewDefinition() {
  let latest = null;
  for (const file of MIGRATIONS) {
    const sql = readFileSync(new URL(`../database/${file}`, import.meta.url), 'utf8');
    const matches = [
      ...sql.matchAll(
        /create (?:or replace )?view public\.family_table_groceries[\s\S]*?;\s*(?=\n\s*grant select on public\.family_table_groceries)/g,
      ),
    ];
    if (matches.length) latest = matches.at(-1)[0];
  }
  if (!latest) throw new Error('family_table_groceries view not found in database/*.sql');
  return latest;
}

// Only the columns the view reads; constraints and RLS are covered by database/verify.sql.
const TABLES = `
create table public.family_table_items(id uuid primary key, household_id uuid not null, name text not null, aisle text not null default 'Other', staple boolean not null default false);
create table public.family_table_meals(id uuid primary key, household_id uuid not null, name text not null, base_servings integer not null);
create table public.family_table_meal_items(household_id uuid not null, meal_id uuid not null, item_id uuid not null, quantity numeric, unit text not null default '', needs_review boolean not null default false);
create table public.family_table_plan(household_id uuid not null, day date not null, meal_id uuid, kind text not null default 'meal', servings integer not null, status text not null);
create table public.family_table_manual(household_id uuid not null, week date not null, item_id uuid not null, unit text not null default '', quantity numeric);
create table public.family_table_shopping_state(household_id uuid not null, week date not null, item_id uuid not null, unit text not null default '', checked boolean not null default false, have_it boolean not null default false, quantity_override numeric);
`;

const HOUSEHOLD = '00000000-0000-0000-0000-00000000aaaa';
const ids = new Map();
const uuid = (name) => {
  if (name == null) return null;
  if (!ids.has(name)) ids.set(name, `00000000-0000-0000-0000-${String(ids.size + 1).padStart(12, '0')}`);
  return ids.get(name);
};
const nameOf = (id) => [...ids].find(([, v]) => v === id)?.[0];

const db = new PGlite();
await db.exec(TABLES);
await db.exec(viewDefinition());

async function insert(tableName, rows) {
  for (const row of rows) {
    const cols = Object.keys(row);
    await db.query(
      `insert into public.family_table_${tableName}(${cols.join(',')}) values(${cols.map((_, i) => `$${i + 1}`).join(',')})`,
      cols.map((c) => row[c]),
    );
  }
}

for (const { name, fixture: f, expect } of groceryCases) {
  test(`SQL view: ${name}`, async () => {
    await db.exec('begin');
    try {
      const h = { household_id: HOUSEHOLD };
      await insert(
        'items',
        f.items.map((i) => ({ ...h, id: uuid(i.id), name: i.name, aisle: i.aisle, staple: !!i.staple })),
      );
      await insert(
        'meals',
        f.meals.map((m) => ({ ...h, id: uuid(m.id), name: m.name, base_servings: m.base_servings })),
      );
      await insert(
        'meal_items',
        f.links.map((l) => ({
          ...h,
          meal_id: uuid(l.meal_id),
          item_id: uuid(l.item_id),
          quantity: l.quantity,
          unit: l.unit,
          needs_review: !!l.needs_review,
        })),
      );
      await insert(
        'plan',
        f.plan.map((p) => ({ ...h, day: p.day, meal_id: uuid(p.meal_id), kind: p.kind || 'meal', servings: p.servings, status: p.status })),
      );
      await insert(
        'manual',
        f.manual.map((m) => ({ ...h, week: m.week, item_id: uuid(m.item_id), unit: m.unit, quantity: m.quantity })),
      );
      await insert(
        'shopping_state',
        f.states.map((s) => ({
          ...h,
          week: s.week,
          item_id: uuid(s.item_id),
          unit: s.unit,
          checked: !!s.checked,
          have_it: !!s.have_it,
          quantity_override: s.quantity_override,
        })),
      );
      const { rows } = await db.query(`select * from public.family_table_groceries where household_id=$1 and week=$2`, [HOUSEHOLD, week]);
      const actual = rows.map((r) => ({ ...r, item_id: nameOf(r.item_id) }));
      assert.deepEqual(sortRows(actual), sortRows(expect));
    } finally {
      await db.exec('rollback');
    }
  });
}
