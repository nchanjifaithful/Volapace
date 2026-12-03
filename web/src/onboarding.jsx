// onboarding.jsx — splash, intro, reminders & rest days, plan summary, welcome animation.
// Flow for a new book: Upload → Pace → Reminders → Summary → Welcome → Plan.

const RED = '#D90429';

// ── Splash: matches the Android launch screen (red, white mark), then fades into the app ──
function AppSplash({ onDone }) {
  const [out, setOut] = React.useState(false);
  React.useEffect(() => {
    const a = setTimeout(() => setOut(true), 900), b = setTimeout(onDone, 1250);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: RED, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12,
      opacity: out ? 0 : 1, transition: 'opacity .35s ease' }}>
      <div style={{ animation: 'splashIn .6s cubic-bezier(.2,.9,.25,1.15) both' }}><VolapaceLogo size={112} variant="white" bookmark={RED} /></div>
      <div style={{ fontFamily: 'var(--font-brand)', fontWeight: 800, fontSize: 34, color: '#fff', letterSpacing: -1.3, animation: 'fadeUpIn .5s .2s cubic-bezier(.2,.8,.2,1) both' }}>Volapace</div>
    </div>
  );
}

// ── Intro: what Volapace is, before "What are you reading next?" ──
// Same visual language as the rest of the app: white page, ink type, bordered cards, red as the accent.
const INTRO = [
  { k: 'plan', eyebrow: 'Welcome to Volapace', title: 'Read a little, every day', body: 'Books change lives, one page at a time. Volapace helps you keep reading, day after day.' },
  { k: 'pace', eyebrow: 'Your plan', title: 'Know what to read today', body: 'Add a book and pick a pace. Each day you get a short read you can finish.' },
  { k: 'streak', eyebrow: 'Your growth', title: 'Watch the habit grow', body: 'Every day you read adds to your streak. Every book you finish moves you forward.' },
];

function IntroArt({ k }) {
  const card = { background: 'var(--surface)', borderRadius: 'var(--card-radius)', border: '1px solid var(--line)' };
  if (k === 'plan') return <div style={{ animation: 'floaty 4s ease-in-out infinite' }}><VolapaceLogo size={150} /></div>;
  if (k === 'pace') return (
    <div style={{ width: 260, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {[['Today', '1–15', true], ['Tomorrow', '16–30', false], ['Monday', '31–45', false]].map(([d, p, on], i) => (
        <div key={i} style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, animation: `fadeUpIn .5s ${0.1 + i * 0.12}s both`, border: on ? '1.5px solid var(--ink)' : card.border }}>
          <div style={{ width: 30, height: 30, borderRadius: 999, background: on ? 'var(--sage)' : 'var(--fill)', color: on ? '#fff' : 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13 }}>{on ? <Icon name="check" size={16} weight="bold" /> : i + 1}</div>
          <div style={{ flex: 1, fontFamily: 'var(--font-ui)' }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{d}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>Pages {p}</div>
          </div>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12.5, color: on ? 'var(--sage)' : 'var(--ink-3)' }}>15 pages</span>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ ...card, width: 260, padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--sage)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="flame" size={20} /></div>
        <div style={{ fontFamily: 'var(--font-ui)' }}><div style={{ fontWeight: 600, fontSize: 17, color: 'var(--ink)' }}>12-day streak</div><div style={{ fontSize: 12, color: 'var(--ink-2)' }}>Your longest yet</div></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {'MTWTFSS'.split('').map((d, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, animation: `fadeUpIn .4s ${0.1 + i * 0.07}s both` }}>
            <div style={{ width: 26, height: 26, borderRadius: 999, background: i < 6 ? 'var(--sage)' : 'var(--fill)', border: i === 6 ? '1.5px dashed var(--ink-3)' : 'none', boxSizing: 'border-box', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i < 6 && <Icon name="check" size={13} weight="bold" />}</div>
            <span style={{ fontFamily: 'var(--font-ui)', fontSize: 10.5, color: 'var(--ink-3)' }}>{d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function IntroScreen({ onDone }) {
  const [i, setI] = React.useState(0);
  const sx = React.useRef(null);
  const last = i === INTRO.length - 1;
  const next = () => (last ? onDone() : setI(i + 1));
  const s = INTRO[i];
  return (
    <div onPointerDown={e => { sx.current = e.clientX; }} onPointerUp={e => { if (sx.current == null) return; const d = e.clientX - sx.current; sx.current = null; if (d < -50 && !last) setI(i + 1); if (d > 50 && i > 0) setI(i - 1); }}
      style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: 'calc(var(--sat) + 12px) 20px calc(var(--sab) + 28px)', boxSizing: 'border-box', touchAction: 'pan-y', background: 'var(--cream)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}>
        <Brand logo={30} size={26} />
        {!last && <TextBtn onClick={onDone}>Skip</TextBtn>}
      </div>
      <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', animation: 'introIn .4s cubic-bezier(.2,.8,.2,1) both' }}>
        <div style={{ display: 'flex', justifyContent: 'center', minHeight: 230, alignItems: 'center', marginBottom: 32 }}><IntroArt k={s.k} /></div>
        <Eyebrow style={{ marginBottom: 6 }}>{s.eyebrow}</Eyebrow>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 34, lineHeight: 1.08, color: 'var(--ink)', margin: '0 0 10px', letterSpacing: -0.8 }}>{s.title}</h1>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 15, lineHeight: 1.4, margin: 0, color: 'var(--ink-2)' }}>{s.body}</p>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, margin: '24px 0 16px' }}>{INTRO.map((_, k) => <button key={k} onClick={() => setI(k)} aria-label={`Slide ${k + 1}`} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 999, border: 'none', padding: 0, background: k === i ? 'var(--ink)' : 'var(--fill-2)', transition: 'all .25s', cursor: 'pointer' }} />)}</div>
      <Button full icon={last ? 'arrowRight' : null} onClick={next}>{last ? 'Get started' : 'Next'}</Button>
    </div>
  );
}

// ── Hello: your name and what kind of reader you are (after the intro) ──
const READER_TYPES = [
  { k: 'first', label: 'First-timer', sub: 'Building a reading habit', icon: 'sparkle', mode: 'scholar' },
  { k: 'casual', label: 'Casual reader', sub: 'A book now and then', icon: 'clock', mode: 'casual' },
  { k: 'avid', label: 'Avid reader', sub: 'Always mid-book', icon: 'flame', mode: 'sprinter' },
  { k: 'student', label: 'Student / researcher', sub: 'Papers, guides and set texts', icon: 'pages', mode: 'casual' },
];
function HelloScreen({ account = {}, onDone, onBack }) {
  const [name, setName] = React.useState(account.name || '');
  const [type, setType] = React.useState(account.readerType || '');
  const [step, setStep] = React.useState(0); // 0: your name, 1: what kind of reader
  const first = name.trim().split(/\s+/)[0];
  const done = (t = type) => onDone({ name: name.trim(), ...(t ? { readerType: t } : {}) });
  const pick = (k) => { setType(k); setTimeout(() => done(k), 260); };
  return (
    <div style={{ minHeight: '100%', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 28px)', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      {step === 0 ? <>
        <ScreenTop back={onBack} step="Step 1 of 2" title="Nice to meet you" sub="What should we call you?" right={<TextBtn onClick={() => onDone({})}>Skip</TextBtn>} />
        <div style={{ animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }}>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" autoComplete="given-name" autoCapitalize="words" onKeyDown={e => { if (e.key === 'Enter' && name.trim()) setStep(1); }}
            style={{ width: '100%', boxSizing: 'border-box', height: 56, padding: '0 16px', borderRadius: 16, border: '1.5px solid var(--ink)', outline: 'none', background: 'var(--surface)', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 18, color: 'var(--ink)' }} />
        </div>
        <div style={{ flex: 1 }} />
        <Button full icon="arrowRight" disabled={!name.trim()} onClick={() => setStep(1)}>Continue</Button>
      </> : <>
      <ScreenTop back={() => setStep(0)} step="Step 2 of 2" title={`Hi, ${first}`} sub="What kind of reader are you?" right={<TextBtn onClick={() => done('')}>Skip</TextBtn>} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: SP.tile, marginBottom: 20, animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }}>
        {READER_TYPES.map(t => {
          const on = type === t.k;
          return (
            <button key={t.k} onClick={() => pick(t.k)} aria-pressed={on} style={{ padding: '14px 12px', borderRadius: 16, cursor: 'pointer', textAlign: 'left',
              background: on ? 'var(--ink)' : 'var(--fill)', color: on ? 'var(--cream)' : 'var(--ink)', border: on ? '1px solid var(--ink)' : '1px solid var(--line)', transition: 'all .15s' }}>
              <Icon name={t.icon} size={20} />
              <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 14.5, marginTop: 10 }}>{t.label}</div>
              <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, opacity: 0.7, marginTop: 2, lineHeight: 1.3 }}>{t.sub}</div>
            </button>
          );
        })}
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', textAlign: 'center' }}>It sets the pace your first plan starts with. Everything stays on your phone.</div>
      </>}
    </div>
  );
}

// ── Quiet hours: a real two-handle slider over the 24-hour day (15-minute steps) ──
const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const toHM = (n) => { n = ((Math.round(n / 15) * 15) % 1440 + 1440) % 1440; return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };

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

function RestDaysPicker({ value, onChange }) {
  const opts = [['none', 'None', []], ['sat', 'Saturday', [6]], ['sun', 'Sunday', [0]], ['both', 'Both', [0, 6]]];
  const key = (v) => { const s = restOf(v); return s.length === 0 ? 'none' : s.length === 2 ? 'both' : s[0] === 6 ? 'sat' : 'sun'; };
  const cur = key(value);
  return (
    <Segmented value={cur} onChange={k => onChange(opts.find(o => o[0] === k)[2])} options={opts.map(([k, l]) => [k, l])} />
  );
}

function ScreenTop({ back, step, title, sub, right }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><BackBtn onClick={back} />{right}</div>
      <div style={{ marginTop: 16, marginBottom: 20 }}>
        {step && <Eyebrow style={{ marginBottom: 4 }}>{step}</Eyebrow>}
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', margin: 0, lineHeight: 1.1, letterSpacing: -0.6 }}>{title}</h1>
        {sub && <p style={{ fontFamily: 'var(--font-ui)', fontSize: 15, color: 'var(--ink-2)', margin: '6px 0 0', lineHeight: 1.4 }}>{sub}</p>}
      </div>
    </>
  );
}

function Group({ title, children, style = {} }) {
  return (
    <div style={{ marginBottom: SP.section, ...style }}>
      {title && <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)', margin: '0 4px 12px', letterSpacing: -0.2 }}>{title}</div>}
      <div style={{ borderRadius: 'var(--card-radius)', border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>{children}</div>
    </div>
  );
}
function Row({ icon, title, sub, control, children, last }) {
  return (
    <div style={{ borderBottom: last ? 'none' : '1px solid var(--line)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}>
        {icon && <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={icon} size={18} /></div>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>{title}</div>
          {sub && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>}
        </div>
        {control}
      </div>
      {children && <div style={{ padding: '0 16px 14px' }}>{children}</div>}
    </div>
  );
}

// ── Reminders & rest days (onboarding step 3, and from Profile) ──
function RemindersScreen({ ctx, update, go, back, onboarding }) {
  const n = notifyOf(ctx), q = quietOf(ctx);
  const set = (k, v) => update({ notify: { ...n, [k]: v } });
  const setQ = (patch) => update({ quiet: { ...q, ...patch } });
  const planned = hasPlan(ctx);
  const rest = restDaysOf(ctx);
  return (
    <div style={{ minHeight: '100%', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 36px)', boxSizing: 'border-box' }}>
      <ScreenTop back={back} step={onboarding ? 'Step 3 of 4' : null} title={onboarding ? 'Stay on track' : 'Reminders'} sub={onboarding ? 'A daily nudge and your days off. More reminder options are in Profile.' : 'Gentle nudges, at times that suit you.'}
        right={onboarding ? <TextBtn onClick={() => go('summary')}>Skip</TextBtn> : null} />

      <Group title="Daily reminder">
        <Row icon="bell" title="Remind me to read" sub={n.on ? `Every day at ${fmt12(n.time)}` : 'Off'} control={<Toggle on={n.on} onChange={v => set('on', v)} />} last={!n.on}>
        </Row>
        {n.on && <div style={{ padding: '0 16px 14px' }}><TimeField value={n.time} onChange={v => set('time', v)} /></div>}
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', padding: '0 16px 14px', marginTop: n.on ? -4 : 0 }}>Skipped automatically on days you&rsquo;ve already read.</div>
      </Group>

      {!onboarding && <>
      <Group title="Streak rescue">
        <Row icon="flame" title="Save my streak" sub={n.rescue ? `Extra nudge at ${fmt12(n.rescueTime)} if I haven\u2019t read yet` : 'Off'} control={<Toggle on={n.rescue} onChange={v => set('rescue', v)} />} last={!n.rescue} />
        {n.rescue && <div style={{ padding: '0 16px 14px' }}><TimeField value={n.rescueTime} onChange={v => set('rescueTime', v)} /></div>}
      </Group>

      <Group title="Quiet hours">
        <Row icon="moon" title={'Don\u2019t disturb me'} sub={q.on ? `${fmt12(q.from)} – ${fmt12(q.to)}` : 'Off'} control={<Toggle on={q.on} onChange={v => setQ({ on: v })} />} last={!q.on} />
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
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginBottom: 12, lineHeight: 1.4 }}>No reading is planned on rest days. Use them to catch up, or just take the day off.</div>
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

// ── Summary (Step 4 of 4): the whole plan on one screen, before it starts ──
function SummaryScreen({ ctx, update, go, back }) {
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
function WelcomeScreen({ ctx, go, hostRef }) {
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
Object.assign(window, { RestEffect, HelloScreen, READER_TYPES, AppSplash, IntroScreen, RemindersScreen, SummaryScreen, WelcomeScreen, QuietSlider, RestDaysPicker, ScreenTop, Group, Row });
