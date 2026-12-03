import React, { useState } from 'react';
import { ArrowUpRight, LogOut, Moon, Search, Settings, Sun, Users } from 'lucide-react';
import { AISLES } from '../logic.mjs';
import { title } from '../format';

export default function SettingsPanel({ demo, session, theme, setTheme, items, busy, initial, onToggle, onAisle, onSignOut }) {
  const [section, setSection] = useState(initial || 'home'),
    [query, setQuery] = useState('');
  return (
    <>
      <div className="settings-tabs">
        <button className={section === 'home' ? 'selected' : ''} onClick={() => setSection('home')}>
          Household
        </button>
        <button className={section === 'items' ? 'selected' : ''} onClick={() => setSection('items')}>
          Usuals & staples
        </button>
      </div>
      {section === 'home' ? (
        <>
          <div className="household-info">
            <Users size={30} />
            <h3>One household. One table.</h3>
            <p>{demo ? 'Sign in to share your real meals and groceries.' : `Signed in as ${session?.user.email}`}</p>
            <small>
              Your two existing accounts have access to the same plan, meal library, and live shopping list. Open the same app on each phone
              and sign in.
            </small>
          </div>
          <h4 className="detail-label">Make yourself comfortable</h4>
          <div className="theme-picker">
            {[
              ['light', Sun, 'Light'],
              ['dark', Moon, 'Dark'],
              ['system', Settings, 'System'],
            ].map(([key, Icon, label]) => (
              <button className={theme === key ? 'selected' : ''} onClick={() => setTheme(key)} key={key}>
                <Icon size={17} />
                {label}
              </button>
            ))}
          </div>
          <div className="install-note">
            <ArrowUpRight size={21} />
            <div>
              <strong>Keep it on your home screen</strong>
              <p>On iPhone, open this link in Safari, tap Share, then Add to Home Screen.</p>
            </div>
          </div>
          <button className="button secondary full" onClick={onSignOut}>
            <LogOut size={17} />
            {demo ? 'Leave demo' : 'Sign out'}
          </button>
        </>
      ) : (
        <>
          <p className="modal-intro">
            Pin your usuals for one-tap adding. Mark everyday staples to leave them off automatic groceries. You can always add a staple
            manually.
          </p>
          <div className="search-box">
            <Search size={17} />
            <input
              aria-label="Search usuals and staples"
              value={query}
              placeholder="Find an item…"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="settings-item-heading">
            <span>Item / aisle</span>
            <span>Quick add</span>
            <span>Staple</span>
          </div>
          <div className="settings-items">
            {items
              .filter((i) => i.name.toLowerCase().includes(query.toLowerCase()))
              .sort((a, b) => Number(b.quick_add) - Number(a.quick_add) || a.name.localeCompare(b.name))
              .map((i) => (
                <div className="settings-item" key={i.id}>
                  <label>
                    <strong>{title(i.name)}</strong>
                    <select aria-label={`Aisle for ${i.name}`} disabled={busy} value={i.aisle} onChange={(e) => onAisle(i, e.target.value)}>
                      {AISLES.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    className={`toggle ${i.quick_add ? 'on' : ''}`}
                    role="switch"
                    aria-checked={i.quick_add}
                    aria-label={`Quick add ${i.name}`}
                    disabled={busy}
                    onClick={() => onToggle(i, 'quick_add')}
                  >
                    <span />
                  </button>
                  <button
                    className={`toggle ${i.staple ? 'on' : ''}`}
                    role="switch"
                    aria-checked={i.staple}
                    aria-label={`${i.name} is a staple`}
                    disabled={busy}
                    onClick={() => onToggle(i, 'staple')}
                  >
                    <span />
                  </button>
                </div>
              ))}
          </div>
        </>
      )}
    </>
  );
}
