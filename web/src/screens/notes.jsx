// The Notes tab: every highlight, note and bookmark, grouped by book. Tapping a note opens
// it in full (NoteView), without the book; a bookmark opens the reader at its page.

import React from 'react';
import { entryBook } from '../core/books.js';
import { plural } from '../core/format.js';
import { HL_KEYS, HL_SWATCH } from '../core/highlights.js';
import { Lib, PdfStore, useLib } from '../core/library.js';
import { Platform } from '../core/platform.js';
import { BookmarkList } from '../ui/bookmarks.jsx';
import { BookCover } from '../ui/covers.jsx';
import { H1, SCREEN_PAD } from '../ui/layout.jsx';
import { BottomSheet } from '../ui/sheets.jsx';
import { Button, Icon, Segmented } from '../ui/theme.jsx';

export function NotesScreen({ ctx = {}, update, openBook, openModal, closeModal }) {
  const view = (h, e) => openModal(<NoteView h={h} entry={e} ctx={ctx} update={update} close={closeModal} openBook={openBook} />);
  const lib = useLib();
  const [tab, setTab] = React.useState('notes');
  const [q, setQ] = React.useState('');
  const books = lib.map(e => ({ e, s: e.id === ctx.bookId ? ctx : (e.snap || {}) }));
  const needle = q.trim().toLowerCase();
  const match = (h, e) => !needle || (h.text || '').toLowerCase().includes(needle) || (h.note || '').toLowerCase().includes(needle) || (e.title || '').toLowerCase().includes(needle);
  const withNotes = books.map(({ e, s }) => ({ e, items: [...(s.highlights || [])].filter(h => match(h, e)).sort((a, b) => a.page - b.page || a.at - b.at) })).filter(x => x.items.length);
  const withMarks = books.map(({ e, s }) => ({ e, s, pages: (s.bookmarks || []).filter(p => !needle || (e.title || '').toLowerCase().includes(needle) || String(p) === needle) })).filter(x => x.pages.length);
  const nNotes = books.reduce((n, x) => n + (x.s.highlights || []).length, 0);
  const nMarks = books.reduce((n, x) => n + (x.s.bookmarks || []).length, 0);
  const empty = tab === 'notes' ? withNotes.length === 0 : withMarks.length === 0;
  // notes grouped by book (default) or by highlight colour; the choice is remembered
  const [group, setGroupRaw] = React.useState(() => { try { return localStorage.getItem('vp_notesort') === 'colour' ? 'colour' : 'book'; } catch (e) { return 'book'; } });
  const setGroup = (g) => { setGroupRaw(g); try { localStorage.setItem('vp_notesort', g); } catch (e) {} };
  const byColour = NOTE_GROUPS.map(([k, label]) => ({ k, label, items: withNotes.flatMap(({ e, items }) => items.map(h => ({ h, e }))).filter(({ h }) => noteGroupOf(h) === k).sort((a, b) => (b.h.at || 0) - (a.h.at || 0)) })).filter(g => g.items.length);

  return (
    <div style={SCREEN_PAD}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: 44 }}><h1 style={H1}>Notes</h1></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginBottom: 16 }}>
        <Icon name="note" size={16} /> {plural(nNotes, 'note or highlight', 'notes & highlights')} &middot; {plural(nMarks, 'bookmark')}
      </div>

      {(nNotes + nMarks) > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 48, padding: '0 16px', borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)', marginBottom: 12 }}>
          <Icon name="search" size={20} style={{ color: 'var(--ink-3)' }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search your notes" enterKeyHint="search"
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontSize: 15.5, color: 'var(--ink)' }} />
          {q && <button onClick={() => setQ('')} aria-label="Clear search" style={{ border: 'none', background: 'none', padding: 4, cursor: 'pointer', color: 'var(--ink-3)', display: 'flex' }}><Icon name="close" size={16} /></button>}
        </div>
      )}

      <Segmented value={tab} onChange={setTab} style={{ marginBottom: 16 }} options={[
        ['notes', <>Notes &amp; highlights{nNotes > 0 && <span style={{ opacity: 0.6, fontWeight: 500 }}>{nNotes}</span>}</>, 'note', 'Notes and highlights'],
        ['marks', <>Bookmarks{nMarks > 0 && <span style={{ opacity: 0.6, fontWeight: 500 }}>{nMarks}</span>}</>, 'bookmark', 'Bookmarks'],
      ]} />

      {tab === 'notes' && !empty && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>Sort by</span>
          <Segmented size="sm" value={group} onChange={setGroup} options={[['book', 'Book', 'book'], ['colour', 'Color', 'highlighter']]} />
        </div>
      )}

      {empty ? (
        <div style={{ textAlign: 'center', padding: '40px 12px 20px' }}>
          <div style={{ width: 64, height: 64, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}><Icon name={tab === 'notes' ? 'note' : 'bookmark'} size={28} /></div>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)' }}>{needle ? `Nothing matches “${q.trim()}”` : tab === 'notes' ? 'No notes yet' : 'No bookmarks yet'}</div>
          {!needle && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.45 }}>{tab === 'notes' ? 'Select text in the reader to highlight it, or add a note from Contents.' : 'Tap the bookmark button in the reader to save a page.'}</div>}
        </div>
      ) : tab === 'notes' && group === 'colour' ? byColour.map(({ k, label, items }) => (
        <div key={k} style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 2px', marginBottom: 10 }}>
            <span style={{ width: 16, height: 16, borderRadius: 999, background: k === 'note' ? 'var(--ink)' : HL_SWATCH[k], color: 'var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{k === 'note' && <Icon name="note" size={10} />}</span>
            <span style={{ flex: 1, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{label}</span>
            <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)' }}>{plural(items.length, k === 'note' ? 'note' : 'highlight')}</span>
          </div>
          <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
            {items.map(({ h, e }, i) => <NoteRow key={e.id + h.id} h={h} book={e.title} last={i === items.length - 1} onClick={() => view(h, e)} />)}
          </div>
        </div>
      )) : tab === 'notes' ? withNotes.map(({ e, items }) => (
        <div key={e.id} style={{ marginBottom: 20 }}>
          <BookGroupHead entry={e} count={plural(items.length, 'item')} onClick={() => openBook(e)} />
          <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
            {items.map((h, k) => <NoteRow key={h.id} h={h} last={k === items.length - 1} onClick={() => view(h, e)} />)}
          </div>
        </div>
      )) : withMarks.map(({ e, s, pages }) => (
        <div key={e.id} style={{ marginBottom: 20 }}>
          <BookGroupHead entry={e} count={plural(pages.length, 'bookmark')} onClick={() => openBook(e)} />
          <BookmarkList pages={pages} highlights={s.highlights || []} chs={e.chapters || (e.id === PdfStore.id ? PdfStore.chapters : [])} onOpen={p => openBook(e, p)} />
        </div>
      ))}
    </div>
  );
}

// One note or highlight, read in full without opening the book. The note can be edited and the color
// changed; Copy, Share and Delete are here too, and "Open in book" goes to its page.
function NoteView({ h, entry, ctx, update, close, openBook }) {
  const [note, setNote] = React.useState(h.note || '');
  const [color, setColor] = React.useState(noteGroupOf(h) === 'note' ? 'yellow' : noteGroupOf(h));
  const pageNote = !h.text;
  const changed = note.trim() !== (h.note || '').trim() || (!pageNote && color !== noteGroupOf(h));
  const when = h.at ? new Date(h.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  // this book's highlights live in the open book (ctx) or in its library entry
  const isOpen = entry.id === ctx.bookId;
  const listOf = () => (isOpen ? ctx.highlights : ((Lib.get(entry.id) || {}).snap || {}).highlights) || [];
  const saveList = (list) => {
    if (isOpen) update({ highlights: list });
    else { const e = Lib.get(entry.id); if (e) Lib.upsert({ id: entry.id, snap: { ...(e.snap || {}), highlights: list } }); }
  };
  const save = () => { saveList(listOf().map(x => x.id === h.id ? { ...x, note: note.trim(), color: pageNote ? x.color : color } : x)); close(); };
  const remove = () => {
    const before = listOf();
    saveList(before.filter(x => x.id !== h.id)); close();
    Platform.toast(pageNote ? 'Note deleted' : 'Highlight removed', { icon: 'trash', action: { label: 'Undo', fn: () => saveList(before) } });
  };
  const quote = `${h.text ? `“${h.text}”` : ''}${h.text && note.trim() ? '\n\n' : ''}${note.trim()}\n\n${entry.title || ''}${entry.author ? ', ' + entry.author : ''} (p. ${h.page})`.trim();
  const act = (icon, label, fn) => (
    <button onClick={fn} style={{ flex: 1, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, border: '1px solid var(--line)', borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5, cursor: 'pointer' }}><Icon name={icon} size={16} />{label}</button>
  );
  return (
    <BottomSheet>
      {/* the book and where in it */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <BookCover book={entryBook(entry)} w={32} radius={4} style={{ boxShadow: 'none' }} />
        <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
          <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.title}</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 1 }}>{[pageNote ? 'Page note' : 'Highlight', `Page ${h.page}`, when].filter(Boolean).join(' · ')}</div>
        </div>
      </div>

      {/* the passage, in full */}
      {!pageNote && (
        <div style={{ padding: '12px 14px', borderLeft: `3px solid ${HL_SWATCH[color]}`, background: 'var(--fill)', borderRadius: '0 14px 14px 0', fontFamily: 'var(--font-serif)', fontSize: 16, lineHeight: 1.5, color: 'var(--ink)', maxHeight: '34vh', overflowY: 'auto', marginBottom: 12 }}>&ldquo;{h.text}&rdquo;</div>
      )}

      {/* your note (the keyboard opens only when you tap it) */}
      <textarea value={note} onChange={e => setNote(e.target.value)} rows={pageNote ? 5 : 3} placeholder={pageNote ? 'Your note on this page' : 'Add a note to this passage'}
        style={{ width: '100%', boxSizing: 'border-box', resize: 'none', padding: '12px 14px', borderRadius: 14, border: '1px solid var(--line)', background: 'var(--surface)', outline: 'none', fontFamily: 'var(--font-ui)', fontSize: 15, lineHeight: 1.45, color: 'var(--ink)' }} />

      {!pageNote && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0 2px' }}>
          <span style={{ flex: 1, fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)' }}>Color</span>
          {HL_KEYS.map(c => <button key={c} onClick={() => setColor(c)} aria-label={c} aria-pressed={color === c} style={{ width: 26, height: 26, borderRadius: 999, border: 'none', cursor: 'pointer', background: HL_SWATCH[c], boxShadow: color === c ? '0 0 0 2px var(--surface), 0 0 0 4px var(--ink)' : 'none' }} />)}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        {act('copy', 'Copy', () => { Platform.copy(quote); Platform.toast('Copied'); })}
        {act('share', 'Share', () => Platform.shareText(quote))}
        {act('trash', 'Delete', remove)}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        <Button variant="soft" icon="book" style={{ flex: 1, boxShadow: 'inset 0 0 0 1px var(--line)' }} onClick={() => { close(); openBook(entry, h.page); }}>Open in book</Button>
        <Button style={{ flex: 1 }} onClick={changed ? save : close}>{changed ? 'Save' : 'Done'}</Button>
      </div>
    </BottomSheet>
  );
}

// Color groups for Notes → Sort by color. Page notes (no highlighted text) come last.
const NOTE_GROUPS = [['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['pink', 'Pink'], ['note', 'Page notes']];

const noteGroupOf = (h) => !h.text ? 'note' : h.color === 'red' ? 'pink' : (HL_KEYS.includes(h.color) ? h.color : 'yellow');

// One highlight or note. With book, the book's title leads the details line (when grouped by colour).
function NoteRow({ h, book, last, onClick }) {
  const when = h.at ? new Date(h.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
  return (
    // compact: the passage on up to two lines, your note on one, then where it is (the whole thing opens on tap)
    <button onClick={onClick} style={{ width: '100%', display: 'flex', gap: 10, padding: '10px 12px 10px 14px', background: 'none', border: 'none', borderBottom: last ? 'none' : '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}>
      <span style={{ alignSelf: 'stretch', width: 3, borderRadius: 2, background: h.text ? (HL_SWATCH[h.color] || HL_SWATCH.yellow) : 'var(--ink)', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {h.text
          ? <div style={{ fontFamily: 'var(--font-serif)', fontSize: 14.5, lineHeight: 1.35, color: 'var(--ink)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>&ldquo;{h.text}&rdquo;</div>
          : <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, lineHeight: 1.35, color: 'var(--ink)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{h.note || 'Page note'}</div>}
        {h.text && h.note && <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden' }}><Icon name="note" size={12} style={{ flexShrink: 0 }} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.note}</span></div>}
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-3)', marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{[h.text ? null : 'Page note', book, `p. ${h.page}`, when].filter(Boolean).join(' \u00b7 ')}</div>
      </div>
      <Icon name="chevronRight" size={16} style={{ color: 'var(--ink-3)', alignSelf: 'center' }} />
    </button>
  );
}

function BookGroupHead({ entry, count, onClick }) {
  return (
    <button onClick={onClick} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: '0 2px', marginBottom: 10, cursor: 'pointer', textAlign: 'left' }}>
      <BookCover book={entryBook(entry)} w={26} radius={4} style={{ boxShadow: 'none' }} />
      <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.title}</span>
      <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', flexShrink: 0 }}>{count}</span>
    </button>
  );
}
