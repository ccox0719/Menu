import { useEffect, useRef, useState } from 'react';
import { db, table, checked } from './db';
import { enqueue, historyStart, isNetworkError, opKey, sameRow } from './sync.mjs';

export const blank = { meals: [], items: [], meal_items: [], plan: [], manual: [], shopping_state: [], groceries: [] };

// Signed-in mode only needs these: the groceries view already folds in manual
// additions and shopping state, so those tables are never fetched directly.
const ALL = ['meals', 'items', 'meal_items', 'plan', 'groceries'];

// What to refetch when a realtime change arrives for each table.
const REFETCH = {
  meals: ['meals', 'groceries'],
  items: ['items', 'groceries'],
  meal_items: ['meal_items', 'groceries'],
  plan: ['plan', 'groceries'],
  manual: ['groceries'],
  shopping_state: ['groceries'],
};

export const OFFLINE = 'You’re offline. Showing your last saved list. Check-offs are kept on this phone and sync when you reconnect.';

const queueKey = (uid) => `ft-queue-${uid}`;
const cacheKey = (uid) => `ft-cache-${uid}`;
const householdKey = (uid) => `ft-household-${uid}`;

function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function clearLocalData() {
  Object.keys(localStorage)
    .filter((k) => /^ft-(cache|queue|household)-/.test(k))
    .forEach((k) => localStorage.removeItem(k));
}

export function useHousehold({ session, demo, week, setError }) {
  const uid = session?.user.id;
  const signed = !!session && !demo;
  const [household, setHousehold] = useState(null);
  const [data, setData] = useState(blank);
  const [loading, setLoading] = useState(false);
  const [sync, setSync] = useState('Connecting');
  const [queue, setQueue] = useState([]);

  // Per-table request counters: a response is applied only if it is the
  // newest request for that table, so slow responses never overwrite newer data.
  const seq = useRef({});
  const weekRef = useRef(week);
  const queueRef = useRef(queue);
  const queueOwner = useRef(null);
  const syncRef = useRef(sync);
  const inflight = useRef(new Map());
  const dirty = useRef(new Set());
  const debounce = useRef();
  const retry = useRef();
  const planFrom = useRef(null);
  const lastFull = useRef(0);
  weekRef.current = week;
  queueRef.current = queue;
  syncRef.current = sync;

  const clearOffline = () => setError((e) => (e === OFFLINE ? null : e));

  async function fetchTable(name, householdId) {
    const n = (seq.current[name] = (seq.current[name] || 0) + 1);
    const w = weekRef.current;
    let query = table(name).select('*').eq('household_id', householdId);
    if (name === 'plan') query = query.gte('day', historyStart(w));
    if (name === 'groceries') query = query.eq('week', w);
    const rows = await checked(query);
    if (seq.current[name] !== n) return;
    if (name === 'plan') planFrom.current = historyStart(w);
    setData((d) => ({ ...d, [name]: rows }));
  }

  async function reload(names = ALL) {
    if (!household || !signed) return;
    if (names === ALL) lastFull.current = Date.now();
    try {
      await Promise.all(names.map((name) => fetchTable(name, household.id)));
      clearOffline();
    } catch (e) {
      setError(isNetworkError(e) ? OFFLINE : e.message);
    } finally {
      setLoading(false);
    }
  }

  function refetchSoon(names) {
    names.forEach((n) => dirty.current.add(n));
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      const next = [...dirty.current];
      dirty.current.clear();
      reload(next);
    }, 150);
  }

  // Household: use the cached copy immediately so the app opens offline.
  useEffect(() => {
    if (!signed) return;
    let cancelled = false;
    const cached = readJSON(householdKey(uid), null);
    if (cached) setHousehold(cached);
    queueOwner.current = uid;
    setQueue(readJSON(queueKey(uid), []));
    setLoading(true);
    checked(table('households').select('*'))
      .then((rows) => {
        if (cancelled) return;
        if (!rows.length) throw new Error('This sign-in has no Family Table access. Use one of your existing household accounts.');
        setHousehold(rows[0]);
        localStorage.setItem(householdKey(uid), JSON.stringify(rows[0]));
      })
      .catch((e) => {
        if (cancelled) return;
        setError(cached && isNetworkError(e) ? OFFLINE : e.message);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, demo]);

  // Snapshot, realtime subscription, and recovery triggers.
  useEffect(() => {
    if (!signed || !household) return;
    setLoading(true);
    // Older builds cached one copy per week; one copy is enough.
    Object.keys(localStorage)
      .filter((k) => k.startsWith(`${cacheKey(uid)}-`))
      .forEach((k) => localStorage.removeItem(k));
    const cached = readJSON(cacheKey(uid), null);
    if (cached) setData({ ...blank, ...cached });
    reload();

    let subscribedBefore = false;
    const channel = db.channel(`family-table-${household.id}`);
    for (const name of Object.keys(REFETCH))
      channel.on('postgres_changes', { event: '*', schema: 'public', table: `family_table_${name}` }, () => refetchSoon(REFETCH[name]));
    channel.subscribe((status) => {
      setSync(status === 'SUBSCRIBED' ? 'Live' : status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' ? 'Reconnecting' : 'Connecting');
      // A re-subscribe may have missed events while disconnected.
      if (status === 'SUBSCRIBED' && subscribedBefore) reload();
      if (status === 'SUBSCRIBED') subscribedBefore = true;
    });

    const resume = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      flush();
      if (Date.now() - lastFull.current > 15000) reload();
    };
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    // Safety net only while realtime is down.
    const fallback = setInterval(() => {
      if (syncRef.current !== 'Live') resume();
    }, 30000);
    return () => {
      for (const name of ALL) seq.current[name] = (seq.current[name] || 0) + 1;
      clearTimeout(debounce.current);
      clearTimeout(retry.current);
      clearInterval(fallback);
      db.removeChannel(channel);
      window.removeEventListener('focus', resume);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [signed, household?.id]);

  // Changing weeks: the grocery view is per week; plan history only needs
  // refetching when navigating further back than what is loaded.
  const shownWeek = useRef(week);
  useEffect(() => {
    if (shownWeek.current === week) return;
    shownWeek.current = week;
    if (!signed || !household) return;
    const names = ['groceries'];
    if (!planFrom.current || historyStart(week) < planFrom.current) names.push('plan');
    reload(names);
  }, [week]);

  // Offline cache of the last snapshot.
  useEffect(() => {
    if (!signed || !household || data === blank) return;
    const t = setTimeout(() => localStorage.setItem(cacheKey(uid), JSON.stringify(data)), 300);
    return () => clearTimeout(t);
  }, [data]);

  // Persist the queue and try to send it whenever it changes.
  useEffect(() => {
    if (!uid || queueOwner.current !== uid) return;
    localStorage.setItem(queueKey(uid), JSON.stringify(queue));
    if (queue.length) flush();
  }, [queue]);

  // Sends queued shopping-state changes. Different rows go in parallel; the
  // same row/field waits for its previous write so the last tap always wins.
  // Removes a finished op right away, so a flush that runs before the next
  // render cannot send it a second time.
  function dequeue(id) {
    queueRef.current = queueRef.current.filter((x) => x.id !== id);
    setQueue((q) => q.filter((x) => x.id !== id));
  }

  function flush() {
    clearTimeout(retry.current);
    if (!navigator.onLine) return;
    for (const op of queueRef.current) {
      const key = opKey(op);
      if (inflight.current.has(key)) continue;
      inflight.current.set(key, op.id);
      checked(
        db.rpc('family_table_set_state', { h: op.household_id, w: op.week, i: op.item_id, u: op.unit, field: op.field, value: op.value }),
      )
        .then(() => {
          dequeue(op.id);
          inflight.current.delete(key);
          // A newer tap on the same row may be waiting behind this one.
          setTimeout(flush, 0);
          // Discard any grocery fetch that started before this write landed.
          seq.current.groceries = (seq.current.groceries || 0) + 1;
          setData((d) => ({ ...d, groceries: d.groceries.map((g) => (sameRow(g, op) ? { ...g, [op.field]: op.value } : g)) }));
          if (syncRef.current !== 'Live') refetchSoon(['groceries']);
          clearOffline();
        })
        .catch((e) => {
          inflight.current.delete(key);
          if (isNetworkError(e)) {
            setError(OFFLINE);
            clearTimeout(retry.current);
            retry.current = setTimeout(flush, 5000);
          } else {
            dequeue(op.id);
            setError(e.message || 'Could not save that change.');
          }
        });
    }
  }

  function setShoppingState(row, field, value) {
    if (!household) return;
    const op = {
      id: crypto.randomUUID(),
      household_id: household.id,
      week: row.week || weekRef.current,
      item_id: row.item_id,
      unit: row.unit,
      field,
      value,
    };
    setQueue((q) => enqueue(q, op));
  }

  return { household, setHousehold, data, setData, loading, sync, queue, reload, setShoppingState };
}
