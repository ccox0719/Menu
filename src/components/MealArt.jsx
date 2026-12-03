import React from 'react';

export default function MealArt({ meal, large = false }) {
  const c = meal?.category || '';
  const kind = /Mexican/.test(c)
    ? 'taco'
    : /Italian/.test(c)
      ? 'pasta'
      : /Asian/.test(c)
        ? 'bowl'
        : /Breakfast/.test(c)
          ? 'egg'
          : /Grill|BBQ/.test(c)
            ? 'grill'
            : /Sandwich/.test(c)
              ? 'sandwich'
              : 'salad';
  return (
    <div className={`meal-art ${kind} ${large ? 'large' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="35" className="plate-shadow" />
        <circle cx="50" cy="47" r="34" fill="#fbfaf3" />
        <circle cx="50" cy="47" r="26" fill="#eeeadf" />
        {kind === 'taco' ? (
          <>
            <path d="M25 55 Q50 10 77 55Z" fill="#d4a851" />
            <path d="M28 51 Q50 24 72 51" fill="none" stroke="#648755" strokeWidth="10" />
            <path d="M28 55Q50 70 75 55L70 44Q50 56 31 44Z" fill="#edc977" />
            <circle cx="39" cy="40" r="4" fill="#bd6047" />
            <circle cx="59" cy="39" r="4" fill="#bd6047" />
          </>
        ) : kind === 'pasta' ? (
          <>
            <path
              d="M29 43q34-30 36 10t-30-4q-10-15 19-13t7 23q-25 7-30-6t28-2"
              fill="none"
              stroke="#ddb45e"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx="45" cy="42" r="7" fill="#b76948" />
            <circle cx="58" cy="53" r="7" fill="#b76948" />
            <path d="M44 31q10-10 14 1q-6 7-14-1" fill="#658655" />
          </>
        ) : kind === 'grill' ? (
          <>
            <rect x="28" y="32" width="44" height="33" rx="12" fill="#a66643" />
            <path d="M35 36l10 24m0-25 10 25m0-25 10 20" stroke="#71452e" strokeWidth="3" />
            <circle cx="25" cy="46" r="6" fill="#7d985c" />
            <circle cx="71" cy="29" r="5" fill="#7d985c" />
          </>
        ) : kind === 'egg' ? (
          <>
            <path d="M27 42q-3-15 14-12t24 0q15 4 9 18t-10 16q-12 11-22 0t-15-22" fill="#fffcf3" />
            <circle cx="51" cy="45" r="12" fill="#e9b54e" />
            <path d="M28 64l16 5m12-3 14-5" stroke="#ac6c46" strokeWidth="6" strokeLinecap="round" />
          </>
        ) : kind === 'sandwich' ? (
          <>
            <rect x="28" y="27" width="43" height="41" rx="10" fill="#c6965c" transform="rotate(-15 50 50)" />
            <path d="M28 46l39-10 5 15-39 11Z" fill="#709453" />
            <path d="M29 50l41-11 3 10-41 11Z" fill="#ebc061" />
          </>
        ) : (
          <>
            <path d="M24 43q25 51 53 0Z" fill="#c9b4a1" />
            <ellipse cx="50" cy="43" rx="27" ry="16" fill="#ece3c8" />
            <path d="M28 37q14-11 16 13l-11 4q-13-9-5-17m31-7q17-5 13 15l-14 5q-8-9 1-20" fill="#7a965c" />
            <circle cx="48" cy="39" r="7" fill="#bb704f" />
            <circle cx="57" cy="50" r="6" fill="#dfae5b" />
            <circle cx="37" cy="46" r="4" fill="#c77b58" />
          </>
        )}
      </svg>
    </div>
  );
}
