// Plan math: the reading schedule, what is owed today, falling behind and catching up,
// rest days, chapters, and which books are active.

import { entryBook } from './books.js';
import { dayISO, sameDay, shiftDay } from './dates.js';
import { Lib } from './library.js';
import { TODAY } from './platform.js';
import { logDay } from './stats.js';
import { doneTodayCount, todayIsDone } from './streak.js';

// TODAY comes from core/platform.js (the real local date).

// Rest days: weekdays kept free as a catch-up buffer (0 = Sun … 6 = Sat).
// Older plans stored a boolean (true = Sundays free). New plans start with no rest days.
export const restOf = (r) => Array.isArray(r) ? r : r === true ? [0] : [];

export const restDaysOf = (ctx) => restOf(ctx.restDays !== undefined ? ctx.restDays : ctx.catchUp);

export const REST_LABEL = (r) => { const s = restOf(r); return s.length === 0 ? 'No rest days' : s.length === 2 ? 'Weekends free' : s[0] === 6 ? 'Saturdays free' : 'Sundays free'; };

export function addReadingDays(start, n, rest) {
  const off = new Set(restOf(rest));
  if (off.size >= 7) off.clear();
  const d = new Date(start); let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    if (off.has(d.getDay())) continue;
    added++;
  }
  return d;
}

export function readingDaysUntil(target, rest) {
  const off = new Set(restOf(rest));
  let n = 0; const d = new Date(TODAY);
  while (d < target && n < 400) { d.setDate(d.getDate() + 1); if (off.has(d.getDay())) continue; n++; }
  return Math.max(1, n);
}

export function planDates(ctx, sched = planSchedule(ctx)) {
  const N = sched.length, rest = restDaysOf(ctx);
  const done = ctx.doneDays || 0;
  const f = done < N ? done : N;
  const todayDone = (done > 0 || startsLater(ctx)) && bookDoneToday(ctx);
  return sched.map((d, i) => {
    if (d.doneOn) return new Date(d.doneOn + 'T00:00:00');
    if (i < f) return shiftDay(TODAY, i - f);
    const k = i - f + (todayDone ? 1 : 0);
    return k === 0 ? TODAY : addReadingDays(TODAY, k, rest);
  });
}

// Chapter numbers a day covers, short: "Ch 3" or "Ch 3–4"
export function chShort(from, to, chs) {
  if (!chs || !chs.length) return '';
  const idx = (p) => { let k = -1; chs.forEach((c, i) => { if (c.page <= p) k = i; }); return k; };
  const a = Math.max(0, idx(from)), b = idx(to);
  if (b < 0) return '';
  return a === b ? `Ch ${b + 1}` : `Ch ${a + 1}–${b + 1}`;
}

// The plan's unit, for labels on days and in headers
export function planUnit(ctx, chs) {
  const plan = planOf(ctx);
  if (plan.goalType === 'time') return { kind: 'time', per: 'Minutes per day', day: () => `${plan.minutes}m` };
  if (plan.goalType === 'chapters' && chs && chs.length) return { kind: 'chapters', per: 'Chapters per day', day: (d) => chShort(d.from, d.to, chs) || `${d.count} pg` };
  return { kind: 'pages', per: 'Pages per day', day: (d) => `${d.count} pg` };
}

// Every calendar day the plan spans, with what happens on it.
// { date, i (plan day or -1), status: 'done' | 'skipped' | 'today' | 'upcoming' | 'rest' | null, finish }
export function planDays(ctx, sched = planSchedule(ctx)) {
  const dates = planDates(ctx, sched);
  if (!dates.length) return { cells: [], dates, sched };
  const byDay = new Map();
  dates.forEach((d, i) => byDay.set(dayISO(d), i)); // reading ahead can finish two days on one date: the later one shows
  const first = dates.reduce((a, d) => d < a ? d : a, dates[0]), last = dates.reduce((a, d) => d > a ? d : a, dates[0]);
  const rest = new Set(restDaysOf(ctx)), focus = (ctx.doneDays || 0) < sched.length ? (ctx.doneDays || 0) : -1;
  const lastIdx = sched.length - 1, cells = [];
  for (let d = new Date(first); d <= last; d = shiftDay(d, 1)) {
    const i = byDay.has(dayISO(d)) ? byDay.get(dayISO(d)) : -1;
    const st = i < 0 ? (rest.has(d.getDay()) ? 'rest' : null) : sched[i].status === 'done' ? 'done' : sched[i].status === 'skipped' ? 'skipped' : i === focus && sameDay(d, TODAY) ? 'today' : 'upcoming';
    cells.push({ date: new Date(d), i, status: st, finish: i === lastIdx });
  }
  return { cells, dates, sched, first, last };
}

export function chaptersFor(start, end, chs) {
  if (!chs || !chs.length) return '';
  const idx = (p) => { let k = -1; chs.forEach((c, i) => { if (c.page <= p) k = i; }); return k; };
  const a = idx(start), b = idx(end);
  if (b < 0) return '';
  const name = (i) => (chs[i].title || `Chapter ${i + 1}`).trim();
  return a === b || a < 0 ? name(b) : `${name(Math.max(0, a))} – ${name(b)}`;
}

export const withCh = (s, ch) => ch ? `${s} · ${ch}` : s;

// Delete a book's plan. The book stays; its reading can be kept (read on without a plan) or cleared.
export const PLAN_FIELDS = ['days', 'ppd', 'doneDays', 'goalType', 'chPerDay', 'minutes', 'mode', 'restDays', 'catchUp', 'planStart', 'planDays', 'dayDates', 'paused', 'planStartDate', 'planAnchor', 'planBy', 'paperDay', 'time', 'remindOn'];

// The finish date the plan was heading for, and where it lands if the missed days just move along.
export function finishDates(ctx, b) {
  const rest = restDaysOf(ctx), N = ctx.days || 1, done = ctx.doneDays || 0;
  const startToday = !todayIsDone(ctx) && (!rest.includes(TODAY.getDay()) || rest.length >= 7);
  const nth = (n) => n <= 0 ? TODAY : startToday ? (n === 1 ? TODAY : addReadingDays(TODAY, n - 1, rest)) : addReadingDays(TODAY, n, rest);
  const left = N - done;
  return { planned: nth(left - b.days), late: nth(left), daysLeft: left - b.days };
}

// Pages logged by hand for a paper book's plan day (kept until the day is completed)
export const paperLogged = (s, day) => { const d = s.paperDay; return d && d.day === day && (d.ver || 0) === (s.planVer || 0) ? d.pages || 0 : 0; };

// Books with a live plan that aren't finished or paused. Each has its own day and its own progress;
// only the streak is shared.
export function activeBooks(ctx) {
  const out = [];
  for (const e of Lib.visible()) {
    const cur = e.id === ctx.bookId;
    const s0 = cur ? ctx : (e.snap || {});
    if (!hasPlan(s0) || s0.finishedAt || e.finishedAt || s0.paused) continue;
    const s = { ...s0, title: e.title, author: e.author || '', pages: s0.pages || e.pages, bookId: e.id, hasPdf: !e.paper };
    const plan = planOf(s);
    if (plan.finished) continue;
    out.push({ entry: e, s, plan, cur });
  }
  return out.sort((a, b) => (b.cur - a.cur) || ((b.entry.lastOpened || b.entry.addedAt || 0) - (a.entry.lastOpened || a.entry.addedAt || 0)));
}

// Books being read without a plan (started, not finished): they show their progress, not a plan.
export function freeBooks(ctx, skip) {
  return Lib.visible().filter(e => !skip.has(e.id)).map(e => entryBook(e, ctx))
    .filter(b => b.status === 'active' && !b.planned)
    .sort((a, b) => (b.id === ctx.bookId) - (a.id === ctx.bookId) || (b.entry.lastOpened || 0) - (a.entry.lastOpened || 0));
}

// Pages first ticked (or logged) in one book today
// (a PDF: pages ticked today, read before or not; a paper book: pages logged today)
export const bookPagesToday = (ctx, id) => { const x = logDay(ctx, dayISO(TODAY)); return x ? Math.max((x.bp && x.bp[id]) || 0, ((x.t && x.t[id]) || []).length) : 0; };

// Library order: [key, menu label, short label, compare]. Ties fall back to the title.
export const readOf = (b) => b.status === 'completed' ? 101 : b.planPct;

// ── Plan math (shared by Today, Plan, Reader) ─────────────────
// Pages that count as reading (everything not in ctx.skip)
export function readingList(ctx) {
  const total = ctx.pages || 1, ex = new Set(ctx.skip || []), out = [];
  for (let p = 1; p <= total; p++) if (!ex.has(p)) out.push(p);
  return out.length ? out : [1];
}

// number of reading pages strictly before page p
export function readIdx(list, p) { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] < p) lo = m + 1; else hi = m; } return lo; }

export const PAGES_PER_HOUR = 32;

// The plan as a list of days. Pages are spread evenly over the days (or by the saved counts once
// missed pages have been redistributed). Each day: { from, to, count, fromIdx, toIdx, status }.
// status: 'done' | 'skipped' | 'today' | 'upcoming'. Everything derives from ctx, so every screen agrees.
export function planSchedule(ctx) {
  const all = readingList(ctx);
  const start = Math.min(all.length - 1, ctx.planStart || 0);
  const list = all.slice(start), n = list.length;
  const N = Math.max(1, ctx.days || 1);
  const saved = ctx.planDays && ctx.planDays.ver === (ctx.planVer || 0) && Array.isArray(ctx.planDays.counts) && ctx.planDays.counts.length === N ? ctx.planDays.counts : null;
  const base = Math.floor(n / N), rem = n - base * N;
  const counts = saved || Array.from({ length: N }, (_, i) => base + (i < rem ? 1 : 0));
  const skipped = new Set((ctx.planDays && ctx.planDays.ver === (ctx.planVer || 0) && ctx.planDays.skipped) || []);
  const doneDays = ctx.doneDays || 0;
  let cur = 0;
  return counts.map((c, i) => {
    const fromIdx = Math.min(n - 1, cur), toIdx = Math.min(n - 1, cur + Math.max(c, 1) - 1);
    cur += c;
    const status = i < doneDays ? (skipped.has(i) ? 'skipped' : 'done') : i === doneDays ? 'today' : 'upcoming';
    return { i, count: c, fromIdx: start + fromIdx, toIdx: start + toIdx, from: list[fromIdx], to: list[toIdx], status, doneOn: (ctx.dayDates || {})[i] || null };
  });
}

export function planOf(ctx) {
  const pages = ctx.pages || 1;
  const goalType = ctx.goalType || 'pages';
  const minutes = ctx.minutes || 20;
  const list = readingList(ctx), n = list.length;
  const days = ctx.days || 1;
  const doneDays = ctx.doneDays ?? 0;
  const start = Math.min(n - 1, ctx.planStart || 0);
  const sched = planSchedule(ctx);
  const di = Math.min(days - 1, doneDays);
  const d = sched[di];
  const ppd = ctx.ppd || Math.ceil((n - start) / days);
  const finished = doneDays >= days;
  return { goalType, minutes, pages, list, reading: n, skipped: pages - n, days, ppd, doneDays, day: Math.min(days, doneDays + 1), fromIdx: d.fromIdx, from: d.from, to: d.to, goal: d.count, title: ctx.title || 'Your book', finished, start, sched };
}

// Where the reader opens. A book with a plan opens at the first page still to read on the day you're
// on (today, or the next day once today is done); a book without a plan opens where you left off.
export function startPageOf(s) {
  const last = Math.max(1, s.page || 1);
  if (!hasPlan(s) || s.finishedAt) return last;
  const sched = planSchedule(s), i = s.doneDays || 0;
  if (i >= sched.length) return last;
  const d = sched[i], rs = readSet(s);
  for (const p of readingList(s)) if (p >= d.from && !rs.has(p)) return p; // pages already ticked are skipped
  return d.from;
}

// Pages ticked as read (a set of page numbers), and how many of a day's pages are ticked
export const readSet = (ctx) => new Set(ctx.readPages || []);

export function readInRange(ctx, from, to) { const s = readSet(ctx); let k = 0; for (const p of readingList(ctx)) { if (p > to) break; if (p >= from && s.has(p)) k++; } return k; }

// A book's plan is live once Summary → Start has been tapped
export const hasPlan = (s) => !!(s && s.days && !s.planDraft);

// ── Re-planning (Edit plan, Change finish date) ──────────────
// A new plan covers the pages still to read: from the first reading page not ticked yet (a PDF; pages
// before the plan's start don't count) or the page a paper book is on. When today's reading is already
// done (or today is a rest day), the new plan's day 1 is the next reading day, so today stays done.
export function replanFrom(s) {
  const list = readingList(s), start = Math.min(list.length - 1, s.planStart || 0);
  let ri;
  if (s.hasPdf) { const rs = readSet(s); ri = list.findIndex((p, i) => i >= start && !rs.has(p)); if (ri < 0) ri = list.length - 1; }
  else ri = Math.min(list.length - 1, readIdx(list, s.page || 1));
  const rest = restDaysOf(s);
  const restToday = rest.length < 7 && rest.includes(TODAY.getDay());
  const startToday = !restToday && !(hasPlan(s) && bookDoneToday(s));
  return {
    ri, page: list[ri], left: Math.max(1, list.length - ri), startToday,
    finishFor: (days, r = rest) => addReadingDays(TODAY, Math.max(0, days - (startToday ? 1 : 0)), r),
    anchor: { date: dayISO(startToday ? TODAY : shiftDay(TODAY, 1)), done: 0 },
  };
}

// The plan's day 1 is after today (re-planned once today's reading was done)
export const startsLater = (s) => !!(s && s.planAnchor && s.planAnchor.date > dayISO(TODAY));

// Has this book's own daily reading been finished today? (Each book has its own day; the streak is shared.)
// A plan day finished today counts only once nothing is owed any more: finishing missed days (catching
// up) doesn't make today's own reading done.
export function bookDoneToday(s) { return touchedToday(s) && !owedOf(s); }

function touchedToday(s) {
  const t = dayISO(TODAY);
  return (s.bookDates || []).includes(t) || Object.values(s.dayDates || {}).includes(t);
}

// ── Falling behind ───────────────────────────────────────────
// A plan expects one plan day per reading day (rest days aside), counted from its anchor: the day it
// started, or the last time it was re-planned, resumed or caught up. Reading days that went by without
// the plan moving on are days behind. Finishing extra days (reading ahead) catches up.

// a fresh anchor: from today, the plan is on track
export const reanchor = (s) => ({ planAnchor: { date: dayISO(TODAY), done: Math.max(0, (s.doneDays || 0) - doneTodayCount(s)) } });

export function readingDaysFrom(fromISO, to, rest) { // reading days d with from <= d <= to
  const off = new Set(rest || []); if (off.size >= 7) off.clear();
  const d = new Date(fromISO + 'T00:00:00'); let n = 0;
  while (d <= to && n < 2000) { if (!off.has(d.getDay())) n++; d.setDate(d.getDate() + 1); }
  return n;
}

// ── Rest days and the finish date ────────────────────────────
// A plan set by a finish date keeps it (planBy, an ISO date): when rest days change, the pages left are
// spread over the reading days left before that date, so each day has a few more or fewer pages. Plans
// set by pages or minutes a day keep their daily amount, and the finish date moves instead.
export function withRestDays(s, rest) {
  const out = { restDays: rest };
  if (!s.days || !s.planBy || s.goalType === 'chapters' || (!hasPlan(s) && !s.planDraft)) return out;
  const sched = planSchedule(s), done = Math.min(s.doneDays || 0, sched.length);
  const left = sched.slice(done).reduce((a, d) => a + d.count, 0);
  if (left <= 0) return out;
  const from = (done || startsLater(s)) && bookDoneToday(s) ? shiftDay(TODAY, 1) : TODAY;
  const avail = readingDaysFrom(dayISO(from), new Date(s.planBy + 'T00:00:00'), rest);
  if (avail < 1) return out; // the date has passed: keep the daily amount, the finish date moves
  const R = Math.min(left, avail);
  const base = Math.floor(left / R), rem = left - base * R;
  const counts = [...sched.slice(0, done).map(d => d.count), ...Array.from({ length: R }, (_, i) => base + (i < rem ? 1 : 0))];
  const pd = s.planDays && s.planDays.ver === (s.planVer || 0) ? s.planDays : {};
  return { ...out, days: done + R, ppd: Math.ceil(left / R), planDays: { ver: s.planVer || 0, counts, skipped: (pd.skipped || []).filter(i => i < done) }, ...(hasPlan(s) ? reanchor(s) : {}) };
}

// When the plan finishes as it stands (its last reading day)
export function finishOf(s) {
  const rest = restDaysOf(s), left = Math.max(1, (s.days || 1) - (s.doneDays || 0));
  const restToday = rest.length < 7 && rest.includes(TODAY.getDay());
  const start = (((s.doneDays || 0) || startsLater(s)) && bookDoneToday(s)) || restToday ? 1 : 0;
  return addReadingDays(TODAY, left - 1 + start, rest);
}

// { days, from, to, pages, upTo } or null. days: plan days behind. from–to: the pages to read today to be
// back on track (the missed days plus today's), pages: how many that is.
// Behind: missed reading days are owed. Once only today's own reading is left, the plan is on track again.
export function behindOf(s) {
  const o = owedOf(s);
  return o && !(o.ownDay && (s.doneDays || 0) === o.upTo) ? o : null;
}

// Plan days owed by the end of today (missed days, then today's own reading once today has been touched)
export function owedOf(s) {
  if (!hasPlan(s) || s.paused || s.finishedAt) return null;
  const a = s.planAnchor || (s.planStartDate ? { date: s.planStartDate, done: 0 } : null); // plans from before anchors
  if (!a || !a.date || a.date > dayISO(TODAY)) return null;
  const N = s.days || 1, done = s.doneDays || 0;
  if (done >= N) return null;
  const rest = restDaysOf(s);
  const todayReads = !new Set(rest).has(TODAY.getDay()) || rest.length >= 7;
  const due = a.done + readingDaysFrom(a.date, shiftDay(TODAY, -1), rest);
  const pendingToday = todayReads && !touchedToday(s) ? 1 : 0;
  const days = Math.min(N - done, Math.max(0, due + (todayReads ? 1 : 0) - done - pendingToday));
  if (!days) return null;
  const sched = planSchedule(s);
  const upTo = Math.min(N - 1, done + days - 1 + pendingToday);
  let pages = 0; for (let i = done; i <= upTo; i++) pages += sched[i].count;
  return { days, from: sched[done].from, to: sched[upTo].to, pages, upTo, ownDay: todayReads }; // ownDay: day upTo is today's own reading
}

// Catching up as steps: one per plan day owed today (the missed days, then today's own reading), with the
// days already finished today filled in. The step being read fills as its pages are ticked, so finishing a
// missed day moves straight on to the next one. Null when the plan isn't behind.
export function catchUpSteps(s) {
  const b = behindOf(s);
  if (!b) return null;
  const done = s.doneDays || 0, sched = planSchedule(s), d = sched[done];
  const read = !d ? 0 : s.hasPdf ? readInRange(s, d.from, d.to) : paperLogged(s, done);
  const finished = doneTodayCount(s);
  return { total: finished + (b.upTo - done + 1), done: finished, cur: d ? Math.min(1, read / Math.max(1, d.count)) : 0, read, day: d, ownLast: b.ownDay };
}

// Page ranges typed as text ("1-3, 7") ↔ sorted page lists
export function parseRanges(txt, total) {
  const out = [];
  txt.split(/[,\s]+/).forEach(part => {
    const m = part.match(/^(\d+)(?:[-\u2013](\d+))?$/); if (!m) return;
    let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a, b] = [b, a];
    for (let p = Math.max(1, a); p <= Math.min(total, b); p++) out.push(p);
  });
  return out;
}

export function compactRanges(pages) {
  const s = [...pages].sort((a, b) => a - b), out = [];
  for (let i = 0; i < s.length; i++) { let j = i; while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++; out.push(i === j ? `${s[i]}` : `${s[i]}\u2013${s[j]}`); i = j; }
  return out;
}
