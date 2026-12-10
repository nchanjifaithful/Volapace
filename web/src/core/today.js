// What Today shows. Today is for the books you're reading now; the rest of the library lives in Library.
//
//   lead     the plan book to read first: the big card
//   also     the other plan books. One gets its own card; two or more share a row of covers.
//   free     books started without a plan, in a row of covers
//   shelf    books saved but not started, in a row of covers. Only when nothing is being read
//            without a plan, so Today never stacks two rows of books you aren't reading on a plan.
//   prompt   the card shown when no plan is running: 'start' (empty library), 'finished' (a book was
//            just finished) or 'pick' (books saved, none being read). Null when there's reading to do.
//
// Paused and finished books are left out: they aren't being read.

import { entryBook } from './books.js';
import { dayISO, fmt12 } from './dates.js';
import { plural } from './format.js';
import { activeBooks, behindOf, bookDoneToday, bookPagesToday, freeBooks, paperLogged, readInRange } from './plan.js';
import { TODAY } from './platform.js';
import { notifyOf } from './settings.js';
import { bookSecsToday } from './stats.js';

export function todayLayout(ctx, lib) {
  const plans = activeBooks(ctx);
  const free = freeBooks(ctx, new Set(plans.map(b => b.entry.id)));
  const shelf = free.length ? [] : lib.filter(e => !e.hidden).map(e => entryBook(e, ctx)).filter(b => b.status === 'unscheduled');
  const reading = plans.length > 0 || free.length > 0;
  return {
    lead: plans[0] || null,
    also: plans.slice(1),
    free,
    shelf,
    prompt: reading ? null : ctx.bookId && ctx.finishedAt ? 'finished' : lib.some(e => !e.hidden) ? 'pick' : 'start',
  };
}

// ── The Today widget (home screen): the next reading to do, for one book ──
// now: how today looks. next: what it will say on a later day if the app isn't opened before then (the
// widget picks by date). Null when nothing is being read.

export function widgetToday(ctx, lib) {
  const plans = activeBooks(ctx);
  const free = freeBooks(ctx, new Set(plans.map(b => b.entry.id)));
  const n = notifyOf(ctx);
  const base = { date: dayISO(TODAY), remind: n.on ? fmt12(n.time) : '', more: Math.max(0, plans.length + free.length - 1), left: plans.filter(b => !bookDoneToday(b.s)).length };
  const b = plans.find(x => !bookDoneToday(x.s)) || plans[0];
  if (!b) {
    const f = free[0];
    if (!f) return lib.some(e => !e.hidden) ? { ...base, now: { k: 'Nothing planned', t: 'Pick a book', s: 'Your library is ready', read: 0, goal: 0 } } : null;
    const total = Math.max(1, f.pages || 1), readP = Math.min(total, f.pdf ? ((f.snap && f.snap.readPages) || []).length : f.page), today = bookPagesToday(ctx, f.id);
    const now = { k: today ? `${plural(today, 'page')} today` : 'Reading without a plan', t: f.title, s: `${readP} of ${plural(total, 'page')} read`, read: readP, goal: total };
    return { ...base, id: f.id, paper: !!f.paper, title: f.title, now, next: { ...now, k: 'Reading without a plan' } };
  }
  const { s, plan, entry } = b;
  const done = bookDoneToday(s), late = behindOf(s), time = plan.goalType === 'time';
  const i = Math.min(plan.sched.length - 1, plan.doneDays), d = plan.sched[i];
  const mins = Math.floor(bookSecsToday(ctx, entry.id) / 60);
  const read = s.hasPdf ? readInRange(s, late ? late.from : d.from, late ? late.to : d.to) : paperLogged(s, i);
  const day = { k: `Today · Day ${plan.day} of ${plan.days}`, t: time ? `Read ${plan.minutes} minutes` : `Read ${plural(d.count, 'page')}`, s: `${plan.title} · p. ${d.from}–${d.to}` };
  const now = late ? { k: `${plural(late.days, 'day')} behind`, t: `Catch up ${plural(late.pages, 'page')}`, s: `${plan.title} · p. ${late.from}–${late.to}`, read, goal: late.pages }
    : done ? { k: 'Done today', t: base.left ? `${plural(base.left, 'book')} still to read` : 'All caught up', s: `${plan.title} · Day ${plan.day} next`, read: 1, goal: 1 }
    : { ...day, read: time ? mins : read, goal: time ? plan.minutes : d.count };
  const next = done && !late ? { ...day, read: 0, goal: time ? plan.minutes : d.count } : { ...now, k: 'Pick up where you left off' };
  return { ...base, id: entry.id, paper: !!entry.paper, title: plan.title, now, next };
}
