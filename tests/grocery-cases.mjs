// One set of grocery rules, checked against both implementations:
//   - deriveGroceries() in src/logic.mjs (demo mode)   -> tests/logic.test.mjs
//   - the family_table_groceries SQL view (real data)   -> tests/groceries-sql.test.mjs
// Add a case here whenever grocery behavior changes, and both must agree.

export const week = '2026-10-10'; // a Saturday

const base = {
  items: [
    { id: 'tomato', name: 'Tomatoes', aisle: 'Produce' },
    { id: 'salt', name: 'Salt', aisle: 'Pantry', staple: true },
  ],
  meals: [
    { id: 'tacos', name: 'Tacos', base_servings: 4 },
    { id: 'salad', name: 'Salad', base_servings: 2 },
  ],
  links: [
    { meal_id: 'tacos', item_id: 'tomato', quantity: 2, unit: 'each' },
    { meal_id: 'salad', item_id: 'tomato', quantity: 3, unit: 'each' },
    { meal_id: 'tacos', item_id: 'salt', quantity: 1, unit: 'tsp' },
  ],
  plan: [
    { day: '2026-10-10', meal_id: 'tacos', servings: 4, status: 'planned' },
    { day: '2026-10-11', meal_id: 'salad', servings: 4, status: 'planned' },
  ],
  manual: [],
  states: [],
};

const tomatoes = (overrides = {}) => ({
  item_id: 'tomato',
  unit: 'each',
  quantity: 8, // 2 for tacos + 3 scaled from 2 to 4 people for salad
  unknown_quantity: false,
  sources: ['Salad', 'Tacos'],
  manual: false,
  needs_review: false,
  checked: false,
  have_it: false,
  quantity_override: null,
  ...overrides,
});

const cases = [
  {
    name: 'overlapping meals merge into one row and scale by servings',
    expect: [tomatoes()],
  },
  {
    name: 'manual additions merge with meal needs of the same unit',
    manual: [{ week, item_id: 'tomato', unit: 'each', quantity: 1 }],
    expect: [tomatoes({ quantity: 9, manual: true })],
  },
  {
    name: 'manual additions survive when every meal is removed',
    plan: [],
    manual: [{ week, item_id: 'tomato', unit: 'each', quantity: 1 }],
    expect: [tomatoes({ quantity: 1, manual: true, sources: [] })],
  },
  {
    name: 'manual additions for another week do not leak in',
    plan: [],
    manual: [{ week: '2026-10-17', item_id: 'tomato', unit: 'each', quantity: 1 }],
    expect: [],
  },
  {
    name: 'incompatible units stay in separate rows',
    links: [
      { meal_id: 'tacos', item_id: 'tomato', quantity: 2, unit: 'each' },
      { meal_id: 'salad', item_id: 'tomato', quantity: 1, unit: 'lb' },
    ],
    expect: [tomatoes({ quantity: 2, sources: ['Tacos'] }), tomatoes({ unit: 'lb', quantity: 2, sources: ['Salad'] })],
  },
  {
    name: 'staples are excluded automatically but allowed manually',
    manual: [{ week, item_id: 'salt', unit: '', quantity: null }],
    expect: [tomatoes(), tomatoes({ item_id: 'salt', unit: '', quantity: null, unknown_quantity: true, sources: [], manual: true })],
  },
  {
    name: 'skipped meals no longer generate needs',
    plan: base.plan.map((p) => ({ ...p, status: 'skipped' })),
    expect: [],
  },
  {
    name: 'cooked meals keep their needs',
    plan: base.plan.map((p) => ({ ...p, status: 'cooked' })),
    expect: [tomatoes()],
  },
  {
    name: 'leftovers and eating out generate nothing',
    plan: [
      { day: '2026-10-10', meal_id: null, kind: 'leftovers', servings: 4, status: 'planned' },
      { day: '2026-10-11', meal_id: null, kind: 'out', servings: 4, status: 'planned' },
    ],
    expect: [],
  },
  {
    name: 'unknown amounts stay unknown instead of guessed',
    links: base.links.map((l) => ({ ...l, quantity: null })),
    expect: [tomatoes({ quantity: null, unknown_quantity: true })],
  },
  {
    name: 'known and unknown amounts combine with a flag',
    links: [
      { meal_id: 'tacos', item_id: 'tomato', quantity: 2, unit: 'each' },
      { meal_id: 'salad', item_id: 'tomato', quantity: null, unit: 'each' },
    ],
    expect: [tomatoes({ quantity: 2, unknown_quantity: true })],
  },
  {
    name: 'inferred ingredients carry their review flag',
    links: [{ meal_id: 'tacos', item_id: 'tomato', quantity: 2, unit: 'each', needs_review: true }],
    expect: [tomatoes({ quantity: 2, sources: ['Tacos'], needs_review: true })],
  },
  {
    name: 'shopping state attaches to its row, fields independent',
    states: [{ week, item_id: 'tomato', unit: 'each', checked: true, have_it: false, quantity_override: 10 }],
    expect: [tomatoes({ checked: true, quantity_override: 10 })],
  },
  {
    name: 'shopping state from another week is ignored',
    states: [{ week: '2026-10-17', item_id: 'tomato', unit: 'each', checked: true, have_it: true, quantity_override: null }],
    expect: [tomatoes()],
  },
  {
    name: 'Friday belongs to the week; the next Saturday does not',
    plan: [
      { day: '2026-10-16', meal_id: 'tacos', servings: 4, status: 'planned' },
      { day: '2026-10-17', meal_id: 'salad', servings: 4, status: 'planned' },
      { day: '2026-10-09', meal_id: 'salad', servings: 4, status: 'planned' },
    ],
    expect: [tomatoes({ quantity: 2, sources: ['Tacos'] })],
  },
];

export const groceryCases = cases.map(({ name, expect, ...overrides }) => ({ name, expect, fixture: { ...base, ...overrides } }));

// Puts a row from either implementation into one comparable shape.
export function normalizeRow(r) {
  const num = (v) => (v == null ? null : Number(v));
  return {
    item_id: r.item_id,
    unit: r.unit ?? '',
    quantity: num(r.quantity),
    unknown_quantity: !!r.unknown_quantity,
    sources: [...(r.sources || [])].sort(),
    manual: !!r.manual,
    needs_review: !!r.needs_review,
    checked: !!r.checked,
    have_it: !!r.have_it,
    quantity_override: num(r.quantity_override),
  };
}

export const sortRows = (rows) => rows.map(normalizeRow).sort((a, b) => `${a.item_id}|${a.unit}`.localeCompare(`${b.item_id}|${b.unit}`));
