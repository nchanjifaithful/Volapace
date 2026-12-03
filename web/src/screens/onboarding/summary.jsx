// Plan review (Summary) and Plan ready (Welcome).

import React from 'react';
import { MONTHS, WDAYS, dayISO, fmt12, fmtDate, shiftDay, shortRange } from '../../core/dates.js';
import { plural } from '../../core/format.js';
import { currentBook, useChapters } from '../../core/library.js';
import { REST_LABEL, chShort, planDates, planDays, planOf, planSchedule, planUnit, restDaysOf } from '../../core/plan.js';
import { TODAY } from '../../core/platform.js';
import { notifyOf } from '../../core/settings.js';
import { CalCell, PlanCalendar, PlanMilestones } from '../schedule.jsx';
import { BookCover } from '../../ui/covers.jsx';
import { ScreenTop } from '../../ui/layout.jsx';
import { Brand } from '../../ui/logo.jsx';
import { Button, Icon, SP, SectionHead, TextBtn, fireConfetti } from '../../ui/theme.jsx';

// ── Summary (Step 4 of 4): the whole plan on one screen, before it starts ──
export function SummaryScreen({ ctx, update, go, back }) {
  const plan = planOf(ctx);
  const cur = currentBook(ctx);
  const rest = restDaysOf(ctx);
  const n = notifyOf(ctx);
  const chs = useChapters();
  const sched = planSchedule(ctx);
  const dates = planDates(ctx, sched);
  const finish = dates[dates.length - 1] || TODAY;
  const isTime = plan.goalType === 'time', byCh = plan.goalType === 'chapters' && chs.length > 0;
  const start = () => { update({ planDraft: false, draftPrev: undefined, planStartDate: dayISO(TODAY), planAnchor: { date: dayISO(TODAY), done: 0 } }); go('welcome'); };
  // the first six calendar days: reading days carry what to read, rest days are marked
  const byDay = new Map(dates.map((d, i) => [dayISO(d), i]));
  const strip = Array.from({ length: 6 }, (_, k) => {
    const d = shiftDay(TODAY, k), i = byDay.has(dayISO(d)) ? byDay.get(dayISO(d)) : -1;
    return { d, i, rest: i < 0 && rest.includes(d.getDay()) && d <= finish, after: i < 0 && d > finish };
  });
  const finishShown = strip.some(s => s.i === sched.length - 1);
  const dayLabel = (s) => isTime ? `${plan.minutes} min` : byCh ? chShort(s.from, s.to, chs) : s.from === s.to ? `p. ${s.from}` : `p. ${s.from}–${s.to}`;
  const perDay = isTime ? `${plan.minutes} min a day` : byCh ? `${plural(ctx.chPerDay || 1, 'chapter')} a day` : `${plan.ppd} a day`;
  const row = (icon, label, value, onClick, last) => {
    const Tag = onClick ? 'button' : 'div';
    return (
      <Tag onClick={onClick} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', border: 'none', borderBottom: last ? 'none' : '1px solid var(--line)', background: 'transparent', cursor: onClick ? 'pointer' : 'default', textAlign: 'left', fontFamily: 'var(--font-ui)', boxSizing: 'border-box' }}>
        <Icon name={icon} size={18} style={{ color: 'var(--ink-2)', flexShrink: 0 }} />
        <span style={{ flex: 1, fontSize: 14, color: 'var(--ink-2)' }}>{label}</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)', textAlign: 'right' }}>{value}</span>
        {onClick ? <Icon name="chevronRight" size={16} style={{ color: 'var(--ink-3)', flexShrink: 0 }} /> : <span style={{ width: 16, flexShrink: 0 }} />}
      </Tag>
    );
  };
  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 24px)', boxSizing: 'border-box' }}>
      <ScreenTop back={back} step="Step 4 of 4" title="Your reading plan" />

      {/* the book */}
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '14px 16px', borderRadius: 'var(--card-radius)', background: 'var(--sage)', color: '#fff', marginBottom: SP.section }}>
        <BookCover book={cur.book} w={44} radius={6} style={{ boxShadow: 'none' }} />
        <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
          <div style={{ fontSize: 13, fontWeight: 500, opacity: 0.85 }}>{ctx.mode || 'Custom'} pace &middot; {ctx.hasPdf ? 'PDF' : 'Physical book'}</div>
          <div style={{ fontWeight: 600, fontSize: 20, letterSpacing: -0.4, lineHeight: 1.15, marginTop: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>{plan.title}</div>
          <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{plural(plan.reading, 'page')}</div>
        </div>
      </div>

      {/* the first days, as a strip */}
      <SectionHead title="Your plan" action={plural(plan.days, 'reading day')} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
        {strip.map((s, k) => {
          const today = k === 0 && s.i === 0, fin = s.i === sched.length - 1 && !today;
          return (
            <div key={k} style={{ height: 78, borderRadius: 14, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, fontFamily: 'var(--font-ui)',
              background: today ? 'var(--sage)' : s.i >= 0 ? 'var(--fill)' : 'transparent',
              border: fin ? '1.5px solid var(--ink)' : s.rest ? '1.5px dashed var(--dash)' : '1.5px solid transparent', opacity: s.after ? 0.4 : 1 }}>
              <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', color: today ? 'rgba(255,255,255,0.85)' : 'var(--ink-3)' }}>{WDAYS[s.d.getDay()]}</span>
              <span style={{ fontSize: 18, fontWeight: 600, color: today ? '#fff' : s.i >= 0 ? 'var(--ink)' : 'var(--ink-3)', fontVariantNumeric: 'tabular-nums' }}>{s.d.getDate()}</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: today ? 'rgba(255,255,255,0.85)' : 'var(--ink-2)', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 2px' }}>{s.i >= 0 ? dayLabel(sched[s.i]) : s.rest ? 'Rest' : ''}</span>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, marginBottom: SP.section, fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-3)' }}>
        <span>Starts today</span><span>{finishShown ? 'Finish' : `Finishes ${fmtDate(finish)}`}</span>
      </div>

      {/* what it's made of; tap to change */}
      <div style={{ borderRadius: 'var(--card-radius)', border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
        {row(isTime ? 'clock' : 'pages', isTime ? 'Reading time' : byCh ? 'Reading' : 'Reading pages', perDay, () => go('pace'))}
        {row('calendar', 'Rest days', rest.length ? REST_LABEL(rest).replace(' free', '') : 'None', () => go('reminders'))}
        {row('bell', 'Daily reminder', n.on ? fmt12(n.time) : 'Off', () => go('reminders'))}
        {row('flag', 'Done', fmtDate(finish), null, true)}
      </div>

      <div style={{ flex: 1, minHeight: 20 }} />
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', textAlign: 'center', marginBottom: 10 }}>You can change any of this later.</div>
      <Button full variant="accent" icon="check" onClick={start}>Start my reading journey</Button>
      <TextBtn onClick={() => go('pace')} style={{ width: '100%', marginTop: 6 }}>Change pace</TextBtn>
    </div>
  );
}

// ── Plan ready: the plan comes together, then the journey begins ──
// Short plans show the whole calendar with each day's amount; long ones show the first week and four
// milestones along the way. The cards rise in one after another, then confetti.
export function WelcomeScreen({ ctx, go, hostRef }) {
  const plan = planOf(ctx);
  const cur = currentBook(ctx);
  const chs = useChapters();
  const sched = planSchedule(ctx);
  const { cells, dates, first, last } = planDays(ctx, sched);
  const unit = planUnit(ctx, chs);
  const finish = last || TODAY;
  const [stage, setStage] = React.useState(0);
  React.useEffect(() => {
    const t = [setTimeout(() => setStage(1), 150), setTimeout(() => setStage(2), 550), setTimeout(() => setStage(3), 1100)];
    return () => t.forEach(clearTimeout);
  }, []);
  React.useEffect(() => { if (stage === 3 && hostRef && hostRef.current) fireConfetti(hostRef.current); }, [stage]);
  const begin = () => go(ctx.hasPdf ? 'reader' : 'book');
  const show = (n) => ({ opacity: stage >= n ? 1 : 0, transform: stage >= n ? 'none' : 'translateY(12px)', transition: 'all .5s cubic-bezier(.2,.8,.2,1)' });
  const weeks = first ? Math.ceil((((first.getDay() + 6) % 7) + cells.length) / 7) : 1;
  const long = weeks > 5;
  const span = first ? Math.round((finish - first) / 864e5) + 1 : 1;
  const W = ['One', 'Two', 'Three', 'Four', 'Five'];
  const headline = span % 7 === 0 && span / 7 <= 5 ? `${W[span / 7 - 1]} week${span === 7 ? '' : 's'} to the finish line` : `${plural(plan.days, 'day')} to the finish line`;
  const d0 = sched[0] || { from: 1, to: 1, count: 1 };
  const isTime = unit.kind === 'time', byCh = unit.kind === 'chapters';
  const chTotal = byCh ? chs.filter(c => c.page >= (plan.list[0] || 1) && c.page <= (plan.list[plan.list.length - 1] || plan.pages)).length : 0;
  const todayAmount = isTime ? `${plan.minutes} minutes` : byCh ? plural(ctx.chPerDay || 1, 'chapter') : plural(d0.count, 'page');
  const todayRange = isTime ? `p. ${d0.from}–${d0.to}` : byCh ? chShort(d0.from, d0.to, chs) : `p. ${d0.from}–${d0.to}`;
  const stat = (v, l, k) => (
    <div key={k} style={{ textAlign: 'center', borderLeft: k ? '1px solid var(--line)' : 'none', padding: '2px 4px' }}>
      <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 19, color: 'var(--ink)', letterSpacing: -0.4, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v}</div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)', marginTop: 2 }}>{l}</div>
    </div>
  );
  const firstWeek = cells.slice(0, 7);
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: 'calc(var(--sat) + 12px) 20px calc(var(--sab) + 20px)', boxSizing: 'border-box', background: 'var(--cream)', overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'center', minHeight: 40, alignItems: 'center', ...show(1) }}><Brand logo={28} size={24} /></div>

      <div style={{ marginTop: 14, marginBottom: 14, ...show(1) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12.5, color: 'var(--sage)' }}><Icon name="flame" size={14} />Day 1 of {plan.days}</div>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 30, lineHeight: 1.1, letterSpacing: -0.6, color: 'var(--ink)', margin: '4px 0 0' }}>Your plan starts today</h1>
      </div>

      {/* the book, and today's reading */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 14, borderRadius: 'var(--card-radius)', background: 'var(--sage)', color: '#fff', marginBottom: 12, ...show(1) }}>
        <BookCover book={cur.book} w={long ? 92 : 76} radius={8} style={{ boxShadow: 'none', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
          <div style={{ fontSize: 12.5, fontWeight: 500, opacity: 0.85 }}>{ctx.hasPdf ? 'PDF' : 'Physical book'}</div>
          <div style={{ fontWeight: 600, fontSize: 19, letterSpacing: -0.3, lineHeight: 1.15, marginTop: 2, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>{plan.title}</div>
          <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 12, background: 'var(--surface)', color: 'var(--ink-2)', fontSize: 13.5, fontWeight: 500, lineHeight: 1.35 }}>
            Today: <b style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>{todayAmount}</b> ({todayRange})
          </div>
        </div>
      </div>

      {/* the plan */}
      <div style={{ padding: 14, borderRadius: 'var(--card-radius)', border: '1px solid var(--line)', background: 'var(--surface)', ...show(2) }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 12, fontFamily: 'var(--font-ui)' }}>
          <span style={{ fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{headline}</span>
          {first && <span style={{ fontSize: 12.5, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>{shortRange(first, finish)}</span>}
        </div>
        {!long ? <>
          <PlanCalendar cells={cells} unit={unit} sched={sched} h={44} />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-3)' }}>
            <span>{unit.per}</span><span>Finish {fmtDate(finish)}</span>
          </div>
        </> : <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8, fontFamily: 'var(--font-ui)' }}>
            <span style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink)' }}>First week</span>
            <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>{isTime ? `${plan.minutes} min a day` : byCh ? `${plural(ctx.chPerDay || 1, 'chapter')} a day` : `${plural(plan.ppd, 'page')} a day`}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
            {firstWeek.map((c, k) => (
              <div key={k}>
                <CalCell c={c} h={50} label={c.i >= 0 ? unit.day(sched[c.i]) : ''} />
                <div style={{ textAlign: 'center', marginTop: 4, fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: k === 0 ? 600 : 500, color: k === 0 ? 'var(--sage)' : 'var(--ink-3)' }}>{k === 0 ? 'Today' : WDAYS[c.date.getDay()].slice(0, 2)}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '16px 0 6px', fontFamily: 'var(--font-ui)' }}>
            <span style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink)' }}>The road ahead</span>
            <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>Every {plural(Math.max(1, Math.round(plan.days / 4)), 'day')}</span>
          </div>
          <PlanMilestones sched={sched} dates={dates} />
        </>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          {[[byCh ? chTotal : plan.reading, byCh ? (chTotal === 1 ? 'chapter' : 'chapters') : (plan.reading === 1 ? 'page' : 'pages')],
            [plan.days, plan.days === 1 ? 'reading day' : 'reading days'],
            [`${MONTHS[finish.getMonth()]} ${finish.getDate()}`, 'finish line']].map(([v, l], k) => stat(v, l, k))}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 16 }} />
      <div style={show(3)}>
        <Button full icon="arrowRight" disabled={stage < 3} onClick={begin}>{ctx.hasPdf ? 'Read Day 1' : 'Open my plan'}</Button>
        <TextBtn onClick={() => go('today')} style={{ width: '100%', marginTop: 6 }}>Go to Today</TextBtn>
      </div>
    </div>
  );
}
