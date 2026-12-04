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
import { activeBooks, freeBooks } from './plan.js';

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
