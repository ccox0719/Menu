import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Ellipsis,
  Leaf,
  Plus,
  RotateCcw,
  ShoppingBasket,
  Shuffle,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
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
          <div className="eyebrow">A LITTLE PLAN. A BETTER WEEK.</div>
          <h1>What’s on the menu?</h1>
          <p>Good meals, fewer decisions. Let’s get your week sorted.</p>
        </div>
        <button className="button primary" disabled={busy || weekPlan.length === 7 || !canWrite} onClick={on.fillWeek}>
          <Sparkles size={17} />
          Plan my open nights
        </button>
      </div>

      <div className="plan-layout">
        <section>
          <WeekNav week={week} setWeek={setWeek} />
          <div className="week-caption">
            <span>
              <span className="tiny-dot" />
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
                  className={`day-card ${p ? 'filled' : 'empty'} ${isToday ? 'today' : ''} ${p?.status === 'skipped' ? 'skipped' : ''}`}
                  key={day}
                >
                  <div className="date-block">
                    <span>{fmt(day, { weekday: 'short' })}</span>
                    <strong>{fmt(day, { day: 'numeric' })}</strong>
                    {isToday && <small>TODAY</small>}
                  </div>
                  {p ? (
                    <>
                      <button className="planned-meal" onClick={openDetail}>
                        {m ? (
                          <MealArt meal={m} />
                        ) : (
                          <div className="flexible-icon">{p.kind === 'leftovers' ? <RotateCcw /> : <Utensils />}</div>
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
                          <Shuffle size={18} />
                        </button>
                      )}
                      <button className="icon-btn more" aria-label={`Options for ${weekday}`} onClick={openDetail}>
                        <Ellipsis size={20} />
                      </button>
                    </>
                  ) : (
                    <button className="add-night" onClick={() => setModal({ type: 'pick', day })}>
                      <span className="add-circle">
                        <Plus size={19} />
                      </span>
                      Choose a meal<span className="night-hint">or keep it easy</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          <div className="plan-foot">
            <Leaf size={17} />
            <span>Your grocery list updates as you plan. Staples stay off the list.</span>
          </div>
        </section>

        <aside className="plan-aside">
          <div className="grocery-preview">
            <div className="preview-icon">
              <ShoppingBasket size={25} />
            </div>
            <span className="eyebrow">ALREADY TAKEN CARE OF</span>
            <h2>From plan to pantry.</h2>
            <p>
              {groceries.length ? (
                <>
                  Your meals have built a list of <strong>{groceries.length} grocery needs.</strong> Add your usuals and you’re ready to go.
                </>
              ) : (
                <>Choose your first meal and your grocery list will start building itself.</>
              )}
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
            <button className="button primary full" onClick={() => go('shop')}>
              Open shopping list <ArrowRight size={17} />
            </button>
            <small className="preview-meta">
              <Users size={14} />
              One list. Both of you.
            </small>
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
                <Plus size={17} />
              </button>
            ))}
          </div>
          <div className="gentle-note">
            <Leaf size={18} />
            <p>
              Leave a night for leftovers.
              <br />
              Future you will thank you.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
