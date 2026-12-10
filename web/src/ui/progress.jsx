// Small shared progress pieces: the week of streak dots and the book progress card.

import React from 'react';
import { dayISO, shiftDay } from '../core/dates.js';
import { Lib } from '../core/library.js';
import { TODAY } from '../core/platform.js';
import { booksOn, doneSet, saversOf, streakAtRisk, streakCount, useSavers } from '../core/streak.js';
import { BookCover, MiniCover } from './covers.jsx';
import { Button, Icon, ProgressBar } from './theme.jsx';

// ── Streak strip ──────────────────────────────────────────────
export function StreakWeek({ ctx, compact, style = {} }) {
  const set = doneSet(ctx);
  const n = streakCount(set);
  const todayDone = set.has(dayISO(TODAY));
  const risk = !n ? streakAtRisk(ctx) : null; // missed a day or two, still savable
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(TODAY, i - 6));
  const L = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return (
    <div style={{ padding: compact ? 0 : 16, borderRadius: 'var(--card-radius)', border: compact ? 'none' : '1px solid var(--line)', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Icon name="flame" size={20} style={{ color: 'var(--sage)' }} />
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.2 }}>{n ? `${n}-day streak` : risk ? `${risk.run}-day streak` : 'Start a streak'}</span>
        </div>
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: todayDone ? 'var(--sage)' : 'var(--ink-2)', fontWeight: todayDone ? 600 : 400 }}>{todayDone ? 'Today done' : n ? 'Read today to keep it' : risk ? 'At risk' : 'Read today to start'}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {days.map((d, i) => {
          const done = set.has(dayISO(d)), saved = !done && set.frozen.has(dayISO(d));
          const isToday = i === 6;
          const read = done ? booksOn(ctx, dayISO(d)).map(id => Lib.get(id)).filter(Boolean) : [];
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div style={{ position: 'relative', width: 36, height: 36, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: done ? 'var(--sage)' : saved ? 'var(--sage-soft)' : 'var(--fill)', color: saved ? 'var(--sage)' : '#fff',
                border: isToday && !done ? '1.5px dashed var(--ink-3)' : saved ? '1.5px solid var(--sage-ring)' : '1.5px solid transparent',
                animation: isToday && done ? 'pop .4s cubic-bezier(.2,1.4,.4,1)' : 'none' }}>
                {done && <Icon name="check" size={18} weight="bold" />}
                {saved && <Icon name="shield" size={16} />}
                {/* more than one book read that day: their covers, stacked on the corner */}
                {read.length > 1 && (
                  <div style={{ position: 'absolute', left: 25, top: 25, display: 'flex' }}>
                    {read.slice(0, 2).map((e, k) => (
                      <div key={e.id} style={{ position: 'relative', marginLeft: k ? -6 : 0 }}>
                        <MiniCover entry={e} size={13} style={{ boxShadow: '0 0 0 1.5px var(--cream)' }} />
                        {/* three or more books: the second cover carries a "+" for the rest */}
                        {k === 1 && read.length > 2 && (
                          <span aria-label={`${read.length} books`} style={{ position: 'absolute', inset: 0, borderRadius: 999, background: 'rgba(20,20,20,.62)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Icon name="plus" size={9} weight="bold" />
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <span style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, fontWeight: isToday ? 600 : 400, color: isToday ? 'var(--ink)' : 'var(--ink-3)' }}>{L[d.getDay()]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Save the streak ───────────────────────────────────────────
// Shown on Today when the last one or two days were missed but the streak can still be kept with
// streak savers. Using them fills the missed days in (they don't add to the count); Let it go ends it.
export function StreakSaveCard({ ctx, update, style = {} }) {
  const risk = streakAtRisk(ctx);
  if (!risk) return null;
  const can = risk.have >= risk.need;
  const when = risk.need === 1 ? 'yesterday' : 'the last two days';
  const save = () => {
    update(useSavers(ctx, risk));
    if (window.__vpToast) window.__vpToast(`${risk.run}-day streak saved`, { icon: 'shield' });
  };
  return (
    <div style={{ padding: 16, borderRadius: 'var(--card-radius)', border: '1.5px solid var(--sage)', background: 'var(--surface)', marginBottom: 12, animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 999, background: 'var(--sage-soft)', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="shield" size={22} /></div>
        <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
          <div style={{ fontWeight: 600, fontSize: 16, color: 'var(--ink)', letterSpacing: -0.2 }}>{can ? `Save your ${risk.run}-day streak` : `Your ${risk.run}-day streak is at risk`}</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.4 }}>
            {can ? `You missed ${when}. Use ${risk.need === 1 ? 'a streak saver' : 'two streak savers'} and it keeps going.`
              : `You missed ${when} and have ${risk.have ? 'one streak saver' : 'no streak savers'} left. Read today to start again.`}
          </div>
        </div>
      </div>
      {/* the savers you hold, as pips */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '12px 0 0', fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)' }}>
        {Array.from({ length: 2 }, (_, i) => <Icon key={i} name="shield" size={14} style={{ color: i < risk.have ? 'var(--sage)' : 'var(--ink-3)', opacity: i < risk.have ? 1 : 0.5 }} />)}
        <span>{risk.have} of 2 savers · earn one every 7 days in a row</span>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <Button variant="soft" size="sm" style={{ flex: 1 }} onClick={() => update({ saverDeclined: dayISO(risk.end) })}>{can ? 'Let it go' : 'OK'}</Button>
        {can && <Button variant="accent" size="sm" icon="shield" style={{ flex: 1.4 }} onClick={save}>{risk.need === 1 ? 'Use a saver' : 'Use 2 savers'}</Button>}
      </div>
    </div>
  );
}

// ── Catching up: one segment per day owed ─────────────────────
// Finished days are full, the day being read fills as you go, the rest wait. The last segment is today's
// own reading when today is a reading day. `on` picks colours for the red feature card.
export function CatchUpSteps({ steps, on, style = {} }) {
  if (!steps) return null;
  const track = on ? 'rgba(255,255,255,0.25)' : 'var(--track-off)', fill = on ? '#fff' : 'var(--amber)';
  const step = Math.min(steps.total, steps.done + 1);
  return (
    <div style={style}>
      <div role="progressbar" aria-label="Catch-up days" aria-valuemin={0} aria-valuemax={steps.total} aria-valuenow={steps.done} style={{ display: 'flex', gap: 4 }}>
        {Array.from({ length: steps.total }, (_, i) => {
          const w = i < steps.done ? 100 : i === steps.done ? steps.cur * 100 : 0;
          return (
            <div key={i} style={{ flex: 1, height: 6, borderRadius: 999, background: track, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${w}%`, background: fill, borderRadius: 999, transition: 'width .5s cubic-bezier(.2,.8,.2,1)' }} />
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6, fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600, color: on ? '#fff' : 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
        <span>Day {step} of {steps.total}{step === steps.total && steps.ownLast ? ' · today' : ''}</span>
        <span style={{ fontWeight: 500, opacity: on ? 0.85 : 1 }}>{steps.day ? `${steps.read}/${steps.day.count} pages` : ''}</span>
      </div>
    </div>
  );
}

// ── Continue-reading progress card ────────────────────────────
export function ProgressCard({ book, page, total, onClick, style = {} }) {
  page = Math.max(0, Math.min(total, page));
  const pct = Math.min(100, Math.round((page / Math.max(1, total)) * 100));
  return (
    <button onClick={onClick} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 12, borderRadius: 20, border: '1px solid var(--line)', background: 'var(--surface)', cursor: 'pointer', textAlign: 'left', width: '100%', ...style }}>
      <BookCover book={book} w={56} radius={7} style={{ boxShadow: 'none' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 16, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', letterSpacing: -0.2 }}>{book.title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{book.author && book.author !== 'PDF' && book.author !== 'On this phone' ? `By ${book.author}` : (book.paper ? 'Physical book' : 'On this phone')}</div>
        <div style={{ margin: '12px 0 8px' }}><ProgressBar value={pct} height={5} fill="var(--ink)" /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
          <span>{pct}% complete</span><span>Page {Math.max(1, page)} of {total}</span>
        </div>
      </div>
    </button>
  );
}
