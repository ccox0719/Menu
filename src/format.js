import { addDays, parseDate } from './logic.mjs';

export const GROUP_SIZES = ['Family', 'Company', 'Large Group'];

export const fmt = (day, options) => parseDate(day).toLocaleDateString('en-US', options);

export const title = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

export const weekDays = (week) => Array.from({ length: 7 }, (_, i) => addDays(week, i));

export const firstOpenNight = (week, weekPlan) => weekDays(week).find((day) => !weekPlan.some((p) => p.day === day));

export const flexibleName = (plan) => (plan.kind === 'leftovers' ? 'Leftovers' : 'Eating out');

export const rowKey = (g) => `${g.item_id}|${g.unit}`;
