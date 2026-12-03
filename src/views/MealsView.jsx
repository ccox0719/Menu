import React, { useState } from 'react';
import { Clock, Heart, Plus, Search, Star } from 'lucide-react';
import { GROUP_SIZES, fmt } from '../format';
import MealArt from '../components/MealArt';

export default function MealsView({ data, group, setGroup, busy, setModal, on }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const library = data.meals.filter((m) => !m.archived);
  const categories = [...new Set(library.flatMap((m) => m.category.split('/')))];
  const matchesFilter = (m) =>
    filter === 'All' ||
    (filter === 'Favorites' ? m.favorite : filter === 'Shortlist' ? m.priority : m.category.split('/').includes(filter));
  const meals = library
    .filter((m) => m.name.toLowerCase().includes(search.toLowerCase()) && (group === 'All' || m.group_size === group) && matchesFilter(m))
    .sort((a, b) => a.name.localeCompare(b.name));
  const staple = new Set(data.items.filter((i) => i.staple).map((i) => i.id));

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">THE MEALS THAT FEEL LIKE HOME</div>
          <h1>Your family favorites.</h1>
          <p>{library.length} meals to come back to. A good week starts here.</p>
        </div>
        <button className="button primary" onClick={() => setModal({ type: 'meal' })}>
          <Plus size={17} />
          Add a meal
        </button>
      </div>

      <div className="library-tools">
        <div className="search-box">
          <Search size={19} />
          <input aria-label="Search meals" placeholder="Find a favorite…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="group-select" aria-label="Filter meals by group size" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="All">All group sizes</option>
          {GROUP_SIZES.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      <div className="filter-pills">
        {['All', 'Favorites', 'Shortlist', ...categories].map((f) => (
          <button className={filter === f ? 'selected' : ''} onClick={() => setFilter(f)} key={f}>
            {f === 'Favorites' && <Heart size={14} />} {f}
          </button>
        ))}
      </div>

      <div className="meal-grid">
        {meals.map((m) => {
          const last = data.plan.filter((p) => p.meal_id === m.id && p.status === 'cooked').sort((a, b) => b.day.localeCompare(a.day))[0];
          const links = data.meal_items.filter((l) => l.meal_id === m.id);
          return (
            <article className="library-card" key={m.id}>
              <button className="meal-card-body" onClick={() => setModal({ type: 'meal', meal: m })}>
                <MealArt meal={m} large />
                <div className="meal-card-copy">
                  <span className="meal-category">{m.category.split('/')[0]}</span>
                  <h3>{m.name}</h3>
                  <div className="meal-rating">
                    <Star size={13} fill="currentColor" />
                    {m.rating}
                    <span>· {m.group_size}</span>
                  </div>
                  <small className="meal-history">
                    <Clock size={13} />
                    {last
                      ? `Made ${fmt(last.day, { month: 'short', day: 'numeric' })}`
                      : m.priority
                        ? 'On your shortlist'
                        : 'Ready for a spot on the menu'}
                  </small>
                  {links.some((l) => l.needs_review) && <span className="review-tag">Check purchase needs</span>}
                </div>
              </button>
              <button
                className={`favorite-btn ${m.favorite ? 'is-fav' : ''}`}
                disabled={busy}
                aria-label={`${m.favorite ? 'Unfavorite' : 'Favorite'} ${m.name}`}
                onClick={() => on.toggleFavorite(m)}
              >
                <Heart size={18} fill={m.favorite ? 'currentColor' : 'none'} />
              </button>
              <div className="meal-card-bottom">
                <span>{links.filter((l) => !staple.has(l.item_id)).length} grocery needs</span>
                <button className="text-button" onClick={() => setModal({ type: 'pickDay', meal: m })}>
                  Add to week <Plus size={15} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {!meals.length && (
        <div className="empty-state">
          <Search size={30} />
          <h2>No meals found.</h2>
          <p>Try a different search or filter.</p>
          <button
            className="button secondary"
            onClick={() => {
              setSearch('');
              setFilter('All');
              setGroup('All');
            }}
          >
            Show all meals
          </button>
        </div>
      )}
    </>
  );
}
