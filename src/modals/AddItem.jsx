import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { AISLES, aisleFor } from '../logic.mjs';
import { title } from '../format';

export default function AddItem({ items, busy, onAdd }) {
  const [name, setName] = useState(''),
    [qty, setQty] = useState(''),
    [unit, setUnit] = useState(''),
    [aisle, setAisle] = useState('');
  const matches = items.filter((i) => i.name.toLowerCase().includes(name.toLowerCase())).slice(0, 6);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(name.trim(), qty ? Number(qty) : null, unit.trim().toLowerCase(), aisle || aisleFor(name));
      }}
    >
      <label>
        What do we need?
        <input
          autoFocus
          placeholder="Milk, apples, laundry detergent…"
          value={name}
          maxLength={100}
          required
          onChange={(e) => {
            setName(e.target.value);
            setAisle('');
          }}
        />
      </label>
      {name && matches.length > 0 && (
        <div className="item-matches">
          {matches.map((i) => (
            <button
              type="button"
              key={i.id}
              onClick={() => {
                setName(i.name);
                setAisle(i.aisle);
              }}
            >
              {title(i.name)}
            </button>
          ))}
        </div>
      )}
      <div className="form-row">
        <label>
          Amount <span>(optional)</span>
          <input
            type="number"
            step="any"
            min="0.01"
            max="10000"
            value={qty}
            placeholder="e.g. 2"
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <label>
          Unit <span>(optional)</span>
          <input value={unit} maxLength={30} placeholder="e.g. lb, cartons" onChange={(e) => setUnit(e.target.value)} />
        </label>
      </div>
      <label>
        Aisle
        <select value={aisle || aisleFor(name)} onChange={(e) => setAisle(e.target.value)}>
          {AISLES.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <p className="field-help">Same item and unit? We’ll keep it together in one row. Adding it again updates your manual amount.</p>
      <button className="button primary full" disabled={busy || !name.trim()}>
        <Plus size={17} />
        Add to list
      </button>
    </form>
  );
}
