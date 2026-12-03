// screens2.jsx — Pace Configurator + The Plan

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
// TODAY comes from platform.jsx (the real local date).

// Rest days: weekdays kept free as a catch-up buffer (0 = Sun … 6 = Sat).
// Older plans stored a boolean (true = Sundays free). New plans start with no rest days.
const restOf = (r) => Array.isArray(r) ? r : r === true ? [0] : [];
const restDaysOf = (ctx) => restOf(ctx.restDays !== undefined ? ctx.restDays : ctx.catchUp);
const REST_LABEL = (r) => { const s = restOf(r); return s.length === 0 ? 'No rest days' : s.length === 2 ? 'Weekends free' : s[0] === 6 ? 'Saturdays free' : 'Sundays free'; };

function addReadingDays(start, n, rest) {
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
const fmtDate = (d) => `${WDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;

// ── Screen 3: Pace Configurator ─────────────────────────────
const MODES = {
  sprinter: { label: 'Sprinter', basis: 'deadline', days: 7, desc: 'Finish in a week', icon: 'flame' },
  casual:   { label: 'Casual',   basis: 'time', minutes: 5, desc: 'Five minutes a day', icon: 'clock' },
  scholar:  { label: 'Scholar',  basis: 'effort', ppd: 10, desc: 'Steady pages every day', icon: 'sparkle' },
};

function readingDaysUntil(target, rest) {
  const off = new Set(restOf(rest));
  let n = 0; const d = new Date(TODAY);
  while (d < target && n < 400) { d.setDate(d.getDate() + 1); if (off.has(d.getDay())) continue; n++; }
  return Math.max(1, n);
}
const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmt12 = (hm) => { const [h, m] = hm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// Why a plan can't have more days than pages: the slowest pace is one page a day.
function MaxDaysNote({ pages, at, left }) {
  const cap = Math.min(365, pages);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: '10px 12px', borderRadius: 14, background: at ? 'var(--amber-soft)' : 'var(--fill)', transition: 'background .2s' }}>
      <Icon name="info" size={16} style={{ color: at ? 'var(--amber)' : 'var(--ink-3)', flexShrink: 0, marginTop: 1 }} />
      <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.4 }}>
        {pages <= 365
          ? <>Up to <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{plural(cap, 'day')}</b>. The slowest pace is one page a day, and {left ? `${pages} page${pages === 1 ? ' is' : 's are'} left` : `this book has ${pages} page${pages === 1 ? '' : 's'} to read`}.</>
          : <>Up to <b style={{ color: 'var(--ink)', fontWeight: 600 }}>365 days</b>. A plan can run for a year at most.</>}
      </span>
    </div>
  );
}

function NumField({ value, onChange, min, max, suffix }) {
  const [txt, setTxt] = React.useState(String(value));
  React.useEffect(() => setTxt(String(value)), [value]);
  const commit = (v) => { const n = Math.max(min, Math.min(max, parseInt(v) || min)); onChange(n); setTxt(String(n)); };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Stepper label={'\u2212'} onClick={() => commit(value - 1)} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 6, height: 56, borderRadius: 14, border: '1.5px solid var(--ink)', background: 'var(--surface)', padding: '0 12px' }}>
        <input inputMode="numeric" value={txt} onChange={e => { const v = e.target.value.replace(/\D/g, ''); setTxt(v); if (v) onChange(Math.max(min, Math.min(max, +v))); }} onBlur={e => commit(e.target.value)}
          style={{ width: 70, textAlign: 'right', border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', letterSpacing: -1, height: 54, fontVariantNumeric: 'tabular-nums' }} />
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 15, color: 'var(--ink-2)' }}>{suffix}</span>
      </div>
      <Stepper label="+" onClick={() => commit(value + 1)} />
    </div>
  );
}

function PaceScreen({ go, back, ctx, update, openModal, closeModal, account = {} }) {
  const total = ctx.pages || 1;
  const allChs = useChapters();
  React.useEffect(() => { if (ctx.hasPdf && ctx.bookId && PdfStore.id !== ctx.bookId) PdfStore.openId(ctx.bookId).catch(() => {}); }, [ctx.bookId]);
  useLib(); // re-render when chapters are marked by hand (saved with the library entry)
  const ent = ctx.bookId ? Lib.get(ctx.bookId) : null;
  const chs = ctx.hasPdf && PdfStore.id === ctx.bookId ? allChs : (ent && Array.isArray(ent.chapters) ? ent.chapters : []);
  const manualCh = !!(ent && ent.chManual);
  // Chapters the app couldn't find (or got wrong) are marked by tapping their first pages, like skipping pages
  const markChapters = () => openModal(<PagePicker variant="chapters" total={total} initial={chs.map(c => c.page)} locked={new Set()} docId={ctx.hasPdf ? ctx.bookId : null}
    onDone={pages => { if (ctx.bookId) PdfStore.setChapters(ctx.bookId, pages); setBasis('chapters'); }} close={closeModal} />);
  const draft = ctx.planDraft && ctx.days ? ctx : null;
  const range0 = React.useMemo(() => {
    const sk = new Set((draft && draft.skip) || []); let a = 1, b = total;
    while (a < b && sk.has(a)) a++; while (b > a && sk.has(b)) b--;
    return { a, b, ex: [...sk].filter(p => p > a && p < b) };
  }, []);
  const [startP, setStartP] = React.useState(range0.a);
  const [endP, setEndP] = React.useState(range0.b);
  const [extra, setExtra] = React.useState(range0.ex);
  const locked = React.useMemo(() => { const s = new Set(); for (let p = 1; p < startP; p++) s.add(p); for (let p = endP + 1; p <= total; p++) s.add(p); return s; }, [startP, endP, total]);
  const skip = React.useMemo(() => [...new Set([...locked, ...extra])].sort((a, b) => a - b), [locked, extra]);
  const pages = Math.max(1, total - skip.length);
  // Pages to read: one row that opens a sheet (From → To, plus pages skipped inside that range). The sheet
  // works on a draft { s, e, ex }; the skip picker returns to the sheet with the draft, and nothing on this
  // screen changes until Save. Cancel (or tapping outside) keeps what was there.
  const lockOf = (a, b) => { const lk = new Set(); for (let q = 1; q < a; q++) lk.add(q); for (let q = b + 1; q <= total; q++) lk.add(q); return lk; };
  const openRange = (d = { s: startP, e: endP, ex: extra }) => openModal(<PageRangeSheet key={Date.now()} total={total} draft={d}
    onSkip={openSkips} onSave={(x) => { setStartP(x.s); setEndP(x.e); setExtra(x.ex); closeModal(); }} close={closeModal} />);
  const openSkips = (d) => {
    const lk = lockOf(d.s, d.e); let ex = d.ex.filter(q => !lk.has(q));
    const back = () => openRange({ ...d, ex });
    openModal(<PagePicker total={total} initial={ex} locked={lk} onDone={v => { ex = v; }} close={back} />, back);
  };
  const extraOn = extra.filter(q => !locked.has(q));
  const rangeSub = skip.length === 0 ? (total === 1 ? '1 page' : `All ${total} pages`) : plural(pages, 'page') + (startP > 1 || endP < total ? ` \u00b7 p. ${startP}\u2013${endP}` : '') + (extraOn.length ? ` \u00b7 ${extraOn.length} skipped` : '');
  const rt = READER_TYPES.find(t => t.k === account.readerType) || null;
  const [mode, setMode] = React.useState(draft ? 'custom' : rt ? rt.mode : 'casual');
  const M0 = MODES[rt ? rt.mode : 'casual'];
  const [basis, setBasis] = React.useState(!draft ? M0.basis : draft.goalType === 'time' ? 'time' : draft.goalType === 'chapters' ? 'chapters' : draft.planBy ? 'deadline' : 'effort');
  const [days, setDays] = React.useState(draft ? draft.days : M0.days || 14);
  const [cpd, setCpd] = React.useState((draft && draft.chPerDay) || 1);
  const [ppd, setPpd] = React.useState((draft && draft.ppd) || M0.ppd || 16);
  const [mins, setMins] = React.useState((draft && draft.minutes) || M0.minutes || 20);

  const rest = restDaysOf(ctx);

  // a plan never has more days than reading pages (every day has at least one page)
  const capD = (d) => Math.max(1, Math.min(d, pages));
  const pickMode = (m) => { const M = MODES[m]; setMode(m); setBasis(M.basis); if (M.days) setDays(capD(M.days)); if (M.minutes) setMins(M.minutes); if (M.ppd) setPpd(Math.min(M.ppd, pages)); };
  // your measured reading speed once there is one (Progress → Velocity), else a typical 32 pages an hour
  const measuredPph = readingPace(ctx).pph;
  const timePpd = Math.max(1, Math.round(mins * (measuredPph || PAGES_PER_HOUR) / 60));
  // chapter plans: each day starts on a chapter's first page
  const readList = React.useMemo(() => { const ex = new Set(skip); const l = []; for (let p = 1; p <= total; p++) if (!ex.has(p)) l.push(p); return l.length ? l : [1]; }, [skip, total]);
  const chCounts = React.useMemo(() => basis === 'chapters' ? chapterCounts(readList, chs, cpd) : null, [basis, readList, chs, cpd]);
  const nCh = chs.filter(c => c.page >= readList[0] && c.page <= readList[readList.length - 1]).length;
  const effDays = basis === 'chapters' && chCounts ? chCounts.length : basis === 'deadline' ? capD(days) : basis === 'time' ? Math.max(1, Math.ceil(pages / timePpd)) : Math.max(1, Math.ceil(pages / Math.min(ppd, pages)));
  const effPpd = basis === 'chapters' && chCounts ? Math.ceil(pages / chCounts.length) : basis === 'deadline' ? Math.ceil(pages / capD(days)) : basis === 'time' ? timePpd : Math.min(ppd, pages);
  const finish = addReadingDays(TODAY, Math.max(0, effDays - 1), rest);
  const setD = (v) => { setDays(capD(v)); setMode('custom'); };
  const setP = (v) => { setPpd(v); setMode('custom'); };
  const setM = (v) => { setMins(v); setMode('custom'); };
  const onDate = (v) => { if (!v) return; const [y, m, d] = v.split('-').map(Number); setD(Math.min(365, readingDaysUntil(new Date(y, m - 1, d), rest) + 1)); };

  const sliderVal = basis === 'deadline' ? capD(days) : basis === 'time' ? mins : ppd;
  const sliderMin = basis === 'time' ? 5 : 1;
  const sliderMax = basis === 'deadline' ? Math.max(2, Math.min(90, pages)) : basis === 'time' ? 120 : Math.max(2, Math.min(100, pages));
  const pct = ((Math.min(sliderVal, sliderMax) - sliderMin) / (sliderMax - sliderMin)) * 100;
  const label = { fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 13.5, color: 'var(--ink-2)', marginBottom: 8 };

  return (
    <div style={{ minHeight: '100%', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 36px)', boxSizing: 'border-box' }}>
      <BackBtn onClick={back} />

      <div style={{ marginTop: 16, marginBottom: 20 }}>
        <Eyebrow style={{ marginBottom: 4 }}>Step 2 of 4</Eyebrow>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', margin: 0, lineHeight: 1.1, letterSpacing: -0.6 }}>Choose your pace</h1>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 15, color: 'var(--ink-2)', margin: '6px 0 0' }}>{ctx.title || 'Your book'} &middot; {plural(total, 'page')}</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {Object.entries(MODES).map(([k, m]) => {
          const on = mode === k;
          return (
            <button key={k} onClick={() => pickMode(k)} style={{ flex: 1, padding: '14px 10px', borderRadius: 16, cursor: 'pointer', textAlign: 'left',
              background: on ? 'var(--ink)' : 'var(--fill)', color: on ? 'var(--cream)' : 'var(--ink)', border: on ? '1px solid var(--ink)' : '1px solid var(--line)', transition: 'all .15s' }}>
              <Icon name={m.icon} size={20} />
              <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, marginTop: 10 }}>{m.label}</div>
              <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, opacity: 0.7, marginTop: 2 }}>{m.basis === 'deadline' ? plural(capD(m.days), 'day') : m.basis === 'time' ? `${m.minutes} min a day` : `${plural(Math.min(m.ppd, pages), 'page')} a day`}</div>
            </button>
          );
        })}
      </div>

      <div style={{ padding: 16, borderRadius: 'var(--card-radius)', border: '1px solid var(--line)', marginBottom: 12 }}>
        <Segmented value={basis} onChange={setBasis} style={{ marginBottom: 16 }} options={[['deadline', 'Deadline'], ['effort', 'Pages'], ['time', 'Time'], ['chapters', 'Chapters']]} />

        {basis === 'chapters' && chs.length < 2 ? (
          <div style={{ textAlign: 'center', padding: '4px 4px 2px' }}>
            <div style={{ width: 48, height: 48, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}><Icon name="list" size={24} /></div>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15.5, color: 'var(--ink)' }}>{ctx.hasPdf ? 'This PDF has no chapter bookmarks' : 'Where do the chapters start?'}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', margin: '4px 0 14px', lineHeight: 1.4 }}>Tap the first page of each chapter, the same way you skip pages.</div>
            <Button full icon="grid" onClick={markChapters}>Mark chapters</Button>
          </div>
        ) : basis === 'chapters' ? (
          <>
            <div style={label}>Chapters each day</div>
            <NumField value={cpd} onChange={setCpd} min={1} max={Math.max(1, Math.min(20, nCh))} suffix={cpd === 1 ? 'chapter' : 'chapters'} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <div style={{ flex: 1, fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.4 }}>{plural(nCh, 'chapter')} {manualCh ? 'marked by you' : 'found'}. Each day starts at a chapter.</div>
              <button onClick={markChapters} style={{ flexShrink: 0, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--fill)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12.5, cursor: 'pointer' }}>Edit chapters</button>
            </div>
          </>
        ) : basis === 'time' ? (
          <>
            <div style={label}>Read each day for</div>
            <NumField value={mins} onChange={setM} min={5} max={240} suffix="min" />
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 10, lineHeight: 1.4 }}>About {plural(timePpd, 'page')} at {measuredPph ? `your usual ${measuredPph}` : `about ${PAGES_PER_HOUR}`} pages an hour. The reader times your sessions and ticks the day off when you hit {mins} minutes.</div>
          </>
        ) : basis === 'deadline' ? (
          <>
            <div style={label}>Finish in</div>
            <NumField value={capD(days)} onChange={setD} min={1} max={Math.min(365, pages)} suffix={capD(days) === 1 ? 'day' : 'days'} />
            <div style={{ ...label, marginTop: 16 }}>Or finish by date</div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, height: 50, padding: '0 14px', borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)', cursor: 'pointer' }}>
              <Icon name="calendar" size={20} style={{ color: 'var(--ink-2)' }} />
              <input type="date" value={isoDate(finish)} min={isoDate(addReadingDays(TODAY, 1, []))} onChange={e => onDate(e.target.value)}
                style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15.5, color: 'var(--ink)', colorScheme: 'light dark' }} />
            </label>
          </>
        ) : (
          <>
            <div style={label}>Read each day</div>
            <NumField value={ppd} onChange={setP} min={1} max={pages} suffix={ppd === 1 ? 'page' : 'pages'} />
          </>
        )}

        {basis !== 'chapters' && <div style={{ position: 'relative', height: 30, display: 'flex', alignItems: 'center', marginTop: 16 }}>
          <div style={{ position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 999, background: 'var(--track-off)' }} />
          <div style={{ position: 'absolute', left: 0, width: `${pct}%`, height: 4, borderRadius: 999, background: 'var(--ink)' }} />
          <input type="range" min={sliderMin} max={sliderMax} value={Math.min(sliderVal, sliderMax)} onChange={e => basis === 'deadline' ? setD(+e.target.value) : basis === 'time' ? setM(+e.target.value) : setP(+e.target.value)}
            className="vol-slider" style={{ position: 'absolute', left: 0, right: 0, width: '100%', margin: 0 }} />
        </div>}
        {basis === 'deadline' && <MaxDaysNote pages={pages} at={capD(days) >= Math.min(365, pages)} />}
      </div>

      <div style={{ borderRadius: 'var(--card-radius)', border: '1px solid var(--line)', marginBottom: 12, overflow: 'hidden' }}>
        <button onClick={() => openRange()} style={{ display: 'block', width: '100%', padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' }}>
          <OptionRow icon="grid" title="Pages to read" sub={rangeSub} control={<Icon name="chevronRight" size={18} style={{ color: 'var(--ink-3)' }} />} />
        </button>
      </div>

      {/* the plan's outcome: clear and easy to spot, but calm, so Next stays the one strong button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 16, borderRadius: 'var(--card-radius)', background: 'var(--sage-soft)', border: '1px solid var(--sage-ring)', color: 'var(--ink)', marginBottom: 12 }}>
        <div style={{ width: 44, height: 44, borderRadius: 999, background: 'var(--surface)', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="target" size={22} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)' }}>{basis === 'time' ? `${mins} min (~${plural(effPpd, 'page')}) a day` : basis === 'chapters' ? `${plural(cpd, 'chapter')} (~${plural(effPpd, 'page')}) a day` : `${effPpd} page${effPpd === 1 ? '' : 's'} a day`} &middot; {plural(effDays, 'reading day')}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 19, marginTop: 2, letterSpacing: -0.3, color: 'var(--ink)' }}>Done by {fmtDate(finish)}</div>
        </div>
      </div>

      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', textAlign: 'center', margin: '4px 0 14px' }}>{REST_LABEL(rest)} &middot; you can change rest days next</div>
      <Button full icon="arrowRight" disabled={basis === 'chapters' && !chCounts} onClick={() => { const ver = (ctx.planVer || 0) + 1; go('reminders', { pages: total, skip, doneDays: 0, page: Math.max(startP, ctx.page || 1), goalType: basis === 'time' ? 'time' : basis === 'chapters' && chCounts ? 'chapters' : 'pages', chPerDay: cpd, minutes: mins, highlights: ctx.highlights || [], bookmarks: ctx.bookmarks || [], days: effDays, ppd: effPpd, mode: basis === 'chapters' ? 'Chapter' : mode === 'custom' ? 'Custom' : MODES[mode].label, restDays: rest, planStart: 0, planVer: ver, planDays: basis === 'chapters' && chCounts ? { ver, counts: chCounts, skipped: [] } : null, finishedAt: null, paused: false, readPages: ctx.readPages || [], dayDates: {}, planDraft: true, planStartDate: dayISO(TODAY), planBy: basis === 'deadline' ? isoDate(finish) : undefined }); }}>
        Next: reminders
      </Button>
      <TextBtn onClick={() => go(ctx.hasPdf ? 'reader' : 'book')} style={{ width: '100%', marginTop: 10 }}>Just read, no plan</TextBtn>

    </div>
  );
}

// Pages to read: the reading range and the pages skipped inside it. Reset puts the whole book back
// (only on Save); Add / Edit opens the skip picker, which comes back here.
function PageRangeSheet({ total, draft, onSkip, onSave, close }) {
  const [s, setS] = React.useState(draft.s);
  const [e, setE] = React.useState(draft.e);
  const [ex, setEx] = React.useState(draft.ex);
  const shown = ex.filter(q => q >= s && q <= e);
  const dirty = s !== 1 || e !== total || shown.length > 0;
  return (
    <BottomSheet>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.4 }}>Pages to read</div>
        <button disabled={!dirty} onClick={() => { setS(1); setE(total); setEx([]); }} style={{ border: 'none', background: 'transparent', padding: '6px 0', cursor: dirty ? 'pointer' : 'default', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 14, color: dirty ? 'var(--ink)' : 'var(--ink-3)' }}>Reset</button>
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2, marginBottom: 16 }}>Leave out the front matter, index or notes.</div>
      <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--fill)', overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'center' }}>
          <PageBound flat label="From" value={s} onChange={v => setS(Math.min(v, e))} min={1} max={total} />
          <Icon name="arrowRight" size={16} style={{ color: 'var(--ink-3)' }} />
          <PageBound flat label="To" value={e} onChange={v => setE(Math.max(v, s))} min={1} max={total} />
        </div>
        <div style={{ height: 1, background: 'var(--line)', margin: '0 12px' }} />
        <button onClick={() => onSkip({ s, e, ex: shown })} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, minHeight: 50, padding: '10px 12px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' }}>
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', flexShrink: 0 }}>Except pages:</span>
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {shown.length ? compactRanges(shown).map(r => (
              <span key={r} style={{ padding: '3px 9px', borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--line)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink)' }}>{r}</span>
            )) : <span style={{ fontFamily: 'var(--font-ui)', fontSize: 14.5, color: 'var(--ink-3)' }}>No pages skipped</span>}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5, color: 'var(--ink)' }}>{shown.length ? 'Edit' : 'Add'}<Icon name="chevronRight" size={16} /></span>
        </button>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
        <Button style={{ flex: 2 }} onClick={() => onSave({ s, e, ex: shown })}>Save</Button>
      </div>
    </BottomSheet>
  );
}

function PageBound({ label, value, onChange, min, max, flat }) {
  const [txt, setTxt] = React.useState(String(value));
  React.useEffect(() => setTxt(String(value)), [value]);
  const commit = (v) => { const n = Math.max(min, Math.min(max, parseInt(v) || min)); onChange(n); setTxt(String(n)); };
  return (
    <label style={flat ? { display: 'block', padding: '10px 12px' } : { display: 'block', padding: '10px 12px', borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)' }}>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginTop: 2 }}>
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-3)' }}>p.</span>
        <input inputMode="numeric" value={txt} onChange={e => setTxt(e.target.value.replace(/\D/g, ''))} onBlur={e => commit(e.target.value)} onKeyDown={e => e.key === 'Enter' && e.target.blur()}
          style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, color: 'var(--ink)', padding: 0 }} />
      </div>
    </label>
  );
}

function OptionRow({ icon, title, sub, control, last }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: last ? 'none' : undefined }}>
      <div style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={20} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15.5, color: 'var(--ink)' }}>{title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>
      </div>
      {control}
    </div>
  );
}


Object.assign(window, { NumField, PaceScreen, addReadingDays, fmtDate, restOf, restDaysOf, REST_LABEL, readingDaysUntil, isoDate, fmt12 });
