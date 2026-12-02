// notes.jsx — the Notes tab: every highlight, note and bookmark, grouped by book. Tapping one opens
// the reader at that page. Load after reader-view.jsx (uses HL_SWATCH).

function NotesScreen({ ctx = {}, openBook }) {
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginBottom: 16 }}>
        <Icon name="note" size={16} /> {nNotes} note{nNotes === 1 ? '' : 's'} &amp; highlight{nNotes === 1 ? '' : 's'} &middot; {nMarks} bookmark{nMarks === 1 ? '' : 's'}
      </div>

      {(nNotes + nMarks) > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 48, padding: '0 16px', borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)', marginBottom: 12 }}>
          <Icon name="search" size={20} style={{ color: 'var(--ink-3)' }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search your notes" enterKeyHint="search"
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontSize: 15.5, color: 'var(--ink)' }} />
          {q && <button onClick={() => setQ('')} aria-label="Clear search" style={{ border: 'none', background: 'none', padding: 4, cursor: 'pointer', color: 'var(--ink-3)', display: 'flex' }}><Icon name="close" size={16} /></button>}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <Chip on={tab === 'notes'} onClick={() => setTab('notes')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Icon name="edit" size={16} />Notes &amp; highlights</Chip>
        <Chip on={tab === 'marks'} onClick={() => setTab('marks')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Icon name="bookmark" size={16} />Bookmarks</Chip>
      </div>

      {tab === 'notes' && !empty && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>Sort by</span>
          <div style={{ display: 'flex', padding: 4, borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)' }}>
            {[['book', 'Book', 'book'], ['colour', 'Colour', 'highlighter']].map(([k, l, ic]) => (
              <button key={k} onClick={() => setGroup(k)} style={{ height: 32, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                fontFamily: 'var(--font-ui)', fontWeight: group === k ? 600 : 500, fontSize: 13, background: group === k ? 'var(--ink)' : 'transparent', color: group === k ? 'var(--cream)' : 'var(--ink-2)', transition: 'all .15s' }}>
                <Icon name={ic} size={14} />{l}
              </button>
            ))}
          </div>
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
            <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)' }}>{items.length} {k === 'note' ? `note${items.length === 1 ? '' : 's'}` : `highlight${items.length === 1 ? '' : 's'}`}</span>
          </div>
          <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
            {items.map(({ h, e }, i) => <NoteRow key={e.id + h.id} h={h} book={e.title} last={i === items.length - 1} onClick={() => openBook(e, h.page)} />)}
          </div>
        </div>
      )) : tab === 'notes' ? withNotes.map(({ e, items }) => (
        <div key={e.id} style={{ marginBottom: 20 }}>
          <BookGroupHead entry={e} count={`${items.length} note${items.length === 1 ? '' : 's'}`} onClick={() => openBook(e)} />
          <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
            {items.map((h, k) => <NoteRow key={h.id} h={h} last={k === items.length - 1} onClick={() => openBook(e, h.page)} />)}
          </div>
        </div>
      )) : withMarks.map(({ e, s, pages }) => (
        <div key={e.id} style={{ marginBottom: 20 }}>
          <BookGroupHead entry={e} count={`${pages.length} bookmark${pages.length === 1 ? '' : 's'}`} onClick={() => openBook(e)} />
          <BookmarkList pages={pages} highlights={s.highlights || []} chs={e.chapters || (e.id === PdfStore.id ? PdfStore.chapters : [])} onOpen={p => openBook(e, p)} />
        </div>
      ))}
    </div>
  );
}

// Colour groups for Notes → Sort by colour. Page notes (no highlighted text) come last.
const NOTE_GROUPS = [['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['pink', 'Pink'], ['note', 'Page notes']];
const noteGroupOf = (h) => !h.text ? 'note' : h.color === 'red' ? 'pink' : (HL_KEYS.includes(h.color) ? h.color : 'yellow');

// One highlight or note. With book, the book's title leads the details line (when grouped by colour).
function NoteRow({ h, book, last, onClick }) {
  const when = h.at ? new Date(h.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
  return (
    <button onClick={onClick} style={{ width: '100%', display: 'flex', gap: 12, padding: '12px 14px', background: 'none', border: 'none', borderBottom: last ? 'none' : '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}>
      <span style={{ alignSelf: 'stretch', width: 3, borderRadius: 2, background: h.text ? (HL_SWATCH[h.color] || HL_SWATCH.yellow) : 'var(--ink)', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {h.text ? <div style={{ fontFamily: 'var(--font-serif)', fontSize: 15, lineHeight: 1.4, color: 'var(--ink)', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>&ldquo;{h.text}&rdquo;</div>
          : <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink-2)' }}>Page note</div>}
        {h.note && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, lineHeight: 1.4, color: 'var(--ink)', marginTop: h.text ? 6 : 2 }}>{h.note}</div>}
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-3)', marginTop: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{[book, `Page ${h.page}`, when].filter(Boolean).join(' \u00b7 ')}</div>
      </div>
      <Icon name="chevronRight" size={18} style={{ color: 'var(--ink-3)', alignSelf: 'center' }} />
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

Object.assign(window, { NotesScreen, BookGroupHead, NoteRow });
