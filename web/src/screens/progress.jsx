// Progress: streak, goal calendar, yearly goal, time invested and reading habits.

import React from 'react';
import { MONTH_ABBR, dayISO, shiftDay } from '../core/dates.js';
import { fmtTime, plural, timeParts } from '../core/format.js';
import { Lib } from '../core/library.js';
import { activeBooks } from '../core/plan.js';
import { TODAY } from '../core/platform.js';
import { firstActiveDay, lifetimeStats, logDay, monthsMet, rangeStats, readingPace, todayMinutes, weekStart } from '../core/stats.js';
import { doneSet } from '../core/streak.js';
import { YearGoalSheet } from './profile-sheets.jsx';
import { LegendDot } from './schedule.jsx';
import { H1, HowItWorks, SCREEN_PAD } from '../ui/layout.jsx';
import { Button, Chip, Icon, IconBtn, ProgressBar, READ_GREEN, Ring, SP, SectionHead, TextBtn } from '../ui/theme.jsx';

// ════════════════════════════════════════════════════════════
// PROGRESS — every figure comes from the local history (core/stats.js)
// ════════════════════════════════════════════════════════════
function GoalCalendar({ range, ctx }) {
  const set = doneSet(ctx);
  const day = (i) => shiftDay(TODAY, -i);
  // 3 = goal met, 1 = read but goal not met, 0 = nothing
  const level = (d) => { const iso = dayISO(d); if (set.has(iso)) return 3; const x = logDay(ctx, iso); return x && (x.s >= 60 || x.p > 0) ? 1 : 0; };
  const cell = (lv, extra = {}) => ({ borderRadius: 8, background: lv === 0 ? 'var(--fill)' : `color-mix(in srgb, var(--sage) ${25 + lv * 25}%, var(--surface))`, ...extra });

  if (range === 'week') {
    const mon = weekStart();
    const days = Array.from({ length: 7 }, (_, k) => shiftDay(mon, k));
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {days.map((d, k) => {
          const done = set.has(dayISO(d)), today = dayISO(d) === dayISO(TODAY), future = d > TODAY;
          return (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: future ? 0.45 : 1 }}>
              <span style={{ fontFamily: 'var(--font-ui)', fontSize: 11, color: 'var(--ink-3)' }}>{'MTWTFSS'[k]}</span>
              <div style={{ width: '100%', aspectRatio: '1 / 1.25', borderRadius: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
                background: done ? 'var(--sage)' : 'var(--fill)', color: done ? '#fff' : 'var(--ink)', border: today && !done ? '1.5px dashed var(--ink-3)' : '1.5px solid transparent' }}>
                <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 16 }}>{d.getDate()}</span>
                {done ? <Icon name="check" size={14} weight="bold" /> : <span style={{ height: 13 }} />}
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  if (range === 'month') {
    const y = TODAY.getFullYear(), mo = TODAY.getMonth(), last = new Date(y, mo + 1, 0).getDate();
    const lead = (new Date(y, mo, 1).getDay() + 6) % 7; // blanks before the 1st (weeks start Monday)
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {'MTWTFSS'.split('').map((l, k) => <div key={'l' + k} style={{ textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 11, color: 'var(--ink-3)', marginBottom: 2 }}>{l}</div>)}
        {Array.from({ length: lead }, (_, k) => <div key={'b' + k} />)}
        {Array.from({ length: last }, (_, k) => {
          const d = new Date(y, mo, k + 1), future = d > TODAY, today = k + 1 === TODAY.getDate();
          return <div key={k} title={d.toDateString()} style={cell(future ? 0 : level(d), { aspectRatio: '1', opacity: future ? 0.45 : 1, outline: today ? '1.5px solid var(--ink)' : 'none', outlineOffset: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 500, color: !future && level(d) >= 2 ? '#fff' : 'var(--ink-3)' })}>{k + 1}</div>;
        })}
      </div>
    );
  }
  const met = monthsMet(ctx);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
      {met.map((v, i) => (
        <div key={i} style={{ padding: '10px 10px 8px', borderRadius: 12, background: v == null ? 'var(--fill)' : `color-mix(in srgb, var(--sage) ${15 + v * 0.75}%, var(--surface))`, color: v != null && v > 55 ? '#fff' : 'var(--ink)', opacity: v == null ? 0.55 : 1, outline: i === TODAY.getMonth() ? '1.5px solid var(--ink)' : 'none', outlineOffset: 1 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, fontWeight: 500 }}>{MONTH_ABBR[i]}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 600, marginTop: 6 }}>{v == null ? '–' : v + '%'}</div>
        </div>
      ))}
    </div>
  );
}

export function ProgressScreen({ ctx = {}, go, update, openModal, closeModal }) {
  const [range, setRange] = React.useState('week');
  // nothing read yet: one clear empty state instead of a page of zeros
  const fresh = !Object.keys(ctx.log || {}).length && !(ctx.doneDates || []).length && !(ctx.finished || []).length;
  const R = React.useMemo(() => rangeStats(ctx, range), [ctx.log, ctx.finished, range]);
  const life = lifetimeStats(ctx);
  const sum = R.summary || { pages: life.pages, secs: life.secs, books: life.books };
  const tp = timeParts(sum.secs);
  const [sel, setSel] = React.useState(null);
  const bars = R.bars, maxV = Math.max(0.0001, ...bars.map(d => d.v));
  const anyBar = bars.some(d => d.v > 0);
  const curIdx = range === 'year' ? TODAY.getMonth() : range === 'week' ? (TODAY.getDay() + 6) % 7 : Math.floor((TODAY.getDate() - 1) / 7);
  const selIdx = sel == null || sel >= bars.length ? curIdx : sel;
  const selBar = bars[selIdx];
  const set = doneSet(ctx);
  // "3/5 days" counts only the days since you started, never the days before you had the app
  const fa = firstActiveDay(ctx), since = fa ? Math.floor((TODAY - new Date(fa + 'T00:00:00')) / 864e5) + 1 : 0;
  const span = Math.min(since, range === 'week' ? Math.round((TODAY - weekStart()) / 864e5) + 1 : range === 'month' ? TODAY.getDate() : 0);
  const metDays = span ? Array.from({ length: span }, (_, i) => set.has(dayISO(shiftDay(TODAY, -i)))).filter(Boolean).length : null;
  const pickRange = (k) => { setRange(k); setSel(null); };
  const tm = todayMinutes(ctx);
  const timePlans = activeBooks(ctx).filter(b => b.plan.goalType === 'time');
  // a target only when there is one: the minutes of time-based plans; otherwise none is made up
  const minTarget = timePlans.length ? timePlans.reduce((n, b) => n + (b.plan.minutes || 0), 0) : null;
  const target = tm.hasAvg ? tm.avg : minTarget;
  const pace = readingPace(ctx);
  // the time chart: totals, the daily average so far, and where a real target sits
  const rangeName = range === 'week' ? 'This week' : range === 'month' ? 'This month' : 'This year';
  const rangeWord = rangeName.toLowerCase();
  const totMins = Math.round(sum.secs / 60);
  const totalLabel = totMins < 120 ? { n: totMins, unit: 'min' } : { n: String(Math.round(totMins / 6) / 10), unit: 'h' };
  const elapsed = range === 'week' ? Math.round((TODAY - weekStart()) / 864e5) + 1 : range === 'month' ? TODAY.getDate() : Math.floor((TODAY - new Date(TODAY.getFullYear(), 0, 1)) / 864e5) + 1;
  const fa0 = firstActiveDay(ctx), sinceStart = fa0 ? Math.floor((TODAY - new Date(fa0 + 'T00:00:00')) / 864e5) + 1 : 0;
  const avgDay = totMins > 0 ? Math.round(totMins / Math.max(1, Math.min(elapsed, sinceStart || elapsed))) : null;
  // colours: red is now (today, this week, this month); green is the best one before it; the rest are ink
  const bestIdx = bars.reduce((k, d, i) => i < curIdx && d.v > 0 && (k < 0 || d.v > bars[k].v) ? i : k, -1);
  const chartMax = Math.max(1, ...bars.map(d => d.v), range === 'week' && target ? target * 60 * 1.25 : 0);
  const targetTop = range === 'week' && target ? target * 60 / chartMax * 100 : null;
  const DAYNAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const barName = (i) => range === 'week' ? DAYNAMES[i] : range === 'month' ? `Week ${i + 1}` : new Date(TODAY.getFullYear(), i, 1).toLocaleDateString(undefined, { month: 'long' });
  const shortTime = (v) => { const m = Math.round(v / 60); return m === 0 ? '0' : m < 60 ? `${m}m` : `${Math.round(m / 6) / 10}h`; };
  const cheer = range === 'year'
    ? (() => {
        // pace counts from when you started (this year's first recorded day, not January 1), and only
        // once there are two weeks to judge by; before that there's no ahead/behind to show
        const y0 = new Date(TODAY.getFullYear(), 0, 1), y1 = new Date(TODAY.getFullYear(), 11, 31);
        const f = firstActiveDay(ctx), from = f && new Date(f + 'T00:00:00') > y0 ? new Date(f + 'T00:00:00') : y0;
        const gone = Math.floor((TODAY - from) / 864e5) + 1, span = Math.floor((y1 - from) / 864e5) + 1;
        const judged = !!f && gone >= 14;
        const exp = judged ? life.goal * gone / span : null; const diff = judged ? life.books - exp : 0;
        return { title: `${life.books} of ${life.goal} books this year`, sub: life.books >= life.goal ? 'Goal reached. Anything more is a bonus.' : `${life.goal - life.books} to go.${!judged ? '' : Math.abs(diff) < 0.5 ? ' Right on pace.' : diff > 0 ? ` ${diff.toFixed(1)} books ahead of pace.` : ` ${(-diff).toFixed(1)} books behind pace.`}`, pct: (life.books / life.goal) * 100, marker: judged ? (exp / life.goal) * 100 : null, edit: true }; })()
    : (() => {
        const word = range === 'week' ? 'this week' : 'this month', last = R.prevLabel;
        const d = sum.pages - R.prev;
        const sub = sum.pages === 0 && R.prev === 0 ? 'Pages you read or record show up here.'
          : R.prev === 0 ? `Your first ${range} on record.`
          : d > 0 ? `${d} more than ${last}.` : d === 0 ? `Same as ${last}.` : `${-d} fewer than ${last}.`;
        return { title: `${sum.pages.toLocaleString()} ${sum.pages === 1 ? 'page' : 'pages'} ${word}`, sub, pct: R.prev ? Math.min(100, (sum.pages / (R.prev * 1.2)) * 100) : sum.pages ? 100 : 0 };
      })();

  return (
    <div style={SCREEN_PAD}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 16 }}>
        <h1 style={H1}>Progress</h1>
        {set.size > 0 && <IconBtn name="share" label="Share your streak card" onClick={() => go('streak')} />}
      </div>
      {!fresh && <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[['week', 'This week'], ['month', 'This month'], ['year', 'This year']].map(([k, l]) => <Chip key={k} on={range === k} onClick={() => pickRange(k)}>{l}</Chip>)}
      </div>}

      {fresh ? <ProgressEmpty go={go} /> : (
      <div key={range} style={{ animation: 'fadeUp .28s cubic-bezier(.2,.8,.2,1)' }}>
        {life.streak > 0 && (
        <button onClick={() => go('streak')} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', cursor: 'pointer', padding: 16, borderRadius: 'var(--card-radius)', marginBottom: 12, background: 'var(--sage)', border: 'none', color: '#fff' }}>
          <div style={{ width: 46, height: 46, borderRadius: 999, background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="flame" size={24} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, letterSpacing: -0.3 }}>{life.streak}-day streak</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, opacity: 0.85, marginTop: 2 }}>{life.streak >= life.longest ? 'Your longest yet' : `Best is ${plural(life.longest, 'day')}`}</div>
          </div>
          <span style={{ height: 32, padding: '0 14px', borderRadius: 999, background: '#fff', color: 'var(--sage)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center' }}>Share card</span>
        </button>
        )}

        <PCard>
          <PHead title="Goal calendar" sub={metDays != null ? `${metDays}/${span} goal days` : range === 'year' ? `${TODAY.getFullYear()} · days goal met` : null} />
          <GoalCalendar range={range} ctx={ctx} />
        </PCard>

        {range === 'year' && (
          <PCard>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15.5, color: 'var(--ink)', letterSpacing: -0.2 }}>{cheer.title}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.4 }}>{cheer.sub}</div>
            <div style={{ marginTop: 12, position: 'relative' }}>
              <ProgressBar value={cheer.pct} height={6} />
              {cheer.marker != null && <div title="Where you should be today" style={{ position: 'absolute', left: `${Math.min(100, cheer.marker)}%`, top: -3, width: 2, height: 12, borderRadius: 1, background: 'var(--ink)' }} />}
            </div>
            <TextBtn onClick={() => openModal(<YearGoalSheet close={closeModal} value={life.goal} done={life.books} onSave={v => update({ yearGoal: v })} />)} style={{ padding: 0, marginTop: 12, color: 'var(--ink)' }}>Change goal</TextBtn>
          </PCard>
        )}

        {/* time: a track per day (week), week (month) or month (year), filling from the bottom */}
        <SectionHead title="Time invested" style={{ marginTop: 8 }} />
        <PCard style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 14, fontFamily: 'var(--font-ui)' }}>
            <span style={{ fontSize: 13.5, color: 'var(--ink-2)' }}><b style={{ fontWeight: 600, fontSize: 22, color: 'var(--ink)', letterSpacing: -0.4 }}>{totalLabel.n}</b> {totalLabel.unit} {rangeWord}</span>
            {/* with a dashed line on the chart, this names it (your daily average, or your plans' daily target) */}
            {targetTop != null
              ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}><span style={{ width: 14, borderTop: '1.5px dashed var(--ink-3)' }} />{tm.hasAvg ? 'Daily average' : 'Daily target'} <b style={{ fontWeight: 600, color: 'var(--ink)' }}>{target} min</b></span>
              : avgDay != null && <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>{avgDay} min a day on average</span>}
          </div>
          <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${bars.length}, 1fr)`, gap: range === 'year' ? 4 : 6, alignItems: 'end' }}>
            {bars.map((d, i) => {
              const future = i > curIdx, cur = i === curIdx, on = anyBar && selIdx === i && !future;
              const h = d.v ? Math.max(6, d.v / chartMax * 100) : 0;
              const fill = cur ? 'var(--sage)' : i === bestIdx ? READ_GREEN : 'var(--ink)';
              return (
                <button key={i} onClick={() => !future && setSel(i)} aria-label={`${barName(i)}: ${fmtTime(d.v)}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: 0, cursor: future ? 'default' : 'pointer', minWidth: 0 }}>
                  <span style={{ height: 14, fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 600, color: cur ? 'var(--sage)' : 'var(--ink-2)', whiteSpace: 'nowrap' }}>{future ? '' : shortTime(d.v)}</span>
                  <div style={{ position: 'relative', width: '100%', maxWidth: range === 'year' ? 24 : 48, height: 100, borderRadius: 10, background: future ? 'transparent' : 'var(--fill)', border: future ? '1px solid var(--line)' : 'none', boxSizing: 'border-box', overflow: 'hidden', outline: on && !cur ? '1.5px solid var(--ink)' : 'none', outlineOffset: 1 }}>
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${h}%`, background: fill, borderRadius: 10, transformOrigin: 'bottom', animation: `barRise .5s cubic-bezier(.2,.8,.2,1) ${i * 0.03}s both` }} />
                  </div>
                  <span style={{ fontFamily: 'var(--font-ui)', fontSize: range === 'year' ? 9.5 : 11, fontWeight: cur ? 600 : 500, color: cur ? 'var(--sage)' : 'var(--ink-3)' }}>{range === 'year' ? d.m[0] : d.m}</span>
                </button>
              );
            })}
            {targetTop != null && (
              <div style={{ position: 'absolute', left: 0, right: 0, top: 20 + (100 - targetTop), borderTop: '1.5px dashed var(--ink-3)', pointerEvents: 'none' }}>
                <span style={{ position: 'absolute', right: 0, top: -16, fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 600, color: 'var(--ink-2)', background: 'var(--surface)', padding: '0 2px' }}>{target}m</span>
              </div>
            )}
          </div>
          {/* the key: what the colors and the dashed line mean */}
          {anyBar && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 12, fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)' }}>
              <LegendDot color="var(--sage)" label={range === 'week' ? 'Today' : range === 'month' ? 'This week' : 'This month'} />
              {bestIdx >= 0 && <LegendDot color={READ_GREEN} label={range === 'week' ? 'Best day' : range === 'month' ? 'Best week' : 'Best month'} />}
              <LegendDot color="var(--ink)" label={range === 'week' ? 'Other days' : range === 'month' ? 'Other weeks' : 'Other months'} />
            </div>
          )}
          <div key={range + selIdx} style={{ marginTop: 12, fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', animation: 'fadeUp .25s' }}>
            {anyBar ? <>{barName(selIdx)} &middot; {fmtTime(selBar.v)}{selBar.top && <> &middot; Mostly <i style={{ color: 'var(--ink)', fontWeight: 600 }}>{selBar.top}</i></>}</>
              : <>No reading time yet. Time spent in the reader shows up here.</>}
          </div>
        </PCard>


        {/* today's minutes (This week only), against a real target only: your daily average, or your time-based plans */}
        {range === 'week' && <PCard style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px' }}>
          {target && tm.mins > 0 && tm.mins >= target
            ? <div key="hit" style={{ width: 36, height: 36, borderRadius: 999, background: READ_GREEN, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, animation: 'pop .4s cubic-bezier(.2,1.4,.4,1)' }}><Icon name="check" size={20} weight="bold" /></div>
            : <Ring value={target ? Math.min(100, tm.mins / Math.max(1, target) * 100) : 0} size={36} stroke={4}><Icon name="clock" size={14} style={{ color: 'var(--ink)' }} /></Ring>}
          <div style={{ flex: 1, fontFamily: 'var(--font-ui)' }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{tm.mins} min today</div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 1 }}>
              {!target ? 'Your daily average shows after a day of reading'
                : !tm.hasAvg ? (tm.mins >= minTarget ? `Past today’s ${minTarget}-minute target` : `${minTarget - tm.mins} min to today’s ${minTarget}-minute target`)
                : tm.diff > 0 ? <><b style={{ color: READ_GREEN, fontWeight: 600 }}>+{tm.diff} min</b> over your daily average</>
                : tm.diff === 0 ? 'Right on your daily average'
                : <>{-tm.diff} min under your daily average of {tm.avg}</>}
            </div>
          </div>
        </PCard>}

        {/* this week / month / year: three figures as rows */}
        <SectionHead title={rangeName} style={{ marginTop: 8 }} />
        <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--fill)', padding: '2px 14px' }}>
          {[['pages', 'Pages read', sum.pages.toLocaleString()], ['clock', 'Time reading', tp.n, tp.short], ['bookCheck', 'Books finished', sum.books]].map(([ic, l, v, u], k) => (
            <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 48, borderBottom: k < 2 ? '1px solid var(--line)' : 'none' }}>
              <span style={{ width: 30, height: 30, borderRadius: 999, background: 'var(--surface)', color: 'var(--ink-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={ic} size={16} /></span>
              <span style={{ flex: 1, fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 14, color: 'var(--ink-2)' }}>{l}</span>
              <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 18, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums', letterSpacing: -0.3 }}>{v}{u ? <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)' }}> {u}</span> : null}</span>
            </div>
          ))}
        </div>
        {range !== 'year' && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', margin: '8px 2px 0' }}>{cheer.sub}</div>}

        <SectionHead title="Reading habits" style={{ marginTop: SP.section }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={bento}>
            <StatHead icon="bolt" label="Reading speed" />
            {/* no figure until it's real: a dash, no unit */}
            <div style={{ ...bigNum, color: pace.pph != null ? 'var(--ink)' : 'var(--ink-3)' }}>{pace.pph != null ? <>{pace.pph}<span style={unitStyle}> pg/hr</span></> : '–'}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 8 }}>{pace.pph != null ? 'Pages per hour in the reader' : 'Shows after 10 minutes in the reader'}</div>
          </div>
          <div style={bento}>
            <StatHead icon="clock" label="Session length" />
            <div style={{ ...bigNum, color: pace.session != null ? 'var(--ink)' : 'var(--ink-3)' }}>{pace.session != null ? <>{pace.session}<span style={unitStyle}> min</span></> : '–'}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 8 }}>{pace.session != null ? 'Average session length' : 'Shows after your first session'}</div>
          </div>
        </div>
      </div>)}
    </div>
  );
}

// Before the first page: what this tab will show, and the way to get there
function ProgressEmpty({ go }) {
  const has = Lib.list().length > 0;
  return (
    <div style={{ animation: 'fadeUp .28s cubic-bezier(.2,.8,.2,1)' }}>
      <div style={{ textAlign: 'center', padding: '28px 12px 24px' }}>
        <div style={{ width: 64, height: 64, borderRadius: 999, background: 'var(--sage-soft)', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}><Icon name="chart" size={28} /></div>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 19, color: 'var(--ink)', letterSpacing: -0.3 }}>Your progress starts with your first page</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.45 }}>Every number here comes from your own reading, so it fills in as you go.</div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
          <Button icon={has ? 'book' : 'plus'} onClick={() => go(has ? 'today' : 'upload')}>{has ? 'Go to Today' : 'Add a book'}</Button>
        </div>
      </div>
      <HowItWorks title="What you’ll see here" numbered={false} steps={[
        ['flame', 'Your streak', 'Days in a row you meet your reading goal'],
        ['clock', 'Time invested', 'Minutes in the reader, day by day'],
        ['pages', 'Pages and books', 'What you read this week, month and year'],
      ]} />
    </div>
  );
}

const bento = { padding: 16, borderRadius: 16, background: 'var(--fill)' };

const bigNum = { fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', lineHeight: 1, letterSpacing: -0.8 };

const unitStyle = { fontSize: 14, fontWeight: 500, color: 'var(--ink-2)', letterSpacing: 0 };

function PCard({ children, style = {} }) {
  return <div style={{ padding: 16, borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', marginBottom: 12, ...style }}>{children}</div>;
}

function PHead({ title, sub }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
      <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15.5, color: 'var(--ink)' }}>{title}</span>
      {sub && <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)' }}>{sub}</span>}
    </div>
  );
}

function StatHead({ icon, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, color: 'var(--ink-2)' }}>
      <Icon name={icon} size={16} />
      <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 12.5 }}>{label}</span>
    </div>
  );
}
