import React, { useState } from 'react';
import { Plus, RotateCcw, Search, Star, Utensils } from 'lucide-react';
import { suggest } from '../logic.mjs';
import { GROUP_SIZES } from '../format';
import MealArt from '../components/MealArt';

export default function MealPicker({ data, weekPlan, initial = '', busy, onSelect, onNew }) {
  const [query, setQuery] = useState(initial),
    [filter, setFilter] = useState('Suggested'),
    [group, setGroup] = useState('All');
  const ranked = suggest(
    data.meals,
    data.plan,
    weekPlan.map((p) => p.meal_id),
    group,
  );
  let meals =
    filter === 'Suggested'
      ? ranked.map((r) => r.meal)
      : data.meals.filter((m) => !m.archived && (filter !== 'Favorites' || m.favorite) && (group === 'All' || m.group_size === group));
  meals = meals.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <div className="flexible-options">
        <button disabled={busy} onClick={() => onSelect(null, 'leftovers')}>
          <RotateCcw size={18} />
          Leftovers
        </button>
        <button disabled={busy} onClick={() => onSelect(null, 'out')}>
          <Utensils size={18} />
          Eating out
        </button>
      </div>
      <div className="search-box">
        <Search size={18} />
        <input
          aria-label="Search meal choices"
          autoFocus
          placeholder="What sounds good?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="picker-controls">
        <div className="filter-pills">
          {['Suggested', 'All', 'Favorites'].map((f) => (
            <button key={f} className={filter === f ? 'selected' : ''} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
        <select aria-label="Group size for meal choices" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option>All</option>
          {GROUP_SIZES.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      <div className="picker-list">
        {meals.map((m) => (
          <button className="picker-meal" disabled={busy} key={m.id} onClick={() => onSelect(m, 'meal')}>
            <MealArt meal={m} />
            <span>
              <strong>{m.name}</strong>
              <small>
                {m.category.split('/')[0]} · <Star size={11} fill="currentColor" />
                {m.rating} {m.priority && '· Shortlisted'}
              </small>
            </span>
            <Plus size={18} />
          </button>
        ))}
      </div>
      {!meals.length && <p className="modal-intro">No matches. Try All meals or add a new favorite.</p>}
      <button className="button secondary full" onClick={onNew}>
        <Plus size={17} />
        Add a new meal
      </button>
    </>
  );
}
