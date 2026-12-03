import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  Ellipsis,
  Plus,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AISLES, addDays, quantityLabel } from '../logic.mjs';
import { fmt, rowKey, title } from '../format';
import WeekNav from '../components/WeekNav';

function GroceryRow({ g, onCheck, onDetails }) {
  const label = quantityLabel(g);
  const source = g.sources.length ? (g.sources.length > 1 ? `${g.sources.length} meals` : g.sources[0]) : g.manual ? 'Added by you' : '';
  return (
    <div className={`grocery-row ${g.checked ? 'is-checked' : ''}`}>
      {/* Never disabled: check-offs save instantly and sync in the background. */}
      <button className="check-item" aria-label={`${g.checked ? 'Uncheck' : 'Check off'} ${g.name}`} onClick={onCheck}>
        <span className="checkbox">
          <Check size={16} strokeWidth={3} />
        </span>
        <span className="grocery-name">
          <strong>{title(g.name)}</strong>
          {label && <small>{label}</small>}
        </span>
      </button>
      <button className="grocery-details" aria-label={`Details for ${g.name}`} onClick={onDetails}>
        {!g.checked && <span>{source}</span>}
        <Ellipsis size={18} />
      </button>
    </div>
  );
}

export default function ShopView({ data, week, setWeek, groceries, lists, planned, shopping, setShopping, busy, setModal, go, on }) {
  const [search, setSearch] = useState('');
  const [showChecked, setShowChecked] = useState(false);
  const { toBuy, completed, have } = lists;
  const details = (g) => () => setModal({ type: 'grocery', g });
  const matches = (g) => g.name.toLowerCase().includes(search.toLowerCase());

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{shopping ? 'Shopping list.' : 'Ready when you are.'}</h1>
          <p>
            {toBuy.length} {toBuy.length === 1 ? 'item' : 'items'} to pick up · {completed.length} in the basket
          </p>
        </div>
        <button className={`button ${shopping ? 'secondary' : 'primary'}`} onClick={() => setShopping(!shopping)}>
          {shopping ? <Check size={16} /> : <ShoppingBasket size={16} />}
          {shopping ? 'Done shopping' : 'Start shopping'}
        </button>
      </div>
      <WeekNav week={week} setWeek={setWeek} compact />

      {!shopping && (
        <section className="quick-section">
          <div className="section-title">
            <div>
              <h3>The usuals</h3>
              <p>A tap for the things that aren’t on the menu.</p>
            </div>
            <button className="text-button" onClick={() => setModal({ type: 'settings', section: 'items' })}>
              Customize <SlidersHorizontal size={15} />
            </button>
          </div>
          <div className="quick-add">
            {data.items
              .filter((i) => i.quick_add)
              .map((i) => {
                const listed = groceries.some((g) => g.item_id === i.id && !g.have_it && !g.checked);
                return (
                  <button key={i.id} disabled={busy || listed} onClick={() => on.quickAdd(i)}>
                    {listed ? <Check size={15} /> : <Plus size={15} />} {title(i.name)}
                  </button>
                );
              })}
            <button className="quick-custom" onClick={() => setModal({ type: 'addItem' })}>
              <Plus size={15} />
              Something else
            </button>
          </div>
        </section>
      )}

      <div className="shop-layout">
        <section className="shopping-list">
          <div className="list-toolbar">
            <h3>
              Your grocery list <span className="count-badge">{toBuy.length}</span>
            </h3>
            <button className="button secondary small" onClick={() => setModal({ type: 'addItem' })}>
              <Plus size={16} />
              Add item
            </button>
          </div>
          <div className="search-box">
            <Search size={18} />
            <input
              aria-label="Find grocery item"
              placeholder="Find something on your list…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className="icon-btn" aria-label="Clear grocery search" onClick={() => setSearch('')}>
                <X size={17} />
              </button>
            )}
          </div>

          {search && !toBuy.some(matches) ? (
            <div className="empty-state compact">
              <h2>Nothing matches “{search}”.</h2>
              <p>It may already be in the basket, or not on this week’s list yet.</p>
              <button className="button secondary small" onClick={() => setModal({ type: 'addItem' })}>
                <Plus size={16} />
                Add an item
              </button>
            </div>
          ) : toBuy.length === 0 ? (
            <div className="empty-state">
              <div className="empty-symbol">
                <CheckCheck size={26} />
              </div>
              <h2>{completed.length ? 'Everything’s in the basket.' : 'A fresh list, ready to grow.'}</h2>
              <p>
                {completed.length ? 'Nicely done. Your shared list is all caught up.' : 'Plan a meal or add your usuals to get started.'}
              </p>
              {!completed.length && (
                <button className="button secondary" onClick={() => go('plan')}>
                  Plan a meal <ArrowRight size={16} />
                </button>
              )}
            </div>
          ) : (
            AISLES.map((aisle) => {
              const rows = toBuy.filter((g) => g.aisle === aisle && matches(g)).sort((a, b) => a.name.localeCompare(b.name));
              if (!rows.length) return null;
              return (
                <div className="aisle-group" key={aisle}>
                  <div className="aisle-heading">
                    <h4>{aisle}</h4>
                    <span>{rows.length}</span>
                  </div>
                  {rows.map((g) => (
                    <GroceryRow key={rowKey(g)} g={g} onCheck={() => on.setState(g, 'checked', true)} onDetails={details(g)} />
                  ))}
                </div>
              );
            })
          )}

          {(completed.length > 0 || have.length > 0) && (
            <div className="checked-section">
              <button className="checked-heading" onClick={() => setShowChecked(!showChecked)}>
                <CheckCheck size={18} />
                {completed.length} in the basket · {have.length} already at home
                <ChevronRight className={showChecked ? 'rotated' : ''} size={17} />
              </button>
              {showChecked && (
                <>
                  {completed.map((g) => (
                    <GroceryRow key={rowKey(g)} g={g} onCheck={() => on.setState(g, 'checked', false)} onDetails={details(g)} />
                  ))}
                  {have.map((g) => (
                    <div className="have-row" key={rowKey(g)}>
                      <span>
                        {title(g.name)} <small>Already have it</small>
                      </span>
                      <button className="text-button" onClick={() => on.setState(g, 'have_it', false)}>
                        Need it
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </section>

        {!shopping && (
          <aside className="shop-aside">
            <div className="note-card">
              <h3>Just what you need</h3>
              <p>Meal ingredients are combined into one list. Salt, oil, and other staples are assumed to be at home.</p>
              <p>Tap an item’s details to see which meals need it, adjust the amount, or say “already have it.”</p>
              <p>Things you add yourself stay here, even when dinner plans change.</p>
            </div>
            <button className="back-to-plan" onClick={() => go('plan')}>
              <CalendarDays size={18} />
              <span>
                {planned} nights planned
                <small>
                  {fmt(week, { month: 'short', day: 'numeric' })} – {fmt(addDays(week, 6), { month: 'short', day: 'numeric' })}
                </small>
              </span>
              <ArrowRight size={17} />
            </button>
          </aside>
        )}
      </div>
    </>
  );
}
