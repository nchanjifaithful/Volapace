// Library: every book on the phone, with filters, sort, search, grid / list and selection.

import React from 'react';
import { entryBook } from '../core/books.js';
import { dayISO } from '../core/dates.js';
import { plural } from '../core/format.js';
import { Lib, bookPage, setFav, useLib } from '../core/library.js';
import { readOf, reanchor } from '../core/plan.js';
import { Platform, TODAY } from '../core/platform.js';
import { RemoveBookSheet } from './book.jsx';
import { AllBookmarksSheet } from './profile-sheets.jsx';
import { BookCover, StatusBadge } from '../ui/covers.jsx';
import { H1, SCREEN_PAD } from '../ui/layout.jsx';
import { ScrollCtx } from '../ui/shell.jsx';
import { Button, Chip, HScroll, Icon, IconBtn, ProgressBar, Segmented } from '../ui/theme.jsx';

const LIB_FILTERS = [['all', 'All'], ['fav', 'Favorites'], ['active', 'Reading'], ['completed', 'Finished'], ['paused', 'Paused'], ['unscheduled', 'Saved']];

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
// Rows have a fixed height; the scroller is the app's content area (ScrollCtx from ui/shell.jsx).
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

export function LibraryScreen({ go, ctx = {}, update, openBook, forget, openModal, closeModal, sel, setSel }) {
  const [filter, setFilter] = React.useState(() => { const f = window.__vpLibFilter; window.__vpLibFilter = null; return f || 'all'; }); // Today's rows can open it on a filter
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
  const shown = React.useMemo(() => ALL.filter(b => (filter === 'all' || (filter === 'fav' ? b.fav : b.status === filter)) && (!needle || b.title.toLowerCase().includes(needle) || (b.author || '').toLowerCase().includes(needle)))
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
  const allShown = shown.length > 0 && shown.every(b => selSet.has(b.id));
  const canPause = picked.filter(b => b.status === 'active' && b.planned);
  const canResume = picked.filter(b => b.status === 'paused');
  const canFinish = picked.filter(b => b.status !== 'completed');
  const allFav = picked.length > 0 && picked.every(b => b.fav); // Favorite adds the stars, or takes them off when every picked book has one
  const [menu, setMenu] = React.useState(false);
  // change a book's own fields: the open book through update(), the others in their library snapshot
  const patchBook = (b, patch) => {
    if (b.id === ctx.bookId) update(patch);
    else { const e = Lib.get(b.id); if (e) Lib.upsert({ id: b.id, snap: { ...(e.snap || {}), ...patch }, ...('finishedAt' in patch ? { finishedAt: patch.finishedAt } : {}) }); }
  };
  const done = (msg) => { setSel(null); Platform.toast(msg); };
  const pauseSel = () => { canPause.forEach(b => patchBook(b, { paused: true })); done(`${plural(canPause.length, 'book')} paused`); };
  const resumeSel = () => { canResume.forEach(b => patchBook(b, { paused: false, ...reanchor(b.snap || {}) })); done(`${plural(canResume.length, 'book')} resumed`); };
  const finishSel = () => {
    const today = dayISO(TODAY), now = Date.now();
    canFinish.forEach(b => patchBook(b, { finishedAt: now, paused: false }));
    const fin = [...(ctx.finished || [])];
    canFinish.forEach(b => { if (!fin.some(f => f.id === b.id)) fin.push({ id: b.id, title: b.title, pages: b.pages, date: today }); });
    update({ finished: fin });
    done(`${plural(canFinish.length, 'book')} marked finished`);
  };
  const favSel = () => {
    const before = picked.map(b => [b.id, b.fav]), was = allFav, n = before.length; // Undo puts each book back as it was
    before.forEach(([id]) => setFav(id, !was)); setSel(null);
    Platform.toast(was ? `${n === 1 ? 'Removed' : `${n} books removed`} from favorites` : `${n === 1 ? 'Added' : `${n} books added`} to favorites`, { icon: was ? 'star' : 'starOn', action: { label: 'Undo', fn: () => before.forEach(([id, f]) => setFav(id, f)) } });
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
    <div style={{ ...SCREEN_PAD, position: 'relative', paddingBottom: selecting ? 'calc(var(--sab) + 240px)' : 'calc(var(--sab) + 120px)' }}
      onClick={(e) => { if (selecting && !e.target.closest('[data-book],[data-selbar]')) setSel(null); }}>
      {(
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', minHeight: 44 }}>
          <h1 style={H1}>Library</h1>
          {ALL.length > 0 && !selecting && <IconBtn name="more" onClick={() => setMenu(m => !m)} dark={menu} />}
          {menu && <>
            <div onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 6 }} />
            <div style={{ position: 'absolute', top: 52, right: 0, zIndex: 7, width: 236, padding: '4px 14px', borderRadius: 20, background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: 'var(--shadow-float)', animation: 'pop .18s ease-out', transformOrigin: 'top right' }}>
              {[['check', 'Select books', 'Favorite, pause, finish or remove', () => { setMenu(false); startSel(null); }],
                ['bookmark', 'All bookmarks', 'Saved pages across books', () => { setMenu(false); openModal(<AllBookmarksSheet ctx={ctx} close={closeModal} onOpen={(e, p) => { closeModal(); openBook(e, p); }} />); }],
                ['plus', 'Add a book', 'A PDF or a physical book', () => { setMenu(false); go('upload'); }]].map(([ic, l, sub, fn], i, arr) => (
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginBottom: 16 }}>
        <Icon name="library" size={16} /> {plural(ALL.length, 'book')} &middot; {finished} finished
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
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)' }}>Your library is empty</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.45 }}>Add a PDF or a physical book. PDFs in your Volapace folder appear here too.</div>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}><Button icon="plus" onClick={() => go('upload')}>Add a book</Button></div>
        </div>
      ) : <>
      <HScroll gap={8} style={{ marginBottom: 16 }}>
        {LIB_FILTERS.map(([k, l]) => <Chip key={k} on={filter === k} onClick={() => { setFilter(k); setOpenId(null); }} style={{ scrollSnapAlign: 'start', display: 'inline-flex', alignItems: 'center', gap: 6 }}>{k === 'fav' && <Icon name="starOn" size={14} style={{ color: filter === k ? 'var(--cream)' : 'var(--sage)' }} />}{GRID_STATE[k] && <span style={{ width: 8, height: 8, borderRadius: 999, background: GRID_STATE[k].solid, boxShadow: filter === k ? '0 0 0 1.5px var(--cream)' : 'none' }} />}{l}</Chip>)}
      </HScroll>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.2 }}>
          {needle ? 'Results' : filter === 'all' ? 'All books' : label} <span style={{ color: 'var(--ink-3)', fontWeight: 500 }}>{shown.length}</span>
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
        <button onClick={() => setSortMenu(m => !m)} aria-label="Sort books" style={{ height: 40, padding: '0 12px 0 10px', borderRadius: 999, border: '1px solid var(--line)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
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
        <Segmented size="sm" value={view} onChange={setView} options={[['grid', null, 'grid', 'Grid view'], ['list', null, 'list', 'List view']]} />
        </div>
      </div>

      {shown.length === 0 && (filter === 'fav' && !needle ? (
        <div style={{ textAlign: 'center', padding: '28px 12px' }}>
          <div style={{ width: 56, height: 56, borderRadius: 999, background: 'var(--sage-soft)', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}><Icon name="star" size={26} /></div>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 16, color: 'var(--ink)' }}>No favorites yet</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.45 }}>Tap the star on a book&rsquo;s page, or hold books here and tap Favorite.</div>
        </div>
      ) : <div style={{ textAlign: 'center', padding: '28px 0', fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)' }}>{needle ? `No books match “${q.trim()}”` : 'No books here yet'}</div>)}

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
            <Chip on={allShown} onClick={() => setSel(allShown ? [] : shown.map(b => b.id))} style={{ height: 32, padding: '0 14px', fontSize: 13 }}>{allShown ? 'Clear' : 'Select all'}</Chip>
            <IconBtn name="close" size={32} onClick={() => setSel(null)} />
          </div>
          <div style={{ display: 'flex', paddingTop: 10 }}>
            {[[allFav ? 'star' : 'starOn', allFav ? 'Unfavorite' : 'Favorite', picked.length, favSel], ['pause', 'Pause', canPause.length, pauseSel], ['play', 'Resume', canResume.length, resumeSel], ['bookCheck', 'Finish', canFinish.length, finishSel], ['trash', 'Remove', picked.length, removeSel]].map(([ic, l, n, fn]) => {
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

const GRID_STATE = {
  active:      { label: 'Reading',  solid: 'var(--st-reading)',  solidFg: '#fff', icon: 'book' },
  completed:   { label: 'Finished', solid: 'var(--st-finished)', solidFg: '#fff', icon: 'check' },
  paused:      { label: 'Paused',   solid: 'var(--st-paused)',   solidFg: '#fff', icon: 'clock' },
  unscheduled: { label: 'Saved',    solid: 'var(--st-saved)',    solidFg: '#fff', icon: 'bookmark' },
};

// A favourite book's star on its cover
function FavBadge({ style = {} }) {
  return <span aria-label="Favorite" style={{ width: 22, height: 22, borderRadius: 999, background: '#fff', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.25)', ...style }}><Icon name="starOn" size={13} /></span>;
}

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
        {book.fav && !selecting && <FavBadge style={{ position: 'absolute', left: 6, top: 6, zIndex: 2 }} />}
        <BookCover book={book} w={108} radius={10} foot={22} head={showPct ? 18 : 0} style={{ width: '100%', height: 'auto', aspectRatio: '2/3', boxShadow: 'none' }} />
        {showPct && <span style={{ position: 'absolute', right: 6, top: 6, height: 20, padding: '0 8px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', background: '#fff', color: '#141414', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 11, fontVariantNumeric: 'tabular-nums', boxShadow: '0 1px 4px rgba(0,0,0,0.25)' }}>{bookPage(book)}/{book.pages}</span>}
        <span style={{ position: 'absolute', left: 6, bottom: 6, display: 'inline-flex', alignItems: 'center', gap: 4, height: 18, padding: st.icon ? '0 6px 0 5px' : '0 7px', borderRadius: 999,
          background: st.solid, color: st.solidFg, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 9.5, boxShadow: '0 1px 4px rgba(0,0,0,0.25)' }}>
          {st.icon && <Icon name={st.icon} size={10} weight="bold" />}{st.label}
        </span>
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 13.5, color: 'var(--ink)', marginTop: 8, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{book.title}</div>
      {!showPct && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-3)', marginTop: 4 }}>{book.status === 'completed' ? book.dayLabel : book.pages ? plural(book.pages, 'page') : book.genre}</div>}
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
        {act('var(--sage)', 'trash', 'Remove', dx < 0, () => { setDx(0); setOpen(false); onRemove && onRemove(); })}
      </div>
      <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClick={tap} onContextMenu={hold.handlers.onContextMenu}
        style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 14, padding: 12, background: selecting && selected ? 'var(--sage-soft)' : 'var(--surface)', cursor: 'pointer', touchAction: 'pan-y', WebkitTouchCallout: 'none',
          transform: `translateX(${dx}px)`, transition: drag.current ? 'none' : 'transform .28s cubic-bezier(.2,.8,.2,1)' }}>
        {selecting && <SelDot on={selected} />}

        <BookCover book={book} w={52} radius={7} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {book.fav && <Icon name="starOn" size={15} style={{ color: 'var(--sage)', flexShrink: 0 }} />}
            <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</div>
            <StatusBadge status={book.status} />
          </div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.author ? `By ${book.author} · ` : ''}{book.pages ? plural(book.pages, 'page') : book.genre}</div>
          {book.status !== 'unscheduled' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <div style={{ flex: 1 }}><ProgressBar value={book.planPct} height={5} fill="var(--ink)" /></div>
            </div>
          )}
          {book.status !== 'unscheduled' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
              <span>{book.status === 'completed' ? 'Finished' : `${bookPage(book)}/${plural(book.pages, 'page')}`}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
