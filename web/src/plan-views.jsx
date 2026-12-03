// plan-views.jsx — the plan as a calendar: shared by plan review (Summary), Plan ready (Welcome) and the
// book page's Schedule. Everything is computed from the plan (planSchedule) and the phone's own date.

// The date of each plan day. Finished days keep the day they were finished; the next day to read is today
// (tomorrow once today's reading is done); the rest follow on reading days, skipping rest days.
function planDates(ctx, sched = planSchedule(ctx)) {
  const N = sched.length, rest = restDaysOf(ctx);
  const done = ctx.doneDays || 0;
  const f = done < N ? done : N;
  const todayDone = done > 0 && bookDoneToday(ctx);
  return sched.map((d, i) => {
    if (d.doneOn) return new Date(d.doneOn + 'T00:00:00');
    if (i < f) return shiftDay(TODAY, i - f);
    const k = i - f + (todayDone ? 1 : 0);
    return k === 0 ? TODAY : addReadingDays(TODAY, k, rest);
  });
}

// Chapter numbers a day covers, short: "Ch 3" or "Ch 3–4"
function chShort(from, to, chs) {
  if (!chs || !chs.length) return '';
  const idx = (p) => { let k = -1; chs.forEach((c, i) => { if (c.page <= p) k = i; }); return k; };
  const a = Math.max(0, idx(from)), b = idx(to);
  if (b < 0) return '';
  return a === b ? `Ch ${b + 1}` : `Ch ${a + 1}–${b + 1}`;
}

// The plan's unit, for labels on days and in headers
function planUnit(ctx, chs) {
  const plan = planOf(ctx);
  if (plan.goalType === 'time') return { kind: 'time', per: 'Minutes per day', day: () => `${plan.minutes}m` };
  if (plan.goalType === 'chapters' && chs && chs.length) return { kind: 'chapters', per: 'Chapters per day', day: (d) => chShort(d.from, d.to, chs) || `${d.count} pg` };
  return { kind: 'pages', per: 'Pages per day', day: (d) => `${d.count} pg` };
}

const sameDay = (a, b) => a.toDateString() === b.toDateString();
const mondayOf = (d) => shiftDay(d, -((d.getDay() + 6) % 7));
const shortRange = (a, b) => a.getMonth() === b.getMonth() ? `${MONTHS[a.getMonth()]} ${a.getDate()}–${b.getDate()}` : `${MONTHS[a.getMonth()]} ${a.getDate()}–${MONTHS[b.getMonth()]} ${b.getDate()}`;

// Every calendar day the plan spans, with what happens on it.
// { date, i (plan day or -1), status: 'done' | 'skipped' | 'today' | 'upcoming' | 'rest' | null, finish }
function planDays(ctx, sched = planSchedule(ctx)) {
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

// One day in a calendar grid
function CalCell({ c, label, h = 46, faded }) {
  if (!c) return <div style={{ height: h }} />;
  const st = c.status, on = st === 'today', dn = st === 'done';
  const bg = on ? 'var(--sage)' : dn ? 'var(--ink)' : st === 'upcoming' || st === 'skipped' ? 'var(--fill)' : 'transparent';
  const fg = on || dn ? '#fff' : st ? 'var(--ink)' : 'var(--ink-3)';
  const border = c.finish && !on && !dn ? '1.5px solid var(--ink)' : st === 'rest' ? '1.5px dashed var(--dash)' : '1.5px solid transparent';
  return (
    <div style={{ height: h, borderRadius: 12, background: bg, color: fg, border, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, fontFamily: 'var(--font-ui)', opacity: faded ? 0.25 : st === 'skipped' ? 0.5 : 1, transition: 'opacity .2s' }}>
      <span style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{c.date.getDate()}</span>
      {st && <span style={{ fontSize: 9.5, fontWeight: 500, opacity: on || dn ? 0.85 : 1, color: on || dn ? '#fff' : 'var(--ink-2)', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 2px' }}>
        {dn ? 'done' : st === 'rest' ? 'rest' : st === 'skipped' ? 'missed' : label}
      </span>}
    </div>
  );
}

// Mon–Sun calendar of the given cells (empty slots before the first day and after the last)
function PlanCalendar({ cells, unit, sched, h, match }) {
  if (!cells.length) return null;
  const lead = (cells[0].date.getDay() + 6) % 7;
  const slots = [...Array(lead).fill(null), ...cells];
  while (slots.length % 7) slots.push(null);
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5, marginBottom: 6 }}>
        {'MTWTFSS'.split('').map((l, k) => <div key={k} style={{ textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 500, color: 'var(--ink-3)' }}>{l}</div>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
        {slots.map((c, k) => <CalCell key={k} c={c} h={h} faded={!!(c && match && c.i >= 0 && !match(c))} label={c && c.i >= 0 ? unit.day(sched[c.i]) : ''} />)}
      </div>
    </div>
  );
}

// A legend dot and its label
const LegendDot = ({ color, dashed, label }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
    <span style={{ width: 8, height: 8, borderRadius: 999, background: dashed ? 'transparent' : color, border: dashed ? '1px dashed var(--ink-3)' : 'none' }} />{label}
  </span>
);

// Long plans on Plan ready: a milestone at each quarter, written as amounts of the book
function PlanMilestones({ sched, dates }) {
  const N = sched.length;
  if (N < 4) return null;
  const total = sched.reduce((a, d) => a + d.count, 0);
  const at = [Math.round(N / 4), Math.round(N / 2), Math.round(N * 3 / 4), N].map(n => Math.max(1, Math.min(N, n)) - 1);
  const rows = at.map((i, k) => {
    const readTo = sched.slice(0, i + 1).reduce((a, d) => a + d.count, 0);
    const label = k === 3 ? 'Finished' : k === 1 ? 'Half the book' : k === 0 ? `${plural(readTo, 'page')} read` : `${plural(total - readTo, 'page')} left`;
    return { date: dates[i], label, page: sched[i].to, last: k === 3 };
  });
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', left: 52 + 6, top: 14, bottom: 14, width: 2, background: 'var(--fill-2)' }} />
      {rows.map((r, k) => (
        <div key={k} style={{ position: 'relative', display: 'grid', gridTemplateColumns: '52px 14px 1fr auto', alignItems: 'center', columnGap: 10, height: 30, fontFamily: 'var(--font-ui)' }}>
          <span style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: r.last ? 600 : 400 }}>{MONTHS[r.date.getMonth()]} {r.date.getDate()}</span>
          <span style={{ width: 10, height: 10, borderRadius: 999, justifySelf: 'center', background: r.last ? 'var(--ink)' : 'var(--surface)', border: '1.5px solid var(--ink-3)', borderColor: r.last ? 'var(--ink)' : 'var(--ink-3)' }} />
          <span style={{ fontSize: 13.5, color: 'var(--ink)', fontWeight: r.last ? 600 : 400 }}>{r.label}</span>
          <span style={{ height: 22, padding: '0 8px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', fontSize: 11.5, fontWeight: 600, background: r.last ? 'var(--ink)' : 'var(--fill)', color: r.last ? 'var(--cream)' : 'var(--ink-2)' }}>p. {r.page}</span>
        </div>
      ))}
    </div>
  );
}

// ── The book page's Schedule: every day of the plan as a list (by week, or by month for long plans) or
// a calendar (one month at a time for long plans). The choice of list or grid is remembered.
const LONG_WEEKS = 6; // plans spanning more weeks than this are shown month by month
function ScheduleSection({ ctx, chs, go }) {
  const sched = planSchedule(ctx);
  const { cells, dates, first, last } = planDays(ctx, sched);
  const unit = planUnit(ctx, chs);
  const [view, setViewRaw] = React.useState(() => { try { return localStorage.getItem('vp_schedule_view') || 'grid'; } catch (e) { return 'grid'; } });
  const [filter, setFilter] = React.useState('upcoming'); // 'upcoming' | 'done' | 'all'
  const setView = (v) => { setViewRaw(v); try { localStorage.setItem('vp_schedule_view', v); } catch (e) {} };
  if (!cells.length) return null;
  const weeks = Math.ceil((((first.getDay() + 6) % 7) + cells.length) / 7);
  const long = weeks > LONG_WEEKS;
  // months the plan spans, each with its cells and plan days
  const months = [];
  cells.forEach(c => {
    const key = c.date.getFullYear() * 12 + c.date.getMonth();
    let m = months.find(x => x.key === key);
    if (!m) { m = { key, date: new Date(c.date.getFullYear(), c.date.getMonth(), 1), cells: [] }; months.push(m); }
    m.cells.push(c);
  });
  months.forEach(m => { m.days = m.cells.filter(c => c.i >= 0); m.done = m.days.filter(c => c.status === 'done').length; });
  const openRead = (i) => ctx.hasPdf && go ? () => go('reader', { page: sched[i].from }) : null;
  const isDone = (c) => c.status === 'done' || c.status === 'skipped';
  const days = cells.filter(c => c.i >= 0), nDone = days.filter(isDone).length;
  const match = (c) => filter === 'all' || (filter === 'done' ? isDone(c) : !isDone(c));
  const count = (n) => <span style={{ opacity: 0.6, fontWeight: 500 }}>{n}</span>;
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap', overflow: 'hidden' }}>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.2 }}>Schedule</span>
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{plural(sched.length, 'day')} &middot; {shortRange(first, last)}</span>
        </div>
        <Segmented size="sm" value={view} onChange={setView} options={[['grid', null, 'grid', 'Calendar view'], ['list', null, 'list', 'List view']]} />
      </div>
      <Segmented value={filter} onChange={setFilter} style={{ marginBottom: 12 }} options={[['upcoming', <>Upcoming {count(days.length - nDone)}</>, null, 'Upcoming'], ['done', <>Done {count(nDone)}</>, null, 'Done'], ['all', <>All {count(days.length)}</>, null, 'All']]} />
      <div key={view + filter} style={{ animation: 'fadeUp .22s cubic-bezier(.2,.8,.2,1)' }}>
        {view === 'grid'
          ? (long ? <MonthCalendars months={months} unit={unit} sched={sched} match={match} /> : (
            <div>
              <PlanCalendar cells={cells} unit={unit} sched={sched} match={match} />
              <CalLegend />
            </div>))
          : (days.some(match)
            ? (long ? <MonthList months={months} sched={sched} unit={unit} openRead={openRead} match={match} /> : <WeekList cells={cells} sched={sched} openRead={openRead} match={match} />)
            : <div style={{ padding: '14px 16px', borderRadius: 16, background: 'var(--fill)', fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)' }}>{filter === 'done' ? 'Days you finish show up here.' : 'Every day of this plan is done.'}</div>)}
      </div>
    </div>
  );
}

const CalLegend = () => (
  <div style={{ display: 'flex', gap: 14, marginTop: 10, fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)', flexWrap: 'wrap' }}>
    <LegendDot color="var(--ink)" label="Done" /><LegendDot color="var(--sage)" label="Today" /><LegendDot color="var(--fill-2)" label="Upcoming" /><LegendDot dashed label="Rest" />
  </div>
);

// Long plans, calendar: a pill per month (with how much of it is done), then that month
function MonthCalendars({ months, unit, sched, match }) {
  const cur = months.findIndex(m => m.cells.some(c => c.status === 'today')) ;
  const [sel, setSel] = React.useState(cur >= 0 ? cur : Math.max(0, months.findIndex(m => m.done < m.days.length)));
  const m = months[Math.min(sel, months.length - 1)];
  const a = m.days.length ? sched[m.days[0].i].from : null, b = m.days.length ? sched[m.days[m.days.length - 1].i].to : null;
  return (
    <div>
      <HScroll gap={8} style={{ marginBottom: 14 }}>
        {months.map((x, k) => {
          const on = k === sel, pct = x.days.length ? x.done / x.days.length * 100 : 0;
          return (
            <button key={x.key} onClick={() => setSel(k)} style={{ flexShrink: 0, minWidth: 58, height: 40, padding: '0 12px', borderRadius: 999, cursor: 'pointer', border: on ? '1px solid var(--ink)' : '1px solid var(--line)', background: on ? 'var(--ink)' : 'var(--surface)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: on ? 'var(--cream)' : k === cur ? 'var(--sage)' : 'var(--ink)' }}>{MONTHS[x.date.getMonth()]}</span>
              <span style={{ width: 30, height: 3, borderRadius: 999, background: on ? 'rgba(255,255,255,0.3)' : 'var(--track-off)', overflow: 'hidden' }}><span style={{ display: 'block', width: `${pct}%`, height: '100%', background: on ? 'var(--cream)' : 'var(--ink)' }} /></span>
            </button>
          );
        })}
      </HScroll>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 10, fontFamily: 'var(--font-ui)' }}>
        <span style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{m.date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
        <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>{plural(m.days.length, 'reading day')}{a ? ` · p. ${a}–${b}` : ''}</span>
      </div>
      <PlanCalendar cells={m.cells} unit={unit} sched={sched} match={match} />
      <CalLegend />
    </div>
  );
}

// One day in a schedule list
function DayRow({ c, d, openRead, last }) {
  const st = c.status, on = st === 'today', dn = st === 'done', sk = st === 'skipped';
  const fn = !dn && !sk ? openRead(c.i) : null;
  const Tag = fn ? 'button' : 'div';
  return (
    <Tag onClick={fn || undefined} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', border: 'none', borderBottom: last ? 'none' : '1px solid var(--line)', background: on ? 'var(--sage-soft)' : 'transparent', cursor: fn ? 'pointer' : 'default', textAlign: 'left', fontFamily: 'var(--font-ui)', opacity: dn || sk ? 0.55 : 1, boxSizing: 'border-box' }}>
      <div style={{ width: 34, flexShrink: 0, textAlign: 'center' }}>
        <div style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: 0.3, textTransform: 'uppercase', color: on ? 'var(--sage)' : 'var(--ink-3)' }}>{on ? 'Today' : WDAYS[c.date.getDay()]}</div>
        <div style={{ fontSize: 16, fontWeight: 600, color: on ? 'var(--sage)' : 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{c.date.getDate()}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: on ? 'var(--sage)' : 'var(--ink)' }}>Pages {d.from}&ndash;{d.to}</div>
        <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 1 }}>Day {c.i + 1}{sk ? ' · missed' : ''}</div>
      </div>
      {dn ? <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="check" size={13} weight="bold" /></span>
        : <span style={{ fontSize: 13, fontWeight: on ? 600 : 500, color: on ? 'var(--sage)' : 'var(--ink-2)', whiteSpace: 'nowrap' }}>{plural(d.count, 'page')}</span>}
    </Tag>
  );
}

// Short plans, list: one outlined card per week ("This week", "Next week", then dates)
function WeekList({ cells, sched, openRead, match }) {
  const groups = [];
  const thisMon = dayISO(mondayOf(TODAY)), nextMon = dayISO(shiftDay(mondayOf(TODAY), 7));
  cells.filter(c => c.i >= 0 && match(c)).forEach(c => {
    const k = dayISO(mondayOf(c.date));
    let g = groups.find(x => x.k === k);
    if (!g) { g = { k, days: [] }; groups.push(g); }
    g.days.push(c);
  });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {groups.map(g => {
        const a = g.days[0].date, b = g.days[g.days.length - 1].date;
        const name = g.k === thisMon ? 'This week' : g.k === nextMon ? 'Next week' : null;
        return (
          <div key={g.k}>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 500, color: 'var(--ink-2)', margin: '0 2px 8px' }}>{name ? `${name} · ` : ''}{shortRange(a, b)}</div>
            <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
              {g.days.map((c, k) => <DayRow key={c.i} c={c} d={sched[c.i]} openRead={openRead} last={k === g.days.length - 1} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Long plans, list: a row per month that opens to its days (6 at first, then Show all)
function MonthList({ months, sched, openRead, match }) {
  const cur = months.findIndex(m => m.cells.some(c => c.status === 'today'));
  const [open, setOpen] = React.useState(() => new Set([cur >= 0 ? cur : 0]));
  const [all, setAll] = React.useState(() => new Set());
  const flip = (set, k, fn) => { const n = new Set(set); n.has(k) ? n.delete(k) : n.add(k); fn(n); };
  return (
    <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
      {months.map((m, k) => {
        if (!m.days.length) return null;
        const isOpen = open.has(k), finished = m.done === m.days.length;
        const a = sched[m.days[0].i].from, b = sched[m.days[m.days.length - 1].i].to;
        const list = m.days.filter(match);
        if (!list.length) return null;
        const shown = all.has(k) ? list : list.slice(0, 6);
        return (
          <div key={m.key} style={{ borderBottom: k < months.length - 1 ? '1px solid var(--line)' : 'none' }}>
            <button onClick={() => flip(open, k, setOpen)} aria-expanded={isOpen} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-ui)' }}>
              <span style={{ width: 34, fontWeight: 600, fontSize: 14, color: k === cur ? 'var(--sage)' : 'var(--ink)' }}>{MONTHS[m.date.getMonth()]}</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: 'var(--ink-2)' }}>p. {a}&ndash;{b}</span>
              {finished ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: '0 8px', borderRadius: 999, background: 'var(--ok-soft)', color: 'var(--ok)', fontSize: 11.5, fontWeight: 600 }}><Icon name="check" size={11} weight="bold" />Done</span>
                : <span style={{ fontSize: 12, color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>{m.done}/{m.days.length} days</span>}
              <Icon name="chevronDown" size={16} style={{ color: 'var(--ink-3)', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
            </button>
            {isOpen && (
              <div style={{ borderTop: '1px solid var(--line)' }}>
                {shown.map((c, j) => <DayRow key={c.i} c={c} d={sched[c.i]} openRead={openRead} last={j === shown.length - 1 && list.length <= 6} />)}
                {list.length > 6 && <button onClick={() => flip(all, k, setAll)} style={{ width: '100%', height: 40, border: 'none', borderTop: '1px solid var(--line)', background: 'transparent', cursor: 'pointer', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink-2)' }}>{all.has(k) ? 'Show less' : `Show all ${list.length} days`}</button>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

Object.assign(window, { CalCell, planDates, planDays, planUnit, chShort, PlanCalendar, PlanMilestones, ScheduleSection, LegendDot, CalLegend, mondayOf, shortRange, LONG_WEEKS });
