// reader-view.jsx — the PDF reader: paging (swipe) or vertical scrolling (continuous / snap),
// zoom, highlights + notes, bookmarks, contents, search, go-to-page, reading timer.
// Load after reader.jsx.

const PAGE_LOOKS = { light: 'none', sepia: 'sepia(0.4) brightness(0.97)', dark: 'invert(0.9) hue-rotate(180deg)' };
const ZMIN = 1, ZMAX = 4, PAGE_GAP = 12, SAMPLE_ASPECT = 1.45; // zoom runs from fit width to 400%
// Highlighter colours (older highlights saved as "red" show as pink)
const HL_KEYS = ['yellow', 'green', 'blue', 'pink'];
const HL_COLORS = { yellow: 'rgba(255,214,0,0.45)', green: 'rgba(52,199,89,0.32)', blue: 'rgba(10,132,255,0.24)', pink: 'rgba(255,45,135,0.24)', red: 'rgba(255,45,135,0.24)' };
const HL_SWATCH = { yellow: '#FFD600', green: '#34C759', blue: '#0A84FF', pink: '#FF2D87', red: '#FF2D87' };
const READ_GREEN = 'var(--ok)'; // the app's one 'done' colour (light/dark aware)

// Selection rectangles (0–1 of the page) → one clean bar per line. A text layer gives a ragged pile of
// rects (one per span, overlapping, uneven heights) that look striped when drawn; rects on the same line
// are joined, gaps between words are bridged, and every bar takes the line's full height.
// aspect = page height / width, so gaps are compared in the same units as the line height.
function lineRects(rects, aspect = 1.4) {
  const rs = (rects || []).filter(r => r[2] > 0 && r[3] > 0).map(r => [...r]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const lines = [];
  for (const r of rs) {
    const mid = r[1] + r[3] / 2;
    const L = lines.find(l => mid > l.top && mid < l.bot && r[3] < (l.bot - l.top) * 2.2 && (l.bot - l.top) < r[3] * 2.2);
    if (L) { L.items.push(r); L.top = Math.min(L.top, r[1]); L.bot = Math.max(L.bot, r[1] + r[3]); }
    else lines.push({ top: r[1], bot: r[1] + r[3], items: [r] });
  }
  const out = [];
  for (const l of lines) {
    const h = l.bot - l.top, gap = h * aspect * 0.9;
    let cur = null;
    for (const r of l.items.sort((a, b) => a[0] - b[0])) {
      if (cur && r[0] <= cur[1] + gap) cur[1] = Math.max(cur[1], r[0] + r[2]);
      else { if (cur) out.push([cur[0], l.top, cur[1] - cur[0], h]); cur = [r[0], r[0] + r[2]]; }
    }
    if (cur) out.push([cur[0], l.top, cur[1] - cur[0], h]);
  }
  return out;
}
const HL_FRESH = 1500; // a highlight made in the last moment sweeps in

// ── Sheets ──────────────────────────────────────────────────
function ReaderSheet({ title, onClose, children, right }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 8, display: 'flex', alignItems: 'flex-end' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.32)', animation: 'veilIn .2s' }} />
      <div style={{ position: 'relative', width: '100%', maxHeight: '80%', display: 'flex', flexDirection: 'column', background: 'var(--surface)', borderRadius: '28px 28px 0 0', padding: '10px 20px 32px', boxSizing: 'border-box', paddingBottom: 'calc(var(--sab) + 24px)', animation: 'sheetUp .3s cubic-bezier(.2,.8,.2,1)' }}>
        <div style={{ width: 38, height: 5, borderRadius: 999, background: 'var(--dash)', margin: '0 auto 14px' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.4 }}>{title}</span>
          {right || <IconBtn name="close" label="Close" size={36} onClick={onClose} />}
        </div>
        {children}
      </div>
    </div>
  );
}

function ListRow({ title, sub, onClick, right, indent = 0, bar }) {
  return (
    <button onClick={onClick} style={{ width: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 12, padding: `12px 4px 12px ${4 + indent * 16}px`, background: 'none', border: 'none', borderBottom: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}>
      {bar && <span style={{ alignSelf: 'stretch', width: 3, borderRadius: 2, background: bar, flexShrink: 0 }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: indent ? 400 : 500, fontSize: 15, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
        {sub && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{sub}</div>}
      </div>
      {right}
    </button>
  );
}
const emptyNote = (t) => <div style={{ padding: 20, textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.45 }}>{t}</div>;
const sheetScroll = { overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'none', minHeight: 120 };

async function pdfOutline(doc) {
  const items = await doc.getOutline().catch(() => null);
  if (!items) return [];
  const out = [];
  const walk = async (list, depth) => {
    for (const it of list) {
      let page = null;
      try {
        const dest = typeof it.dest === 'string' ? await doc.getDestination(it.dest) : it.dest;
        if (dest && dest[0]) page = (typeof dest[0] === 'number' ? dest[0] : await doc.getPageIndex(dest[0])) + 1;
      } catch (e) {}
      out.push({ title: it.title, page, depth });
      if (it.items && it.items.length && depth < 1) await walk(it.items, depth + 1);
    }
  };
  await walk(items, 0);
  return out;
}

const _textCache = new Map();
async function pageText(doc, n) {
  const k = (doc.fingerprints ? doc.fingerprints[0] : '') + ':' + n;
  if (_textCache.has(k)) return _textCache.get(k);
  const tc = await (await doc.getPage(n)).getTextContent();
  const t = tc.items.map(i => i.str).join(' ').replace(/\s+/g, ' ');
  _textCache.set(k, t); return t;
}


// Small round action at the end of a list row (remove a bookmark, edit a note)
const RowAction = ({ icon, label, onClick }) => (
  <span role="button" tabIndex={0} aria-label={label} onClick={e => { e.stopPropagation(); onClick(); }} onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); onClick(); } }}
    style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--fill)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-2)', cursor: 'pointer' }}><Icon name={icon} size={14} /></span>
);

function ContentsSheet({ doc, manual, page, bookmarks, highlights, onJump, onRemoveMark, onEditHl, onNewNote, onClose, initialTab = 'contents' }) {
  const [tab, setTab] = React.useState(initialTab);
  const [toc, setToc] = React.useState(null);
  // chapter starts marked by hand win over the PDF's own outline, as everywhere else in the app
  React.useEffect(() => {
    if (manual) setToc(manual.map(c => ({ ...c, depth: 0 })));
    else if (doc) pdfOutline(doc).then(setToc);
    else setToc([]);
  }, [doc, manual]);
  const hl = [...highlights].sort((a, b) => a.page - b.page || a.at - b.at);
  return (
    <ReaderSheet title="Contents" onClose={onClose}>
      <Segmented value={tab} onChange={setTab} style={{ marginBottom: 8 }} options={[['contents', 'Chapters'], ['marks', `Bookmarks${bookmarks.length ? ' · ' + bookmarks.length : ''}`], ['hl', `Notes${hl.length ? ' · ' + hl.length : ''}`]]} />
      <button onClick={onNewNote} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, margin: '4px 0 8px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--fill)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5, cursor: 'pointer', flexShrink: 0 }}>
        <Icon name="plus" size={16} /> New note on this page (p. {page})
      </button>
      <div style={sheetScroll}>
        {tab === 'contents' && (toc === null ? emptyNote('Loading\u2026')
          : toc.length === 0 ? emptyNote('This PDF has no chapter list. Use bookmarks to mark your own.')
          : toc.map((t, i) => <ListRow key={i} indent={t.depth} title={t.title} onClick={() => t.page && onJump(t.page)}
              right={<span style={{ fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 500, fontVariantNumeric: 'tabular-nums', color: t.page && page >= t.page && (!toc[i + 1] || !toc[i + 1].page || page < toc[i + 1].page) ? 'var(--sage)' : 'var(--ink-3)' }}>{t.page || '\u2013'}</span>} />))}
        {tab === 'marks' && (bookmarks.length === 0 ? emptyNote('No bookmarks yet. Tap the bookmark button while reading.')
          : bookmarks.map(p => <ListRow key={p} title={`Page ${p}`} sub={p === page ? 'You are here' : null} onClick={() => onJump(p)}
              right={<RowAction icon="close" label="Remove bookmark" onClick={() => onRemoveMark(p)} />} />))}
        {tab === 'hl' && (hl.length === 0 ? emptyNote('Select text on a page to highlight it or add a note.')
          : hl.map(h => <ListRow key={h.id} bar={h.text ? (HL_SWATCH[h.color] || HL_SWATCH.yellow) : 'var(--ink)'} title={h.text ? `“${h.text}”` : (h.note || 'Page note')} sub={<>{h.text && h.note && <span style={{ color: 'var(--ink)' }}>{h.note} &middot; </span>}Page {h.page}</>} onClick={() => onJump(h.page)}
              right={<RowAction icon="note" label="Edit note" onClick={() => onEditHl(h)} />} />))}
      </div>
    </ReaderSheet>
  );
}

// Search state lives in the reader (and in the book's saved state), so closing the sheet and coming
// back keeps the query, the results and which one you opened.
function useBookSearch(doc, total, saved, onSave) {
  const [s, setS] = React.useState(() => saved || { q: '', res: [], done: false, active: -1 });
  const [busy, setBusy] = React.useState(false);
  const [scanned, setScanned] = React.useState(saved && saved.done ? total : 0);
  const token = React.useRef(0);
  const save = (n) => { setS(n); onSave && onSave({ ...n, res: n.res.slice(0, 500) }); };
  const run = async (q) => {
    const term = q.trim().toLowerCase(); if (term.length < 2 || !doc) return;
    const my = ++token.current; setBusy(true); setScanned(0);
    const found = [];
    setS({ q, term: q, res: [], done: false, active: -1 });
    for (let p = 1; p <= total && found.length < 500; p++) {
      if (token.current !== my) return;
      const text = await pageText(doc, p);
      const low = text.toLowerCase();
      let i = low.indexOf(term);
      while (i >= 0 && found.length < 500) {
        found.push({ p, snip: (i > 30 ? '…' : '') + text.slice(Math.max(0, i - 30), i + term.length + 50) + '…', at: i, len: term.length });
        i = low.indexOf(term, i + term.length);
      }
      if (p % 10 === 0) { setScanned(p); setS({ q, term: q, res: [...found], done: false, active: -1 }); }
    }
    setBusy(false); setScanned(total);
    save({ q, term: q, res: found, done: true, active: -1 });
  };
  React.useEffect(() => () => { token.current++; }, []);
  // `q` is the text in the box; `term` is what was last searched for (hits and counts follow `term`,
  // so typing a new query doesn't change them until you search again)
  return { ...s, term: s.term != null ? s.term : s.q, busy, scanned, run, setActive: (i) => save({ ...s, active: i }), clear: () => { token.current++; setBusy(false); setScanned(0); save({ q: '', term: '', res: [], done: false, active: -1 }); }, setQ: (q) => setS(x => ({ ...x, q })) };
}

function SearchSheet({ search, total, onJump, onClose }) {
  const { q, term, res, busy, scanned, done, active } = search;
  return (
    <ReaderSheet title="Search" onClose={onClose}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, height: 48, padding: '0 14px', borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)' }}>
          <Icon name="search" size={18} style={{ color: 'var(--ink-3)' }} />
          <input autoFocus={!q} value={q} onChange={e => search.setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && search.run(q)} placeholder="Find in book" enterKeyHint="search"
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontSize: 15, color: 'var(--ink)' }} />
          {q && <button onClick={search.clear} aria-label="Clear search" style={{ border: 'none', background: 'none', padding: 4, cursor: 'pointer', color: 'var(--ink-3)', display: 'flex' }}><Icon name="close" size={16} /></button>}
        </div>
        <Button style={{ height: 48, padding: '0 18px', fontSize: 15 }} onClick={() => search.run(q)}>Find</Button>
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 6, minHeight: 16 }}>
        {busy ? `Searching… page ${scanned} of ${total}` : done ? `${res.length >= 500 ? '500+ results' : plural(res.length, 'result')} for “${term}”` : ''}
      </div>
      <div style={sheetScroll}>
        {res.map((r, i) => <ListRow key={i} bar={i === active ? 'var(--sage)' : null} title={`Page ${r.p}`} sub={r.snip} onClick={() => { search.setActive(i); onJump(r.p, true); }} right={<Icon name="chevronRight" size={16} style={{ color: 'var(--ink-3)' }} />} />)}
        {done && !busy && res.length === 0 && emptyNote('No matches. Try a shorter word.')}
      </div>
    </ReaderSheet>
  );
}


function DisplaySheet({ look, setLook, mode, setMode, snap, setSnap, zoom, setZoom, autoTick, setAutoTick, onClose }) {
  const lbl = (t) => <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', margin: '0 0 8px' }}>{t}</div>;
  const hint = (t) => <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.4, margin: '8px 4px 0' }}>{t}</div>;
  return (
    <ReaderSheet title="Display" onClose={onClose}>
      <div style={sheetScroll}>
        {lbl('Page color')}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
          {[['light', 'Light', '#fff', '#141414'], ['sepia', 'Sepia', '#F3E7CF', '#4A3B26'], ['dark', 'Night', '#1A1A1A', '#E8E8E8']].map(([k, l, bg, fg]) => (
            <button key={k} onClick={() => setLook(k)} style={{ height: 60, borderRadius: 16, cursor: 'pointer', background: bg, color: fg, border: look === k ? '2px solid var(--sage)' : '1px solid var(--line)' }}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 19, lineHeight: 1 }}>Aa</div><div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, marginTop: 4 }}>{l}</div>
            </button>
          ))}
        </div>
        {lbl('How you move between pages')}
        <Segmented value={mode} onChange={setMode} options={[['vertical', 'Scroll up & down', 'chevronDown'], ['horizontal', 'Swipe left & right', 'arrowRight']]} />
        {mode === 'horizontal' && hint('Swipe left for the next page and right for the previous one, like turning pages in a book.')}
        {mode === 'vertical' && (
          <div>
            {hint(snap ? 'Each scroll settles at the top of a page, so one page fills the screen at a time.' : 'Pages run one after another, and you can stop anywhere, like a long document.')}
            <div style={{ marginTop: 10 }}><Segmented value={snap ? 'snap' : 'continuous'} onChange={v => setSnap(v === 'snap')} options={[['continuous', 'Continuous'], ['snap', 'One page at a time']]} /></div>
          </div>
        )}
        <div style={{ height: 18 }} />
        {lbl('Zoom')}
        <div style={{ display: 'flex', gap: 8 }}>
          {[[1, 'Fit width'], [1.5, '150%'], [2, '200%']].map(([z, l]) => <Chip key={z} on={zoom === z} onClick={() => setZoom(z)} style={{ flex: 1 }}>{l}</Chip>)}
        </div>
        <div style={{ height: 18 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, background: 'var(--fill)', border: '1px solid var(--line)' }}>
          <div style={{ flex: 1, fontFamily: 'var(--font-ui)' }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>Tick pages as I turn them</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>A page you stay on for a few seconds counts as read when you move on</div>
          </div>
          <Toggle on={autoTick} onChange={setAutoTick} />
        </div>
      </div>
    </ReaderSheet>
  );
}

function GotoSheet({ page, total, onJump, onClose, today }) {
  const [v, setV] = React.useState(String(page));
  const n = parseInt(v); const valid = n >= 1 && n <= total;
  const go = () => { if (valid) onJump(n); };
  return (
    <ReaderSheet title="Go to page" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 6 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, height: 48, padding: '0 16px', borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)', boxSizing: 'border-box' }}>
          <input autoFocus inputMode="numeric" value={v} onChange={e => setV(e.target.value.replace(/\D/g, ''))} onKeyDown={e => e.key === 'Enter' && go()}
            style={{ flex: 1, minWidth: 0, width: '100%', border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, color: 'var(--ink)', height: 46, padding: 0 }} />
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-3)', flexShrink: 0 }}>of {total}</span>
        </div>
        <Button style={{ height: 48, padding: '0 22px', fontSize: 15, flexShrink: 0 }} disabled={!valid} onClick={go}>Go</Button>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {today && <Chip onClick={() => onJump(today.from)}>Today&rsquo;s start &middot; p. {today.from}</Chip>}
        <Chip onClick={() => onJump(1)}>First page</Chip>
        <Chip onClick={() => onJump(total)}>Last page</Chip>
      </div>
      </div>
    </ReaderSheet>
  );
}

function NoteSheet({ hl, isNew, onSave, onDelete, onClose }) {
  const [note, setNote] = React.useState(hl.note || '');
  const [color, setColor] = React.useState(hl.color === 'red' ? 'pink' : hl.color || 'yellow');
  const pageNote = !hl.text;
  return (
    <ReaderSheet title={hl.note ? 'Edit note' : 'Add a note'} onClose={onClose}>
      {!pageNote && <div style={{ padding: '10px 14px', borderLeft: `3px solid ${HL_SWATCH[color]}`, background: 'var(--fill)', borderRadius: '0 12px 12px 0', fontFamily: 'var(--font-serif)', fontSize: 15, lineHeight: 1.45, color: 'var(--ink)', marginBottom: 12, maxHeight: 110, overflow: 'auto' }}>&ldquo;{hl.text}&rdquo;</div>}
      {/* no autofocus: the keyboard opens only when you tap the box yourself */}
      <textarea value={note} onChange={e => setNote(e.target.value)} placeholder={pageNote ? 'What’s on your mind about this page?' : 'Your thoughts on this passage'} rows={4}
        style={{ width: '100%', boxSizing: 'border-box', resize: 'none', padding: 14, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', outline: 'none', fontFamily: 'var(--font-ui)', fontSize: 15, lineHeight: 1.45, color: 'var(--ink)' }} />
      {pageNote ? <div style={{ height: 18 }} /> : <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0 16px' }}>
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', flex: 1 }}>Color</span>
        {HL_KEYS.map(c => <button key={c} onClick={() => setColor(c)} aria-label={c} style={{ width: 28, height: 28, borderRadius: 999, border: 'none', cursor: 'pointer', background: HL_SWATCH[c], boxShadow: color === c ? '0 0 0 2px var(--surface), 0 0 0 4px var(--ink)' : 'none' }} />)}
      </div>}
      <div style={{ display: 'flex', gap: 10 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={isNew ? onClose : onDelete}>{isNew ? 'Cancel' : pageNote ? 'Delete note' : 'Remove highlight'}</Button>
        <Button style={{ flex: 1 }} disabled={pageNote && !note.trim()} onClick={() => onSave(note.trim(), color)}>Save</Button>
      </div>
    </ReaderSheet>
  );
}

function ToolBtn({ icon, label, on, onClick }) {
  return (
    <button onClick={onClick} title={label} style={{ flex: 1, height: 44, border: 'none', background: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, color: on ? 'var(--sage)' : 'var(--ink)' }}>
      <Icon name={icon} size={20} />
      <span style={{ fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 500, color: on ? 'var(--sage)' : 'var(--ink-2)' }}>{label}</span>
    </button>
  );
}

// ── One page with its overlays ─────────────────────────────
// The page image gets the page-colour filter; the overlays (read tick, bookmark, search hits) don't.
// hit: { term, occ } — every match of the search on this page is tinted; only match number occ
// (the one you stepped to) gets the outline and a single soft ripple.
function PageView({ n, doc, pw, ph, look, skipped, marked, read, onToggleRead, highlights, onHlTap, activeHl, onTextLayer, live, anim, hit, after }) {
  const [hits, setHits] = React.useState([]);
  const boxRef = React.useRef(null);
  const pageRef = React.useRef(null);
  const term = hit ? hit.term : null, occ = hit ? hit.occ : -1;
  const findHits = React.useCallback(() => {
    const box = boxRef.current, pg = pageRef.current;
    if (!term || !box || !pg) { setHits([]); return; }
    const t = term.toLowerCase(), pr = pg.getBoundingClientRect(), out = [];
    let k = 0;
    box.querySelectorAll('span').forEach(sp => {
      const node = sp.firstChild; if (!node || node.nodeType !== 3) return;
      const low = node.textContent.toLowerCase(); let i = low.indexOf(t);
      while (i >= 0) {
        const r = document.createRange(); r.setStart(node, i); r.setEnd(node, Math.min(node.length, i + t.length));
        [...r.getClientRects()].forEach(b => out.push({ k, r: [(b.left - pr.left) / pr.width, (b.top - pr.top) / pr.height, b.width / pr.width, b.height / pr.height] }));
        k++; i = low.indexOf(t, i + t.length);
      }
    });
    setHits(out);
  }, [term]);
  React.useEffect(() => { findHits(); }, [term, pw]);
  React.useEffect(() => { // bring the current match into view
    if (occ < 0 || !hits.length) return;
    const el = pageRef.current && (pageRef.current.querySelector(`[data-hit="${occ}"]`) || pageRef.current.querySelector('[data-hit]'));
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
  }, [occ, hits]);
  return (
    <div style={{ flexShrink: 0, animation: anim }}>
      <div ref={pageRef} className="vp-page" data-page={n} style={{ position: 'relative', width: pw, height: ph, background: '#fff', outline: '1px solid var(--line)', userSelect: 'text', WebkitUserSelect: 'text', scrollSnapAlign: 'start', overflow: 'hidden', isolation: 'isolate', contain: 'layout paint' }}>
        <div style={{ position: 'absolute', inset: 0, filter: PAGE_LOOKS[look] }}>
          {live && doc ? <PdfPage doc={doc} n={n} width={pw} textLayer onText={(box) => { boxRef.current = box; findHits(); onTextLayer && onTextLayer(n, box); }} /> : null}
          {highlights.map(h => { const fresh = Date.now() - (h.at || 0) < HL_FRESH; return lineRects(h.rects, ph / pw).map((r, i) => (
            <div key={h.id + i} onClick={e => { e.stopPropagation(); onHlTap(h); }} style={{ position: 'absolute', left: r[0] * pw - 1.5, top: r[1] * ph - 1, width: r[2] * pw + 3, height: r[3] * ph + 2, background: HL_COLORS[h.color] || HL_COLORS.yellow, mixBlendMode: 'multiply', borderRadius: 3, zIndex: 3, cursor: 'pointer',
              boxShadow: activeHl === h.id ? `inset 0 -2px 0 ${HL_SWATCH[h.color] || HL_SWATCH.yellow}` : 'none', transition: 'box-shadow .15s',
              transformOrigin: 'left center', animation: fresh ? `hlIn .32s cubic-bezier(.2,.8,.2,1) ${i * 0.06}s both` : 'none' }} />
          )); })}
        </div>
        {!live && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-3)' }}>{n}</div>}
        {hits.map(({ k, r }, i) => { const on = k === occ; return <div key={'h' + i + (on ? 'on' : '')} data-hit={k} style={{ position: 'absolute', left: r[0] * pw - 1, top: r[1] * ph - 1, width: r[2] * pw + 2, height: r[3] * ph + 2, borderRadius: 3, background: on ? 'rgba(255,196,0,0.42)' : 'rgba(255,214,0,0.22)', outline: on ? '1.5px solid #E5A000' : 'none', zIndex: 4, pointerEvents: 'none', animation: on ? 'hitPulse 1s ease-out 1' : 'none' }} />; })}
        {highlights.filter(h => h.note && (h.rects || []).length).map(h => { const r = h.rects[h.rects.length - 1]; return (
          <div key={h.id + 'n'} onClick={e => { e.stopPropagation(); onHlTap(h, 'note'); }} style={{ position: 'absolute', left: Math.min(pw - 18, (r[0] + r[2]) * pw + 2), top: r[1] * ph - 6, width: 14, height: 14, borderRadius: 999, background: HL_SWATCH[h.color] || HL_SWATCH.yellow, color: '#fff', zIndex: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Icon name="edit" size={10} weight="bold" /></div>
        ); })}
        {highlights.filter(h => !(h.rects || []).length).map((h, i) => (
          <button key={h.id + 'p'} onClick={e => { e.stopPropagation(); onHlTap(h); }} aria-label="Page note" style={{ position: 'absolute', left: 10 + i * 30, top: 10, width: 26, height: 26, borderRadius: 999, border: 'none', background: '#141414', color: '#fff', zIndex: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}><Icon name="note" size={14} /></button>
        ))}
        {skipped && <div style={{ position: 'absolute', inset: 0, zIndex: 5, background: 'rgba(255,255,255,0.55)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 14, pointerEvents: 'none' }}><span style={{ padding: '6px 12px', borderRadius: 999, background: '#141414', color: '#fff', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 12 }}>Not a reading page</span></div>}
        {marked && <div style={{ position: 'absolute', top: -1, right: 18, zIndex: 5, color: 'var(--sage)', pointerEvents: 'none' }}><svg width="18" height="26" viewBox="0 0 18 26"><path d="M0 0h18v26l-9-6-9 6z" fill="currentColor" /></svg></div>}
        {/* read dot: green when the page is read; tap it, or double-tap the page */}
        {!skipped && onToggleRead && (
          <button onClick={e => { e.stopPropagation(); onToggleRead(n); }} aria-label={read ? `Page ${n} read` : `Mark page ${n} as read`} aria-pressed={read}
            style={{ position: 'absolute', right: 6, bottom: 6, zIndex: 6, width: 36, height: 36, padding: 0, border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span key={read ? 'r' : 'u'} style={{ width: 20, height: 20, borderRadius: 999, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: read ? READ_GREEN : 'rgba(255,255,255,0.9)', border: read ? 'none' : '1.5px solid rgba(0,0,0,0.28)', color: '#fff', animation: read ? 'pop .3s cubic-bezier(.2,1.4,.4,1)' : 'none' }}>
              {read && <Icon name="check" size={14} weight="bold" />}
            </span>
          </button>
        )}

      </div>
      {after}
    </div>
  );
}

// "End of day" marker shown after the last page of each plan day
function DayEnd({ d, status, onNext, vertical }) {
  const today = status === 'today', done = status === 'done', cu = status === 'catchup';
  return (
    <div onClick={e => e.stopPropagation()} style={{ width: '100%', boxSizing: 'border-box', marginTop: vertical ? 10 : 12, padding: '12px 14px', borderRadius: 16, display: 'flex', alignItems: 'center', gap: 12,
      background: today ? 'var(--sage)' : cu ? 'var(--amber-soft)' : 'var(--surface)', color: today ? '#fff' : 'var(--ink)', border: today ? 'none' : cu ? '1px solid var(--amber-ring)' : '1px solid var(--line)' }}>
      <div style={{ width: 32, height: 32, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: today ? 'rgba(255,255,255,0.18)' : cu ? 'var(--amber)' : done ? 'var(--ink)' : 'var(--fill)', color: today || done || cu ? '#fff' : 'var(--ink-2)' }}>
        <Icon name={done ? 'check' : cu ? 'clock' : 'flame'} size={16} weight={done ? 'bold' : 'regular'} />
      </div>
      <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{today ? 'End of today’s reading' : cu ? `End of Day ${d + 1} · catch-up` : `End of Day ${d + 1}`}</div>
        <div style={{ fontSize: 12, opacity: today ? 0.85 : 1, color: today ? '#fff' : 'var(--ink-2)', marginTop: 2 }}>{today ? 'That’s your goal for today. Keep going if you like.' : cu ? 'A missed day. Keep going to catch up.' : done ? 'Completed' : status === 'skipped' ? 'Skipped' : 'Planned for later'}</div>
      </div>
      {onNext && <button onClick={onNext} style={{ height: 32, padding: '0 12px', borderRadius: 999, border: today ? 'none' : '1px solid var(--line)', background: today ? '#fff' : 'var(--fill)', color: today ? 'var(--sage)' : 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12.5, cursor: 'pointer', flexShrink: 0 }}>Keep reading</button>}
    </div>
  );
}

function MenuRow({ icon, label, sub, onClick, on }) {
  return (
    <button onClick={onClick} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 4px', background: 'none', border: 'none', borderBottom: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ width: 36, height: 36, borderRadius: 999, background: on ? 'var(--sage)' : 'var(--fill)', color: on ? '#fff' : 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={icon} size={18} /></div>
      <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
        <div style={{ fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>{label}</div>
        {sub && <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>}
      </div>
    </button>
  );
}

// ── Reader ─────────────────────────────────────────────────
// First-run walkthrough: it steps through the real reading screen, spotlighting one part at a time
// (the page, today's progress, the page title, page turning, the toolbar and ⋮) with a short card.
const READER_TOUR = [
  ['page', 'Double-tap a page', 'It marks the page as read and a tick appears. Tap the dot in its corner to undo.'],
  ['progress', 'Today’s reading', 'This bar fills as you read today’s pages.'],
  ['title', 'Jump to any page', 'Tap the title to go to a page, or back to where today starts.'],
  ['nav', 'Turn the pages', 'Swipe or scroll, or use Prev and Next. Pinch to zoom; one tap hides the controls.'],
  ['tools', 'Your tools', 'Contents, search, bookmarks, notes and display settings live here.'],
  ['more', 'More for this page', 'Mark it read, skip it, or add a note to it.'],
];
function ReaderCoach({ rootRef, onDone }) {
  const [i, setI] = React.useState(0);
  const [box, setBox] = React.useState(null);
  const [k, title, text] = READER_TOUR[i];
  const last = i === READER_TOUR.length - 1;
  React.useLayoutEffect(() => {
    const measure = () => {
      const root = rootRef.current, el = root && root.querySelector(`[data-tour="${k}"]`);
      if (!el) { setBox(null); return; }
      const r = el.getBoundingClientRect(), R = root.getBoundingClientRect();
      const pad = k === 'page' ? -12 : 6;
      setBox({ x: r.left - R.left - pad, y: r.top - R.top - pad, w: r.width + pad * 2, h: r.height + pad * 2, H: R.height });
    };
    // the reader's own ref is set after this first runs, so measure again on the next frame (and on resize)
    measure(); const raf = requestAnimationFrame(measure); window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', measure); };
  }, [i]);
  const below = box && box.y + box.h / 2 < box.H / 2; // the card goes on the roomier side of the spotlight
  // a spotlight taller than half the screen (the page) keeps its card inside, near its foot
  const card = !box ? { top: '40%' } : box.h > box.H / 2 ? { bottom: box.H - (box.y + box.h) + 16 } : below ? { top: Math.min(box.y + box.h + 12, box.H - 220) } : { bottom: box.H - box.y + 12 };
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 9 }}>
      {/* the spotlight: a hole in a dark veil, over the real control */}
      <div style={{ position: 'absolute', left: box ? box.x : '50%', top: box ? box.y : '50%', width: box ? box.w : 0, height: box ? box.h : 0, borderRadius: 16,
        boxShadow: '0 0 0 9999px rgba(0,0,0,0.58)', border: '2px solid rgba(255,255,255,0.9)', transition: 'all .35s cubic-bezier(.2,.8,.2,1)', pointerEvents: 'none' }} />
      {k === 'page' && box && <div style={{ position: 'absolute', left: box.x + box.w / 2 - 28, top: box.y + box.h / 2 - 28, width: 56, height: 56, borderRadius: 999, border: '2px solid #fff', animation: 'tapPulse 1.4s ease-out infinite', pointerEvents: 'none' }} />}
      <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', left: 16, right: 16, ...card, padding: 16, borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }} key={i}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12, color: 'var(--sage)' }}>{i + 1} of {READER_TOUR.length}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', marginTop: 4, letterSpacing: -0.2 }}>{title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.4 }}>{text}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <div style={{ display: 'flex', gap: 5, flex: 1 }}>{READER_TOUR.map((_, j) => <span key={j} style={{ width: j === i ? 16 : 6, height: 6, borderRadius: 999, background: j === i ? 'var(--ink)' : 'var(--fill-2)', transition: 'all .25s' }} />)}</div>
          {!last && <TextBtn onClick={onDone} style={{ padding: '8px 10px' }}>Skip</TextBtn>}
          <Button size="sm" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? 'Start reading' : 'Next'}</Button>
        </div>
      </div>
    </div>
  );
}
function ReaderScreen({ ctx, update, onBack, hostRef }) {
  const plan = planOf(ctx);
  const planned = hasPlan(ctx);
  const ctxRef = React.useRef(ctx); ctxRef.current = ctx;
  const wantId = ctx.hasPdf ? (ctx.bookId || null) : undefined;
  const docOk = (d) => d && (wantId === null || PdfStore.id === wantId);
  const [doc, setDoc] = React.useState(() => ctx.hasPdf && docOk(PdfStore.doc) ? PdfStore.doc : null);
  const [loading, setLoading] = React.useState(ctx.hasPdf && !doc);
  const [aspect, setAspect] = React.useState(SAMPLE_ASPECT);
  const total = doc ? doc.numPages : plan.pages;
  const [page, setPage] = React.useState(() => Math.min(total, Math.max(1, ctx.page || plan.from)));
  const pageRef = React.useRef(page); pageRef.current = page;
  const [chrome, setChrome] = React.useState(true);
  const [sheet, setSheet] = React.useState(null);
  const [editHl, setEditHl] = React.useState(null);
  const [pop, setPop] = React.useState(null);
  const [zoom, setZoomRaw] = React.useState(ctx.readerZoom || 1);
  const [pinch, setPinch] = React.useState(null); // { s, tx, ty } while two fingers are down: the live preview
  const [placeTick, setPlaceTick] = React.useState(0); // re-runs the anchor placement when a pinch only panned
  const [dragX, setDragX] = React.useState(0);     // swipe: the page strip follows the finger
  const [hAnim, setHAnim] = React.useState(false); // the strip is sliding to a neighbour (or back)
  const pendingTurn = React.useRef(0), turnT = React.useRef(null);
  const [scrub, setScrub] = React.useState(false); // slider: show the page bubble
  const [tapFx, setTapFx] = React.useState(null);  // double-tap feedback
  const [coach, setCoach] = React.useState(() => { try { return !localStorage.getItem('vp_coach_reader'); } catch (e) { return false; } });
  const today = dayISO(TODAY);
  const [secs, setSecs] = React.useState(() => (ctx.timeLog && ctx.timeLog.date === today ? ctx.timeLog.secs : 0));
  const look = ctx.pageLook || 'light';
  const mode = ctx.scrollMode || 'vertical'; // each book keeps its own; new books scroll down, continuous
  const snap = !!ctx.vSnap;
  const bookmarks = ctx.bookmarks || [];
  const highlights = ctx.highlights || [];
  const marked = bookmarks.includes(page);
  const skipSet = new Set(ctx.skip || []);
  const skipped = skipSet.has(page);
  const read = readSet(ctx);
  const rootRef = React.useRef(null), areaRef = React.useRef(null);
  const ptrs = React.useRef(new Map()), pinch0 = React.useRef(null), anchorRef = React.useRef(null), swipe = React.useRef(null), suppressClick = React.useRef(false), lastTap = React.useRef(0);
  const lastAct = React.useRef(Date.now()), lastScroll = React.useRef(0);
  const [vw, setVw] = React.useState(() => window.innerWidth);
  React.useEffect(() => { const on = () => setVw(window.innerWidth); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  const W = Math.max(240, Math.min(vw, 900) - 2 * PAGE_GAP), pw = Math.round(W * zoom), ph = Math.round(pw * aspect);
  const fit = zoom <= 1.01;

  // plan days: where each day ends, and today's progress (pages ticked as read)
  const sched = planned ? plan.sched : [];
  const ends = React.useMemo(() => { const m = new Map(); sched.forEach(d => { if (!m.has(d.to)) m.set(d.to, d); }); return m; }, [planned, ctx.days, ctx.planDays, ctx.doneDays, ctx.skip, ctx.planStart, ctx.pages]);
  const todayDone = todayIsDone(ctx);
  // the current day: today's reading, or (once today is done) the next day, so reading ahead shows its quota
  const cur = !planned || plan.finished ? null : sched[Math.min(sched.length - 1, plan.doneDays)];
  const readToday = cur ? readInRange(ctx, cur.from, cur.to) : 0;
  // Catching up: reading days went by without their pages, so the day being read is a missed one. The
  // reader works through the missed days in order (each one finished moves to the next), and the last
  // day owed is today's own reading, which completes as usual.
  const missedDay = (s, b) => !!b && ((s.doneDays || 0) < b.upTo || ((s.doneDays || 0) === b.upTo && !b.ownDay));
  const behind = planned && !plan.finished ? behindOf(ctx) : null;
  const catchUp = missedDay(ctx, behind) ? { day: plan.doneDays + 1, left: behind.upTo - plan.doneDays + (behind.ownDay ? 0 : 1) } : null; // left: missed days to read, this one included
  // opening on a missed day says so, for a few seconds
  const [cuNote, setCuNote] = React.useState(() => !!catchUp);
  React.useEffect(() => { if (!cuNote) return; const t = setTimeout(() => setCuNote(false), 6000); return () => clearTimeout(t); }, []);

  // vertical layout: page tops, with room for the end-of-day markers
  const DAY_H = 76;
  const tops = React.useMemo(() => {
    const t = []; let y = PAGE_GAP;
    for (let n = 1; n <= total; n++) { t.push(y); y += ph + PAGE_GAP + (mode === 'vertical' && ends.has(n) ? DAY_H : 0); }
    t.push(y); return t;
  }, [total, ph, mode, ends]);
  const pageAt = (y) => { let lo = 0, hi = total - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tops[m] <= y) lo = m; else hi = m - 1; } return lo + 1; };

  // ── Zoom, Google Drive style ──
  // While two fingers are down nothing is re-laid out: the content gets one transform (translate + scale,
  // origin top-left), so the point you pinched stays under your fingers, panning included. On release
  // the pages are re-drawn at the new size and the view is scrolled so the page sits exactly where the
  // preview left it: no jump and no snapping back. The only limits are the content edges (like normal
  // scrolling) and the zoom range. Buttons, Ctrl + wheel and the Display chips use the same path.
  // A zoom is anchored to one page: its rect when the gesture starts, and where the frame draws it.
  const zoomStart = (cx, cy) => {
    const el = areaRef.current; if (!el) return null;
    const ar = el.getBoundingClientRect();
    let best = null, bd = Infinity;
    el.querySelectorAll('[data-page]').forEach(p => {
      const r = p.getBoundingClientRect();
      if (r.right <= ar.left || r.left >= ar.right) return; // the swipe strip's off-screen neighbours
      const d = cy < r.top ? r.top - cy : cy > r.bottom ? cy - r.bottom : 0;
      if (d < bd) { bd = d; best = { n: +p.dataset.page, r }; }
    });
    if (!best) return null;
    const strip = mode === 'horizontal' && fit;
    return { n: best.n, x: best.r.left - ar.left + el.scrollLeft, y: best.r.top - ar.top + el.scrollTop, // page corner, content coords
      m0: { x: cx - ar.left + el.scrollLeft, y: cy - ar.top + el.scrollTop }, // pinched point, content coords
      cw: strip ? el.clientWidth : el.scrollWidth, ch: el.scrollHeight, aw: el.clientWidth, ah: el.clientHeight };
  };
  // Where the content's top-left corner is drawn (area coordinates) at scale s with the pinched point at
  // (mx, my), kept inside the edges the way a scroll position would be.
  const zoomFrame = (st, s, mx, my) => {
    const edge = (len, view, at) => (len * s >= view ? Math.min(0, Math.max(view - len * s, at)) : (view - len * s) / 2);
    const left = edge(st.cw, st.aw, mx - s * st.m0.x), top = edge(st.ch, st.ah, my - s * st.m0.y);
    // where the anchor page lands
    return { s, left, top, anchor: { n: st.n, left: left + s * st.x, top: top + s * st.y } };
  };
  const setZoom = (fn, focal) => {
    const n = +Math.max(ZMIN, Math.min(ZMAX, typeof fn === 'function' ? fn(zoom) : fn)).toFixed(3);
    if (n === zoom) return;
    const el = areaRef.current;
    if (el) {
      const ar = el.getBoundingClientRect();
      const cx = focal ? focal.x : ar.left + el.clientWidth / 2, cy = focal ? focal.y : ar.top + el.clientHeight / 2;
      const st = zoomStart(cx, cy);
      if (st) anchorRef.current = zoomFrame(st, n / zoom, cx - ar.left, cy - ar.top).anchor;
    }
    setZoomRaw(n); update({ readerZoom: n });
  };
  const prevLayout = React.useRef({ mode, ph });
  React.useLayoutEffect(() => {
    const el = areaRef.current; if (!el) return;
    const a = anchorRef.current; anchorRef.current = null;
    const pg = a && el.querySelector(`[data-page="${a.n}"]`);
    if (pg) { // put the anchor page where the zoom left it
      const ar = el.getBoundingClientRect(), r = pg.getBoundingClientRect();
      if (mode === 'horizontal' && fit) el.scrollLeft = 0; // the swipe strip never scrolls sideways
      else el.scrollLeft += (r.left - ar.left) - a.left;
      el.scrollTop += (r.top - ar.top) - a.top;
    } else if (mode === 'vertical' && (prevLayout.current.mode !== mode || prevLayout.current.ph !== ph)) {
      el.scrollTop = tops[pageRef.current - 1] - PAGE_GAP; // switching to scroll mode, or the page size loaded
    }
    prevLayout.current = { mode, ph };
  }, [zoom, mode, ph, placeTick]);

  // load the right document for this book
  React.useEffect(() => {
    if (!ctx.hasPdf || doc) return;
    const p = wantId ? PdfStore.openId(wantId) : PdfStore.restore();
    p.then(d => { setDoc(d || (PdfStore.id === wantId ? PdfStore.doc : null)); setLoading(false); }).catch(() => setLoading(false));
  }, []);
  React.useEffect(() => { if (doc) doc.getPage(1).then(p => { const v = p.getViewport({ scale: 1 }); setAspect(v.height / v.width); }); }, [doc]);

  // persist the position, batched so scrolling stays smooth
  const saveT = React.useRef(null);
  React.useEffect(() => {
    clearTimeout(saveT.current);
    saveT.current = setTimeout(() => update({ page: pageRef.current }), 450);
    if (mode === 'horizontal' && areaRef.current) areaRef.current.scrollTop = 0;
  }, [page]);
  React.useEffect(() => () => { clearTimeout(saveT.current); clearTimeout(turnT.current); update({ page: pageRef.current }); }, []);

  // reading timer (counts while you're active on the page)
  React.useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible' || Date.now() - lastAct.current > 120000) return;
      setSecs(s => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const startSecs = React.useRef(secs);
  const bookSecs0 = React.useRef(bookSecsToday(ctx, ctx.bookId));
  const bookSecs = bookSecs0.current + (secs - startSecs.current); // this book's time today
  const timeDone = React.useRef(false);
  React.useEffect(() => {
    if (secs > 0 && secs % 10 === 0) update({ timeLog: { date: today, secs } });
    if (planned && plan.goalType === 'time' && !todayDone && !timeDone.current && bookSecs >= plan.minutes * 60) { timeDone.current = true; complete(); }
  }, [secs]);
  const secsRef = React.useRef(secs); secsRef.current = secs;
  React.useEffect(() => () => update({ timeLog: { date: today, secs: secsRef.current }, endSession: secsRef.current - startSecs.current }), []);
  const poke = () => { lastAct.current = Date.now(); };

  const [doneInfo, setDoneInfo] = React.useState(null); // { day, ahead } for the celebration sheet
  function complete(ahead) {
    const c = ctxRef.current;
    const wasMissed = missedDay(c, behindOf(c));
    const next = { ...c, ...markTodayDone(c) };
    let cu = null;
    if (wasMissed) { // a missed day: say where the catching up stands now
      const b2 = behindOf(next), nd = next.doneDays || 0, sc = planSchedule(next)[Math.min((next.days || 1) - 1, nd)];
      const more = missedDay(next, b2) ? b2.upTo - nd + (b2.ownDay ? 0 : 1) : 0;
      cu = { more, today: !more && !!owedOf(next), next: nd < (next.days || 0) && sc ? { day: nd + 1, from: sc.from, to: sc.to } : null };
    }
    setDoneInfo({ day: (c.doneDays || 0) + 1, ahead: !!ahead && !wasMissed, cu });
    update(markTodayDone(c));
    setSheet('done');
    Platform.vibrate(cu && cu.more ? [14, 40, 20] : [14, 60, 30]);
    if (!(cu && cu.more) && hostRef && hostRef.current) fireConfetti(hostRef.current); // confetti once you're back on track
  }

  // tick a page as read; finishing every page of today's range completes the day
  const toggleRead = (n) => {
    poke();
    const c = ctxRef.current;
    const s = readSet(c); const add = !s.has(n);
    add ? s.add(n) : s.delete(n);
    update({ readPages: [...s].sort((a, b) => a - b) });
    // the day being read: today's, or the next one when reading ahead. Finishing it completes it
    // (and celebrates) either way; reading ahead just moves the plan forward early.
    const di = c.doneDays || 0;
    const d = hasPlan(c) && di < (c.days || 0) ? planSchedule(c)[di] : null;
    if (add && d && plan.goalType !== 'time' && n >= d.from && n <= d.to) {
      const left = readingList(c).filter(p => p >= d.from && p <= d.to && !s.has(p));
      if (left.length === 0) { const ahead = todayIsDone(c); setTimeout(() => complete(ahead), 250); }
    }
    return add;
  };

  // Turning forward past a page you stayed on for a few seconds ticks it as read (optional, in Display; off by default).
  // Flicking through, jumping with Go to page or the slider, and going back don't tick anything.
  const autoTick = ctx.autoTick === true; // optional; double-tap stays the main way
  const seen = React.useRef({ p: page, t: Date.now() });
  React.useEffect(() => {
    const prev = seen.current; seen.current = { p: page, t: Date.now() };
    if (!autoTick || page <= prev.p || page - prev.p > 3 || Date.now() - prev.t < 5000) return;
    const c = ctxRef.current;
    if (readSet(c).has(prev.p) || (c.skip || []).includes(prev.p)) return;
    toggleRead(prev.p);
  }, [page]);

  const nextFrom = (p, d) => { let n = Math.max(1, Math.min(total, p + d)); while (skipSet.has(n) && n > 1 && n < total) n += d; return n; };
  const goTo = (p, smooth = true) => {
    const n = Math.max(1, Math.min(total, p));
    if (mode === 'vertical' && areaRef.current) areaRef.current.scrollTo({ top: tops[n - 1] - PAGE_GAP, behavior: smooth && Math.abs(n - page) <= 3 ? 'smooth' : 'auto' });
    setPage(n);
  };
  const finishTurn = () => {
    clearTimeout(turnT.current);
    const d = pendingTurn.current; if (!d) return;
    pendingTurn.current = 0;
    setHAnim(false); setDragX(0); setPage(p => nextFrom(p, d));
  };
  const turn = (d) => {
    poke(); setPop(null);
    const n = nextFrom(page, d);
    if (n === page) { setHAnim(true); setDragX(0); return; }
    if (mode === 'horizontal' && fit) { // slide: the neighbour is already drawn, so nothing blinks
      if (pendingTurn.current) return;
      const w = areaRef.current ? areaRef.current.clientWidth : vw;
      pendingTurn.current = d; setHAnim(true); setDragX(-d * w);
      turnT.current = setTimeout(finishTurn, 420); // in case transitionend doesn't fire
      return;
    }
    goTo(n);
  };
  const jump = (p) => { setSheet(null); goTo(p); };

  const onScroll = (e) => {
    poke(); lastScroll.current = Date.now();
    if (mode !== 'vertical') return;
    const el = e.currentTarget;
    const n = Math.max(1, Math.min(total, pageAt(el.scrollTop + el.clientHeight * 0.35)));
    if (n !== pageRef.current) setPage(n);
  };

  // search: persistent across opening/closing the sheet; ↑ ↓ step through every match, one at a time
  const search = useBookSearch(doc, total, ctx.searchState, (s) => update({ searchState: s }));
  const activeHit = search.active >= 0 ? search.res[search.active] : null;
  const stepHit = (d) => { if (!search.res.length) return; const i = search.active < 0 ? (d > 0 ? 0 : search.res.length - 1) : (search.active + d + search.res.length) % search.res.length; search.setActive(i); if (search.res[i].p !== page) jump(search.res[i].p); };
  const hitPages = React.useMemo(() => new Set(search.res.map(r => r.p)), [search.res]);
  const activeOcc = activeHit ? search.res.slice(0, search.active).filter(r => r.p === activeHit.p).length : -1;
  const hitFor = (n) => (search.term && search.done && hitPages.has(n) ? { term: search.term.trim(), occ: activeHit && activeHit.p === n ? activeOcc : -1 } : null);

  React.useEffect(() => {
    const k = (e) => {
      if (sheet || editHl || coach || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || (mode === 'vertical' && e.key === 'PageDown')) turn(1);
      if (e.key === 'ArrowLeft' || (mode === 'vertical' && e.key === 'PageUp')) turn(-1);
      if (e.key === '+' || e.key === '=') setZoom(z => z * 1.25); if (e.key === '-') setZoom(z => z / 1.25); if (e.key === '0') setZoom(1);
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  React.useEffect(() => { // ctrl/⌘ + wheel or trackpad pinch
    const el = areaRef.current; if (!el) return;
    const w = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); setZoom(z => z * (e.deltaY < 0 ? 1.1 : 0.9), { x: e.clientX, y: e.clientY }); };
    el.addEventListener('wheel', w, { passive: false }); return () => el.removeEventListener('wheel', w);
  });

  // text selection → highlight / note. On Android these live in the system Copy / Share menu.
  const selInfo = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const text = sel.toString().replace(/\s+/g, ' ').trim(); if (text.length < 2) return null;
    const range = sel.getRangeAt(0);
    const node = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const pageEl = node && node.closest('[data-page]'); // a selection running onto the next page belongs to its first page
    if (!pageEl || !rootRef.current || !rootRef.current.contains(pageEl)) return null;
    const pr = pageEl.getBoundingClientRect();
    const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1)
      .map(r => [(r.left - pr.left) / pr.width, (r.top - pr.top) / pr.height, r.width / pr.width, r.height / pr.height])
      .filter(r => r[0] < 1 && r[1] < 1 && r[0] + r[2] > 0 && r[1] + r[3] > 0)
      .map(([x, y, w, h]) => [Math.max(0, x), Math.max(0, y), Math.min(w, 1 - Math.max(0, x)), Math.min(h, 1 - Math.max(0, y))]);
    if (!rects.length) return null;
    return { page: +pageEl.dataset.page, text: text.slice(0, 600), full: text, rects: lineRects(rects, pr.height / pr.width) };
  };
  // The selection bar. While the selection is being made or its handles dragged, the bar steps aside
  // so the text and handles have the stage; once the selection has been still for a moment (and no
  // finger or button is down), it comes back above the new selection. Tapping the bar can collapse the
  // selection first (Android), so a collapse right after a press on the bar keeps it until its button acts.
  const barPress = React.useRef(0);
  const [adjusting, setAdjusting] = React.useState(false);
  const [hlPop, setHlPop] = React.useState(null); // a tapped highlight: its own bar (colour, note, remove…)
  React.useEffect(() => {
    let t, last = 0, down = false;
    const settle = () => {
      if (down && Date.now() - last < 1500) { t = setTimeout(settle, 120); return; }
      const info = selInfo(); stashSel(info); setPop(info); setAdjusting(false);
    };
    const on = () => {
      clearTimeout(t);
      const s = window.getSelection(), busy = !!(s && !s.isCollapsed && s.rangeCount && rootRef.current && rootRef.current.contains(s.anchorNode));
      if (rootRef.current) rootRef.current.classList.toggle('vp-selecting', busy); // steadier drag selection (see index.html)
      if (!busy) {
        if (Date.now() - barPress.current < 700) { t = setTimeout(() => setPop(selInfo()), 750); return; } // let the button act first
        const st = selStash.current;
        if (st && !st.node.isConnected && !(s && s.rangeCount && rootRef.current && !rootRef.current.contains(s.anchorNode) && s.anchorNode)) {
          setAdjusting(false); placeBar(true); return; // the page's text was rebuilt: the selection comes back with it
        }
        selStash.current = null; setAdjusting(false); setPop(null); return;
      }
      last = Date.now(); setHlPop(null); setAdjusting(true);
      t = setTimeout(settle, 380);
    };
    const pd = () => { down = true; }, pu = () => { down = false; };
    document.addEventListener('selectionchange', on);
    document.addEventListener('pointerdown', pd, true); document.addEventListener('pointerup', pu, true); document.addEventListener('pointercancel', pu, true);
    return () => { document.removeEventListener('selectionchange', on); document.removeEventListener('pointerdown', pd, true); document.removeEventListener('pointerup', pu, true); document.removeEventListener('pointercancel', pu, true); clearTimeout(t); };
  }, []);

  // Where the bar goes: above the text (below it only when there's no room above), centred on it and
  // kept inside the screen sideways. It's re-placed on every scroll frame, so it travels with the text;
  // when the text leaves the reading area the bar fades out and the selection stays where it was.
  const barRef = React.useRef(null);
  const hlPopRef = React.useRef(null); hlPopRef.current = hlPop;
  // The text's lines on screen, top to bottom. Built from the range's own rects (not its bounding box:
  // while selecting, an invisible filler block covers the page and would make the box the whole page),
  // keeping only rects of text height, merged one per line.
  const textLines = (rects) => {
    const rs = rects.filter(r => r.width > 1 && r.height > 1);
    if (!rs.length) return [];
    const hs = rs.map(r => r.height).sort((x, y) => x - y), med = hs[hs.length >> 1];
    const lines = [];
    rs.filter(r => r.height <= med * 2.5).sort((x, y) => x.top - y.top).forEach(r => {
      const L = lines.find(l => r.top + r.height / 2 > l.top && r.top + r.height / 2 < l.bottom);
      if (L) { L.left = Math.min(L.left, r.left); L.right = Math.max(L.right, r.right); L.top = Math.min(L.top, r.top); L.bottom = Math.max(L.bottom, r.bottom); }
      else lines.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    });
    return lines.sort((x, y) => x.top - y.top);
  };
  const anchorLines = () => {
    const h = hlPopRef.current;
    if (h) {
      const pg = rootRef.current && rootRef.current.querySelector(`[data-page="${h.page}"]`); if (!pg) return [];
      const pr = pg.getBoundingClientRect();
      return lineRects(h.rects, pr.height / pr.width).map(r => ({ left: pr.left + r[0] * pr.width, right: pr.left + (r[0] + r[2]) * pr.width, top: pr.top + r[1] * pr.height, bottom: pr.top + (r[1] + r[3]) * pr.height }));
    }
    const sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return [];
    const range = sel.getRangeAt(0);
    if (!range.startContainer.isConnected) return [];
    const pageEl = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement).closest('[data-page]');
    let rects = [...range.getClientRects()];
    if (pageEl) { const pr = pageEl.getBoundingClientRect(); rects = rects.filter(r => r.top < pr.bottom && r.bottom > pr.top); }
    return textLines(rects);
  };
  // Above the first line, centred on it; below the last line (clear of the handles) only when there's no
  // room above; pinned at the top when the text fills the screen. Kept inside the screen sideways only.
  // While scrolling, the side is kept, so the bar moves exactly with the text (and hides if it would run
  // into the top or bottom bars); when scrolling stops, the best side is chosen again.
  const barSide = React.useRef('above');
  const placeBar = React.useCallback((keepSide) => {
    const el = barRef.current, root = rootRef.current, area = areaRef.current; if (!el || !root || !area) return;
    const lines = anchorLines();
    if (!lines.length) { el.style.visibility = 'hidden'; el.style.opacity = '0'; return; }
    const first = lines[0], last = lines[lines.length - 1];
    const rr = root.getBoundingClientRect(), ar = area.getBoundingClientRect();
    const H = el.offsetHeight || 100, W = el.offsetWidth || 292, GAP = 10, HANDLES = 28;
    const roomAbove = first.top - GAP - H >= ar.top + 4, roomBelow = last.bottom + HANDLES + H <= ar.bottom - 4;
    const side = keepSide === true ? barSide.current : roomAbove ? 'above' : roomBelow ? 'below' : 'pinned';
    barSide.current = side;
    let y, above = true, line = first;
    if (side === 'above') y = first.top - rr.top - GAP;
    else if (side === 'below') { y = last.bottom - rr.top + HANDLES; above = false; line = last; }
    else y = ar.top - rr.top + 12 + H; // the text fills the screen: the bar waits at the top
    const x = Math.max(W / 2 + 8, Math.min(rr.width - W / 2 - 8, (line.left + line.right) / 2 - rr.left));
    const barTop = above ? y + rr.top - H : y + rr.top;
    const visible = last.bottom > ar.top + 6 && first.top < ar.bottom - 6 && barTop >= ar.top - 2 && barTop + H <= ar.bottom + 2;
    el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
    el.style.transform = `translate(-50%, ${above ? '-100%' : '0'})`;
    el.style.opacity = visible ? '1' : '0'; el.style.visibility = visible ? 'visible' : 'hidden';
  }, []);

  // A page's text is rebuilt when it's zoomed or scrolled far away and back, which drops a selection on
  // it. The selection is kept as positions in the page's text, and put back when the text is rebuilt.
  const selStash = React.useRef(null);
  const textPos = (tl, node, off) => {
    const spans = [...tl.querySelectorAll('span')];
    if (node.nodeType === 3) return [spans.indexOf(node.parentElement.closest('span')), off];
    if (node === tl) { const k = Math.min(off, tl.childNodes.length - 1), c = tl.childNodes[k]; const i = spans.indexOf(c && c.closest ? c.closest('span') : null); return i >= 0 ? [i, off > k ? 1e9 : 0] : [spans.length - 1, 1e9]; }
    return [spans.indexOf(node.closest ? node.closest('span') : null), off ? 1e9 : 0];
  };
  const stashSel = (info) => {
    const sel = window.getSelection();
    if (!info || !sel || !sel.rangeCount) { selStash.current = null; return; }
    const r = sel.getRangeAt(0), tl = rootRef.current && rootRef.current.querySelector(`[data-page="${info.page}"] .textLayer`);
    if (!tl || !tl.contains(r.startContainer)) { selStash.current = null; return; }
    const endIn = tl.contains(r.endContainer);
    selStash.current = { page: info.page, node: r.startContainer, start: textPos(tl, r.startContainer, r.startOffset), end: endIn ? textPos(tl, r.endContainer, r.endOffset) : [1e9, 1e9] };
  };
  const restoreSel = (n, tl) => {
    const st = selStash.current;
    if (!st || st.page !== n || st.node.isConnected) return; // still on the page: nothing to put back
    const cur = window.getSelection(); if (cur && !cur.isCollapsed) return; // a new selection wins
    const spans = [...tl.querySelectorAll('span')].filter(sp => sp.firstChild && sp.firstChild.nodeType === 3);
    if (!spans.length) return;
    const all = [...tl.querySelectorAll('span')];
    const pt = ([i, off]) => { const sp = all[Math.max(0, Math.min(all.length - 1, i))]; const t = sp && sp.firstChild && sp.firstChild.nodeType === 3 ? sp.firstChild : (i >= all.length ? spans[spans.length - 1].firstChild : spans[0].firstChild); return [t, Math.max(0, Math.min(off, t.length))]; };
    const r = document.createRange();
    try { r.setStart(...pt(st.start)); r.setEnd(...pt(st.end)); } catch (e) { return; }
    st.node = r.startContainer;
    cur.removeAllRanges(); cur.addRange(r);
  };
  React.useLayoutEffect(() => { placeBar(false); }, [pop, hlPop, adjusting, zoom, mode, pinch, dragX]);
  React.useEffect(() => { // any scroll inside the reader (scroll events don't bubble, so listen in the capture phase)
    let t = 0;
    const on = () => { // scroll events already come once per frame
      if (!barRef.current) return;
      placeBar(true); clearTimeout(t);
      t = setTimeout(() => placeBar(false), 220);
    };
    document.addEventListener('scroll', on, { capture: true, passive: true }); window.addEventListener('resize', on);
    return () => { document.removeEventListener('scroll', on, { capture: true }); window.removeEventListener('resize', on); clearTimeout(t); };
  }, []);

  // a tapped highlight: page notes open straight in the note sheet, text highlights get their bar
  const tapHl = (h, kind) => {
    const s = window.getSelection(); s && s.removeAllRanges(); setPop(null);
    if (kind === 'note' || !(h.rects || []).length) { setHlPop(null); setEditHl(h); return; }
    setHlPop(p => (p && p.id === h.id ? null : h));
  };
  const patchHl = (id, patch) => update({ highlights: (ctxRef.current.highlights || []).map(h => h.id === id ? { ...h, ...patch } : h) });
  // removing a highlight or note can be undone for a few seconds (the app's own bottom bar)
  const removeHl = (h, msg = 'Highlight removed') => {
    update({ highlights: (ctxRef.current.highlights || []).filter(x => x.id !== h.id) }); setHlPop(null);
    Platform.toast(msg, { icon: 'trash', action: { label: 'Undo', fn: () => update({ highlights: [...(ctxRef.current.highlights || []), h] }) } });
  };
  const clearSel = () => { selStash.current = null; const s = window.getSelection(); s && s.removeAllRanges(); setPop(null); };
  const [hlColor, setHlColorRaw] = React.useState(() => { try { const c = localStorage.getItem('vp_hlcolor'); return HL_KEYS.includes(c) ? c : 'yellow'; } catch (e) { return 'yellow'; } });
  const setHlColor = (c) => { setHlColorRaw(c); try { localStorage.setItem('vp_hlcolor', c); } catch (e) {} };
  const addHl = (info, color, withNote) => {
    if (!info) return;
    const h = { id: Date.now().toString(36), page: info.page, text: info.text, rects: info.rects, color, note: '', at: Date.now() };
    update({ highlights: [...(ctxRef.current.highlights || []), h] }); clearSel();
    Platform.vibrate([12]);
    if (withNote) setEditHl(h);
  };
  const selectAllOnPage = (n) => {
    const tl = rootRef.current && rootRef.current.querySelector(`[data-page="${n}"] .textLayer`);
    if (!tl) return;
    barPress.current = Date.now();
    const r = document.createRange(); r.selectNodeContents(tl);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  };
  // read aloud (the phone's text-to-speech); a bar at the top shows while it reads, with Stop
  const [speaking, setSpeaking] = React.useState(false);
  const speak = (text) => { if (Platform.speak(text)) setSpeaking(true); else Platform.toast('Read aloud isn\u2019t available here'); clearSel(); };
  const stopSpeaking = () => { Platform.stopSpeaking(); setSpeaking(false); };
  React.useEffect(() => {
    window.__vpSpeech = (on) => setSpeaking(!!on);
    Platform.setSelectionTools(true);
    return () => { delete window.__vpSpeech; Platform.setSelectionTools(false); Platform.stopSpeaking(); };
  }, []);
  // Android back: close the top layer (note, sheet, bars, tour) before leaving the reader
  React.useEffect(() => {
    window.__vpReaderBack = () => {
      if (editHl) { setEditHl(null); return true; }
      if (sheet) { setSheet(null); return true; }
      if (hlPop) { setHlPop(null); return true; }
      if (pop) { clearSel(); return true; }
      if (coach) { setCoach(false); return true; }
      return false;
    };
    return () => { delete window.__vpReaderBack; };
  });
  // a passage with its source, for Share
  const manualCh = React.useMemo(() => { const e = ctx.bookId && Lib.get(ctx.bookId); return e && e.chManual && Array.isArray(e.chapters) ? e.chapters : null; }, [ctx.bookId, sheet]);
  const quoteOf = (text, pg) => `\u201c${text}\u201d\n\n${ctx.title || ''}${ctx.author ? ', ' + ctx.author : ''} (p. ${pg})`;
  const newNote = () => { setSheet(null); setEditHl({ id: Date.now().toString(36), page, text: '', rects: [], color: 'yellow', note: '', at: Date.now() }); };

  // gestures: swipe (horizontal mode, the page follows the finger), pinch zoom around the fingers,
  // double-tap to mark the page read, single tap to show / hide the controls
  const pts = () => [...ptrs.current.values()];
  const canSwipe = mode === 'horizontal' && fit;
  const onPD = (e) => {
    poke(); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 1 && !pinch0.current) swipe.current = { x: e.clientX, y: e.clientY, t: Date.now(), axis: null };
    if (ptrs.current.size >= 2) { swipe.current = null; if (dragX) setDragX(0); } // a second finger: it's a pinch
  };
  const onPM = (e) => {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch0.current || ptrs.current.size > 1) return;
    const sw = swipe.current;
    if (!sw || !canSwipe || ptrs.current.size !== 1) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) sw.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    const sel = window.getSelection();
    if (sw.axis === 'x' && (!sel || sel.isCollapsed) && !pendingTurn.current) {
      if (hAnim) setHAnim(false);
      const edge = (dx > 0 && page <= 1) || (dx < 0 && page >= total);
      setDragX(edge ? dx * 0.25 : dx);
    }
  };
  const endDrag = (dx, fast) => {
    const w = areaRef.current ? areaRef.current.clientWidth : 360;
    if ((Math.abs(dx) > w * 0.22 || (fast && Math.abs(dx) > 40)) && ((dx < 0 && page < total) || (dx > 0 && page > 1))) { suppressClick.current = true; turn(dx < 0 ? 1 : -1); }
    else { setHAnim(true); setDragX(0); }
  };
  const onPU = (e) => {
    const start = swipe.current; ptrs.current.delete(e.pointerId);
    if (pinch0.current) return; // the pinch handlers own this gesture
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y, dt = Date.now() - start.t;
    if (e.type === 'pointercancel') { setDragX(0); return; }
    if (start.axis === 'x' && canSwipe) { endDrag(dx, dt < 300); return; }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 300) { // a tap: double-tap marks the page read
      const now = Date.now();
      if (now - lastTap.current < 320) {
        lastTap.current = 0; suppressClick.current = true;
        const pg = e.target && e.target.closest ? e.target.closest('[data-page]') : null;
        const n = pg ? +pg.dataset.page : page;
        if (!skipSet.has(n)) {
          const added = toggleRead(n);
          setTapFx({ ...fxAt(pg), read: added, k: now }); // the tick, in the middle of the tapped page
          Platform.vibrate(added ? [18] : [8]);
          setTimeout(() => setTapFx(f => (f && f.k === now ? null : f)), 750);
        }
        return;
      }
      lastTap.current = now;
    }
  };
  // Pinch uses touch events: preventDefault stops the browser from scrolling (or cancelling the
  // gesture) while two fingers are down. pinchFns always holds this render's functions.
  const pinchFns = React.useRef(null); pinchFns.current = { zoom, zoomStart, zoomFrame };
  React.useEffect(() => {
    const el = areaRef.current; if (!el) return;
    const two = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) });
    let frame = null;
    const start = (e) => {
      if (e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const m = two(e.touches), st = pinchFns.current.zoomStart(m.x, m.y);
      if (!st) return;
      pinch0.current = { st, d: Math.max(1, m.d), z: pinchFns.current.zoom };
      frame = null; swipe.current = null; setDragX(0); setHAnim(false); setPop(null);
    };
    const move = (e) => {
      const p0 = pinch0.current; if (!p0 || e.touches.length < 2) return;
      if (e.cancelable) e.preventDefault();
      const m = two(e.touches), ar = el.getBoundingClientRect();
      const s = Math.max(ZMIN / p0.z, Math.min(ZMAX / p0.z, m.d / p0.d));
      frame = pinchFns.current.zoomFrame(p0.st, s, m.x - ar.left, m.y - ar.top);
      setPinch({ s, tx: frame.left + el.scrollLeft, ty: frame.top + el.scrollTop });
    };
    const end = (e) => {
      const p0 = pinch0.current; if (!p0 || e.touches.length >= 2) return;
      pinch0.current = null; poke();
      suppressClick.current = true; setTimeout(() => { suppressClick.current = false; }, 400); // a lifted finger isn't a tap
      const f = frame; frame = null;
      setPinch(null);
      if (!f) return;
      anchorRef.current = f.anchor; // placed after the re-render, in the layout effect
      const n = +(p0.z * f.s).toFixed(3);
      if (n !== p0.z) { setZoomRaw(n); update({ readerZoom: n }); }
      else setPlaceTick(t => t + 1); // the zoom didn't change (at a limit), but keep the pan
    };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
  }, [!!doc, loading]);

  const onTap = () => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    if (hlPopRef.current) { setHlPop(null); return; } // a tap away closes a highlight's bar
    if (selStash.current && window.getSelection().isCollapsed) { clearSel(); return; } // a selection waiting off-screen is let go
    if (Date.now() - lastScroll.current < 350) return; // a touch that stopped a scroll isn't a tap
    const sel = window.getSelection(); if (sel && !sel.isCollapsed) return;
    const at = lastTap.current;
    setTimeout(() => { if (lastTap.current && lastTap.current === at) setChrome(c => !c); }, 330); // wait: might be a double-tap
  };

  const isTime = plan.goalType === 'time';
  const readPct = Math.round(read.size / Math.max(1, plan.reading) * 100);
  const pct = !planned ? readPct : isTime && !todayDone ? Math.min(100, (bookSecs / (plan.minutes * 60)) * 100) : cur ? (readToday / Math.max(1, cur.count)) * 100 : 100;
  const fade = { opacity: chrome ? 1 : 0, pointerEvents: chrome ? 'auto' : 'none', transition: 'opacity .2s' };
  const toggleSkip = () => { const s = new Set(skipSet); s.has(page) ? s.delete(page) : s.add(page); update({ skip: [...s].sort((a, b) => a - b) }); };
  // Where the tick / bookmark pop goes: the middle of a page (of the part of it on screen), relative to
  // the box around the reading area, which is what holds the pop.
  const fxAt = (pg) => {
    const a = (areaRef.current || rootRef.current).getBoundingClientRect(), r = ((areaRef.current && areaRef.current.parentElement) || rootRef.current).getBoundingClientRect();
    const b = pg ? pg.getBoundingClientRect() : a;
    const L = Math.max(a.left, b.left), R = Math.min(a.right, b.right), T = Math.max(a.top, b.top), B = Math.min(a.bottom, b.bottom);
    const v = R > L && B > T ? { x: (L + R) / 2, y: (T + B) / 2 } : { x: (a.left + a.right) / 2, y: (a.top + a.bottom) / 2 };
    return { x: v.x - r.left, y: v.y - r.top };
  };
  const toggleMark = () => {
    const add = !marked;
    update({ bookmarks: add ? [...bookmarks, page].sort((a, b) => a - b) : bookmarks.filter(p => p !== page) });
    // the same pop as the double-tap tick, placed the same way, on the bookmarked page
    if (rootRef.current) {
      const k = Date.now();
      setTapFx({ ...fxAt(rootRef.current.querySelector(`[data-page="${page}"]`)), mark: true, read: add, k });
      setTimeout(() => setTapFx(f => (f && f.k === k ? null : f)), 750);
    }
    Platform.vibrate(add ? [14] : [8]);
  };
  const pageProps = (n) => ({ n, doc, pw, ph, look, skipped: skipSet.has(n), marked: bookmarks.includes(n), read: read.has(n), onToggleRead: toggleRead, highlights: highlights.filter(h => h.page === n), onHlTap: tapHl, activeHl: hlPop && hlPop.id, onTextLayer: restoreSel, hit: hitFor(n) });
  const todayIdx = behind ? (behind.ownDay ? behind.upTo : -1) : todayDone ? plan.doneDays - 1 : plan.doneDays;
  const endFor = (n, vertical) => { const d = ends.get(n); if (!d) return null; const st = d.i === todayIdx ? 'today' : behind && d.i >= plan.doneDays && d.i <= behind.upTo ? 'catchup' : d.status === 'today' ? 'upcoming' : d.status; return <DayEnd d={d.i} status={st} vertical={vertical} onNext={n < total && mode === 'horizontal' ? () => turn(1) : null} />; };

  const pinchT = pinch ? `translate3d(${pinch.tx}px, ${pinch.ty}px, 0) scale(${pinch.s})` : '';
  const pinchStyle = pinch ? { transform: pinchT, transformOrigin: '0 0', transition: 'none', willChange: 'transform' } : null;
  const dragStyle = dragX ? { transform: `translateX(${dragX}px)`, transition: 'none' } : { transform: 'none', transition: 'transform .22s cubic-bezier(.2,.8,.2,1)' };
  // swipe mode at fit width: three pages side by side (previous, current, next), each one screen wide.
  // Dragging moves the strip; letting go slides it to the neighbour, which is already rendered.
  const prevP = page > 1 ? nextFrom(page, -1) : null, nextP = page < total ? nextFrom(page, 1) : null;
  const stripStyle = { display: 'flex', width: '300%', minHeight: '100%', alignItems: 'stretch', willChange: 'transform',
    transform: `translate3d(calc(-100% / 3 + ${dragX}px), 0, 0)`, transition: hAnim ? 'transform .3s cubic-bezier(.22,.8,.25,1)' : 'none' };
  // One structure for swipe mode at every zoom, so zooming keeps the same page element (its image
  // stretches, then sharpens; it never re-mounts blank). At fit width it's the 3-page strip; zoomed in,
  // the strip holds only the current page and scrolls in both directions.
  const slot = (n, k) => (
    <div key={n ? 'p' + n : k} style={{ width: fit ? 'calc(100% / 3)' : '100%', flexShrink: 0, boxSizing: 'border-box', padding: PAGE_GAP, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {/* auto margins centre a short page without cutting off a tall one */}
      {n ? <div style={{ margin: 'auto 0' }}><PageView {...pageProps(n)} live after={<div style={{ width: Math.min(pw, W) }}>{endFor(n, false)}</div>} /></div> : null}
    </div>
  );
  const innerW = Math.max(pw + 2 * PAGE_GAP, 0);
  const zoomedStrip = { display: 'flex', minWidth: '100%', width: innerW, minHeight: '100%', alignItems: 'stretch' };
  const content = loading || !doc
    ? <div style={{ margin: '40px auto', width: pw, height: ph, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{loading ? <div className="spin" style={{ width: 22, height: 22, borderRadius: 999, border: '2.5px solid var(--fill-2)', borderTopColor: 'var(--sage)' }} /> : <span style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)' }}>This PDF couldn&rsquo;t be opened.</span>}</div>
    : mode === 'horizontal'
      ? <div key="strip" onTransitionEnd={e => { if (e.target === e.currentTarget && e.propertyName === 'transform') { if (pendingTurn.current) finishTurn(); else setHAnim(false); } }}
          style={fit ? (pinch ? { ...stripStyle, ...pinchStyle, transform: `${pinchT} translate3d(calc(-100% / 3), 0, 0)` } : stripStyle) : { ...zoomedStrip, ...pinchStyle }}>
          {fit && slot(prevP, 'prev')}{slot(page, 'cur')}{fit && slot(nextP, 'next')}
        </div>
      : <div key="scroll" style={{ position: 'relative', width: Math.max(innerW, 1), minWidth: '100%', height: tops[total], ...pinchStyle }}>
          {Array.from({ length: total }, (_, i) => i + 1).filter(n => Math.abs(n - page) <= 2).map(n => (
            <div key={n} style={{ position: 'absolute', top: tops[n - 1], left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
              <PageView {...pageProps(n)} live after={ends.has(n) ? <div style={{ width: pw, height: DAY_H, boxSizing: 'border-box' }}>{endFor(n, true)}</div> : null} />
            </div>
          ))}
        </div>;

  const pagesToday = bookPagesToday(ctx, ctx.bookId);
  const headStatus = !planned ? `${pagesToday ? `${pagesToday} today · ` : ''}${readPct}% read`
    : plan.finished ? 'Plan complete'
    : catchUp ? `Catching up · Day ${catchUp.day} · ${readToday}/${cur ? cur.count : 0}`
    : todayDone ? `Today done · Day ${plan.day}: ${isTime ? `${plan.minutes} min` : `${readToday}/${cur ? cur.count : 0}`} ahead`
    : isTime ? `${Math.floor(bookSecs / 60)}/${plan.minutes} min today` : `${readToday}/${cur ? cur.count : 0} pages read today`;
  const showSearch = search.term && search.done && search.res.length > 0;

  return (
    <div ref={rootRef} style={{ height: '100%', position: 'relative', background: 'var(--fill)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: 'calc(var(--sat) + 8px) 16px 10px', background: 'var(--cream)', borderBottom: '1px solid var(--line)', zIndex: 4, ...fade }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BackBtn onClick={onBack} />
          <button data-tour="title" onClick={() => setSheet('goto')} style={{ flex: 1, minWidth: 0, textAlign: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{plan.title}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 2, display: 'inline-flex', alignItems: 'center', gap: 4 }}>Page {page} of {total} <Icon name="chevronDown" size={14} /></div>
          </button>
          <span data-tour="more" style={{ display: 'flex', borderRadius: 999 }}><IconBtn name="more" label="Page options" size={40} onClick={() => setSheet('menu')} /></span>
        </div>
        <div data-tour="progress" style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <div style={{ flex: 1 }}><ProgressBar value={plan.finished && planned ? 100 : pct} height={4} fill={!planned ? 'var(--ink)' : catchUp ? 'var(--amber)' : 'var(--sage)'} /></div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600, color: catchUp ? 'var(--amber)' : todayDone && planned ? 'var(--ok)' : 'var(--ink)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
            {catchUp ? <Icon name="clock" size={14} weight="bold" /> : todayDone && planned && !plan.finished && <Icon name="check" size={14} weight="bold" />}{headStatus}
          </span>
        </div>
      </div>

      <div data-tour="page" style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <div ref={areaRef} onScroll={onScroll} onClick={onTap} onPointerDown={onPD} onPointerMove={onPM} onPointerUp={onPU} onPointerCancel={onPU}
          style={{ position: 'absolute', inset: 0, zIndex: 1, overflow: 'auto', overflowX: canSwipe ? 'hidden' : 'auto', cursor: 'default', touchAction: canSwipe ? 'pan-y' : 'pan-x pan-y',
            scrollSnapType: mode === 'vertical' && snap && fit && !pinch ? 'y proximity' : 'none', scrollPaddingTop: PAGE_GAP, overscrollBehavior: 'contain', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
          {content}
        </div>
        {/* zoom — top right of the canvas, above the pages */}
        <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 5, display: 'flex', alignItems: 'center', height: 32, borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--line)', ...fade }}>
          <button onClick={() => setZoom(z => z / 1.25)} title="Zoom out" style={zBtn}><Icon name="minus" size={16} /></button>
          <button onClick={() => setZoom(1)} title="Fit width" style={{ ...zBtn, width: 'auto', minWidth: 38, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 11.5, fontVariantNumeric: 'tabular-nums' }}>{Math.round(zoom * (pinch ? pinch.s : 1) * 100)}%</button>
          <button onClick={() => setZoom(z => z * 1.25)} title="Zoom in" style={zBtn}><Icon name="plus" size={16} /></button>
        </div>
        {/* the last search stays here, bottom centre, until you clear it */}
        {showSearch && (
          <div style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', zIndex: 5, display: 'flex', alignItems: 'center', height: 40, borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', paddingLeft: 14, maxWidth: 'calc(100% - 32px)', animation: 'fadeUp .2s', ...fade }}>
            <button onClick={() => setSheet('search')} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 600, color: 'var(--cream)' }}>
              <Icon name="search" size={14} /><span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 110 }}>{search.term}</span>
              <span style={{ opacity: 0.6, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{search.active >= 0 ? `${search.active + 1}/` : ''}{search.res.length}</span>
            </button>
            <span style={{ width: 1, height: 18, background: 'rgba(127,127,127,0.4)', margin: '0 4px 0 10px' }} />
            <button onClick={() => stepHit(-1)} aria-label="Previous result" style={{ ...zBtn, width: 36, height: 36, color: 'var(--cream)' }}><Icon name="chevronDown" size={18} style={{ transform: 'rotate(180deg)' }} /></button>
            <button onClick={() => stepHit(1)} aria-label="Next result" style={{ ...zBtn, width: 36, height: 36, color: 'var(--cream)' }}><Icon name="chevronDown" size={18} /></button>
            <button onClick={search.clear} aria-label="Clear search" style={{ ...zBtn, width: 36, height: 36, marginRight: 2, color: 'var(--cream)' }}><Icon name="close" size={16} /></button>
          </div>
        )}
        {tapFx && (
          <div style={{ position: 'absolute', left: tapFx.x - 44, top: tapFx.y - 44, zIndex: 6, width: 88, height: 88, borderRadius: 999, background: tapFx.mark ? (tapFx.read ? 'var(--sage)' : 'rgba(20,20,20,0.75)') : tapFx.read ? READ_GREEN : 'rgba(20,20,20,0.75)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', animation: 'tapFx .75s cubic-bezier(.2,.9,.3,1) forwards' }}>
            <Icon name={tapFx.mark ? (tapFx.read ? 'bookmarkOn' : 'bookmark') : tapFx.read ? 'check' : 'close'} size={40} weight="bold" />
          </div>
        )}
      </div>

      {pop && !adjusting && (
        <SelectionBar ref={barRef} color={hlColor} onPress={() => { barPress.current = Date.now(); }}
          onSearch={() => { const q = pop.full.split(/\s+/).slice(0, 8).join(' '); clearSel(); search.setQ(q); search.run(q); setSheet('search'); }}
          onColor={(c) => { setHlColor(c); addHl(pop, c); }}
          onHighlight={() => addHl(pop, hlColor)}
          onCopy={() => { Platform.copy(pop.full); Platform.toast('Copied'); clearSel(); }}
          onNote={() => addHl(pop, hlColor, true)}
          onSelectAll={() => selectAllOnPage(pop.page)}
          onShare={() => { Platform.shareText(quoteOf(pop.full, pop.page)); clearSel(); }}
          onSpeak={() => speak(pop.full)} />
      )}
      {hlPop && !pop && (
        <HighlightBar ref={barRef} h={hlPop}
          onColor={(c) => { patchHl(hlPop.id, { color: c }); setHlColor(c); setHlPop({ ...hlPop, color: c }); }}
          onNote={() => { const h = hlPop; setHlPop(null); setEditHl(h); }}
          onCopy={() => { Platform.copy(hlPop.text); Platform.toast('Copied'); setHlPop(null); }}
          onShare={() => { Platform.shareText(quoteOf(hlPop.text, hlPop.page)); setHlPop(null); }}
          onSpeak={() => { speak(hlPop.text); setHlPop(null); }}
          onRemove={() => removeHl(hlPop)} />
      )}
      {cuNote && catchUp && (
        <button onClick={() => setCuNote(false)} style={{ position: 'absolute', left: 16, right: 16, top: 'calc(var(--sat) + 84px)', zIndex: 7, display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, border: '1px solid var(--amber-ring)', background: 'var(--surface)', boxShadow: 'var(--shadow-float)', cursor: 'pointer', textAlign: 'left', animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }}>
          <span style={{ width: 34, height: 34, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--amber)', color: '#fff' }}><Icon name="clock" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
            <span style={{ display: 'block', fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>You&rsquo;re catching up</span>
            <span style={{ display: 'block', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.35 }}>Starting with Day {catchUp.day}, a missed day. {catchUp.left === 1 ? 'It’s the last one to catch up.' : `${catchUp.left} missed days to read, then today’s.`}</span>
          </span>
        </button>
      )}
      {speaking && (
        <div style={{ position: 'absolute', left: '50%', top: 'calc(var(--sat) + 96px)', transform: 'translateX(-50%)', zIndex: 7, display: 'flex', alignItems: 'center', gap: 10, padding: '6px 6px 6px 14px', borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', animation: 'pop .2s ease-out', whiteSpace: 'nowrap' }}>
          <span className="vp-wave" aria-hidden="true"><i /><i /><i /></span>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5 }}>Reading aloud</span>
          <button onClick={stopSpeaking} style={{ height: 30, padding: '0 12px', borderRadius: 999, border: 'none', background: 'var(--cream)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}><Icon name="stop" size={12} weight="bold" />Stop</button>
        </div>
      )}

      <div style={{ padding: '8px 12px calc(var(--sab) + 12px)', background: 'var(--cream)', borderTop: '1px solid var(--line)', zIndex: 4, ...fade }}>
        <div data-tour="nav" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px' }}>
          <button onClick={() => turn(-1)} disabled={page <= 1} style={{ ...navBtn, background: 'var(--fill)', color: 'var(--ink)', border: '1px solid var(--line)', opacity: page <= 1 ? 0.4 : 1 }}><Icon name="arrowLeft" size={18} /> Prev</button>
          <div style={{ flex: 1, position: 'relative', height: 30, display: 'flex', alignItems: 'center' }}>
            <div style={{ position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 999, background: 'var(--track-off)' }} />
            <div style={{ position: 'absolute', left: 0, width: `${((page - 1) / Math.max(1, total - 1)) * 100}%`, height: 4, borderRadius: 999, background: 'var(--ink)' }} />
            {bookmarks.map(p => <div key={p} style={{ position: 'absolute', left: `${((p - 1) / Math.max(1, total - 1)) * 100}%`, top: 4, width: 2, height: 8, background: 'var(--sage)', borderRadius: 1 }} />)}
            {scrub && (
              <div style={{ position: 'absolute', bottom: 38, left: `calc(${((page - 1) / Math.max(1, total - 1))} * (100% - 28px) + 14px)`, transform: 'translateX(-50%)', padding: '6px 10px', borderRadius: 10, background: 'var(--ink)', color: 'var(--cream)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', pointerEvents: 'none', zIndex: 2 }}>
                p. {page}<span style={{ opacity: 0.6, fontWeight: 500 }}> / {total}</span>
                <span style={{ position: 'absolute', left: '50%', bottom: -4, width: 8, height: 8, background: 'var(--ink)', transform: 'translateX(-50%) rotate(45deg)' }} />
              </div>
            )}
            <input type="range" min={1} max={total} value={page} onChange={e => goTo(+e.target.value, false)} aria-label="Page"
              onPointerDown={() => setScrub(true)} onPointerUp={() => setScrub(false)} onPointerCancel={() => setScrub(false)} onBlur={() => setScrub(false)} onTouchEnd={() => setScrub(false)}
              className="vol-slider" style={{ position: 'absolute', left: 0, right: 0, width: '100%', margin: 0 }} />
          </div>
          <button onClick={() => turn(1)} disabled={page >= total} style={{ ...navBtn, background: 'var(--ink)', color: 'var(--cream)', border: '1px solid var(--ink)', opacity: page >= total ? 0.4 : 1 }}>Next <Icon name="arrowRight" size={18} /></button>
        </div>
        <div data-tour="tools" style={{ display: 'flex', alignItems: 'center', marginTop: 6 }}>
          <ToolBtn icon="list" label="Contents" onClick={() => setSheet('contents')} />
          <ToolBtn icon="search" label="Search" on={!!(search.term && search.done)} onClick={() => setSheet('search')} />
          <ToolBtn icon={marked ? 'bookmarkOn' : 'bookmark'} label={marked ? 'Bookmarked' : 'Bookmark'} on={marked} onClick={toggleMark} />
          <ToolBtn icon="note" label="Notes" onClick={() => setSheet('notes')} />
          <ToolBtn icon="sliders" label="Display" onClick={() => setSheet('display')} />
        </div>
      </div>

      {sheet === 'menu' && (
        <ReaderSheet title="Page options" onClose={() => setSheet(null)}>
          <div style={sheetScroll}>
            <MenuRow icon="check" on={read.has(page)} label={read.has(page) ? 'Page read' : 'Mark this page as read'} sub={read.has(page) ? 'Tap to untick it' : `Page ${page} · or double-tap the page`} onClick={() => { toggleRead(page); setSheet(null); }} />
            <MenuRow icon="note" label="Add a note to this page" sub={`Page ${page}`} onClick={newNote} />
            <MenuRow icon="pages" on={skipped} label={skipped ? 'Count this page as reading' : 'Skip this page'} sub={skipped ? 'It’s skipped now' : 'For covers, contents and notes'} onClick={() => { toggleSkip(); setSheet(null); }} />
            <MenuRow icon="arrowRight" label="Go to page" sub={`You’re on page ${page} of ${total}`} onClick={() => setSheet('goto')} />
            <MenuRow icon="list" label="Contents" sub="Chapters, bookmarks and notes" onClick={() => setSheet('contents')} />
            <MenuRow icon="sliders" label="Display" sub="Page color, scrolling or swiping, and zoom" onClick={() => setSheet('display')} />
          </div>
        </ReaderSheet>
      )}
      {(sheet === 'contents' || sheet === 'notes') && <ContentsSheet initialTab={sheet === 'notes' ? 'hl' : 'contents'} doc={doc} manual={manualCh} page={page} bookmarks={bookmarks} highlights={highlights} onJump={jump}
        onRemoveMark={p => update({ bookmarks: bookmarks.filter(x => x !== p) })} onEditHl={h => { setSheet(null); setEditHl(h); }} onNewNote={newNote} onClose={() => setSheet(null)} />}
      {sheet === 'search' && <SearchSheet search={search} total={total} onJump={jump} onClose={() => setSheet(null)} />}
      {sheet === 'display' && <DisplaySheet look={look} setLook={v => update({ pageLook: v })} mode={mode} setMode={v => update({ scrollMode: v })} snap={snap} setSnap={v => update({ vSnap: v })} zoom={zoom} setZoom={setZoom} autoTick={autoTick} setAutoTick={v => update({ autoTick: v })} onClose={() => setSheet(null)} />}
      {sheet === 'goto' && <GotoSheet page={page} total={total} today={!planned || plan.finished || !cur ? null : { from: cur.from }} onJump={jump} onClose={() => setSheet(null)} />}
      {editHl && <NoteSheet key={editHl.id} hl={editHl} isNew={!(ctx.highlights || []).some(h => h.id === editHl.id)} onClose={() => setEditHl(null)}
        onSave={(note, color) => { const hs = ctxRef.current.highlights || []; update({ highlights: hs.some(h => h.id === editHl.id) ? hs.map(h => h.id === editHl.id ? { ...h, note, color } : h) : [...hs, { ...editHl, note, color }] }); setEditHl(null); }}
        onDelete={() => { const h = editHl; setEditHl(null); removeHl(h, h.text ? 'Highlight removed' : 'Note deleted'); }} />}
      {sheet === 'done' && (
        doneInfo && doneInfo.cu ? (() => { // a missed day finished while catching up
          const cu = doneInfo.cu, nx = cu.next;
          const toNext = () => { setSheet(null); if (nx) jump(startPageOf(ctxRef.current)); };
          return (
            <ReaderSheet title={cu.more ? `Day ${doneInfo.day} caught up` : 'You\u2019re caught up'} onClose={() => setSheet(null)} right={<span />}>
              <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', margin: '-6px 0 16px', lineHeight: 1.4 }}>
                {cu.more ? `${plural(cu.more, 'more missed day', 'more missed days')} to go. Keep going and you\u2019re back on track today.`
                  : cu.today && nx ? 'Every missed day is read. Next is today\u2019s own reading.' : 'Your plan is back on track.'}
              </div>
              {nx && (cu.more || cu.today) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, marginBottom: 20, background: cu.more ? 'var(--amber-soft)' : 'var(--sage-soft)', border: `1px solid ${cu.more ? 'var(--amber-ring)' : 'var(--sage-ring)'}` }}>
                  <div style={{ width: 34, height: 34, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: cu.more ? 'var(--amber)' : 'var(--sage)', color: '#fff' }}><Icon name={cu.more ? 'clock' : 'flame'} size={18} /></div>
                  <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
                    <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{cu.more ? `Next: Day ${nx.day}` : `Today: Day ${nx.day}`}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>Pages {nx.from}&ndash;{nx.to}{cu.more ? ' \u00b7 a missed day' : ''}</div>
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, marginBottom: 4 }}>
                {nx && (cu.more || cu.today)
                  ? <><Button variant="soft" style={{ flex: 1 }} onClick={onBack}>Done</Button><Button style={{ flex: 1.4, padding: '0 12px', whiteSpace: 'nowrap' }} icon="arrowRight" onClick={toNext}>{cu.more ? `Day ${nx.day}` : 'Today\u2019s pages'}</Button></>
                  : <><Button variant="soft" style={{ flex: 1 }} onClick={() => setSheet(null)}>Keep reading</Button><Button style={{ flex: 1 }} onClick={onBack}>Done</Button></>}
              </div>
            </ReaderSheet>
          );
        })() :
        <ReaderSheet title={doneInfo && doneInfo.ahead ? `Day ${doneInfo.day} done ahead of schedule` : 'Today’s reading is done'} onClose={() => setSheet(null)} right={<span />}>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', margin: '-6px 0 20px', lineHeight: 1.4 }}>{plan.finished ? `All ${plural(plan.days, 'day')} complete. Book finished!` : `Day ${Math.max(1, plan.doneDays)} of ${plan.days} complete${doneInfo && doneInfo.ahead ? ' · you’re ahead of your plan' : ''}${cur ? ` · Day ${plan.doneDays + 1} is ${plural(cur.count, 'page')}` : ''}`}</div>
          <StreakWeek ctx={ctx} style={{ marginBottom: 24 }} />
          <div style={{ display: 'flex', gap: 10, marginBottom: 4 }}>
            <Button variant="soft" style={{ flex: 1 }} onClick={() => setSheet(null)}>Keep reading</Button>
            <Button style={{ flex: 1 }} onClick={onBack}>Done</Button>
          </div>
        </ReaderSheet>
      )}
      {coach && doc && <ReaderCoach rootRef={rootRef} onDone={() => { setCoach(false); try { localStorage.setItem('vp_coach_reader', '1'); } catch (e) {} }} />}
    </div>
  );
}
const zBtn = { width: 30, height: 30, borderRadius: 999, border: 'none', background: 'none', cursor: 'pointer', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 };
const navBtn = { height: 40, padding: '0 14px', borderRadius: 999, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5, flexShrink: 0 };
// Floating bars over the page (selected text, a tapped highlight). The outer box is positioned by
// placeBar() straight in the DOM (it follows scrolling frame by frame); the inner card pops in.
const FloatBar = React.forwardRef(function FloatBar({ label, onPress, children }, ref) {
  return (
    <div ref={ref} role="toolbar" aria-label={label} onPointerDown={(e) => { onPress && onPress(); e.preventDefault(); }} onMouseDown={(e) => e.preventDefault()} onClick={(e) => e.stopPropagation()}
      style={{ position: 'absolute', left: -9999, top: 0, zIndex: 7, width: 292, visibility: 'hidden', transition: 'opacity .14s', userSelect: 'none', WebkitUserSelect: 'none' }}>
      <div style={{ boxSizing: 'border-box', padding: '6px 4px 4px', borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: 'var(--shadow-float)', animation: 'pop .18s cubic-bezier(.2,.9,.3,1.2)' }}>{children}</div>
    </div>
  );
});
function BarSwatches({ color, onColor, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, paddingBottom: 4, borderBottom: '1px solid var(--line)', margin: '0 6px' }}>
      {HL_KEYS.map(c => (
        <button key={c} onClick={() => onColor(c)} aria-label={`Highlight ${c}`} aria-pressed={c === color}
          style={{ width: 28, height: 28, borderRadius: 999, border: 'none', padding: 0, cursor: 'pointer', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ width: 18, height: 18, borderRadius: 999, background: HL_SWATCH[c], boxShadow: c === color ? '0 0 0 2px var(--surface), 0 0 0 3.5px var(--ink)' : 'inset 0 0 0 1px rgba(0,0,0,0.08)', transition: 'box-shadow .15s' }} />
        </button>
      ))}
      <span style={{ flex: 1 }} />
      {right}
    </div>
  );
}
function BarActs({ acts, color }) {
  return (
    <div style={{ display: 'flex', marginTop: 2 }}>
      {acts.map(([ic, l, fn, tone]) => (
        <button key={l} onClick={fn} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '4px 0 2px', border: 'none', borderRadius: 12, background: 'none', cursor: 'pointer', color: tone === 'red' ? 'var(--sage)' : 'var(--ink)' }}>
          <span style={{ width: 30, height: 30, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: tone === 'hl' ? HL_COLORS[color] : tone === 'red' ? 'var(--sage-soft)' : 'var(--fill)' }}><Icon name={ic} size={16} /></span>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 9.5, color: tone === 'red' ? 'var(--sage)' : 'var(--ink-2)', whiteSpace: 'nowrap' }}>{l}</span>
        </button>
      ))}
    </div>
  );
}
const barLink = { height: 28, padding: '0 8px', borderRadius: 999, border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 11.5, color: 'var(--ink-2)' };

// Selected text: colours on top (a tap highlights in that colour) with Search in book, then the actions.
const SelectionBar = React.forwardRef(function SelectionBar({ color, onPress, onColor, onSearch, onHighlight, onCopy, onNote, onSelectAll, onShare, onSpeak }, ref) {
  return (
    <FloatBar ref={ref} label="Selected text" onPress={onPress}>
      <BarSwatches color={color} onColor={onColor} right={<button onClick={onSearch} style={barLink}><Icon name="search" size={14} />Search in book</button>} />
      <BarActs color={color} acts={[
        ['highlighter', 'Highlight', onHighlight, 'hl'],
        ['copy', 'Copy', onCopy],
        ['note', 'Add note', onNote],
        ['selectAll', 'Select all', onSelectAll],
        ['share', 'Share', onShare],
        ['speaker', 'Read aloud', onSpeak],
      ]} />
    </FloatBar>
  );
});

// A highlight that was tapped: change its colour, write or edit its note, copy, share, read it, remove it.
const HighlightBar = React.forwardRef(function HighlightBar({ h, onColor, onNote, onCopy, onShare, onSpeak, onRemove }, ref) {
  return (
    <FloatBar ref={ref} label="Highlight">
      <BarSwatches color={h.color === 'red' ? 'pink' : h.color} onColor={onColor} right={<span style={{ ...barLink, cursor: 'default' }}>p. {h.page}</span>} />
      <BarActs color={h.color} acts={[
        ['note', h.note ? 'Edit note' : 'Add note', onNote],
        ['copy', 'Copy', onCopy],
        ['share', 'Share', onShare],
        ['speaker', 'Read aloud', onSpeak],
        ['trash', 'Remove', onRemove, 'red'],
      ]} />
    </FloatBar>
  );
});


Object.assign(window, { ReaderScreen, HL_SWATCH, HL_KEYS, READ_GREEN });
