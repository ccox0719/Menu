import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Info,
  LoaderCircle,
  Plus,
  Settings,
  ShoppingBasket,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { db, table, checked } from './db';
import { addDays, aisleFor, deriveGroceries, normalize, suggest, weekStart } from './logic.mjs';
import { applyPending } from './sync.mjs';
import { demoItems, demoLinks, demoMeals } from './demo';
import { blank, clearLocalData, useHousehold } from './useHousehold';
import { fmt, flexibleName, title, weekDays } from './format';
import Modal from './components/Modal';
import Welcome from './components/Welcome';
import PlanView from './views/PlanView';
import ShopView from './views/ShopView';
import MealsView from './views/MealsView';
import MealPicker from './modals/MealPicker';
import PlanDetail from './modals/PlanDetail';
import GroceryDetail from './modals/GroceryDetail';
import AddItem from './modals/AddItem';
import MealEditor from './modals/MealEditor';
import SettingsPanel from './modals/SettingsPanel';

const VIEWS = [
  ['plan', CalendarDays, 'Weekly plan', 'Plan'],
  ['shop', ShoppingBasket, 'Shopping list', 'Shop'],
  ['meals', BookOpen, 'Meal library', 'Meals'],
];

// Which server snapshots a write can change, so only those are refetched.
const PLAN = ['plan', 'groceries'];
const ITEMS = ['items', 'groceries'];
const MEAL = ['meals', 'items', 'meal_items', 'groceries'];

function modalTitle(modal) {
  switch (modal.type) {
    case 'pick':
      return `Dinner for ${fmt(modal.day, { weekday: 'long' })}`;
    case 'pickDay':
      return 'Make room for a favorite';
    case 'meal':
      return modal.meal ? 'Make it yours' : 'A new family favorite';
    case 'grocery':
      return title(modal.g.name);
    case 'addItem':
      return 'Anything else we need?';
    case 'planDetail':
      return fmt(modal.plan.day, { weekday: 'long', month: 'short', day: 'numeric' });
    default:
      return 'At your table';
  }
}

function demoPlan(week) {
  const row = (i, day, meal_id, kind = 'meal') => ({ id: `p${i}`, day: addDays(week, day), meal_id, kind, servings: 4, status: 'planned' });
  return [row(1, 0, 'demo-0'), row(2, 1, 'demo-2'), row(3, 2, 'demo-3'), row(4, 3, null, 'leftovers')];
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [demo, setDemo] = useState(false);
  const [view, setView] = useState('plan');
  const [week, setWeek] = useState(weekStart());
  const [modal, setModal] = useState(null);
  const [group, setGroup] = useState('All');
  const [theme, setTheme] = useState(localStorage.getItem('ft-theme') || 'system');
  const [online, setOnline] = useState(navigator.onLine);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);
  const [shopping, setShopping] = useState(false);
  const toastTimer = useRef();

  const signed = !!session && !demo;
  const active = signed || demo;
  const { household, setHousehold, data, setData, loading, sync, queue, reload, setShoppingState } = useHousehold({
    session,
    demo,
    week,
    setError,
  });

  function notify(message) {
    setToast({ message, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const mode = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = mode;
      // Keep the browser/status bar chrome in step with the page background.
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#141a16' : '#f8f7f3');
    };
    apply();
    localStorage.setItem('ft-theme', theme);
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    db.auth.getSession().then(({ data, error }) => {
      if (error) setError(error.message);
      setSession(data.session);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setAuthReady(true);
    });
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // ---- Derived state ----
  const groceries = demo
    ? deriveGroceries(data.plan, data.meals, data.meal_items, data.items, data.manual, data.shopping_state, week)
    : applyPending(
        data.groceries.filter((g) => g.week === week),
        queue,
      );
  const weekPlan = data.plan.filter((p) => p.day >= week && p.day <= addDays(week, 6));
  const lists = {
    toBuy: groceries.filter((g) => !g.checked && !g.have_it),
    completed: groceries.filter((g) => g.checked && !g.have_it),
    have: groceries.filter((g) => g.have_it),
  };
  const chosen = weekPlan.map((p) => p.meal_id);
  const suggestions = suggest(data.meals, data.plan, chosen, group).slice(0, 3);
  const canWrite = demo || online;

  // ---- Writes ----
  // Plan/meal/item edits need the server; they lock the UI briefly and refetch
  // only the snapshots they affect. Shopping check-offs bypass this entirely.
  async function act(fn, message, tables) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (!demo && !navigator.onLine) throw new Error('Reconnect to save changes to your shared list.');
      await fn();
      if (!demo) await reload(tables);
      if (message) notify(message);
    } catch (e) {
      setError(e.message || 'Could not save. Please try again.');
      throw e;
    } finally {
      setBusy(false);
    }
  }
  const run = (fn, message, tables) => act(fn, message, tables).catch(() => {});

  function go(v) {
    setView(v);
    setShopping(false);
  }

  async function setPlan(day, meal, kind = 'meal', existing) {
    const row = {
      household_id: household.id,
      day,
      meal_id: kind === 'meal' ? meal.id : null,
      kind,
      status: 'planned',
      servings: existing?.servings || meal?.base_servings || 4,
    };
    if (demo)
      setData((d) => ({ ...d, plan: [...d.plan.filter((p) => p.day !== day), { ...row, id: existing?.id || crypto.randomUUID() }] }));
    else await checked(db.rpc('family_table_choose_meal', { h: household.id, d: day, mid: row.meal_id, k: kind, people: row.servings }));
  }

  async function updatePlan(p, patch) {
    if (demo) setData((d) => ({ ...d, plan: d.plan.map((x) => (x.id === p.id ? { ...x, ...patch } : x)) }));
    else await checked(table('plan').update(patch).eq('id', p.id));
  }

  async function removePlan(p) {
    if (demo) setData((d) => ({ ...d, plan: d.plan.filter((x) => x.id !== p.id) }));
    else await checked(table('plan').delete().eq('id', p.id));
  }

  async function fillWeek() {
    const empty = weekDays(week).filter((day) => !weekPlan.some((p) => p.day === day));
    const picks = suggest(data.meals, data.plan, chosen, group);
    if (!picks.length) {
      notify('Add more meals to get suggestions.');
      return;
    }
    const rows = empty.slice(0, picks.length).map((day, i) => ({
      household_id: household.id,
      day,
      kind: 'meal',
      meal_id: picks[i].meal.id,
      servings: picks[i].meal.base_servings,
      status: 'planned',
    }));
    if (demo) setData((d) => ({ ...d, plan: [...d.plan, ...rows.map((r) => ({ ...r, id: crypto.randomUUID() }))] }));
    else await checked(table('plan').upsert(rows, { onConflict: 'household_id,day', ignoreDuplicates: true }));
  }

  function setState(g, field, value) {
    if (!demo) return setShoppingState(g, field, value);
    setData((d) => {
      const old = d.shopping_state.find((s) => s.item_id === g.item_id && s.unit === g.unit && s.week === week);
      return {
        ...d,
        shopping_state: [...d.shopping_state.filter((s) => s !== old), { ...old, item_id: g.item_id, unit: g.unit, week, [field]: value }],
      };
    });
  }

  async function addManual(item, quantity = null, unit = '') {
    const row = { household_id: household.id, week, item_id: item.id, unit, quantity };
    const g = { item_id: item.id, unit, week };
    if (demo) {
      setData((d) => ({ ...d, manual: [...d.manual.filter((x) => !(x.week === week && x.item_id === item.id && x.unit === unit)), row] }));
      setState(g, 'checked', false);
      setState(g, 'have_it', false);
      return;
    }
    await checked(table('manual').upsert(row, { onConflict: 'household_id,week,item_id,unit' }));
    await Promise.all(
      ['checked', 'have_it'].map((field) =>
        checked(db.rpc('family_table_set_state', { h: household.id, w: week, i: item.id, u: unit, field, value: false })),
      ),
    );
  }

  async function removeManual(g) {
    const same = (x) => x.week === week && x.item_id === g.item_id && x.unit === g.unit;
    if (demo) setData((d) => ({ ...d, manual: d.manual.filter((x) => !same(x)) }));
    else
      await checked(table('manual').delete().eq('household_id', household.id).eq('week', week).eq('item_id', g.item_id).eq('unit', g.unit));
  }

  async function getItem(name, aisle = aisleFor(name)) {
    const existing = data.items.find((i) => normalize(i.name) === normalize(name));
    if (existing) return existing;
    if (demo) {
      const i = { id: crypto.randomUUID(), name, aisle, staple: false, quick_add: false };
      setData((d) => ({ ...d, items: [...d.items, i] }));
      return i;
    }
    const row = await checked(
      table('items')
        .upsert({ household_id: household.id, name, aisle }, { onConflict: 'household_id,normalized_name', ignoreDuplicates: true })
        .select(),
    );
    if (row.length) return row[0];
    return (await checked(table('items').select('*').eq('household_id', household.id).eq('normalized_name', normalize(name))))[0];
  }

  async function updateMeal(m, patch) {
    if (demo) setData((d) => ({ ...d, meals: d.meals.map((x) => (x.id === m.id ? { ...x, ...patch } : x)) }));
    else await checked(table('meals').update(patch).eq('id', m.id));
  }

  async function updateItem(i, patch) {
    if (demo) setData((d) => ({ ...d, items: d.items.map((x) => (x.id === i.id ? { ...x, ...patch } : x)) }));
    else await checked(table('items').update(patch).eq('id', i.id));
  }

  async function saveMeal(details, purchases) {
    const links = [];
    for (const p of purchases) {
      const i = p.item_id ? data.items.find((i) => i.id === p.item_id) : await getItem(p.name, p.aisle);
      links.push({
        item_id: i.id,
        quantity: p.quantity || null,
        unit: p.unit || '',
        needs_review: p.needs_review || false,
        notes: p.notes || '',
      });
    }
    if (demo) {
      const id = modal.meal?.id || crypto.randomUUID();
      setData((d) => ({
        ...d,
        meals: [...d.meals.filter((m) => m.id !== id), { ...modal.meal, ...details, id }],
        meal_items: [...d.meal_items.filter((l) => l.meal_id !== id), ...links.map((l) => ({ ...l, meal_id: id }))],
      }));
    } else {
      await checked(db.rpc('family_table_save_meal', { h: household.id, mid: modal.meal?.id || null, details, purchases: links }));
    }
  }

  function startDemo() {
    setDemo(true);
    setHousehold({ id: 'demo', name: 'Our family' });
    setData({
      ...blank,
      meals: demoMeals,
      items: demoItems.map((i) => ({ ...i, aisle: aisleFor(i.name) })),
      meal_items: demoLinks,
      plan: demoPlan(week),
    });
    setError(null);
  }

  function leaveDemo() {
    setDemo(false);
    setHousehold(null);
    setData(blank);
    setModal(null);
  }

  async function signOut() {
    if (!demo) {
      if (
        queue.length &&
        !confirm(`${queue.length} shopping ${queue.length === 1 ? 'change hasn’t' : 'changes haven’t'} synced yet. Sign out anyway?`)
      )
        return;
      await db.auth.signOut();
      clearLocalData();
      setSession(null);
    }
    leaveDemo();
  }

  const close = () => setModal(null);
  const on = {
    fillWeek: () => run(fillWeek, 'Your open nights are planned. Swap anything you like.', PLAN),
    swap: (day, p) =>
      run(
        async () => {
          const pick = suggest(data.meals, data.plan, chosen, group)[0];
          if (pick) await setPlan(day, pick.meal, 'meal', p);
          else notify('No other meals match. Try All meals.');
        },
        null,
        PLAN,
      ),
    choose: (day, meal, kind, message) =>
      run(
        async () => {
          await setPlan(
            day,
            meal,
            kind,
            weekPlan.find((p) => p.day === day),
          );
          close();
        },
        message,
        PLAN,
      ),
    setState,
    quickAdd: (i) => run(() => addManual(i), `${title(i.name)} added`, ITEMS),
    toggleFavorite: (m) => run(() => updateMeal(m, { favorite: !m.favorite }), null, ['meals']),
  };

  const statusMessages = {
    cooked: 'Remembered. Enjoy your dinner!',
    skipped: 'Skipped. Grocery needs updated.',
    planned: 'Back on the plan.',
  };
  const syncLabel = demo
    ? 'Demo'
    : queue.length
      ? `${queue.length} waiting to sync`
      : !online
        ? 'Offline'
        : sync === 'Live'
          ? 'Shared & live'
          : sync;
  const viewProps = { data, week, setWeek, busy, setModal, go, on };

  return (
    <>
      <div className={`app ${shopping ? 'store-mode' : ''}`}>
        <aside className="sidebar">
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              go('plan');
            }}
          >
            <span className="brand-mark">
              <Utensils size={22} />
            </span>
            <span>family table</span>
          </a>
          {active && (
            <nav aria-label="Main">
              {VIEWS.map(([v, Icon, label]) => (
                <button className={view === v ? 'active' : ''} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)} key={v}>
                  <Icon size={18} />
                  <span className="nav-label">{label}</span>
                  {v === 'shop' && active && lists.toBuy.length > 0 && <span className="nav-count">{lists.toBuy.length}</span>}
                </button>
              ))}
            </nav>
          )}
          <div className="sidebar-bottom">
            {active && (
              <span className={`sync ${!online || queue.length ? 'offline' : ''}`} role="status" title={syncLabel}>
                <span className="status-dot" />
                <span className="sync-label">{syncLabel}</span>
              </span>
            )}
            <button className="household-button" onClick={() => setModal({ type: 'settings' })}>
              <span className="avatar">
                <Users size={18} />
              </span>
              <span className="household-text">
                {household?.name || 'Your family'}
                <small>{demo ? 'Trying the demo' : signed ? 'Shared household' : 'Welcome to the table'}</small>
              </span>
              <Settings size={16} />
            </button>
          </div>
        </aside>

        <div className="main-wrap">
          <header className="topbar">
            <span className="mobile-brand">
              <Utensils size={18} /> family table
            </span>
            <div className="top-actions">
              {active && (
                <span className={`sync ${!online || queue.length ? 'offline' : ''}`}>
                  <span className="status-dot" />
                  {syncLabel}
                </span>
              )}
              <button className="icon-btn" aria-label="Appearance and household settings" onClick={() => setModal({ type: 'settings' })}>
                <Settings size={20} />
              </button>
            </div>
          </header>

          <main>
            {error && (
              <div className="error-banner" role="alert">
                <Info size={18} />
                <span>{error}</span>
                <button aria-label="Dismiss error" onClick={() => setError(null)}>
                  <X size={18} />
                </button>
              </div>
            )}
            {!authReady ? (
              <div className="loading" role="status">
                <LoaderCircle className="spin" size={20} />
                Setting the table…
              </div>
            ) : !active ? (
              <Welcome onDemo={startDemo} setError={setError} />
            ) : (
              <>
                {demo && (
                  <div className="demo-banner">
                    <span>
                      <strong>Demo</strong> You’re exploring a sample week. Sign in to use your 90 meals and share changes.
                    </span>
                    <button onClick={leaveDemo}>
                      Sign in <ArrowRight size={14} />
                    </button>
                  </div>
                )}
                {loading && data.meals.length === 0 ? (
                  <div className="skeleton-page" role="status" aria-label="Bringing your meals to the table…">
                    <span className="skeleton skeleton-title" />
                    <span className="skeleton skeleton-line" />
                    <div className="skeleton-list">
                      {Array.from({ length: 5 }, (_, i) => (
                        <span className="skeleton skeleton-row" key={i} />
                      ))}
                    </div>
                  </div>
                ) : view === 'plan' ? (
                  <PlanView
                    {...viewProps}
                    weekPlan={weekPlan}
                    groceries={groceries}
                    suggestions={suggestions}
                    group={group}
                    setGroup={setGroup}
                    canWrite={canWrite}
                  />
                ) : view === 'shop' ? (
                  <ShopView
                    {...viewProps}
                    groceries={groceries}
                    lists={lists}
                    planned={weekPlan.length}
                    shopping={shopping}
                    setShopping={setShopping}
                  />
                ) : (
                  <MealsView {...viewProps} group={group} setGroup={setGroup} />
                )}
              </>
            )}
          </main>
        </div>

        {active && (
          <nav className="bottom-nav" aria-label="Main">
            {VIEWS.map(([v, Icon, , label]) => (
              <button className={view === v ? 'active' : ''} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)} key={v}>
                <Icon size={22} />
                <span>{label}</span>
                {v === 'shop' && active && lists.toBuy.length > 0 && <i>{lists.toBuy.length}</i>}
              </button>
            ))}
          </nav>
        )}
      </div>

      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <Check size={16} />
          {toast.message}
        </div>
      )}

      {modal && (
        <Modal error={error} title={modalTitle(modal)} onClose={close}>
          {modal.type === 'pick' && (
            <MealPicker
              data={data}
              day={modal.day}
              weekPlan={weekPlan}
              initial={modal.initial}
              busy={busy}
              onSelect={(m, kind) => on.choose(modal.day, m, kind, 'Dinner’s on the menu.')}
              onNew={() => setModal({ type: 'meal' })}
            />
          )}

          {modal.type === 'pickDay' && (
            <div className="pick-days">
              <p className="modal-intro">
                Choose a night for <strong>{modal.meal.name}</strong>.
              </p>
              {weekDays(week).map((day) => {
                const p = weekPlan.find((p) => p.day === day);
                return (
                  <button key={day} disabled={busy} onClick={() => on.choose(day, modal.meal, 'meal', 'Added to your week.')}>
                    <span>
                      {fmt(day, { weekday: 'long' })}
                      <small>{p ? `Replace ${data.meals.find((m) => m.id === p.meal_id)?.name || flexibleName(p)}` : 'Open night'}</small>
                    </span>
                    {p ? <ChevronRight size={18} /> : <Plus size={18} />}
                  </button>
                );
              })}
            </div>
          )}

          {modal.type === 'planDetail' && (
            <PlanDetail
              p={modal.plan}
              meal={modal.meal}
              data={data}
              busy={busy}
              onPick={() => setModal({ type: 'pick', day: modal.plan.day })}
              onEdit={() => setModal({ type: 'meal', meal: modal.meal })}
              onStatus={(status) =>
                run(
                  async () => {
                    await updatePlan(modal.plan, { status });
                    close();
                  },
                  statusMessages[status],
                  PLAN,
                )
              }
              onServings={(servings) =>
                run(
                  async () => {
                    await updatePlan(modal.plan, { servings });
                    close();
                  },
                  'People count updated.',
                  PLAN,
                )
              }
              onRemove={() =>
                run(
                  async () => {
                    await removePlan(modal.plan);
                    close();
                  },
                  'Meal removed. Manual groceries kept.',
                  PLAN,
                )
              }
            />
          )}

          {modal.type === 'grocery' &&
            (() => {
              const g = groceries.find((g) => g.item_id === modal.g.item_id && g.unit === modal.g.unit) || modal.g;
              return (
                <GroceryDetail
                  g={g}
                  busy={busy}
                  onQuantity={(value) => {
                    setState(g, 'quantity_override', value);
                    close();
                    notify('Amount updated.');
                  }}
                  onHave={() => {
                    setState(g, 'have_it', !g.have_it);
                    close();
                  }}
                  onRemove={
                    g.manual
                      ? () =>
                          run(
                            async () => {
                              await removeManual(g);
                              close();
                            },
                            'Your manual addition was removed.',
                            ['groceries'],
                          )
                      : null
                  }
                />
              );
            })()}

          {modal.type === 'addItem' && (
            <AddItem
              items={data.items}
              busy={busy}
              onAdd={(name, qty, unit, aisle) =>
                run(
                  async () => {
                    const i = await getItem(name, aisle);
                    await addManual(i, qty, unit);
                    close();
                  },
                  'Added to your shared list.',
                  ITEMS,
                )
              }
            />
          )}

          {modal.type === 'meal' && (
            <MealEditor
              meal={modal.meal}
              data={data}
              busy={busy}
              onSave={(details, purchases) =>
                act(
                  async () => {
                    await saveMeal(details, purchases);
                    close();
                  },
                  'Meal saved. Grocery needs updated.',
                  MEAL,
                )
              }
            />
          )}

          {modal.type === 'settings' && (
            <SettingsPanel
              demo={demo}
              session={session}
              theme={theme}
              setTheme={setTheme}
              items={data.items}
              busy={busy}
              initial={modal.section}
              onToggle={(i, field) => run(() => updateItem(i, { [field]: !i[field] }), null, ITEMS)}
              onAisle={(i, aisle) => run(() => updateItem(i, { aisle }), null, ITEMS)}
              onSignOut={signOut}
            />
          )}
        </Modal>
      )}
    </>
  );
}
