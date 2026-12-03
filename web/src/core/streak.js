// The streak: the days the goal was met (doneDates) and the books read on each day.

import { dayISO, shiftDay } from './dates.js';
import { bookDoneToday, planSchedule, readSet, readingList } from './plan.js';
import { TODAY } from './platform.js';

export function doneSet(ctx) { return new Set(ctx.doneDates || []); }

// Books read on a given day (for covers on the streak strip)
export const booksOn = (ctx, iso) => (ctx.doneBooks && ctx.doneBooks[iso]) || [];

export function streakCount(set) {
  let d = set.has(dayISO(TODAY)) ? TODAY : shiftDay(TODAY, -1), n = 0;
  while (set.has(dayISO(d))) { n++; d = shiftDay(d, -1); }
  return n;
}

// Count a day toward the shared streak, remembering which book was read.
export function streakPatch(ctx, bookId) {
  const today = dayISO(TODAY);
  const set = doneSet(ctx); set.add(today);
  const db = { ...(ctx.doneBooks || {}) };
  const ids = new Set(db[today] || []); if (bookId) ids.add(bookId);
  db[today] = [...ids];
  return { doneDates: [...set], doneBooks: db };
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

export function longestStreak(set) {
  const days = [...set].sort(); let best = 0, run = 0, prev = null;
  for (const iso of days) {
    const d = new Date(iso + 'T00:00:00');
    run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1;
    best = Math.max(best, run); prev = d;
  }
  return best;
}
