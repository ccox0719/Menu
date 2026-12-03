import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, weekStart } from '../logic.mjs';
import { fmt } from '../format';

export default function WeekNav({ week, setWeek, compact = false }) {
  const current = weekStart();
  return (
    <div className={`week-nav ${compact ? 'compact' : ''}`}>
      <div>
        <h2>
          {fmt(week, { month: 'short', day: 'numeric' })} <span>–</span> {fmt(addDays(week, 6), { month: 'short', day: 'numeric' })}
          <small>{fmt(week, { year: 'numeric' })}</small>
        </h2>
        {week === current && <span className="this-week">This week</span>}
      </div>
      <div className="week-controls">
        {week !== current && (
          <button className="text-button" onClick={() => setWeek(current)}>
            Today
          </button>
        )}
        <button className="icon-btn" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}>
          <ChevronLeft size={18} />
        </button>
        <button className="icon-btn" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}>
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
