import React from 'react';
import { ArrowRight, ArrowUpRight, Ellipsis, Plus, RotateCcw, ShoppingBasket, Shuffle, Sparkles, Users, Utensils } from 'lucide-react';
import { dateKey } from '../logic.mjs';
import { GROUP_SIZES, firstOpenNight, flexibleName, fmt, rowKey, title, weekDays } from '../format';
import MealArt from '../components/MealArt';
import WeekNav from '../components/WeekNav';

function planSubtitle(plan, meal) {
  if (plan.status === 'cooked') return '✓ Made it';
  if (plan.status === 'skipped') return 'Skipped · saved in history';
  if (meal) return `${meal.category.split('/')[0]} · ${plan.servings} people`;
  return 'An easy night. No groceries needed.';
}

export default function PlanView({
  data,
  week,
  setWeek,
  weekPlan,
  groceries,
  suggestions,
  group,
  setGroup,
  busy,
  canWrite,
  setModal,
  go,
  on,
}) {
  const today = dateKey(new Date());
  const openNight = firstOpenNight(week, weekPlan);

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>What’s on the menu?</h1>
          <p>Good meals, fewer decisions. Let’s get your week sorted.</p>
        </div>
        <button className="button primary" disabled={busy || weekPlan.length === 7 || !canWrite} onClick={on.fillWeek}>
          <Sparkles size={16} />
          Plan my open nights
        </button>
      </div>

      <div className="plan-layout">
        <section>
          <WeekNav week={week} setWeek={setWeek} />
          <div className="week-caption">
            <span className="week-progress">
              <span className="meter" aria-hidden="true">
                <span style={{ width: `${(weekPlan.length / 7) * 100}%` }} />
              </span>
              {weekPlan.length} of 7 nights planned
            </span>
            <label>
              <Users size={15} />
              <select aria-label="Suggestion group size" value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="All">All meals</option>
                {GROUP_SIZES.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="day-list">
            {weekDays(week).map((day) => {
              const p = weekPlan.find((p) => p.day === day);
              const m = data.meals.find((m) => m.id === p?.meal_id);
              const isToday = day === today;
              const weekday = fmt(day, { weekday: 'long' });
              const openDetail = () => setModal({ type: 'planDetail', plan: p, meal: m });
              return (
                <article
                  className={`day-card ${p ? 'filled' : 'empty'} ${isToday ? 'today' : ''} ${p && p.status !== 'planned' ? p.status : ''}`}
                  key={day}
                >
                  <div className="date-block">
                    <span>{fmt(day, { weekday: 'short' })}</span>
                    <strong>{fmt(day, { day: 'numeric' })}</strong>
                    {isToday && <small>Today</small>}
                  </div>
                  {p ? (
                    <>
                      <button className="planned-meal" onClick={openDetail}>
                        {m ? (
                          <MealArt meal={m} />
                        ) : (
                          <div className="flexible-icon">{p.kind === 'leftovers' ? <RotateCcw size={20} /> : <Utensils size={20} />}</div>
                        )}
                        <span>
                          <strong>{m?.name || flexibleName(p)}</strong>
                          <small>{planSubtitle(p, m)}</small>
                        </span>
                      </button>
                      {p.status === 'planned' && (
                        <button
                          className="icon-btn reroll"
                          aria-label={`Swap ${weekday} meal`}
                          disabled={busy}
                          onClick={() => on.swap(day, p)}
                        >
                          <Shuffle size={17} />
                        </button>
                      )}
                      <button className="icon-btn more" aria-label={`Options for ${weekday}`} onClick={openDetail}>
                        <Ellipsis size={18} />
                      </button>
                    </>
                  ) : (
                    <button className="add-night" onClick={() => setModal({ type: 'pick', day })}>
                      <span className="add-circle">
                        <Plus size={16} />
                      </span>
                      Choose a meal<span className="night-hint">or keep it easy</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <aside className="plan-aside">
          <div className="grocery-preview">
            <div className="preview-head">
              <span className="preview-icon">
                <ShoppingBasket size={18} />
              </span>
              <h2>From plan to pantry</h2>
              {groceries.length > 0 && <span className="count-badge">{groceries.length}</span>}
            </div>
            <p>
              {groceries.length
                ? 'Your list updates as you plan. Staples stay off it.'
                : 'Choose your first meal and your grocery list will start building itself.'}
            </p>
            {groceries.length > 0 && (
              <div className="preview-items">
                {groceries.slice(0, 3).map((g) => (
                  <div key={rowKey(g)}>
                    <span className="preview-check" />
                    <span>{title(g.name)}</span>
                  </div>
                ))}
                {groceries.length > 3 && <small>+ {groceries.length - 3} more on your list</small>}
              </div>
            )}
            <button className="button secondary full" onClick={() => go('shop')}>
              Open shopping list <ArrowRight size={16} />
            </button>
          </div>

          <div className="suggestions-head">
            <h3>A little inspiration</h3>
            <button className="text-button" onClick={() => setModal({ type: 'pick', day: openNight || week })}>
              See all <ArrowUpRight size={14} />
            </button>
          </div>
          <p className="aside-sub">Favorites with a little room for variety.</p>
          <div className="suggestion-list">
            {suggestions.map(({ meal, reason }) => (
              <button
                className="suggestion"
                key={meal.id}
                onClick={() => setModal(openNight ? { type: 'pick', day: openNight, initial: meal.name } : { type: 'meal', meal })}
              >
                <MealArt meal={meal} />
                <span>
                  <strong>{meal.name}</strong>
                  <small>{reason}</small>
                </span>
                <Plus size={16} />
              </button>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}
