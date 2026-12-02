// screens5.jsx — Library (Bookshelf) + You (Identity Hub) + modals/sheets

// ════════════════════════════════════════════════════════════
// Shared overlay wrappers (app renders backdrop; these position)
// ════════════════════════════════════════════════════════════
function BottomSheet({ children }) {
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2,
      animation: 'sheetUp .32s cubic-bezier(.2,.8,.2,1)',
    }}>
      <div style={{
        background: 'var(--surface)', borderRadius: '28px 28px 0 0', padding: '10px 20px calc(var(--sab) + 28px)', maxHeight: 'calc(100vh - var(--sat) - 20px)', overflowY: 'auto', boxSizing: 'border-box',
        boxShadow: '0 -12px 40px rgba(0,0,0,0.22)', border: '1px solid var(--line)', borderBottom: 'none',
      }}>
        <div style={{ width: 38, height: 5, borderRadius: 999, background: 'var(--dash)', margin: '0 auto 16px' }} />
        {children}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// TAB 3 — LIBRARY
// ════════════════════════════════════════════════════════════
const LIB_FILTERS = [['all', 'All'], ['active', 'Reading'], ['completed', 'Finished'], ['paused', 'Paused'], ['unscheduled', 'Saved']];
// Library order: [key, menu label, short label, compare]. Ties fall back to the title.
const readOf = (b) => b.status === 'completed' ? 1 : (b.pdf ? Math.max((b.snap.readPages || []).length, b.page) : b.page) / Math.max(1, b.pages);
const LIB_SORTS = [
  ['recent', 'Recently opened', 'Recent', (a, b) => Math.max(b.entry.lastOpened || 0, b.entry.addedAt || 0) - Math.max(a.entry.lastOpened || 0, a.entry.addedAt || 0)],
  ['added', 'Date added', 'Added', (a, b) => (b.entry.addedAt || 0) - (a.entry.addedAt || 0)],
  ['progress', 'Reading progress', 'Progress', (a, b) => readOf(b) - readOf(a)],
  ['short', 'Fewest pages', 'Shortest', (a, b) => (a.pages || 0) - (b.pages || 0)],
  ['long', 'Most pages', 'Longest', (a, b) => (b.pages || 0) - (a.pages || 0)],
  ['title', 'Title A–Z', 'A–Z', () => 0],
  ['author', 'Author A–Z', 'Author', (a, b) => (a.author || '￿').localeCompare(b.author || '￿')],
];

// Windowed list: only rows near the viewport are mounted, so 1,000+ books stay smooth.
// Rows have a fixed height; the scroller is the app's content area (ScrollCtx from shell.jsx).
function VirtualRows({ count, rowHeight, render, overscan = 4 }) {
  const scroller = React.useContext(ScrollCtx);
  const ref = React.useRef(null);
  const [win, setWin] = React.useState([0, Math.min(count, 12)]);
  React.useLayoutEffect(() => {
    const el = scroller && scroller.current; if (!el || !ref.current) return;
    const calc = () => {
      const top = ref.current.getBoundingClientRect().top - el.getBoundingClientRect().top;
      const first = Math.max(0, Math.floor(-top / rowHeight) - overscan);
      const last = Math.min(count, Math.ceil((el.clientHeight - top) / rowHeight) + overscan);
      setWin(w => (w[0] === first && w[1] === last ? w : [first, Math.max(first, last)]));
    };
    calc();
    el.addEventListener('scroll', calc, { passive: true }); window.addEventListener('resize', calc);
    return () => { el.removeEventListener('scroll', calc); window.removeEventListener('resize', calc); };
  }, [count, rowHeight, scroller]);
  const rows = [];
  for (let i = win[0]; i < win[1]; i++) rows.push(<div key={i} style={{ position: 'absolute', left: 0, right: 0, top: i * rowHeight, height: rowHeight }}>{render(i)}</div>);
  return <div ref={ref} style={{ position: 'relative', height: count * rowHeight }}>{rows}</div>;
}

// Press and hold for a moment (without moving) — used for selecting books
function useHold(onHold, ms = 450) {
  const t = React.useRef(null), start = React.useRef(null), fired = React.useRef(false);
  const cancel = () => { clearTimeout(t.current); t.current = null; };
  return {
    fired,
    handlers: {
      onPointerDown: (e) => { fired.current = false; start.current = { x: e.clientX, y: e.clientY }; cancel(); t.current = setTimeout(() => { fired.current = true; Platform.vibrate([12]); onHold(); }, ms); },
      onPointerMove: (e) => { if (t.current && start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) cancel(); },
      onPointerUp: cancel, onPointerCancel: cancel, onPointerLeave: cancel,
      onContextMenu: (e) => e.preventDefault(),
    },
  };
}

function LibraryScreen({ go, ctx = {}, update, openBook, forget, openModal, closeModal, sel, setSel }) {
  const [filter, setFilter] = React.useState('all');
  const [view, setView] = React.useState('grid');
  const [openId, setOpenId] = React.useState(null);
  const [q, setQ] = React.useState('');
  const lib = useLib();
  const ALL = React.useMemo(() => lib.map(e => entryBook(e, ctx)), [lib, ctx]);
  const needle = q.trim().toLowerCase();
  const [sort, setSortRaw] = React.useState(() => { try { const v = localStorage.getItem('vp_libsort'); return LIB_SORTS.some(s => s[0] === v) ? v : 'recent'; } catch (e) { return 'recent'; } });
  const setSort = (v) => { setSortRaw(v); try { localStorage.setItem('vp_libsort', v); } catch (e) {} };
  const [sortMenu, setSortMenu] = React.useState(false);
  const sorter = LIB_SORTS.find(s => s[0] === sort) || LIB_SORTS[0];
  const shown = React.useMemo(() => ALL.filter(b => (filter === 'all' || b.status === filter) && (!needle || b.title.toLowerCase().includes(needle) || (b.author || '').toLowerCase().includes(needle)))
    .sort((a, b) => sorter[3](a, b) || a.title.localeCompare(b.title)), [ALL, filter, needle, sort]);
  const finished = ALL.filter(b => b.status === 'completed').length;
  const remove = (b) => openModal(<RemoveBookSheet entry={b.entry} close={closeModal} onRemoved={() => { closeModal(); if (b.id === ctx.bookId) forget && forget(); }} />);
  const label = LIB_FILTERS.find(f => f[0] === filter)[1];

  // ── selection: press and hold a book (or ⋮ → Select books), then act on several at once ──
  const selecting = !!sel;
  const selSet = new Set(sel || []);
  const toggle = (id) => setSel(s => { const x = new Set(s || []); x.has(id) ? x.delete(id) : x.add(id); return [...x]; });
  const startSel = (id) => { setOpenId(null); setSel(id ? [id] : []); };
  const open = (b) => (selecting ? toggle(b.id) : openBook(b.entry));
  const picked = ALL.filter(b => selSet.has(b.id));
  const canPause = picked.filter(b => b.status === 'active' && b.planned);
  const canResume = picked.filter(b => b.status === 'paused');
  const canFinish = picked.filter(b => b.status !== 'completed');
  const [menu, setMenu] = React.useState(false);
  // change a book's own fields: the open book through update(), the others in their library snapshot
  const patchBook = (b, patch) => {
    if (b.id === ctx.bookId) update(patch);
    else { const e = Lib.get(b.id); if (e) Lib.upsert({ id: b.id, snap: { ...(e.snap || {}), ...patch }, ...('finishedAt' in patch ? { finishedAt: patch.finishedAt } : {}) }); }
  };
  const done = (msg) => { setSel(null); Platform.toast(msg); };
  const pauseSel = () => { canPause.forEach(b => patchBook(b, { paused: true })); done(`${canPause.length} paused`); };
  const resumeSel = () => { canResume.forEach(b => patchBook(b, { paused: false, ...reanchor(b.snap || {}) })); done(`${canResume.length} resumed`); };
  const finishSel = () => {
    const today = dayISO(TODAY), now = Date.now();
    canFinish.forEach(b => patchBook(b, { finishedAt: now, paused: false }));
    const fin = [...(ctx.finished || [])];
    canFinish.forEach(b => { if (!fin.some(f => f.id === b.id)) fin.push({ id: b.id, title: b.title, pages: b.pages, date: today }); });
    update({ finished: fin });
    done(`${canFinish.length} marked finished`);
  };
  const removeSel = () => openModal(<RemoveBookSheet entries={picked.map(b => b.entry)} close={closeModal} onRemoved={(ids) => { closeModal(); if (ids.includes(ctx.bookId)) forget && forget(); setSel(null); }} />);

  // grid geometry: 3 columns inside 22px gutters, 12px gaps; title area fixed at two lines
  const [vw, setVw] = React.useState(() => window.innerWidth);
  React.useEffect(() => { const on = () => setVw(window.innerWidth); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  const colW = (Math.min(vw, 900) - 44 - 24) / 3;
  const gridRowH = Math.round(colW * 1.5 + 8 + 34 + 18 + 20);
  const listRowH = 128;
  const VIRTUAL = shown.length > 48;

  const gridRow = (r) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', columnGap: 12 }}>
      {shown.slice(r * 3, r * 3 + 3).map(b => <GridBook key={b.id} book={b} onClick={() => open(b)} onHold={() => (selecting ? toggle(b.id) : startSel(b.id))} selecting={selecting} selected={selSet.has(b.id)} />)}
    </div>
  );
  const listRow = (b) => <SwipeRow key={b.id} book={b} go={() => open(b)} onRemove={() => remove(b)} open={openId === b.id} setOpen={(v) => setOpenId(v ? b.id : null)}
    onHold={() => (selecting ? toggle(b.id) : startSel(b.id))} selecting={selecting} selected={selSet.has(b.id)} />;

  return (
    <div style={{ ...SCREEN_PAD, position: 'relative', paddingBottom: selecting ? 'calc(var(--sab) + 240px)' : SCREEN_PAD.paddingBottom }}
      onClick={(e) => { if (selecting && !e.target.closest('[data-book],[data-selbar]')) setSel(null); }}>
      {(
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', minHeight: 44 }}>
          <h1 style={H1}>Library</h1>
          {ALL.length > 0 && !selecting && <IconBtn name="more" onClick={() => setMenu(m => !m)} dark={menu} />}
          {menu && <>
            <div onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 6 }} />
            <div style={{ position: 'absolute', top: 52, right: 0, zIndex: 7, width: 236, padding: '4px 14px', borderRadius: 20, background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: 'var(--shadow-float)', animation: 'pop .18s ease-out', transformOrigin: 'top right' }}>
              {[['check', 'Select books', 'Pause, finish or remove several', () => { setMenu(false); startSel(null); }],
                ['bookmark', 'All bookmarks', 'Saved pages across books', () => { setMenu(false); openModal(<AllBookmarksSheet ctx={ctx} close={closeModal} onOpen={(e, p) => { closeModal(); openBook(e, p); }} />); }],
                ['plus', 'Add a book', 'A PDF or a paper book', () => { setMenu(false); go('upload'); }]].map(([ic, l, sub, fn], i, arr) => (
                <button key={l} onClick={fn} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', background: 'none', border: 'none', borderBottom: i < arr.length - 1 ? '1px solid var(--line)' : 'none', cursor: 'pointer', textAlign: 'left' }}>
                  <div style={{ width: 34, height: 34, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={ic} size={18} /></div>
                  <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
                    <div style={{ fontWeight: 500, fontSize: 14.5, color: 'var(--ink)' }}>{l}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>
                  </div>
                </button>
              ))}
            </div>
          </>}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginBottom: 16 }}>
        <Icon name="library" size={16} /> {ALL.length} book{ALL.length === 1 ? '' : 's'} on this phone &middot; {finished} finished
      </div>

      {ALL.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 48, padding: '0 16px', borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)', marginBottom: 12 }}>
          <Icon name="search" size={20} style={{ color: 'var(--ink-3)' }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by title or author" enterKeyHint="search"
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontSize: 15.5, color: 'var(--ink)' }} />
          {q && <button onClick={() => setQ('')} aria-label="Clear search" style={{ border: 'none', background: 'none', padding: 4, cursor: 'pointer', color: 'var(--ink-3)', display: 'flex' }}><Icon name="close" size={16} /></button>}
        </div>
      )}

      {ALL.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 12px 20px' }}>
          <div style={{ width: 64, height: 64, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}><Icon name="library" size={28} /></div>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)' }}>Your shelf is empty</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.45 }}>Add a PDF or a paper book. PDFs in your Volapace folder appear here too.</div>
          <div style={{ marginTop: 16 }}><Button icon="plus" onClick={() => go('upload')}>Add a book</Button></div>
        </div>
      ) : <>
      <HScroll gap={8} style={{ marginBottom: 16 }}>
        {LIB_FILTERS.map(([k, l]) => <Chip key={k} on={filter === k} onClick={() => { setFilter(k); setOpenId(null); }} style={{ scrollSnapAlign: 'start', display: 'inline-flex', alignItems: 'center', gap: 8 }}>{GRID_STATE[k] && <span style={{ width: 8, height: 8, borderRadius: 999, background: GRID_STATE[k].solid, boxShadow: filter === k ? '0 0 0 1.5px var(--cream)' : 'none' }} />}{l}</Chip>)}
      </HScroll>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.2 }}>
          {needle ? 'Results' : filter === 'all' ? 'All books' : label} <span style={{ color: 'var(--ink-3)', fontWeight: 500 }}>{shown.length}</span>
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
        <button onClick={() => setSortMenu(m => !m)} aria-label="Sort books" style={{ height: 40, padding: '0 12px 0 10px', borderRadius: 999, border: '1px solid var(--line)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
          background: sortMenu ? 'var(--ink)' : 'var(--fill)', color: sortMenu ? 'var(--cream)' : 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap' }}>
          <Icon name="sliders" size={16} />{sorter[2]}
        </button>
        {sortMenu && <>
          <div onClick={() => setSortMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 6 }} />
          <div style={{ position: 'absolute', top: 48, right: 0, zIndex: 7, width: 220, padding: '6px 6px', borderRadius: 20, background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: 'var(--shadow-float)', animation: 'pop .18s ease-out', transformOrigin: 'top right' }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12, color: 'var(--ink-3)', padding: '8px 10px 4px' }}>Sort by</div>
            {LIB_SORTS.map(([k, l]) => (
              <button key={k} onClick={() => { setSort(k); setSortMenu(false); }} style={{ width: '100%', height: 42, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px', borderRadius: 12, border: 'none', cursor: 'pointer', textAlign: 'left',
                background: sort === k ? 'var(--fill)' : 'none', fontFamily: 'var(--font-ui)', fontWeight: sort === k ? 600 : 500, fontSize: 14.5, color: 'var(--ink)' }}>
                <span style={{ flex: 1 }}>{l}</span>{sort === k && <Icon name="check" size={16} weight="bold" />}
              </button>
            ))}
          </div>
        </>}
        <div style={{ display: 'flex', padding: 4, borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)' }}>
          {[['grid', 'grid'], ['list', 'list']].map(([k, ic]) => (
            <button key={k} onClick={() => setView(k)} style={{ width: 36, height: 30, borderRadius: 999, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: view === k ? 'var(--surface)' : 'transparent', color: view === k ? 'var(--ink)' : 'var(--ink-3)', boxShadow: view === k ? '0 1px 3px rgba(0,0,0,0.1)' : 'none', transition: 'all .15s' }}>
              <Icon name={ic} size={18} />
            </button>
          ))}
        </div>
        </div>
      </div>

      {shown.length === 0 && <div style={{ textAlign: 'center', padding: '28px 0', fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)' }}>{needle ? `No books match “${q.trim()}”` : 'No books here yet'}</div>}

      <div key={filter + view + sort} style={{ animation: 'fadeUp .28s cubic-bezier(.2,.8,.2,1)' }}>
        {view === 'grid' ? (
          VIRTUAL ? <VirtualRows count={Math.ceil(shown.length / 3)} rowHeight={gridRowH} render={gridRow} />
          : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', columnGap: 12, rowGap: 20 }}>
            {shown.map(b => <GridBook key={b.id} book={b} onClick={() => open(b)} onHold={() => (selecting ? toggle(b.id) : startSel(b.id))} selecting={selecting} selected={selSet.has(b.id)} />)}
          </div>
        ) : (
          <>
            {VIRTUAL ? <VirtualRows count={shown.length} rowHeight={listRowH} render={(i) => listRow(shown[i])} />
              : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{shown.map(listRow)}</div>}
            {shown.length > 0 && !selecting && <div style={{ textAlign: 'center', marginTop: 16, fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)' }}>
              Swipe right to read, left to remove &middot; hold to select
            </div>}
          </>
        )}
      </div>
      </>}

      {/* selection: a card above the tab bar with the count, Select all and the actions */}
      {selecting && (
        <div data-selbar style={{ position: 'fixed', left: 14, right: 14, bottom: 'calc(var(--sab) + 82px)', zIndex: 50, padding: '12px 14px 10px', borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: 'var(--shadow-float)', animation: 'fadeUp .22s cubic-bezier(.2,.8,.2,1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
            <span style={{ flex: 1, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15.5, color: 'var(--ink)', letterSpacing: -0.2 }}>{picked.length ? `${picked.length} selected` : 'Tap books to select'}</span>
            <Chip on={picked.length === shown.length && shown.length > 0} onClick={() => setSel(picked.length === shown.length ? [] : shown.map(b => b.id))} style={{ height: 32, padding: '0 14px', fontSize: 13 }}>{picked.length === shown.length && shown.length ? 'Clear' : 'Select all'}</Chip>
            <IconBtn name="close" size={32} onClick={() => setSel(null)} />
          </div>
          <div style={{ display: 'flex', paddingTop: 10 }}>
            {[['pause', 'Pause', canPause.length, pauseSel], ['play', 'Resume', canResume.length, resumeSel], ['bookCheck', 'Finished', canFinish.length, finishSel], ['trash', 'Remove', picked.length, removeSel]].map(([ic, l, n, fn]) => {
              const red = l === 'Remove';
              return (
                <button key={l} onClick={fn} disabled={!n} style={{ flex: 1, border: 'none', background: 'none', padding: 0, opacity: n ? 1 : 0.35, cursor: n ? 'pointer' : 'default', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 40, height: 40, borderRadius: 999, background: red ? 'var(--sage-soft)' : 'var(--fill)', color: red ? 'var(--sage)' : 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={20} /></span>
                  <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 11.5, color: red ? 'var(--sage)' : 'var(--ink-2)' }}>{l}{n && !red && n !== picked.length ? ` · ${n}` : ''}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function bookMeta(b) {
  if (b.status === 'completed') return b.dayLabel;
  if (b.status === 'unscheduled') return 'Saved';
  if (b.status === 'paused') return `Paused \u00b7 ${b.planPct}%`;
  return `${b.planPct}% \u00b7 ${b.dayLabel}`;
}

const GRID_STATE = {
  active:      { label: 'Reading',  solid: 'var(--st-reading)',  solidFg: '#fff', icon: 'book' },
  completed:   { label: 'Finished', solid: 'var(--st-finished)', solidFg: '#fff', icon: 'check' },
  paused:      { label: 'Paused',   solid: 'var(--st-paused)',   solidFg: '#fff', icon: 'clock' },
  unscheduled: { label: 'Saved',    solid: 'var(--st-saved)',    solidFg: '#fff', icon: 'bookmark' },
};

function SelDot({ on, style = {} }) {
  return (
    <span style={{ width: 24, height: 24, borderRadius: 999, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      background: on ? 'var(--sage)' : 'rgba(255,255,255,0.92)', border: on ? 'none' : '1.5px solid rgba(0,0,0,0.3)', color: '#fff', animation: on ? 'pop .2s ease-out' : 'none', ...style }}>
      {on && <Icon name="check" size={14} weight="bold" />}
    </span>
  );
}

function GridBook({ book, onClick, onHold, selecting, selected }) {
  const [press, setPress] = React.useState(false);
  const hold = useHold(() => { setPress(false); onHold && onHold(); });
  const st = GRID_STATE[book.status] || GRID_STATE.unscheduled;
  const showPct = book.status === 'active' || book.status === 'paused';
  const h = hold.handlers;
  return (
    <button data-book onClick={() => { if (hold.fired.current) { hold.fired.current = false; return; } onClick(); }}
      onPointerDown={(e) => { setPress(true); h.onPointerDown(e); }} onPointerMove={h.onPointerMove} onPointerUp={() => { setPress(false); h.onPointerUp(); }} onPointerLeave={() => { setPress(false); h.onPointerLeave(); }} onPointerCancel={() => { setPress(false); h.onPointerCancel(); }} onContextMenu={h.onContextMenu}
      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', alignSelf: 'start', transform: press ? 'scale(0.96)' : selecting && selected ? 'scale(0.94)' : 'none', transition: 'transform .14s', WebkitTouchCallout: 'none' }}>
      <div style={{ position: 'relative', borderRadius: 12, outline: selecting && selected ? '2.5px solid var(--sage)' : 'none', outlineOffset: 2 }}>
        {selecting && <SelDot on={selected} style={{ position: 'absolute', left: 6, top: 6, zIndex: 2 }} />}
        <BookCover book={book} w={108} radius={10} foot={22} head={showPct ? 18 : 0} style={{ width: '100%', height: 'auto', aspectRatio: '2/3', boxShadow: 'none' }} />
        {showPct && <span style={{ position: 'absolute', right: 6, top: 6, height: 20, padding: '0 8px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', background: '#fff', color: '#141414', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 11, fontVariantNumeric: 'tabular-nums', boxShadow: '0 1px 4px rgba(0,0,0,0.25)' }}>{bookPage(book)}/{book.pages}</span>}
        <span style={{ position: 'absolute', left: 6, bottom: 6, display: 'inline-flex', alignItems: 'center', gap: 4, height: 18, padding: st.icon ? '0 6px 0 5px' : '0 7px', borderRadius: 999,
          background: st.solid, color: st.solidFg, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 9.5, boxShadow: '0 1px 4px rgba(0,0,0,0.25)' }}>
          {st.icon && <Icon name={st.icon} size={10} weight="bold" />}{st.label}
        </span>
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 13.5, color: 'var(--ink)', marginTop: 8, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{book.title}</div>
      {!showPct && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-3)', marginTop: 4 }}>{book.status === 'completed' ? book.dayLabel : `${book.pages} pages`}</div>}
    </button>
  );
}

function SwipeRow({ book, go, open, setOpen, onRemove, onHold, selecting, selected }) {
  const [dx, setDx] = React.useState(0);
  const drag = React.useRef(null);
  const hold = useHold(() => { drag.current = null; setDx(0); onHold && onHold(); });
  const REVEAL = 88, THRESH = 50;
  React.useEffect(() => { if (!open) setDx(0); }, [open]);
  const onDown = (e) => { hold.handlers.onPointerDown(e); if (selecting) return; drag.current = { x: e.clientX, base: dx }; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    hold.handlers.onPointerMove(e);
    if (!drag.current) return;
    setDx(Math.max(-REVEAL - 20, Math.min(REVEAL + 20, drag.current.base + (e.clientX - drag.current.x))));
  };
  const onUp = () => {
    hold.handlers.onPointerUp();
    if (!drag.current) return;
    drag.current = null;
    if (dx > THRESH) { setDx(REVEAL); setOpen(true); }
    else if (dx < -THRESH) { setDx(-REVEAL); setOpen(true); }
    else { setDx(0); setOpen(false); }
  };
  const moved = Math.abs(dx) > 4;
  const tap = () => { if (hold.fired.current) { hold.fired.current = false; return; } if (open) { setDx(0); setOpen(false); } else if (!moved) go(); };
  const act = (bg, icon, label, show, onClick) => (
    <button onClick={onClick} style={{ width: REVEAL, background: bg, border: 'none', cursor: 'pointer', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: show ? 1 : 0 }}>
      <Icon name={icon} size={20} /><span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 11 }}>{label}</span>
    </button>
  );

  return (
    <div data-book style={{ position: 'relative', borderRadius: 20, overflow: 'hidden', background: 'var(--surface)', border: '1px solid var(--line)' }}>

      <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
        {act('var(--ink)', 'play', 'Read', dx > 0, () => { setDx(0); setOpen(false); go(); })}
        <div style={{ flex: 1 }} />
        {act('var(--sage)', 'close', onRemove ? 'Remove' : 'Archive', dx < 0, () => { setDx(0); setOpen(false); onRemove && onRemove(); })}
      </div>
      <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClick={tap} onContextMenu={hold.handlers.onContextMenu}
        style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 14, padding: 12, background: selecting && selected ? 'var(--sage-soft)' : 'var(--surface)', cursor: 'pointer', touchAction: 'pan-y', WebkitTouchCallout: 'none',
          transform: `translateX(${dx}px)`, transition: drag.current ? 'none' : 'transform .28s cubic-bezier(.2,.8,.2,1)' }}>
        {selecting && <SelDot on={selected} />}

        <BookCover book={book} w={52} radius={7} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</div>
            <StatusBadge status={book.status} />
          </div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.author ? `By ${book.author} · ` : ''}{book.pages ? `${book.pages} pages` : book.genre}</div>
          {book.status !== 'unscheduled' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <div style={{ flex: 1 }}><ProgressBar value={book.planPct} height={5} fill="var(--ink)" /></div>
            </div>
          )}
          {book.status !== 'unscheduled' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
              <span>{book.status === 'completed' ? 'Finished' : `${bookPage(book)}/${book.pages} pages`}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// TAB 4 — YOU
// ════════════════════════════════════════════════════════════

const DEFAULT_NOTIFY = { on: true, time: '20:00', rescue: true, rescueTime: '21:00' };
const DEFAULT_QUIET = { on: false, from: '09:00', to: '17:00', days: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: false, Sun: false } };
const notifyOf = (ctx) => ({ ...DEFAULT_NOTIFY, ...(ctx.notify || {}) });
const quietOf = (ctx) => ({ ...DEFAULT_QUIET, ...(ctx.quiet || {}), days: { ...DEFAULT_QUIET.days, ...((ctx.quiet && ctx.quiet.days) || {}) } });

// Round avatar: the profile photo if there is one, else initials, else a person icon
function Avatar({ account, size = 46, onClick, style = {} }) {
  const name = (account && account.name || '').trim();
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} aria-label="Profile" style={{ width: size, height: size, borderRadius: 999, border: 'none', padding: 0, flexShrink: 0, overflow: 'hidden', background: 'var(--sage)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: Math.round(size * 0.38), cursor: onClick ? 'pointer' : 'default', ...style }}>
      {account && account.photo ? <img src={account.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : initials || <Icon name="user" size={snapIcon(size * 0.45)} />}
    </Tag>
  );
}

const sinceLabel = (s) => { if (!s) return ''; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const d = new Date(s + 'T00:00:00'); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); } return s; };

function YouScreen({ theme, setTheme, openModal, closeModal, account, setAccount, ctx = {}, update, go }) {
  const themes = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'contrast']];
  const editAccount = () => openModal(<AccountSheet close={closeModal} account={account} onSave={setAccount} />);
  const name = (account.name || '').trim();
  const lib = useLib();
  const life = lifetimeStats(ctx);
  const tp = timeParts(life.secs);
  const stats = [[life.booksAll, 'Total books'], [life.streak, 'Day streak'], [tp.n, tp.unit === 'reading' ? 'Time reading' : `Total ${tp.unit}`]];
  const n = notifyOf(ctx);
  const [folder, setFolder] = React.useState(() => Platform.folderInfo());
  React.useEffect(() => Platform.onResume(() => setFolder(Platform.folderInfo())), []);
  const [rescanned, setRescanned] = React.useState(false);
  const changePhoto = () => openModal(<PhotoSheet close={closeModal} account={account} setAccount={setAccount} />);
  const reminderSub = n.on ? `Daily at ${fmt12(n.time)}${n.rescue ? ` · rescue ${fmt12(n.rescueTime)}` : ''}` : 'Off';
  const iconBtn = (icon, label, onClick) => <button onClick={onClick} aria-label={label} title={label} style={{ width: 38, height: 38, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}><Icon name={icon} size={18} /></button>;
  return (
    <div style={SCREEN_PAD}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 16 }}>
        <h1 style={H1}>Profile</h1>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
        <div style={{ position: 'relative' }}>
          <Avatar account={account} size={64} onClick={changePhoto} />
          <span style={{ position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', border: '2px solid var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}><Icon name="camera" size={12} /></span>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, color: name ? 'var(--ink)' : 'var(--ink-3)', letterSpacing: -0.3 }}>{name || 'Your name'}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 2 }}>{[(typeof READER_TYPES !== 'undefined' && (READER_TYPES.find(t => t.k === account.readerType) || {}).label) || '', account.since ? `Reading since ${sinceLabel(account.since)}` : account.email || 'Stored only on this phone'].filter(Boolean).join(' · ')}</div>
        </div>
        <button onClick={() => editAccount()} style={{ height: 34, padding: '0 14px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 13, cursor: 'pointer' }}>Edit</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
        {stats.map(([v, l]) => (
          <div key={l} style={{ padding: '14px 12px', borderRadius: 16, background: 'var(--fill)' }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 22, color: 'var(--ink)', letterSpacing: -0.5 }}>{v}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 2 }}>{l}</div>
          </div>
        ))}
      </div>

      <SectionHead title="Appearance" />
      <div style={{ display: 'flex', padding: 4, borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)', marginBottom: 20 }}>
        {themes.map(([k, label, icon]) => {
          const on = theme === k;
          return (
            <button key={k} onClick={() => setTheme(k)} style={{ flex: 1, height: 40, borderRadius: 999, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              background: on ? 'var(--ink)' : 'transparent', color: on ? 'var(--cream)' : 'var(--ink-2)',
              fontFamily: 'var(--font-ui)', fontWeight: on ? 600 : 500, fontSize: 13.5, transition: 'all .18s' }}>
              <Icon name={icon} size={18} /> {label}
            </button>
          );
        })}
      </div>

      <SectionHead title="Preferences" />
      <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: '1px solid var(--line)' }}>
          <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="refresh" size={18} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>Smart catch-up</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{ctx.autoCatchUp ? 'Missed pages spread automatically' : 'Ask before spreading missed pages'}</div>
          </div>
          <Toggle on={!!ctx.autoCatchUp} onChange={v => update({ autoCatchUp: v })} />
        </div>
        <PrefRow icon="bell" title="Reminders & rest days" sub={reminderSub} onClick={() => go('reminders')} />
        <PrefRow icon="target" title="Yearly goal" sub={`${life.goal} books in ${TODAY.getFullYear()}`} onClick={() => openModal(<YearGoalSheet close={closeModal} value={life.goal} done={life.books} onSave={v => update({ yearGoal: v })} />)} />
        <PrefRow icon="upload" title="Export data" sub="Save your reading history as a file" onClick={() => openModal(<ExportSheet close={closeModal} ctx={ctx} account={account} />)} />
        <PrefRow icon="download" title="Import data" sub="From a Volapace CSV or JSON export" onClick={() => openModal(<ImportSheet close={closeModal} ctx={ctx} update={update} account={account} setAccount={setAccount} />)} last />
      </div>

      <SectionHead title="Storage" />
      <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', overflow: 'hidden', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: folder.canShare ? '1px solid var(--line)' : 'none' }}>
          <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 4 }}><Icon name="library" size={18} /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>Books folder</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rescanned ? `Checked · ${lib.length} book${lib.length === 1 ? '' : 's'}` : folder.shared ? 'Volapace (main storage)' : folder.path}</div>
          </div>
          {iconBtn('refresh', 'Look for new PDFs', () => { Platform.rescan(); Lib.sync(); setRescanned(true); setTimeout(() => setRescanned(false), 2200); })}
          {iconBtn('arrowRight', 'Open folder', () => Platform.openFolder())}
        </div>
        {folder.canShare && <PrefRow icon="pages" title="Use a Volapace folder" sub="Keep books in main storage, easy to find over USB" onClick={() => Platform.requestFolderAccess()} last />}
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', margin: '0 4px 20px', lineHeight: 1.45 }}>
        Everything stays on this phone. Volapace has no account and no sync.
      </div>

      <SectionHead title="About" />
      <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', overflow: 'hidden' }}>
        <PrefRow icon="info" title="About Volapace" sub={`Version ${Platform.appVersion()} · how it works`} onClick={() => openModal(<AboutSheet close={closeModal} />)} />
        <PrefRow icon="refresh" title="Check for updates" sub={`You have version ${Platform.appVersion()}`} onClick={() => openModal(<UpdateSheet close={closeModal} />)} last />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 20 }}>
        <VolapaceLogo size={20} /><span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)' }}>Volapace {Platform.appVersion()}</span>
      </div>
    </div>
  );
}

function PhotoSheet({ close, account, setAccount }) {
  const pick = async () => { const p = await Platform.pickImage(); if (p) setAccount({ ...account, photo: p }); close(); };
  return (
    <BottomSheet>
      <SheetHeader icon="camera" title="Profile photo" sub="Shown on Home and in your profile" />
      <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 20px' }}><Avatar account={account} size={96} /></div>
      <div style={{ display: 'flex', gap: 10 }}>
        {account.photo && <Button variant="soft" style={{ flex: 1 }} onClick={() => { const a = { ...account }; delete a.photo; setAccount(a); close(); }}>Remove</Button>}
        <Button icon="camera" style={{ flex: 2 }} onClick={pick}>{account.photo ? 'Choose another' : 'Choose a photo'}</Button>
      </div>
    </BottomSheet>
  );
}

function PrefRow({ icon, title, sub, onClick, last }) {
  return (
    <button onClick={onClick} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', background: 'none', border: 'none', borderBottom: last ? 'none' : '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={18} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>{title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>
      </div>
      <Icon name="chevronRight" size={18} style={{ color: 'var(--ink-3)' }} />
    </button>
  );
}

// ════════════════════════════════════════════════════════════
// MODALS & SHEETS
// ════════════════════════════════════════════════════════════

// A centred dialog (About, Check for updates). The app draws the dimmed backdrop; tapping it closes.
function Popup({ children }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'calc(var(--sat) + 20px) 20px calc(var(--sab) + 20px)', boxSizing: 'border-box', pointerEvents: 'none' }}>
      <div style={{ pointerEvents: 'auto', width: '100%', maxWidth: 380, maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: 24, borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', animation: 'pop .26s cubic-bezier(.2,1.1,.4,1)' }}>
        {children}
      </div>
    </div>
  );
}

// Check for updates: a progress bar while it asks for the latest release, then the outcome.
function UpdateSheet({ close }) {
  const [r, setR] = React.useState(null); // null while checking
  const [prog, setProg] = React.useState(0);
  const run = () => {
    setR(null); setProg(0);
    const t0 = Date.now();
    Platform.checkUpdate().then(x => {
      const wait = Math.max(0, 700 - (Date.now() - t0)); // let the bar be seen
      setTimeout(() => { setProg(100); setTimeout(() => setR(x || { error: 'Couldn’t check right now.' }), 350); }, wait);
    });
  };
  React.useEffect(run, []);
  React.useEffect(() => { // the bar creeps toward 90% until the answer comes
    if (r || prog >= 100) return;
    const id = setTimeout(() => setProg(p => Math.min(90, p + (90 - p) * 0.25 + 2)), 120);
    return () => clearTimeout(id);
  }, [prog, r]);
  const cur = Platform.appVersion();
  const notes = r && r.newer && r.notes ? r.notes.split('\n').map(l => l.replace(/^#+\s*|\*\*|`/g, '').replace(/^[-*]\s*/, '').trim()).filter(l => l && !/^volapace\s/i.test(l) && !/^v?\d+(\.\d+)+$/.test(l)).slice(0, 5) : [];
  const state = !r ? 'checking' : r.error ? 'error' : r.newer ? 'new' : 'ok';
  const title = { checking: 'Checking for updates…', ok: 'You’re up to date', new: `Version ${r && r.latest} is available`, error: 'Couldn’t check for updates' }[state];
  const sub = { checking: `Version ${cur} on this phone`, ok: `Version ${(r && r.current) || cur} is the latest.`, new: `You have version ${(r && r.current) || cur}.`, error: r && r.error }[state];
  const bar = state === 'checking' ? 'var(--ink)' : state === 'error' ? 'var(--ink-3)' : state === 'ok' ? 'var(--ok)' : 'var(--sage)';
  return (
    <Popup>
      {/* the app, centred */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <VolapaceLogo size={52} />
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 22, color: 'var(--ink)', letterSpacing: -0.6, marginTop: 10 }}>Volapace</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>Version {(r && r.current) || cur} on this phone</div>
      </div>
      {/* progress, then the outcome */}
      <div style={{ height: 6, borderRadius: 999, background: 'var(--track-off)', overflow: 'hidden', margin: '20px 0 16px' }}>
        <div style={{ height: '100%', width: `${state === 'checking' ? prog : 100}%`, borderRadius: 999, background: bar, transition: 'width .3s ease, background .3s' }} />
      </div>
      <div key={state} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, animation: state === 'checking' ? 'none' : 'fadeUp .25s' }}>
        {state !== 'checking' && (
          <span style={{ width: 22, height: 22, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: state === 'ok' ? 'var(--ok)' : state === 'new' ? 'var(--sage)' : 'var(--fill)', color: state === 'error' ? 'var(--ink-2)' : '#fff' }}>
            <Icon name={state === 'ok' ? 'check' : state === 'new' ? 'download' : 'close'} size={12} weight="bold" />
          </span>
        )}
        <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 16, color: 'var(--ink)', letterSpacing: -0.2 }}>{title}</span>
      </div>
      {state !== 'checking' && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', textAlign: 'center', marginTop: 4, lineHeight: 1.4 }}>{state === 'new' ? 'A newer version is ready to download.' : sub}</div>}
      {notes.length > 0 && (
        <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 14, background: 'var(--fill)', animation: 'fadeUp .3s' }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink)', marginBottom: 4 }}>What&rsquo;s new</div>
          {notes.map((l, i) => <div key={i} style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.45, marginTop: 4 }}><span style={{ color: 'var(--sage)' }}>&bull;</span><span>{l}</span></div>)}
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        {state === 'new' ? <>
          <Button variant="soft" style={{ flex: 1 }} onClick={close}>Not now</Button>
          <Button style={{ flex: 1.4 }} icon="download" onClick={() => { Platform.openUrl(r.apk || r.url); close(); }}>Download</Button>
        </> : state === 'error' ? <>
          <Button variant="soft" style={{ flex: 1 }} onClick={close}>Close</Button>
          <Button style={{ flex: 1 }} onClick={run}>Try again</Button>
        </> : <Button full variant={state === 'ok' ? 'primary' : 'soft'} onClick={close}>{state === 'ok' ? 'Done' : 'Cancel'}</Button>}
      </div>
      {state === 'new' && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-3)', textAlign: 'center', marginTop: 10 }}>Installs over this version. Your books and progress stay.</div>}
    </Popup>
  );
}

// A PDF opened with Volapace from another app: keep it in the library, or not
function IncomingSheet({ entry, onAdd, onCancel }) {
  const b = entryBook(entry);
  return (
    <Popup>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <BookCover book={b} w={84} radius={8} style={{ boxShadow: 'none', border: '1px solid var(--line)' }} />
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.3, lineHeight: 1.25, marginTop: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{b.title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>PDF{b.pages ? ` · ${b.pages} pages` : ''}</div>
        <div style={{ width: '100%', height: 1, background: 'var(--line)', margin: '16px 0' }} />
        <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.4 }}>Add to your library?</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.4 }}>It&rsquo;s saved in your Volapace folder, so you can plan it, read it and track your progress.</div>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={onCancel}>Not now</Button>
        <Button icon="plus" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={onAdd}>Add book</Button>
      </div>
    </Popup>
  );
}

// About: what Volapace is for, in two short paragraphs, then its key features
function AboutSheet({ close }) {
  const feats = ['Reading plans by pages, time or chapters', 'One shared streak across all your books', 'Highlights, notes and bookmarks', 'Progress stats and a yearly goal', 'Works fully offline, nothing leaves your phone'];
  const para = { fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5, margin: '0 0 10px' };
  return (
    <Popup>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <VolapaceLogo size={44} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.5 }}>Volapace</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>Version {Platform.appVersion()}</div>
        </div>
      </div>
      <p style={para}>Volapace helps you read more, and more steadily. Add a book, choose a pace, and it turns the book into a few pages a day.</p>
      <p style={{ ...para, marginBottom: 16 }}>As you read, it tracks your pages, time and streak, so you can see your progress and adjust your plan to fit your life.</p>
      <div style={{ paddingTop: 14, borderTop: '1px solid var(--line)' }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5, color: 'var(--ink)', marginBottom: 6 }}>Key features</div>
        {feats.map(f => (
          <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 0', fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink)' }}>
            <span style={{ width: 18, height: 18, borderRadius: 999, background: 'var(--sage-soft)', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="check" size={12} weight="bold" /></span>{f}
          </div>
        ))}
      </div>
      <Button full onClick={close} style={{ marginTop: 16 }}>Close</Button>
    </Popup>
  );
}

function SheetHeader({ icon, title, sub }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
      <div style={{ width: 44, height: 44, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={24} />
      </div>
      <div>
        <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)' }}>{title}</div>
        {sub && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}

function TimeField({ value, onChange, compact }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: compact ? 6 : 10, height: 50, padding: compact ? '0 10px' : '0 14px', minWidth: 0, borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)', cursor: 'pointer' }}>
      {!compact && <Icon name="clock" size={20} style={{ color: 'var(--ink-2)' }} />}
      <input type="time" value={value} onChange={e => e.target.value && onChange(e.target.value)}
        style={{ flex: 1, minWidth: 0, width: '100%', border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15.5, color: 'var(--ink)', colorScheme: 'light dark' }} />
    </label>
  );
}

function NotificationSheet({ close, value = DEFAULT_NOTIFY, onSave }) {
  const [on, setOn] = React.useState(value.on);
  const [time, setTime] = React.useState(value.time);
  const [nudge, setNudge] = React.useState(value.rescue);
  const blocked = on && !Platform.notificationsAllowed();
  return (
    <BottomSheet>
      <SheetHeader icon="bell" title="Notification tuning" sub="When Volapace should nudge you" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SheetToggleRow title="Daily reminder" sub="One nudge a day, unless you already read" on={on} onChange={setOn} />
        {on && <TimeField value={time} onChange={setTime} />}
        <SheetToggleRow title="Streak rescue" sub="Extra alert at 9 PM if your streak is about to break" on={nudge} onChange={setNudge} />
        {blocked && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.4 }}>Android will ask to allow notifications when you tap Done.</div>}
      </div>
      <div style={{ marginTop: 24 }}><Button full onClick={() => { onSave && onSave({ on, time, rescue: nudge }); close(); }}>Done</Button></div>
    </BottomSheet>
  );
}

function ReadingWindowsSheet({ close, value = DEFAULT_QUIET, onSave }) {
  const [on, setOn] = React.useState(value.on);
  const [from, setFrom] = React.useState(value.from);
  const [to, setTo] = React.useState(value.to);
  const [days, setDays] = React.useState(value.days);
  const mins = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
  const a = mins(from) / 1440 * 100, b = mins(to) / 1440 * 100;
  return (
    <BottomSheet>
      <SheetHeader icon="calendar" title="Reading windows" sub="Hours to keep quiet so nudges never interrupt" />
      <div style={{ marginBottom: 12 }}><SheetToggleRow title="Quiet hours" sub="Reminders that fall inside wait until after" on={on} onChange={setOn} /></div>
      {on && <>
        <div style={{ padding: '16px 16px', borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--line)', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>Quiet hours</span>
            <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 18, color: 'var(--sage-deep)' }}>{fmt12(from)} &ndash; {fmt12(to)}</span>
          </div>
          <div style={{ position: 'relative', height: 30, display: 'flex', alignItems: 'center', marginTop: 12 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, height: 8, borderRadius: 999, background: 'var(--track-off)' }} />
            {b > a ? <div style={{ position: 'absolute', left: `${a}%`, width: `${b - a}%`, height: 8, borderRadius: 999, background: 'var(--sage)' }} />
              : <><div style={{ position: 'absolute', left: 0, width: `${b}%`, height: 8, borderRadius: 999, background: 'var(--sage)' }} /><div style={{ position: 'absolute', left: `${a}%`, right: 0, height: 8, borderRadius: 999, background: 'var(--sage)' }} /></>}
            {[a, b].map((p, i) => <div key={i} style={{ position: 'absolute', left: `${p}%`, width: 22, height: 22, borderRadius: 999, background: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,.25), 0 0 0 2.5px var(--sage)', transform: 'translateX(-50%)' }} />)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
            <TimeField value={from} onChange={setFrom} />
            <TimeField value={to} onChange={setTo} />
          </div>
        </div>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink-2)', marginBottom: 10 }}>Active days</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          {Object.keys(days).map(d => {
            const sel = days[d];
            return (
              <button key={d} onClick={() => setDays(s => ({ ...s, [d]: !s[d] }))} style={{
                flex: 1, height: 44, cursor: 'pointer', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12.5,
                border: `1px solid ${sel ? 'var(--ink)' : 'var(--line)'}`, borderRadius: 999,
                background: sel ? 'var(--ink)' : 'var(--fill)', color: sel ? 'var(--cream)' : 'var(--ink-3)',
              }}>{d[0]}</button>
            );
          })}
        </div>
      </>}
      <div style={{ marginTop: 24 }}><Button full onClick={() => { onSave && onSave({ on, from, to, days }); close(); }}>Save windows</Button></div>
    </BottomSheet>
  );
}

function AccountSheet({ close, account, onSave }) {
  const [name, setName] = React.useState(account.name || '');
  const [email, setEmail] = React.useState(account.email || '');
  const [since, setSince] = React.useState(/^\d{4}-\d{2}-\d{2}$/.test(account.since || '') ? account.since : '');
  const validEmail = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const ok = validEmail;
  const field = (label, value, set, props = {}) => (
    <label style={{ display: 'block', padding: '10px 14px', borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)' }}>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)' }}>{label}</div>
      <input value={value} onChange={e => set(e.target.value)} {...props}
        style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', colorScheme: 'light dark', minHeight: 24, padding: '4px 0 0', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 16, color: 'var(--ink)' }} />
    </label>
  );
  return (
    <BottomSheet>
      <SheetHeader icon="user" title="Account details" sub="Kept on this phone only" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {field('Display name', name, setName, { autoComplete: 'name', placeholder: 'Your name' })}
        {field('Email (optional)', email, setEmail, { type: 'email', autoComplete: 'email', placeholder: 'you@example.com' })}
        {!validEmail && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--sage)', marginTop: -4, paddingLeft: 4 }}>Enter a valid email address</div>}
        {field('Reading since', since, setSince, { type: 'date', max: dayISO(TODAY) })}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
        <Button style={{ flex: 2 }} disabled={!ok} onClick={() => { onSave({ ...account, name: name.trim(), email: email.trim(), since: since || account.since || '' }); close(); }}>Save changes</Button>
      </div>
    </BottomSheet>
  );
}

function buildExport(ctx, account, inc) {
  const data = { exportedAt: new Date().toISOString(), app: 'Volapace' };
  const books = Lib.list().map(e => ({ e, b: entryBook(e, ctx), s: e.id === ctx.bookId ? ctx : (e.snap || {}) }));
  if (inc.account) data.account = account;
  if (inc.books) data.books = books.map(({ e, b, s }) => ({
    title: b.title, author: b.author, type: e.paper ? 'paper' : 'pdf', file: e.file || '', status: STATUS_META[b.status].label.toLowerCase(),
    pages: b.pages, currentPage: s.page || 1, percent: b.planPct, planDays: s.days || '', daysDone: s.doneDays || 0, pagesPerDay: s.ppd || '', skippedPages: s.skip || [],
    readPages: compactRanges(s.readPages || []).join(' '), finishedDate: (s.finishedAt || e.finishedAt) ? dayISO(new Date(s.finishedAt || e.finishedAt)) : '',
  }));

  if (inc.books) data.history = Object.keys(ctx.log || {}).sort().map(d => ({ date: d, minutes: Math.round((ctx.log[d].s || 0) / 60), pages: ctx.log[d].p || 0, sessions: ctx.log[d].n || 0 }));
  if (inc.streak) { const set = doneSet(ctx); data.streak = { current: streakCount(set), longest: longestStreak(set), goalDays: [...set].sort() }; }
  if (inc.bookmarks) data.bookmarks = books.flatMap(({ b, s }) => (s.bookmarks || []).map(p => ({ book: b.title, page: p })));
  if (inc.highlights) data.highlights = books.flatMap(({ b, s }) => (s.highlights || []).map(h => ({ book: b.title, page: h.page, color: h.color, text: h.text, note: h.note || '' })));
  return data;
}
function toCSV(data) {
  const esc = (v) => { const s = Array.isArray(v) ? v.join(' ') : v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const table = (name, rows) => { if (!rows || !rows.length) return ''; const cols = [...new Set(rows.flatMap(r => Object.keys(r)))]; return `# ${name}\n${cols.join(',')}\n${rows.map(r => cols.map(c => esc(r[c])).join(',')).join('\n')}\n\n`; };
  let out = '';
  if (data.account) out += table('account', [data.account]);
  if (data.books) out += table('books', data.books);
  if (data.history) out += table('reading_days', data.history);
  if (data.streak) out += table('goal_days', data.streak.goalDays.map(d => ({ date: d, goal_met: 'yes' })));
  if (data.bookmarks) out += table('bookmarks', data.bookmarks);
  if (data.highlights) out += table('highlights', data.highlights);
  return out || '# nothing to export yet\n';
}

function ExportSheet({ close, ctx, account }) {
  const [fmt, setFmt] = React.useState('csv');
  const [inc, setInc] = React.useState({ books: true, streak: true, bookmarks: true, highlights: true, account: false });
  const [done, setDone] = React.useState(false);
  const opts = [['books', 'Books & progress', 'Titles, pages, daily reading'], ['streak', 'Streak history', 'Every day you met your goal'], ['bookmarks', 'Bookmarks', 'Saved pages'], ['highlights', 'Highlights & notes', 'Passages and your thoughts'], ['account', 'Account details', 'Name and email']];
  const any = Object.values(inc).some(Boolean);
  const run = async () => {
    const data = buildExport(ctx, account, inc);
    const body = fmt === 'json' ? JSON.stringify(data, null, 2) : toCSV(data);
    const ok = await Platform.saveFile(`volapace-export-${dayISO(TODAY)}.${fmt}`, fmt === 'json' ? 'application/json' : 'text/csv', textToB64(body));
    if (ok) { setDone(true); setTimeout(close, 900); }
  };
  return (
    <BottomSheet>
      <SheetHeader icon="upload" title="Export data" sub="A copy of your reading history" />
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginBottom: 8 }}>Format</div>
      <div style={{ display: 'flex', padding: 4, borderRadius: 999, background: 'var(--fill)', marginBottom: 16 }}>
        {[['csv', 'CSV · spreadsheets'], ['json', 'JSON · developers']].map(([k, l]) => (
          <button key={k} onClick={() => setFmt(k)} style={{ flex: 1, height: 36, borderRadius: 999, border: 'none', cursor: 'pointer', fontFamily: 'var(--font-ui)', fontWeight: fmt === k ? 600 : 500, fontSize: 13.5, background: fmt === k ? 'var(--ink)' : 'transparent', color: fmt === k ? 'var(--cream)' : 'var(--ink-2)' }}>{l}</button>
        ))}
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginBottom: 8 }}>Include</div>
      <div style={{ borderRadius: 16, border: '1px solid var(--line)', overflow: 'hidden' }}>
        {opts.map(([k, t, sub], i) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderBottom: i < opts.length - 1 ? '1px solid var(--line)' : 'none' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>{t}</div>
              <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>
            </div>
            <Toggle on={inc[k]} onChange={v => setInc(s => ({ ...s, [k]: v }))} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
        <Button icon={done ? 'check' : 'upload'} style={{ flex: 2 }} disabled={!any} onClick={run}>{done ? 'Saved' : `Export ${fmt.toUpperCase()}`}</Button>
      </div>
    </BottomSheet>
  );
}

function YearGoalSheet({ close, value, done = 0, onSave }) {
  const [v, setV] = React.useState(value);
  return (
    <BottomSheet>
      <SheetHeader icon="target" title="Yearly goal" sub={`How many books in ${TODAY.getFullYear()}?`} />
      <NumField value={v} onChange={setV} min={1} max={200} suffix={v === 1 ? 'book' : 'books'} />
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {[6, 12, 24, 52].map(n => <Chip key={n} on={v === n} onClick={() => setV(n)} style={{ flex: 1 }}>{n}</Chip>)}
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 14, lineHeight: 1.4 }}>
        That&rsquo;s about one book every {Math.max(1, Math.round(365 / v))} days. You&rsquo;ve finished {done} so far.
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
        <Button style={{ flex: 2 }} onClick={() => { onSave(v); close(); }}>Save goal</Button>
      </div>
    </BottomSheet>
  );
}

function SheetToggleRow({ title, sub, on, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>
      </div>
      <Toggle on={on} onChange={onChange} />
    </div>
  );
}

Object.assign(window, {
  LibraryScreen, YouScreen, BottomSheet, VirtualRows, notifyOf, quietOf, Avatar, PhotoSheet, sinceLabel,
  ExportSheet, YearGoalSheet, NotificationSheet, ReadingWindowsSheet, AccountSheet,
});

// Every bookmark in every book, grouped by book
function AllBookmarksSheet({ ctx, close, onOpen }) {
  const books = Lib.list().map(e => ({ e, s: e.id === ctx.bookId ? ctx : (e.snap || {}) })).filter(x => (x.s.bookmarks || []).length);
  return (
    <BottomSheet>
      <SheetHeader icon="bookmark" title="Bookmarks" sub="Saved pages across your books" />
      <div style={{ maxHeight: '55vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {books.length === 0 && <div style={{ padding: 16, borderRadius: 16, background: 'var(--fill)', fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', textAlign: 'center' }}>No bookmarks yet. Tap the bookmark in the reader to save a page.</div>}
        {books.map(({ e, s }) => (
          <div key={e.id}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink-2)', margin: '0 4px 6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.title}</div>
            <BookmarkList pages={s.bookmarks} highlights={s.highlights || []} chs={e.id === PdfStore.id ? PdfStore.chapters : []} onOpen={p => onOpen(e, p)} />
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16 }}><Button full variant="soft" onClick={close}>Close</Button></div>
    </BottomSheet>
  );
}
Object.assign(window, { AllBookmarksSheet, IncomingSheet, UpdateSheet, AboutSheet, Popup });

// ── Import: read back a Volapace export (CSV or JSON) ──
// Reading history, streak days and finished books are restored even if none of the books are on this
// phone. Progress, bookmarks and notes go to matching books (by title); books that aren't here yet
// keep their progress waiting until the PDF is added (see applyImported in reader.jsx).
function parseCSV(text) {
  const sections = {}; let name = null, cols = null;
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else if (c !== undefined) cell += c; continue; }
    if (c === '"') { q = true; continue; }
    if (c === ',') { row.push(cell); cell = ''; continue; }
    if (c === '\n' || c === '\r' || c === undefined) { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += c;
  }
  for (const r of rows) {
    if (r.length === 1 && !r[0].trim()) { cols = null; continue; }
    if (r.length === 1 && r[0].startsWith('#')) { name = r[0].replace(/^#\s*/, '').trim(); sections[name] = []; cols = null; continue; }
    if (!name) continue;
    if (!cols) { cols = r.map(x => x.trim()); continue; }
    const o = {}; cols.forEach((k, j) => { o[k] = r[j] != null ? r[j] : ''; }); sections[name].push(o);
  }
  return {
    account: sections.account && sections.account[0],
    books: sections.books,
    history: sections.reading_days,
    streak: sections.goal_days ? { goalDays: sections.goal_days.map(r => r.date) } : null,
    bookmarks: sections.bookmarks,
    highlights: sections.highlights,
  };
}
const numList = (v) => Array.isArray(v) ? v.map(Number).filter(Boolean) : String(v || '').split(/[\s,]+/).flatMap(t => { const m = t.match(/^(\d+)(?:[-–](\d+))?$/); if (!m) return []; const a = +m[1], b = m[2] ? +m[2] : a; const o = []; for (let p = a; p <= b && o.length < 5000; p++) o.push(p); return o; });

function importData(data, ctx, update, account, setAccount) {
  const today = dayISO(TODAY);
  const out = { days: 0, streak: 0, books: 0, waiting: 0, marks: 0, notes: 0 };
  const patch = {};
  // reading history
  if (Array.isArray(data.history)) {
    const log = { ...(ctx.log || {}) };
    data.history.forEach(h => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(h.date || '')) return;
      const x = { s: 0, p: 0, n: 0, b: {}, ...(log[h.date] || {}) };
      x.s = Math.max(x.s, Math.round(+h.minutes * 60) || 0); x.p = Math.max(x.p, +h.pages || 0); x.n = Math.max(x.n, +h.sessions || 0);
      log[h.date] = x; out.days++;
    });
    patch.log = log;
  }
  // streak days
  const goal = data.streak && (data.streak.goalDays || []);
  if (goal && goal.length) { const set = doneSet(ctx); goal.forEach(d => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { if (!set.has(d)) out.streak++; set.add(d); } }); patch.doneDates = [...set]; }
  // books
  const lib = Lib.list();
  const find = (title) => { const k = normTitle(title); return lib.find(e => normTitle(e.title) === k || normTitle(e.file) === k) || null; };
  let pend; try { pend = JSON.parse(localStorage.getItem('vp_import')) || {}; } catch { pend = {}; }
  const snaps = {}; // id or 'pending:title' -> patch
  const target = (title) => { const e = find(title); const key = e ? e.id : 'p:' + normTitle(title); if (!snaps[key]) snaps[key] = { entry: e, title, s: {} }; return snaps[key]; };
  const finished = [...(ctx.finished || [])];
  (data.books || []).forEach(b => {
    if (!b.title) return;
    const t = target(b.title), s = t.s;
    if (+b.pages) s.pages = +b.pages;
    if (+b.currentPage) s.page = +b.currentPage;
    if (+b.planDays) { s.days = +b.planDays; s.doneDays = +b.daysDone || 0; s.ppd = +b.pagesPerDay || undefined; s.planVer = 1; s.planDraft = false; }
    const skip = numList(b.skippedPages); if (skip.length) s.skip = skip;
    const rp = numList(b.readPages); if (rp.length) s.readPages = rp;
    if (String(b.status).toLowerCase() === 'finished') {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(b.finishedDate || '') ? b.finishedDate : today;
      s.finishedAt = new Date(date + 'T12:00:00').getTime();
      const id = t.entry ? t.entry.id : 'imported:' + normTitle(b.title);
      if (!finished.some(f => f.id === id)) finished.push({ id, title: b.title, pages: +b.pages || 0, date });
    }
    out.books++;
  });
  if (finished.length !== (ctx.finished || []).length) patch.finished = finished;
  (data.bookmarks || []).forEach(m => { if (!m.book || !+m.page) return; const s = target(m.book).s; s.bookmarks = [...new Set([...(s.bookmarks || []), +m.page])].sort((a, b) => a - b); out.marks++; });
  (data.highlights || []).forEach((h, i) => { if (!h.book || !+h.page) return; const s = target(h.book).s; s.highlights = [...(s.highlights || []), { id: 'i' + Date.now().toString(36) + i, page: +h.page, text: h.text || '', note: h.note || '', color: HL_KEYS.includes(h.color) ? h.color : h.color === 'red' ? 'pink' : 'yellow', rects: [], at: Date.now() }]; out.notes++; });
  // write book progress
  Object.values(snaps).forEach(({ entry, title, s }) => {
    const merge = (old) => ({ ...old, ...s, bookmarks: [...new Set([...(old.bookmarks || []), ...(s.bookmarks || [])])].sort((a, b) => a - b), highlights: [...(old.highlights || []), ...(s.highlights || []).filter(h => !(old.highlights || []).some(o => o.page === h.page && o.text === h.text && o.note === h.note))], readPages: [...new Set([...(old.readPages || []), ...(s.readPages || [])])].sort((a, b) => a - b) });
    if (!entry) { pend[normTitle(title)] = merge(pend[normTitle(title)] || {}); out.waiting++; return; }
    if (entry.id === ctx.bookId) Object.assign(patch, merge(pickBook(ctx)));
    else Lib.upsert({ id: entry.id, snap: merge(entry.snap || {}), ...(s.finishedAt ? { finishedAt: s.finishedAt } : {}) });
  });
  try { localStorage.setItem('vp_import', JSON.stringify(pend)); } catch (e) {}
  if (data.account && setAccount && (!account.name || !account.email)) setAccount({ ...account, ...(account.name ? {} : { name: data.account.name || '' }), ...(account.email ? {} : { email: data.account.email || '' }) });
  if (Object.keys(patch).length) update(patch);
  return out;
}

function ImportSheet({ close, ctx, update, account, setAccount }) {
  const [state, setState] = React.useState(null); // null | 'busy' | { error } | result
  const pick = async () => {
    setState('busy');
    const f = await Platform.pickText();
    if (!f) { setState(null); return; }
    if (f.error) { setState({ error: 'Couldn’t read that file.' }); return; }
    try {
      const txt = f.text.replace(/^﻿/, '');
      const data = /^\s*\{/.test(txt) ? JSON.parse(txt) : parseCSV(txt);
      const r = importData(data, ctx, update, account, setAccount);
      if (!r.days && !r.streak && !r.books && !r.marks && !r.notes) { setState({ error: 'Nothing to import in that file. Pick a Volapace export.' }); return; }
      setState(r);
    } catch (e) { setState({ error: 'That doesn’t look like a Volapace export.' }); }
  };
  const r = state && typeof state === 'object' && !state.error ? state : null;
  const line = (n, l) => n ? <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--line)', fontFamily: 'var(--font-ui)', fontSize: 14.5 }}><span style={{ color: 'var(--ink-2)' }}>{l}</span><b style={{ fontWeight: 600, color: 'var(--ink)' }}>{n}</b></div> : null;
  return (
    <BottomSheet>
      <SheetHeader icon="download" title="Import data" sub="From a Volapace CSV or JSON export" />
      {!r ? <>
        <div style={{ padding: 14, borderRadius: 16, background: 'var(--fill)', fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.45, marginBottom: 14 }}>
          Your reading history, streak and finished books come back even if the PDFs aren&rsquo;t on this phone. Progress, bookmarks and notes join their books by title &mdash; books that aren&rsquo;t here yet pick them up when you add the PDF.
        </div>
        {state && state.error && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--sage)', margin: '0 4px 12px' }}>{state.error}</div>}
        <div style={{ display: 'flex', gap: 10 }}>
          <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
          <Button icon="download" style={{ flex: 2 }} disabled={state === 'busy'} onClick={pick}>{state === 'busy' ? 'Reading…' : 'Choose a file'}</Button>
        </div>
      </> : <>
        <div style={{ borderRadius: 16, border: '1px solid var(--line)', overflow: 'hidden', marginBottom: 14 }}>
          {line(r.days, 'Reading days')}{line(r.streak, 'New streak days')}{line(r.books, 'Books')}{line(r.waiting, 'Waiting for their PDF')}{line(r.marks, 'Bookmarks')}{line(r.notes, 'Highlights & notes')}
        </div>
        <Button full icon="check" onClick={close}>Done</Button>
      </>}
    </BottomSheet>
  );
}
Object.assign(window, { ImportSheet, parseCSV, importData });
