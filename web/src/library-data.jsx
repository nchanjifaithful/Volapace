// library-data.jsx — Volapace book catalogue + original typographic covers
// Covers are original stylizations (no reproduced cover art). Load before screens4/5.

// No sample catalogue: the library starts empty and fills with the reader's own books.
// Generated typographic cover for books without a rendered first page (paper books, PDFs still indexing)
const COVER_PALETTES = [
  { bg: ['#0E3B45', '#07212C'], ink: '#F4E9C9', accent: '#E8C547' },
  { bg: ['#2B2E63', '#15173A'], ink: '#E7E9F6', accent: '#9DA7E8' },
  { bg: ['#3C5A6E', '#27414F'], ink: '#FBFDFE', accent: '#C9DDE8' },
  { bg: ['#6E2230', '#481018'], ink: '#F6E7DC', accent: '#E0A24B' },
  { bg: ['#C9772F', '#A85C1E'], ink: '#FFF6EC', accent: '#FBE3C2' },
  { bg: ['#5B3A52', '#3A2336'], ink: '#F3E6EE', accent: '#D9A6C2' },
  { bg: ['#2B5A57', '#163230'], ink: '#E7F4F1', accent: '#7FC4B8' },
  { bg: ['#1c1c1c', '#0d0d0d'], ink: '#FFFFFF', accent: '#D90429' },
];
const COVER_LAYOUTS = ['classic', 'band', 'minimal'];
// A physical book can pick its cover style (theme = a palette and a layout, see COVER_THEMES);
// otherwise the style follows from the title.
function coverStyleFor(title, paper, theme) {
  let h = 7; const s = title || ''; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const t = theme != null && COVER_THEMES[theme] ? COVER_THEMES[theme] : null;
  const p = COVER_PALETTES[t ? t[0] : h % COVER_PALETTES.length];
  return { layout: t ? t[1] : COVER_LAYOUTS[(h >> 3) % 3], ...p, eyebrow: paper ? 'Physical book' : 'PDF' };
}
// the styles offered when adding a physical book: [palette, layout]
const COVER_THEMES = [[0, 'classic'], [3, 'band'], [6, 'minimal'], [1, 'classic'], [4, 'minimal'], [7, 'band'], [2, 'band'], [5, 'classic'], [3, 'minimal']];

// Library entry (+ live ctx for the open book) -> book model used by covers, cards and rows
function entryBook(e, ctx = {}) {
  const cur = ctx.bookId && e.id === ctx.bookId;
  const s = cur ? ctx : (e.snap || {});
  const pages = e.pages || s.pages || 0;
  const page = Math.max(0, Math.min(pages || 1, (s.page || 1) - 1));
  const finished = !!(s.finishedAt || e.finishedAt);
  const pct = finished ? 100 : Math.min(100, Math.round((page / Math.max(1, pages)) * 100));
  const planned = !!(s.days && !s.planDraft);
  const started = (s.readPages || []).length > 0 || (s.page || 1) > 1;
  // Every book has its own status: a live plan is "Reading" (unless paused), reading without a plan
  // is "Reading" too, and a book with no plan and no progress is "Saved".
  const status = finished ? 'completed' : planned ? (s.paused ? 'paused' : 'active') : started ? 'active' : 'unscheduled';
  const hasPlan = planned;
  const fin = s.finishedAt || e.finishedAt;
  return {
    id: e.id, user: true, entry: e, pdf: !e.paper, paper: !!e.paper, coverImg: e.cover || null,
    title: e.title || 'Untitled', author: e.author || '', pages, page, planPct: pct, status,
    genre: e.paper ? 'Physical book' : 'PDF', cover: coverStyleFor(e.title, e.paper, e.coverTheme),
    dayLabel: finished ? (fin ? `Finished ${new Date(fin).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : 'Finished') : hasPlan ? `Day ${Math.min(s.days, (s.doneDays || 0) + 1)} of ${s.days}` : started ? 'No plan' : '',
    snap: s, planned: hasPlan, fav: !!e.fav,
  };
}

// Favourite books: a flag on the library entry (not per plan), so it stays through new plans and resets.
const isFav = (id) => { const e = id && Lib.get(id); return !!(e && e.fav); };
const setFav = (id, on) => { if (id && Lib.get(id)) Lib.upsert({ id, fav: !!on }); };

const STATUS_META = {
  active:      { label: 'Reading', tone: 'sage' },
  completed:   { label: 'Finished', tone: 'done' },
  paused:      { label: 'Paused', tone: 'amber' },
  unscheduled: { label: 'Saved', tone: 'neutral' },
};

// ── Typographic cover (original artwork, parameterized) ───────
function BookCover({ book, w = 150, radius = 10, style = {}, foot = 0, head = 0 }) {
  if (book.coverImg) return <img src={book.coverImg} alt="" loading="lazy" decoding="async" style={{ width: w, height: w * 1.5, borderRadius: radius, objectFit: 'cover', objectPosition: 'top', background: '#fff', display: 'block', flexShrink: 0, boxShadow: 'inset 0 0 0 1px var(--line)', ...style }} />;
  if (!book.cover) book = { ...book, cover: coverStyleFor(book.title, book.paper, book.coverTheme) };
  const c = book.cover;
  const h = w * 1.5;
  const wrap = {
    width: w, height: h, borderRadius: radius, position: 'relative', overflow: 'hidden',
    background: c.bg[0],
    boxShadow: 'inset 0 0 0 1px var(--line)',
    flexShrink: 0, ...style,
  };
  const serif = 'var(--font-serif)';
  // long titles: smaller type, a few lines at most, and words that can't fit break instead of spilling out
  const n = (book.title || '').length, fit = n > 70 ? 0.62 : n > 40 ? 0.76 : n > 24 ? 0.9 : 1;
  const clamp = (lines) => ({ display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' });

  let inner;
  if (c.layout === 'classic') {
    inner = (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: `calc(13% + ${head}px) 11% calc(13% + ${foot}px)`, textAlign: 'center' }}>
        <div style={{ fontFamily: serif, fontSize: w * 0.072, letterSpacing: w * 0.02, color: c.accent, textTransform: 'uppercase', fontWeight: 500 }}>{c.eyebrow}</div>
        <div style={{ width: '100%', minWidth: 0 }}>
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: w * 0.135 * fit, lineHeight: 1.12, color: c.ink, letterSpacing: 0.3, ...clamp(5) }}>{book.title}</div>
          <div style={{ width: '44%', height: 2, background: c.accent, margin: `${w * 0.05}px auto`, opacity: 0.85 }} />
          <div style={{ fontFamily: serif, fontSize: w * 0.056, letterSpacing: 1.1, color: c.ink, opacity: 0.82, textTransform: 'uppercase', ...clamp(2) }}>{book.author}</div>
        </div>
        <div style={{ fontFamily: serif, fontSize: w * 0.05, letterSpacing: 2, color: c.accent, opacity: 0.7 }}>&#9670; &#9670; &#9670;</div>
      </div>
    );
  } else if (c.layout === 'band') {
    inner = (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'flex-start', padding: `${w * 0.12 + head}px ${w * 0.1}px 0` }}>
          <div style={{ fontFamily: serif, fontSize: w * 0.064, letterSpacing: w * 0.018, color: c.accent, textTransform: 'uppercase', fontWeight: 500 }}>{c.eyebrow}</div>
        </div>
        <div style={{ background: 'rgba(255,255,255,0.10)', borderTop: `2px solid ${c.accent}`, borderBottom: `2px solid ${c.accent}`, padding: `${w * 0.08}px ${w * 0.1}px` }}>
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: w * 0.155 * fit, lineHeight: 1.05, color: c.ink, ...clamp(4) }}>{book.title}</div>
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', padding: `0 ${w * 0.1}px ${w * 0.12 + foot}px` }}>
          <div style={{ fontFamily: serif, fontSize: w * 0.062, letterSpacing: 0.8, color: c.ink, opacity: 0.85, textTransform: 'uppercase', minWidth: 0, ...clamp(2) }}>{book.author}</div>
        </div>
      </div>
    );
  } else { // minimal
    inner = (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: `${w * 0.12 + head}px ${w * 0.1}px ${w * 0.12 + foot}px`, textAlign: 'left' }}>
        <div>
          <div style={{ width: w * 0.18, height: 3, background: c.accent, marginBottom: w * 0.07 }} />
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: w * 0.165 * fit, lineHeight: 1.04, color: c.ink, letterSpacing: 0.2, ...clamp(5) }}>{book.title}</div>
        </div>
        <div>
          <div style={{ fontFamily: serif, fontSize: w * 0.058, letterSpacing: w * 0.012, color: c.accent, textTransform: 'uppercase', marginBottom: w * 0.03 }}>{c.eyebrow}</div>
          <div style={{ fontFamily: serif, fontSize: w * 0.062, letterSpacing: 0.6, color: c.ink, opacity: 0.85, textTransform: 'uppercase', ...clamp(2) }}>{book.author}</div>
        </div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      {inner}
    </div>
  );
}

// ── Status badge pill ─────────────────────────────────────────
function StatusBadge({ status, style = {} }) {
  const m = STATUS_META[status] || STATUS_META.unscheduled;
  const tones = {
    sage:    { bg: 'color-mix(in srgb, var(--st-reading) 12%, var(--surface))',  fg: 'var(--st-reading)',  dot: 'var(--st-reading)' },
    done:    { bg: 'color-mix(in srgb, var(--st-finished) 12%, var(--surface))', fg: 'var(--st-finished)', dot: 'var(--st-finished)' },
    amber:   { bg: 'color-mix(in srgb, var(--st-paused) 12%, var(--surface))',   fg: 'var(--st-paused)',   dot: 'var(--st-paused)' },
    neutral: { bg: 'color-mix(in srgb, var(--st-saved) 12%, var(--surface))',    fg: 'var(--st-saved)',    dot: 'var(--st-saved)' },
  };
  const t = tones[m.tone];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px 4px 8px',
      borderRadius: 999, background: t.bg, color: t.fg,
      fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 11.5, letterSpacing: 0,
      whiteSpace: 'nowrap', ...style,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: 999, background: t.dot }} />
      {m.label}
    </span>
  );
}

Object.assign(window, { isFav, setFav, STATUS_META, BookCover, StatusBadge, entryBook, coverStyleFor, COVER_THEMES });
