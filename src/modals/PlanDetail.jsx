import React, { useState } from 'react';
import { ArrowUpRight, Check, Info, RotateCcw, Shuffle } from 'lucide-react';
import { flexibleName, title } from '../format';
import MealArt from '../components/MealArt';

export default function PlanDetail({ p, meal, data, busy, onPick, onEdit, onStatus, onServings, onRemove }) {
  const [servings, setServings] = useState(p.servings);
  const needs = data.meal_items
    .filter((l) => l.meal_id === meal?.id)
    .map((l) => ({ ...l, item: data.items.find((i) => i.id === l.item_id) }))
    .filter((l) => l.item && !l.item.staple);
  return (
    <>
      <div className="detail-meal">
        {meal ? <MealArt meal={meal} large /> : <RotateCcw size={40} />}
        <div>
          <h3>{meal?.name || flexibleName(p)}</h3>
          <p>{meal?.category || 'Keep it easy tonight.'}</p>
          <span className={`status-pill ${p.status}`}>{title(p.status)}</span>
        </div>
      </div>
      {meal && (
        <>
          <form
            className="servings-row"
            onSubmit={(e) => {
              e.preventDefault();
              onServings(Number(servings));
            }}
          >
            <label>
              People at the table{' '}
              <input type="number" min="1" max="100" required value={servings} onChange={(e) => setServings(e.target.value)} />
            </label>
            <button className="button secondary small" disabled={busy || Number(servings) === p.servings}>
              Update
            </button>
          </form>
          <h4 className="detail-label">What we usually buy</h4>
          <div className="needs-chips">
            {needs.map((l) => (
              <span key={l.item_id}>
                {title(l.item.name)}
                {l.needs_review && <Info size={12} />}
              </span>
            ))}
          </div>
          {needs.some((l) => l.needs_review) && (
            <p className="review-note">
              <Info size={15} />
              Some imported purchase needs were inferred. Check them once to make the list yours.
            </p>
          )}
          <button className="text-button" onClick={onEdit}>
            Edit meal & purchase needs <ArrowUpRight size={15} />
          </button>
        </>
      )}
      <div className="detail-actions">
        {p.status !== 'cooked' && (
          <button className="button primary full" disabled={busy} onClick={() => onStatus('cooked')}>
            <Check size={17} />
            We made it
          </button>
        )}
        {p.status === 'planned' ? (
          <button className="button secondary full" disabled={busy} onClick={() => onStatus('skipped')}>
            We didn’t make it
          </button>
        ) : (
          <button className="button secondary full" disabled={busy} onClick={() => onStatus('planned')}>
            Back on the plan
          </button>
        )}
        <button className="button secondary full" onClick={onPick}>
          <Shuffle size={17} />
          Choose something else
        </button>
        <button className="text-button danger" disabled={busy} onClick={onRemove}>
          Clear this night
        </button>
      </div>
    </>
  );
}
