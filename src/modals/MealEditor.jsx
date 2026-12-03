import React, { useState } from 'react';
import { Check, Heart, Info, LoaderCircle, Plus, Star, X } from 'lucide-react';
import { normalize } from '../logic.mjs';
import { GROUP_SIZES, title } from '../format';

export default function MealEditor({ meal, data, busy, onSave }) {
  const [details, setDetails] = useState({
    name: meal?.name || '',
    category: meal?.category || 'Other',
    group_size: meal?.group_size || 'Family',
    rating: meal?.rating || 3,
    favorite: !!meal?.favorite,
    priority: !!meal?.priority,
    base_servings: meal?.base_servings || 4,
  });
  const [purchases, setPurchases] = useState(
    data.meal_items
      .filter((l) => l.meal_id === meal?.id)
      .map((l) => ({ ...l, name: data.items.find((i) => i.id === l.item_id)?.name || '' })),
  );
  const [query, setQuery] = useState(''),
    [saveError, setSaveError] = useState(null);
  const matches = data.items
    .filter((i) => i.name.toLowerCase().includes(query.toLowerCase()) && !purchases.some((p) => p.item_id === i.id))
    .slice(0, 6);
  function add(i) {
    if (purchases.some((p) => normalize(p.name) === normalize(i.name))) return;
    setPurchases((ps) => [...ps, { name: i.name, item_id: i.id, quantity: null, unit: '', needs_review: false }]);
    setQuery('');
  }
  function change(key, value) {
    setDetails((d) => ({ ...d, [key]: value }));
  }
  async function save(e) {
    e.preventDefault();
    setSaveError(null);
    try {
      await onSave(details, purchases);
    } catch (err) {
      setSaveError(err.message);
    }
  }
  return (
    <form onSubmit={save}>
      <label>
        Meal name
        <input autoFocus value={details.name} maxLength={150} required onChange={(e) => change('name', e.target.value)} />
      </label>
      <div className="form-row">
        <label>
          Category
          <input
            list="meal-categories"
            value={details.category}
            maxLength={100}
            required
            onChange={(e) => change('category', e.target.value)}
          />
          <datalist id="meal-categories">
            {[...new Set(data.meals.map((m) => m.category))].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label>
          Good for
          <select value={details.group_size} onChange={(e) => change('group_size', e.target.value)}>
            {GROUP_SIZES.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="rating-row">
        <span>How much do we love it?</span>
        <div>
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" aria-label={`Rate ${n} stars`} key={n} onClick={() => change('rating', n)}>
              <Star size={23} fill={n <= details.rating ? 'currentColor' : 'none'} />
            </button>
          ))}
        </div>
      </div>
      <div className="editor-toggles">
        <button type="button" className={details.favorite ? 'selected' : ''} onClick={() => change('favorite', !details.favorite)}>
          <Heart size={16} fill={details.favorite ? 'currentColor' : 'none'} />
          Favorite
        </button>
        <button type="button" className={details.priority ? 'selected' : ''} onClick={() => change('priority', !details.priority)}>
          <Star size={16} />
          Want it soon
        </button>
      </div>
      <div className="purchase-heading">
        <h3>What we usually buy</h3>
        <p>Just the things you shop for. Leave everyday staples at home.</p>
      </div>
      <label className="base-servings">
        These amounts feed{' '}
        <input
          type="number"
          min="1"
          max="100"
          required
          value={details.base_servings}
          onChange={(e) => change('base_servings', Number(e.target.value))}
        />{' '}
        people
      </label>
      <div className="purchase-list">
        {purchases.map((p, index) => {
          const item = data.items.find((i) => i.id === p.item_id);
          return (
            <div className="purchase-row" key={p.item_id || p.name}>
              <div className="purchase-name">
                <strong>{title(p.name)}</strong>
                {item?.staple ? (
                  <small>Staple · excluded from automatic list</small>
                ) : p.needs_review ? (
                  <button
                    type="button"
                    className="review-confirm"
                    onClick={() => setPurchases((ps) => ps.map((x, i) => (i === index ? { ...x, needs_review: false } : x)))}
                  >
                    <Info size={12} />
                    Inferred · tap to confirm
                  </button>
                ) : null}
              </div>
              <input
                aria-label={`Amount of ${p.name}`}
                type="number"
                step="any"
                min="0.01"
                max="10000"
                placeholder="Amt"
                value={p.quantity ?? ''}
                onChange={(e) =>
                  setPurchases((ps) =>
                    ps.map((x, i) => (i === index ? { ...x, quantity: e.target.value ? Number(e.target.value) : null } : x)),
                  )
                }
              />
              <input
                aria-label={`Unit for ${p.name}`}
                placeholder="Unit"
                maxLength={30}
                value={p.unit}
                onChange={(e) =>
                  setPurchases((ps) => ps.map((x, i) => (i === index ? { ...x, unit: e.target.value.trim().toLowerCase() } : x)))
                }
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${p.name} from meal`}
                onClick={() => setPurchases((ps) => ps.filter((_, i) => i !== index))}
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
      <div className="search-box">
        <Plus size={17} />
        <input
          aria-label="Add purchase need"
          placeholder="Add something we buy for this meal…"
          value={query}
          maxLength={100}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {query.trim() && (
        <div className="ingredient-matches">
          {matches.map((i) => (
            <button type="button" key={i.id} onClick={() => add(i)}>
              <span>
                {title(i.name)}
                {i.staple && <small>Staple</small>}
              </span>
              <Plus size={15} />
            </button>
          ))}
          {!data.items.some((i) => normalize(i.name) === normalize(query)) &&
            !purchases.some((p) => normalize(p.name) === normalize(query)) && (
              <button type="button" onClick={() => add({ name: query.trim() })}>
                Create “{query.trim()}”<Plus size={15} />
              </button>
            )}
        </div>
      )}
      <small className="field-help">Amounts are optional. Known amounts scale with people and combine when units match.</small>
      {saveError && (
        <p className="inline-error" role="alert">
          {saveError}
        </p>
      )}
      <button className="button primary full" disabled={busy}>
        {busy ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}Save meal
      </button>
    </form>
  );
}
