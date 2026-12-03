// The book model for a library entry (entryBook): status, progress and the generated cover style
// (original typographic covers for paper books and PDFs still indexing).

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
export function coverStyleFor(title, paper, theme) {
  let h = 7; const s = title || ''; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const t = theme != null && COVER_THEMES[theme] ? COVER_THEMES[theme] : null;
  const p = COVER_PALETTES[t ? t[0] : h % COVER_PALETTES.length];
  return { layout: t ? t[1] : COVER_LAYOUTS[(h >> 3) % 3], ...p, eyebrow: paper ? 'Physical book' : 'PDF' };
}

// the styles offered when adding a physical book: [palette, layout]
export const COVER_THEMES = [[0, 'classic'], [3, 'band'], [6, 'minimal'], [1, 'classic'], [4, 'minimal'], [7, 'band'], [2, 'band'], [5, 'classic'], [3, 'minimal']];

// Library entry (+ live ctx for the open book) -> book model used by covers, cards and rows
export function entryBook(e, ctx = {}) {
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
  const fin = s.finishedAt || e.finishedAt;
  return {
    id: e.id, user: true, entry: e, pdf: !e.paper, paper: !!e.paper, coverImg: e.cover || null,
    title: e.title || 'Untitled', author: e.author || '', pages, page, planPct: pct, status,
    genre: e.paper ? 'Physical book' : 'PDF', cover: coverStyleFor(e.title, e.paper, e.coverTheme),
    dayLabel: finished ? (fin ? `Finished ${new Date(fin).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : 'Finished') : planned ? `Day ${Math.min(s.days, (s.doneDays || 0) + 1)} of ${s.days}` : started ? 'No plan' : '',
    snap: s, planned, fav: !!e.fav,
  };
}

export const STATUS_META = {
  active:      { label: 'Reading', tone: 'sage' },
  completed:   { label: 'Finished', tone: 'done' },
  paused:      { label: 'Paused', tone: 'amber' },
  unscheduled: { label: 'Saved', tone: 'neutral' },
};
