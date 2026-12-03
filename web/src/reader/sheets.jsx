// Reader sheets: contents, search, display, go to page, note.

import React from 'react';
import { plural } from '../core/format.js';
import { HL_KEYS, HL_SWATCH } from '../core/highlights.js';
import { pdfOutline } from './text.js';
import { Button, Chip, Icon, IconBtn, Segmented, Toggle } from '../ui/theme.jsx';

// ── Sheets ──────────────────────────────────────────────────
export function ReaderSheet({ title, onClose, children, right }) {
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

export const sheetScroll = { overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'none', minHeight: 120 };

// Small round action at the end of a list row (remove a bookmark, edit a note)
const RowAction = ({ icon, label, onClick }) => (
  <span role="button" tabIndex={0} aria-label={label} onClick={e => { e.stopPropagation(); onClick(); }} onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); onClick(); } }}
    style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--fill)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-2)', cursor: 'pointer' }}><Icon name={icon} size={14} /></span>
);

export function ContentsSheet({ doc, manual, page, bookmarks, highlights, onJump, onRemoveMark, onEditHl, onNewNote, onClose, initialTab = 'contents' }) {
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

export function SearchSheet({ search, total, onJump, onClose }) {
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

export function DisplaySheet({ look, setLook, mode, setMode, snap, setSnap, zoom, setZoom, autoTick, setAutoTick, onClose }) {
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

export function GotoSheet({ page, total, onJump, onClose, today }) {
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

export function NoteSheet({ hl, isNew, onSave, onDelete, onClose }) {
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
