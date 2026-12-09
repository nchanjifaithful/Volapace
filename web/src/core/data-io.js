// Export (CSV / JSON) and import of reading data.

import { STATUS_META, entryBook } from './books.js';
import { dayISO } from './dates.js';
import { HL_KEYS } from './highlights.js';
import { Lib, normTitle, pickBook } from './library.js';
import { compactRanges } from './plan.js';
import { TODAY } from './platform.js';
import { doneSet, longestStreak, streakCount } from './streak.js';

export function buildExport(ctx, account, inc) {
  const data = { exportedAt: new Date().toISOString(), app: 'Volapace' };
  const books = Lib.list().map(e => ({ e, b: entryBook(e, ctx), s: e.id === ctx.bookId ? ctx : (e.snap || {}) }));
  if (inc.account) data.account = { name: account.name || '', since: account.since || '', readerType: account.readerType || '' }; // not the photo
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

export function toCSV(data) {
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

// ── Import: read back a Volapace export (CSV or JSON) ──
// Reading history, streak days and finished books are restored even if none of the books are on this
// phone. Progress, bookmarks and notes go to matching books (by title); books that aren't here yet
// keep their progress waiting until the PDF is added (see applyImported in core/library.js).
export function parseCSV(text) {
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

export function importData(data, ctx, update, account, setAccount) {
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
    if (+b.planDays) { s.days = +b.planDays; s.doneDays = +b.daysDone || 0; s.ppd = +b.pagesPerDay || undefined; s.planVer = 1; s.planDraft = false; s.planAnchor = { date: dayISO(TODAY), done: s.doneDays }; }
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
  Object.values(snaps).forEach(({ entry, title, s: imported }) => {
    // A book that already has a live plan keeps it: taking the file's plan would re-anchor it to today (a
    // book days behind would look on track) and a new planVer would drop its own day counts and skips.
    const PLAN_KEYS = ['days', 'doneDays', 'ppd', 'planVer', 'planDraft', 'planAnchor'];
    const merge = (old) => {
      const s = old.days && !old.planDraft ? Object.fromEntries(Object.entries(imported).filter(([k]) => !PLAN_KEYS.includes(k))) : imported;
      return { ...old, ...s, bookmarks: [...new Set([...(old.bookmarks || []), ...(s.bookmarks || [])])].sort((a, b) => a - b), highlights: [...(old.highlights || []), ...(s.highlights || []).filter(h => !(old.highlights || []).some(o => o.page === h.page && o.text === h.text && o.note === h.note))], readPages: [...new Set([...(old.readPages || []), ...(s.readPages || [])])].sort((a, b) => a - b) };
    };
    if (!entry) { pend[normTitle(title)] = merge(pend[normTitle(title)] || {}); out.waiting++; return; }
    if (entry.id === ctx.bookId) Object.assign(patch, merge(pickBook(ctx)));
    else Lib.upsert({ id: entry.id, snap: merge(entry.snap || {}), ...(imported.finishedAt ? { finishedAt: imported.finishedAt } : {}) });
  });
  try { localStorage.setItem('vp_import', JSON.stringify(pend)); } catch (e) {}
  if (data.account && setAccount && !account.name && data.account.name) setAccount({ ...account, name: data.account.name });
  if (Object.keys(patch).length) update(patch);
  return out;
}
