// The streak: the days the goal was met (doneDates) and the books read on each day.

import { dayISO, shiftDay } from './dates.js';
import { bookDoneToday, planSchedule, readSet, readingList } from './plan.js';
import { TODAY } from './platform.js';

// The days the goal was met. The set also carries the days covered by a streak saver (.frozen): they keep
// a streak going without adding to it.
export function doneSet(ctx) { const s = new Set(ctx.doneDates || []); s.frozen = new Set(ctx.frozenDates || []); return s; }

// Books read on a given day (for covers on the streak strip)
export const booksOn = (ctx, iso) => (ctx.doneBooks && ctx.doneBooks[iso]) || [];

// Days in a row the goal was met, up to today (or yesterday, while today is still open). A saved day
// bridges the gap but doesn't count.
export function streakCount(set, frozen = set.frozen) { return runEnding(set, set.has(dayISO(TODAY)) ? TODAY : shiftDay(TODAY, -1), frozen); }

function runEnding(set, end, frozen = set.frozen) {
  let d = end, n = 0;
  for (let k = 0; k < 5000; k++) {
    const iso = dayISO(d);
    if (set.has(iso)) n++; else if (!(frozen && frozen.has(iso))) break;
    d = shiftDay(d, -1);
  }
  return n;
}

// ── Streak savers ────────────────────────────────────────────
// A missed day or two doesn't have to end a streak. You hold up to two savers (one to start with) and
// earn one for every 7 days in a row. When a streak is at risk (the last one or two days were missed),
// Today offers to use them; each covers one missed day. Three missed days in a row end the streak.
export const SAVERS_MAX = 2;
export const SAVER_EVERY = 7;
export const saversOf = (ctx) => Math.max(0, Math.min(SAVERS_MAX, ctx.streakSavers ?? 1));

// { run, missed: [iso…], need, have, end } when the streak can still be saved, else null
export function streakAtRisk(ctx) {
  const set = doneSet(ctx), missed = [];
  let d = shiftDay(TODAY, -1);
  while (!set.has(dayISO(d)) && !set.frozen.has(dayISO(d)) && missed.length < 3) { missed.unshift(dayISO(d)); d = shiftDay(d, -1); }
  if (!missed.length || missed.length > SAVERS_MAX) return null;
  const run = runEnding(set, d);
  if (!run || ctx.saverDeclined === dayISO(d)) return null;
  return { run, missed, need: missed.length, have: saversOf(ctx), end: d };
}

// Use savers on the missed days: the streak carries on
export function useSavers(ctx, risk) {
  return { frozenDates: [...new Set([...(ctx.frozenDates || []), ...risk.missed])].sort(), streakSavers: saversOf(ctx) - risk.need };
}

// The streak you can share: the one running now, or the one that just ended (dated its last day). An
// older streak is over and can't be shared. { n, end, live } or null.
export function streakShare(ctx) {
  const set = doneSet(ctx), n = streakCount(set);
  if (n) return { n, end: set.has(dayISO(TODAY)) ? TODAY : shiftDay(TODAY, -1), live: true };
  const last = [...set].sort().pop();
  if (!last) return null;
  const end = new Date(last + 'T00:00:00');
  return { n: runEnding(set, end), end, live: false };
}

// Count a day toward the shared streak, remembering which book was read.
export function streakPatch(ctx, bookId) {
  const today = dayISO(TODAY);
  const set = doneSet(ctx), first = !set.has(today); set.add(today);
  const db = { ...(ctx.doneBooks || {}) };
  const ids = new Set(db[today] || []); if (bookId) ids.add(bookId);
  db[today] = [...ids];
  const out = { doneDates: [...set], doneBooks: db };
  // every 7 days in a row earns a streak saver (up to two)
  const n = first ? streakCount(set) : 0;
  if (n && n % SAVER_EVERY === 0 && saversOf(ctx) < SAVERS_MAX) out.streakSavers = saversOf(ctx) + 1;
  return out;
}

// Finish this book's plan day: it counts toward the streak, every page of the day is ticked as read,
// and the plan moves to the next day.
export function markTodayDone(ctx) {
  const today = dayISO(TODAY);
  const bd = new Set(ctx.bookDates || []); bd.add(today);
  const out = { ...streakPatch(ctx, ctx.bookId), bookDates: [...bd] };
  const i = ctx.doneDays ?? 0;
  if (!ctx.days || i >= ctx.days) return out;
  const d = planSchedule(ctx)[i];
  const rs = readSet(ctx);
  if (d) readingList(ctx).forEach(p => { if (p >= d.from && p <= d.to) rs.add(p); });
  return { ...out, doneDays: i + 1, dayDates: { ...(ctx.dayDates || {}), [i]: today }, readPages: [...rs].sort((a, b) => a - b) };
}

export const todayIsDone = (ctx) => bookDoneToday(ctx);

// How many plan days were finished today
export const doneTodayCount = (s) => Object.values(s.dayDates || {}).filter(v => v === dayISO(TODAY)).length;

export function longestStreak(set, frozen = set.frozen) {
  const fz = frozen || new Set();
  const days = [...new Set([...set, ...fz])].sort(); let best = 0, run = 0, prev = null;
  for (const iso of days) {
    const d = new Date(iso + 'T00:00:00');
    const add = set.has(iso) ? 1 : 0; // a saved day keeps the run going without adding to it
    run = prev && Math.round((d - prev) / 864e5) === 1 ? run + add : add;
    best = Math.max(best, run); prev = d;
  }
  return best;
}
