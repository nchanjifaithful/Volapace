// Reminders and rest days (onboarding and Profile).

import React from 'react';
import { fmt12, fmtDate, toHM, toMin } from '../../core/dates.js';
import { plural } from '../../core/format.js';
import { finishOf, hasPlan, restDaysOf, restOf, withRestDays } from '../../core/plan.js';
import { notifyOf, quietOf } from '../../core/settings.js';
import { TimeField } from '../../ui/fields.jsx';
import { Group, Row, ScreenTop } from '../../ui/layout.jsx';
import { Button, Icon, Segmented, TextBtn, Toggle } from '../../ui/theme.jsx';

// Quiet hours: a real two-handle slider over the 24-hour day (15-minute steps)
function QuietSlider({ from, to, onChange }) {
  const ref = React.useRef(null);
  const drag = React.useRef(null);
  const a = toMin(from) / 1440 * 100, b = toMin(to) / 1440 * 100;
  const at = (e) => { const r = ref.current.getBoundingClientRect(); return Math.max(0, Math.min(1439, (e.clientX - r.left) / r.width * 1440)); };
  const down = (e) => {
    const m = at(e);
    drag.current = Math.abs(m - toMin(from)) <= Math.abs(m - toMin(to)) ? 'from' : 'to';
    e.currentTarget.setPointerCapture(e.pointerId); move(e);
  };
  const move = (e) => { if (!drag.current) return; const v = toHM(at(e)); if (drag.current === 'from') { if (v !== to) onChange(v, to); } else if (v !== from) onChange(from, v); };
  const up = () => { drag.current = null; };
  const knob = (p) => <div style={{ position: 'absolute', left: `${p}%`, top: '50%', width: 26, height: 26, borderRadius: 999, background: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,.25), 0 0 0 2.5px var(--sage)', transform: 'translate(-50%, -50%)' }} />;
  return (
    <div>
      <div ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ position: 'relative', height: 40, touchAction: 'none', cursor: 'pointer' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 16, height: 8, borderRadius: 999, background: 'var(--track-off)' }} />
        {b > a ? <div style={{ position: 'absolute', left: `${a}%`, width: `${b - a}%`, top: 16, height: 8, borderRadius: 999, background: 'var(--sage)' }} />
          : <><div style={{ position: 'absolute', left: 0, width: `${b}%`, top: 16, height: 8, borderRadius: 999, background: 'var(--sage)' }} /><div style={{ position: 'absolute', left: `${a}%`, right: 0, top: 16, height: 8, borderRadius: 999, background: 'var(--sage)' }} /></>}
        {knob(a)}{knob(b)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-ui)', fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>
        {['12 AM', '6 AM', '12 PM', '6 PM', '12 AM'].map((t, i) => <span key={i}>{t}</span>)}
      </div>
    </div>
  );
}

export function RestDaysPicker({ value, onChange }) {
  const opts = [['none', 'None', []], ['sat', 'Saturday', [6]], ['sun', 'Sunday', [0]], ['both', 'Both', [0, 6]]];
  const key = (v) => { const s = restOf(v); return s.length === 0 ? 'none' : s.length === 2 ? 'both' : s[0] === 6 ? 'sat' : 'sun'; };
  const cur = key(value);
  return (
    <Segmented value={cur} onChange={k => onChange(opts.find(o => o[0] === k)[2])} options={opts.map(([k, l]) => [k, l])} />
  );
}

// ── Reminders & rest days (onboarding step 3, and from Profile) ──
export function RemindersScreen({ ctx, update, go, back, onboarding }) {
  const n = notifyOf(ctx), q = quietOf(ctx);
  const set = (k, v) => update({ notify: { ...n, [k]: v } });
  const setQ = (patch) => update({ quiet: { ...q, ...patch } });
  const planned = hasPlan(ctx);
  const rest = restDaysOf(ctx);
  return (
    <div style={{ minHeight: '100%', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 36px)', boxSizing: 'border-box' }}>
      <ScreenTop back={back} step={onboarding ? 'Step 3 of 4' : null} title={onboarding ? 'Stay on track' : 'Reminders'} sub={onboarding ? 'Pick a reminder time and any days off. You can change both later in Profile.' : 'Choose when Volapace reminds you to read.'}
        right={onboarding ? <TextBtn onClick={() => go('summary')}>Skip</TextBtn> : null} />

      <Group title="Daily reminder">
        <Row icon="bell" title="Remind me to read" sub={n.on ? `Every day at ${fmt12(n.time)}` : 'Off'} control={<Toggle on={n.on} onChange={v => set('on', v)} label="Remind me to read" />} last={!n.on}>
        </Row>
        {n.on && <div style={{ padding: '0 16px 14px' }}><TimeField value={n.time} onChange={v => set('time', v)} /></div>}
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', padding: '0 16px 14px', marginTop: n.on ? -4 : 0 }}>You won&rsquo;t get it on days you&rsquo;ve already read.</div>
      </Group>

      {!onboarding && <>
      <Group title="Streak rescue">
        <Row icon="flame" title="Save my streak" sub={n.rescue ? `Extra nudge at ${fmt12(n.rescueTime)} if I haven\u2019t read yet` : 'Off'} control={<Toggle on={n.rescue} onChange={v => set('rescue', v)} label="Save my streak" />} last={!n.rescue} />
        {n.rescue && <div style={{ padding: '0 16px 14px' }}><TimeField value={n.rescueTime} onChange={v => set('rescueTime', v)} /></div>}
      </Group>

      <Group title="Quiet hours">
        <Row icon="moon" title={'Don\u2019t disturb me'} sub={q.on ? `${fmt12(q.from)} – ${fmt12(q.to)}` : 'Off'} control={<Toggle on={q.on} onChange={v => setQ({ on: v })} label="Quiet hours" />} last={!q.on} />
        {q.on && (
          <div style={{ padding: '4px 16px 16px' }}>
            <QuietSlider from={q.from} to={q.to} onChange={(f, t) => setQ({ from: f, to: t })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
              <TimeField compact value={q.from} onChange={v => setQ({ from: v })} />
              <TimeField compact value={q.to} onChange={v => setQ({ to: v })} />
            </div>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink-2)', margin: '14px 0 8px' }}>On these days</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {Object.keys(q.days).map(d => {
                const sel = q.days[d];
                return <button key={d} onClick={() => setQ({ days: { ...q.days, [d]: !sel } })} style={{ flex: 1, height: 40, cursor: 'pointer', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12.5, border: `1px solid ${sel ? 'var(--ink)' : 'var(--line)'}`, borderRadius: 999, background: sel ? 'var(--ink)' : 'var(--fill)', color: sel ? 'var(--cream)' : 'var(--ink-3)' }}>{d[0]}</button>;
              })}
            </div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 10 }}>Reminders that land in quiet hours wait until they end.</div>
          </div>
        )}
      </Group>
      </>}

      {(planned || onboarding) && (
        <Group title="Rest days">
          <div style={{ padding: 16 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginBottom: 12, lineHeight: 1.4 }}>Plans skip these days. Use them to catch up or take the day off.</div>
            <RestDaysPicker value={rest} onChange={v => update(withRestDays(ctx, v))} />
            {ctx.days > 0 && <RestEffect ctx={ctx} />}
          </div>
        </Group>
      )}

      {onboarding ? <Button full icon="arrowRight" onClick={() => go('summary')}>Review my plan</Button>
        : <Button full variant="soft" onClick={back}>Done</Button>}
    </div>
  );
}

// What the rest days mean for the plan: the same finish date with more pages a day, or the same pages a
// day with a later finish date.
function RestEffect({ ctx }) {
  const time = ctx.goalType === 'time', by = ctx.planBy && ctx.goalType !== 'chapters';
  const ppd = Math.max(1, ctx.ppd || 1), fin = finishOf(ctx);
  const daily = time ? `${ctx.minutes || 20} min a day` : `${plural(ppd, 'page')} a day`;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: '10px 12px', borderRadius: 14, background: 'var(--fill)' }}>
      <Icon name="target" size={16} style={{ color: 'var(--sage)', flexShrink: 0, marginTop: 1 }} />
      <span style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.4 }}>
        {by ? <>You still finish by <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{fmtDate(fin)}</b>, reading <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{daily}</b>.</>
          : <>You keep reading <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{daily}</b> and finish on <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{fmtDate(fin)}</b>.</>}
      </span>
    </div>
  );
}
