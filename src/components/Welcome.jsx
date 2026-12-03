import React, { useState } from 'react';
import { ArrowRight, CalendarDays, Leaf, LoaderCircle, ShoppingBasket, Users } from 'lucide-react';
import { db } from '../db';
import MealArt from './MealArt';

export default function Welcome({ onDemo, setError }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="welcome-layout">
      <section className="welcome-copy">
        <span className="eyebrow">GOOD FOOD. LESS FUSS.</span>
        <h1>
          A simpler week
          <br />
          starts at the table.
        </h1>
        <p>
          Meals you love. A list that builds itself.
          <br />A little more time for everything else.
        </p>
        <div className="welcome-features">
          <span>
            <CalendarDays size={20} />
            Plan a week in a few decisions
          </span>
          <span>
            <ShoppingBasket size={20} />
            Let the groceries come together
          </span>
          <span>
            <Users size={20} />
            Shop from one live, shared list
          </span>
        </div>
        <button className="text-button" onClick={onDemo}>
          Take a look around <ArrowRight size={17} />
        </button>
      </section>
      <section className="sign-in-card">
        <div className="welcome-illustration">
          <MealArt meal={{ category: 'Asian' }} large />
          <div className="illustration-leaf">
            <Leaf size={35} />
          </div>
          <span className="illustration-note">
            a little less effort.
            <br />a little more together.
          </span>
        </div>
        <h2>Welcome to your table.</h2>
        <p>Sign in with your existing household account.</p>
        <form onSubmit={submit}>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button className="button primary full" disabled={pending}>
            {pending ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <>
                Come on in
                <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>
        <small className="auth-note" style={{ marginTop: 20 }}>
          Private to your household. Your 90 meals are waiting.
        </small>
      </section>
    </div>
  );
}
