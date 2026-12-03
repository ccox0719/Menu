import React, { useState } from 'react';
import { CheckCheck, Info, Utensils } from 'lucide-react';

export default function GroceryDetail({ g, busy, onQuantity, onHave, onRemove }) {
  const [qty, setQty] = useState(g.quantity_override ?? g.quantity ?? '');
  return (
    <>
      <p className="modal-intro">
        {g.manual && g.sources.length
          ? 'Needed for meals, with a manual addition.'
          : g.manual
            ? 'Added to your list by hand.'
            : 'Added automatically from your meal plan.'}
      </p>
      {g.sources.length > 0 && (
        <div className="source-box">
          <h4>On the menu</h4>
          {g.sources.map((s) => (
            <div key={s}>
              <Utensils size={16} />
              {s}
            </div>
          ))}
        </div>
      )}
      {g.needs_review && (
        <p className="review-note">
          <Info size={16} />
          This was an inferred ingredient in your imported library. You can review it in the meal editor.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onQuantity(qty === '' ? null : Number(qty));
        }}
      >
        <label>
          Amount to buy {g.unit && `(${g.unit})`}
          <input
            type="number"
            step="any"
            min="0.01"
            max="10000"
            placeholder="Decide at the store"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <small className="field-help">
          {g.unknown_quantity
            ? 'Your meals don’t specify an amount. Set what you need here.'
            : 'Use a total for this week. Clear to use the meal amounts again.'}
        </small>
        <button className="button primary full" disabled={busy}>
          Save amount
        </button>
      </form>
      <button className="button secondary full" disabled={busy} onClick={onHave}>
        <CheckCheck size={17} />
        {g.have_it ? 'We need this after all' : 'We already have this'}
      </button>
      {onRemove && (
        <button className="text-button danger" disabled={busy} onClick={onRemove}>
          Remove manual addition
        </button>
      )}
      {onRemove && g.sources.length > 0 && <small className="field-help">The meal-generated need stays on the list.</small>}
    </>
  );
}
