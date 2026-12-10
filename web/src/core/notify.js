// What the reminders say. The Android shell posts them from AlarmManager while the app is closed, so the
// UI hands it a pool of messages every time something changes, and the shell picks one when an alarm
// goes off, from what it knows then (Reminders.java):
//
//   daily    the day's nudge, while the streak is alive (or before there is one). One per book being read,
//            plus a few general ones; the shell rotates through them day by day.
//   rescue   late in the evening, only while a streak is running and today isn't done.
//   save     the morning after a missed day (or two), while streak savers can still keep the streak.
//   back     after a few days away, on a backing-off schedule (2, 3, 5, 7, 14 and 30 days), then silence.
//
// Each message is { t: title, x: text, b: book id or '' }. A message about a book opens that book. The
// shell fills in {streak} (the streak as of the last goal day) and {savers} ("1 streak saver").

import { plural } from './format.js';
import { Lib } from './library.js';
import { activeBooks, behindOf, freeBooks } from './plan.js';
import { notifyOf, quietOf } from './settings.js';
import { doneSet, saversOf, streakCount } from './streak.js';
import { dayISO, shiftDay } from './dates.js';

const msg = (t, x, b = '') => ({ t, x, b });

// The streak that ended on the last goal day (what a missed day puts at risk)
function runToLastDone(ctx) {
  const set = doneSet(ctx), last = [...set].sort().pop();
  if (!last) return { last: '', run: 0 };
  let d = new Date(last + 'T00:00:00'), n = 0;
  for (let k = 0; k < 5000; k++) { const iso = dayISO(d); if (set.has(iso)) n++; else if (!set.frozen.has(iso)) break; d = shiftDay(d, -1); }
  return { last, run: n };
}

// One book's nudge: what to read today, in plain words
function bookDaily(b) {
  const { plan, entry, s } = b, title = plan.title, id = entry.id;
  const late = behindOf(s);
  if (late) return msg(`Catch up on ${title}`, `You’re ${plural(late.days, 'day')} behind. Pages ${late.from}–${late.to} put you back on track.`, id);
  const left = plan.days - plan.doneDays;
  if (left <= 3) return msg(`${title}: ${left === 1 ? 'the last day' : `${left} days to go`}`, left === 1 ? `Pages ${plan.from}–${plan.to} and the book is done.` : `Pages ${plan.from}–${plan.to} today. The end is in sight.`, id);
  if (plan.goalType === 'time') return msg(`${plan.minutes} minutes of ${title}`, `Your reading for today. Day ${plan.day} of ${plan.days}.`, id);
  return msg(`${plural(plan.goal, 'page')} of ${title}`, `Pages ${plan.from}–${plan.to} today. Day ${plan.day} of ${plan.days}.`, id);
}

export function reminderPayload(ctx) {
  const n = notifyOf(ctx), q = quietOf(ctx);
  const active = activeBooks(ctx);
  const free = freeBooks(ctx, new Set(active.map(b => b.entry.id)));
  const lib = Lib.visible();
  const { last, run } = runToLastDone(ctx);
  const streak = streakCount(doneSet(ctx));
  const first = active[0], book = first ? first.entry : free[0] ? free[0].entry : null;
  const name = book ? (first ? first.plan.title : free[0].title) : '';

  const daily = active.slice(0, 3).map(bookDaily);
  free.slice(0, 2).forEach(b => daily.push(msg(`Back to ${b.title}?`, `You’re on page ${Math.max(1, (b.snap && b.snap.page) || 1)}. A few pages count toward your streak.`, b.id)));
  if (active.length > 1) daily.push(msg(`${active.length} books on the go`, `${active.map(b => b.plan.title).slice(0, 2).join(' and ')}${active.length > 2 ? ` and ${active.length - 2} more` : ''} are waiting.`, first.entry.id));
  if (book) daily.push(msg('Your daily reading', streak ? 'Keep your {streak}-day streak going. A few pages will do.' : 'A few pages today starts a streak.', book.id));
  if (!daily.length && lib.length) daily.push(msg('Time to read', 'Pick a book from your library and read a few pages.'));

  const rescue = [
    msg('Your {streak}-day streak ends at midnight', name ? `A few pages of ${name} keeps it going.` : 'A few pages keeps it going.', book ? book.id : ''),
    msg('Still time to read today', 'Read a page or two and your {streak}-day streak lives on.', book ? book.id : ''),
  ];
  const save = [
    msg('Save your {streak}-day streak', 'You missed a day. Open Volapace and use a streak saver to keep it.'),
    msg('Your {streak}-day streak can still be saved', 'You have {savers}. Open Volapace and keep it going.'),
  ];
  const back = book ? [
    msg(`${name} is where you left it`, 'Five minutes is enough to get going again.', book.id),
    msg('We kept your place', `Pick ${name} up again with a few pages.`, book.id),
    msg('A little reading goes a long way', 'Start again today. One page counts.', book.id),
  ] : lib.length ? [msg('Your books are waiting', 'Start again today with a few pages.')] : [];

  return {
    on: !!n.on && (active.length > 0 || lib.length > 0), time: n.time,
    rescue: !!n.rescue, rescueTime: n.rescueTime,
    quiet: q.on ? { from: q.from, to: q.to, days: Object.keys(q.days).filter(d => q.days[d]) } : null,
    lastDone: last, run, savers: saversOf(ctx),
    daily, rescueMsgs: rescue, save, back,
    text: daily[0] ? daily[0].x : 'Pick up where you left off.', // older shells read only this
  };
}
