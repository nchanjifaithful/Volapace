// reader.jsx — core: PDF engine (bundled pdf.js), on-device library, plan math, streak model, shared book UI

// ── pdf.js: bundled in the app (vendor/pdf.min.js), worker served from the app too ──
function loadPdfJs() {
  const lib = window.pdfjsLib;
  if (!lib) return Promise.reject(new Error('pdf.js missing'));
  if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
  return Promise.resolve(lib);
}

// Options for every document. The URLs must be absolute: pdf.js fetches the standard fonts from its
// worker, which would resolve a relative path against vendor/pdf.worker.min.js (vendor/vendor/…, a 404).
// Without those fonts, PDFs that don't embed Times / Arial / Courier (Word exports often don't) were
// drawn with whatever the phone has, squeezed into the original widths: cramped, illegible text.
const PDF_OPTS = {
  isEvalSupported: false, cMapPacked: true, useSystemFonts: false,
  cMapUrl: new URL('vendor/cmaps/', location.href).href,
  standardFontDataUrl: new URL('vendor/standard_fonts/', location.href).href,
};

// ── On-device library ─────────────────────────────────────────
// The source of truth is the Volapace folder on the phone. The native side indexes it
// (content hash id, page count, cover thumbnail) and we merge that index with each book's
// progress snapshot, kept in localStorage 'vp_lib'. Paper books have no file (paper: true).
const Lib = {
  _l: null, subs: new Set(),
  list() { if (!this._l) { try { this._l = JSON.parse(localStorage.getItem('vp_lib')) || []; } catch { this._l = []; } } return this._l; },
  save(list) { this._l = list; try { localStorage.setItem('vp_lib', JSON.stringify(list)); } catch (e) {} this.subs.forEach(fn => fn()); },
  subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
  get(id) { return this.list().find(b => b.id === id) || null; },
  // books shown in the app ("Remove from library only" hides an entry but keeps its file)
  visible() { const l = this.list(); if (this._vSrc !== l) { this._vSrc = l; this._v = l.filter(b => !b.hidden); } return this._v; },
  hide(id) { const l = this.list().map(b => b.id === id ? { ...b, hidden: true } : b); this.save(l); },
  heal() {
    const l = this.list(); let ch = false;
    l.forEach(e => {
      if (e.snap && e.snap.pages && e.pages && e.snap.pages !== e.pages) {
        const { days, doneDays, planDays, readPages, countedPages, skip, ...keep } = e.snap;
        e.snap = { ...keep, pages: e.pages }; ch = true;
      }
      if (e.chapters && !e.chManual) { delete e.chapters; ch = true; } // chapters guessed by older versions
    });
    if (ch) this.save([...l]);
  },
  upsert(entry) { const l = [...this.list()]; const i = l.findIndex(b => b.id === entry.id); if (i >= 0) l[i] = { ...l[i], ...entry }; else l.unshift(entry); this.save(l); },
  async remove(id) {
    const e = this.get(id);
    if (e && !e.paper) await Platform.deleteFile(id);
    this.save(this.list().filter(b => b.id !== id));
  },
  // Merge the folder index into the library. Progress survives renames because ids are content hashes.
  async sync() {
    let files;
    try { files = await Platform.listFiles(); } catch (e) { return; }
    const byId = new Map(this.list().map(e => [e.id, e]));
    const seen = new Set(); let changed = false;
    const next = [];
    for (const f of files) {
      seen.add(f.id);
      const old = byId.get(f.id);
      const cover = Platform.coverUrl(f);
      if (!old) { next.push(applyImported({ id: f.id, file: f.name, title: f.title || f.name.replace(/\.pdf$/i, ''), author: '', pages: f.pages || 0, cover, addedAt: f.added || f.mtime || Date.now() })); changed = true; continue; }
      const upd = { ...old };
      if (old.file !== f.name) { upd.file = f.name; if (!old.metaTitle) upd.title = f.title || old.title; changed = true; }
      if (f.pages && old.pages !== f.pages) { upd.pages = f.pages; changed = true; }
      if (cover !== old.cover) { upd.cover = cover; changed = true; }
      next.push(upd);
    }
    // keep paper books; drop files that left the folder
    for (const e of this.list()) { if (e.paper) next.push(e); else if (!seen.has(e.id)) changed = true; }
    // most recently opened / added first
    next.sort((a, b) => Math.max(b.lastOpened || 0, b.addedAt || 0) - Math.max(a.lastOpened || 0, a.addedAt || 0));
    if (changed || next.length !== this.list().length) this.save(next);
  },
};
function useLib() {
  const [, set] = React.useState(0);
  React.useEffect(() => Lib.subscribe(() => set(t => t + 1)), []);
  return Lib.visible();
}

// Progress imported from an export for books that aren't on this phone yet. When a PDF with the same
// title shows up in the folder, it picks up that progress.
const normTitle = (t) => String(t || '').toLowerCase().replace(/\.pdf$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
function applyImported(entry) {
  let pend; try { pend = JSON.parse(localStorage.getItem('vp_import')) || {}; } catch { pend = {}; }
  const k = normTitle(entry.title), k2 = normTitle(entry.file);
  const hit = pend[k] || pend[k2];
  if (!hit) return entry;
  delete pend[k]; delete pend[k2];
  try { localStorage.setItem('vp_import', JSON.stringify(pend)); } catch (e) {}
  return { ...entry, snap: { ...hit, pages: entry.pages || hit.pages } };
}

// Fields that belong to one book (swapped in/out when you switch books)
const BOOK_FIELDS = ['bookDates', 'paused', 'chPerDay', 'countedPages', 'readPages', 'dayDates', 'restDays', 'planDraft', 'planStartDate', 'searchState', 'fromScan', 'planStart', 'planVer', 'bookId', 'title', 'author', 'pages', 'hasPdf', 'page', 'skip', 'days', 'ppd', 'doneDays', 'mode', 'time', 'remindOn', 'catchUp', 'bookmarks', 'highlights', 'goalType', 'minutes', 'planDays', 'finishedAt', 'pageLook', 'scrollMode', 'vSnap', 'readerZoom', 'draftPrev', 'paperDay', 'planAnchor', 'planBy'];
const pickBook = (ctx) => BOOK_FIELDS.reduce((o, k) => (ctx[k] !== undefined ? { ...o, [k]: ctx[k] } : o), {});
const clearBook = (ctx) => { const c = { ...ctx }; BOOK_FIELDS.forEach(k => delete c[k]); return c; };

async function coverDataURL(doc, w = 160) {
  const page = await doc.getPage(1); const v0 = page.getViewport({ scale: 1 }); const vp = page.getViewport({ scale: w / v0.width });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  return c.toDataURL('image/jpeg', 0.72);
}

// Content-hash ids make duplicate files collapse on their own (the native index keeps one per hash).

// Chapter start pages from the PDF outline (empty when the PDF has none)
async function outlinePages(doc) {
  try {
    const items = await doc.getOutline(); if (!items) return [];
    const out = [];
    for (const it of items) {
      try {
        let dest = it.dest; if (typeof dest === 'string') dest = await doc.getDestination(dest);
        if (!dest) continue;
        const idx = await doc.getPageIndex(dest[0]);
        out.push({ title: it.title, page: idx + 1 });
      } catch (e) {}
    }
    return out.sort((a, b) => a.page - b.page);
  } catch (e) { return []; }
}

// Days of a chapter-based plan: k chapters a day, each day starting on a chapter's first page.
// Pages before the first chapter (preface, contents) go with day 1. Returns reading-page counts per day.
function chapterCounts(list, chs, k) {
  if (!list.length || !chs || chs.length < 2) return null;
  const starts = [...new Set(chs.map(c => c.page))].sort((a, b) => a - b).filter(p => p >= list[0] && p <= list[list.length - 1]);
  const cuts = [0];
  for (let j = k; j < starts.length; j += k) { const i = readIdx(list, starts[j]); if (i > cuts[cuts.length - 1] && i < list.length) cuts.push(i); }
  cuts.push(list.length);
  const counts = []; for (let i = 0; i < cuts.length - 1; i++) counts.push(cuts[i + 1] - cuts[i]);
  return counts.filter(c => c > 0);
}

// One open document, cached in memory
const PdfStore = {
  doc: null, id: null, chapters: [],
  subs: new Set(),
  subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
  async openId(id) {
    if (this.id === id && this.doc) return this.doc;
    if (this._opening && this._openingId === id) return this._opening;
    this._openingId = id;
    this._opening = (async () => {
      const lib = await loadPdfJs();
      const src = await Platform.pdfSource(id);
      const doc = await lib.getDocument({ ...src, ...PDF_OPTS }).promise;
      if (this._openingId !== id) { doc.destroy().catch(() => {}); return null; }
      if (this.doc && this.doc !== doc) this.doc.destroy().catch(() => {});
      this.doc = doc; this.id = id; this.chapters = [];
      try { localStorage.setItem('vp_current', id); } catch (e) {}
      this.subs.forEach(fn => fn(doc));
      // upgrade title / author from the PDF's info dictionary, once
      const e = Lib.get(id);
      if (e && !e.metaChecked) {
        const meta = await doc.getMetadata().catch(() => null);
        const t = meta && meta.info && meta.info.Title && String(meta.info.Title).trim();
        const a = meta && meta.info && meta.info.Author && String(meta.info.Author).trim();
        const good = t && t.length > 1 && !/^(untitled|microsoft word|document|\d+)$/i.test(t) && !/\.(docx?|pdf|indd|tex)$/i.test(t);
        Lib.upsert({ id, metaChecked: true, ...(good ? { title: t, metaTitle: true } : {}), ...(a ? { author: a } : {}), ...(!e.pages ? { pages: doc.numPages } : {}) });
      }
      // Chapters come from the PDF's bookmarks (its outline), or from the starts you marked by hand,
      // which win. Nothing is guessed from the page text.
      outlinePages(doc).then(ch => {
        const ent0 = Lib.get(id);
        if (ent0 && ent0.chManual && Array.isArray(ent0.chapters)) ch = ent0.chapters;
        else if (ch.length < 2) ch = [];
        if (this.doc === doc) { this.chapters = ch; this.subs.forEach(fn => fn(doc)); }
      });
      return doc;
    })();
    const p = this._opening;
    p.finally(() => { if (this._opening === p) this._opening = null; }).catch(() => {});
    return p;
  },
  // Pick a PDF; it is copied into the Volapace folder and opened.
  async importPicked() {
    const f = await Platform.pickPdf();
    if (!f) return null;
    if (f.error) throw new Error(f.error);
    await Lib.sync();
    if (!Lib.get(f.id)) Lib.upsert(applyImported({ id: f.id, file: f.name, title: f.title || f.name.replace(/\.pdf$/i, ''), author: '', pages: f.pages || 0, cover: Platform.coverUrl(f), addedAt: Date.now() }));
    const doc = await this.openId(f.id);
    return { doc, entry: Lib.get(f.id) };
  },
  // Chapter starts marked by hand (page numbers). Saved with the book; an empty list goes back to automatic.
  setChapters(id, pages) {
    const list = [...new Set(pages)].sort((a, b) => a - b).map((p, i) => ({ title: `Chapter ${i + 1}`, page: p }));
    Lib.upsert({ id, chapters: list.length ? list : null, chManual: list.length > 0 });
    if (this.id === id) {
      this.chapters = list; this.subs.forEach(fn => fn(this.doc));
      if (!list.length && this.doc) { const doc = this.doc; outlinePages(doc).then(ch => { if (this.doc === doc) { this.chapters = ch.length >= 2 ? ch : []; this.subs.forEach(fn => fn(doc)); } }); }
    }
    return list;
  },
  async restore() {
    if (this.doc && this.id) return this.doc;
    let cur = null; try { cur = localStorage.getItem('vp_current'); } catch (e) {}
    if (!cur || !Lib.get(cur)) return null;
    return this.openId(cur).catch(() => null);
  },
};
function useChapters() {
  const [ch, set] = React.useState(() => PdfStore.chapters);
  React.useEffect(() => { const un = PdfStore.subscribe(() => set(PdfStore.chapters)); return un; }, []);
  return ch;
}

// ── Plan math (shared by Today, Plan, Reader) ─────────────────
// Pages that count as reading (everything not in ctx.skip)
function readingList(ctx) {
  const total = ctx.pages || 1, ex = new Set(ctx.skip || []), out = [];
  for (let p = 1; p <= total; p++) if (!ex.has(p)) out.push(p);
  return out.length ? out : [1];
}
// number of reading pages strictly before page p
function readIdx(list, p) { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] < p) lo = m + 1; else hi = m; } return lo; }

const PAGES_PER_HOUR = 32;

// The plan as a list of days. Pages are spread evenly over the days (or by the saved counts once
// missed pages have been redistributed). Each day: { from, to, count, fromIdx, toIdx, status }.
// status: 'done' | 'skipped' | 'today' | 'upcoming'. Everything derives from ctx, so every screen agrees.
function planSchedule(ctx) {
  const all = readingList(ctx);
  const start = Math.min(all.length - 1, ctx.planStart || 0);
  const list = all.slice(start), n = list.length;
  const N = Math.max(1, ctx.days || 1);
  const saved = ctx.planDays && ctx.planDays.ver === (ctx.planVer || 0) && Array.isArray(ctx.planDays.counts) && ctx.planDays.counts.length === N ? ctx.planDays.counts : null;
  const base = Math.floor(n / N), rem = n - base * N;
  const counts = saved || Array.from({ length: N }, (_, i) => base + (i < rem ? 1 : 0));
  const skipped = new Set((ctx.planDays && ctx.planDays.ver === (ctx.planVer || 0) && ctx.planDays.skipped) || []);
  const doneDays = ctx.doneDays || 0;
  let cur = 0;
  return counts.map((c, i) => {
    const fromIdx = Math.min(n - 1, cur), toIdx = Math.min(n - 1, cur + Math.max(c, 1) - 1);
    cur += c;
    const status = i < doneDays ? (skipped.has(i) ? 'skipped' : 'done') : i === doneDays ? 'today' : 'upcoming';
    return { i, count: c, fromIdx: start + fromIdx, toIdx: start + toIdx, from: list[fromIdx], to: list[toIdx], status, doneOn: (ctx.dayDates || {})[i] || null };
  });
}

function planOf(ctx) {
  const pages = ctx.pages || 1;
  const goalType = ctx.goalType || 'pages';
  const minutes = ctx.minutes || 20;
  const list = readingList(ctx), n = list.length;
  const days = ctx.days || 1;
  const doneDays = ctx.doneDays ?? 0;
  const start = Math.min(n - 1, ctx.planStart || 0);
  const sched = planSchedule(ctx);
  const di = Math.min(days - 1, doneDays);
  const d = sched[di];
  const ppd = ctx.ppd || Math.ceil((n - start) / days);
  const finished = doneDays >= days;
  return { goalType, minutes, pages, list, reading: n, skipped: pages - n, days, ppd, doneDays, day: Math.min(days, doneDays + 1), fromIdx: d.fromIdx, from: d.from, to: d.to, goal: d.count, title: ctx.title || 'Your book', finished, start, sched };
}

// Where the reader opens. A book with a plan opens at the first page still to read on the day you're
// on (today, or the next day once today is done); a book without a plan opens where you left off.
function startPageOf(s) {
  const last = Math.max(1, s.page || 1);
  if (!hasPlan(s) || s.finishedAt) return last;
  const sched = planSchedule(s), i = s.doneDays || 0;
  if (i >= sched.length) return last;
  const d = sched[i], rs = readSet(s);
  for (const p of readingList(s)) if (p >= d.from && !rs.has(p)) return p; // pages already ticked are skipped
  return d.from;
}

// Pages ticked as read (a set of page numbers), and how many of a day's pages are ticked
const readSet = (ctx) => new Set(ctx.readPages || []);
function readInRange(ctx, from, to) { const s = readSet(ctx); let k = 0; for (const p of readingList(ctx)) { if (p > to) break; if (p >= from && s.has(p)) k++; } return k; }

// ── Streak model: set of ISO dates on which the daily goal was met ──
const dayISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shiftDay = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
function doneSet(ctx) { return new Set(ctx.doneDates || []); }
// A book's plan is live once Summary → Start has been tapped
const hasPlan = (s) => !!(s && s.days && !s.planDraft);
// Has this book's own daily reading been finished today? (Each book has its own day; the streak is shared.)
// A plan day finished today counts only once nothing is owed any more: finishing missed days (catching
// up) doesn't make today's own reading done.
function bookDoneToday(s) { return touchedToday(s) && !owedOf(s); }
function touchedToday(s) {
  const t = dayISO(TODAY);
  return (s.bookDates || []).includes(t) || Object.values(s.dayDates || {}).includes(t);
}
// Books read on a given day (for covers on the streak strip)
const booksOn = (ctx, iso) => (ctx.doneBooks && ctx.doneBooks[iso]) || [];
function streakCount(set) {
  let d = set.has(dayISO(TODAY)) ? TODAY : shiftDay(TODAY, -1), n = 0;
  while (set.has(dayISO(d))) { n++; d = shiftDay(d, -1); }
  return n;
}
// Count a day toward the shared streak, remembering which book was read.
function streakPatch(ctx, bookId) {
  const today = dayISO(TODAY);
  const set = doneSet(ctx); set.add(today);
  const db = { ...(ctx.doneBooks || {}) };
  const ids = new Set(db[today] || []); if (bookId) ids.add(bookId);
  db[today] = [...ids];
  return { doneDates: [...set], doneBooks: db };
}
// Finish this book's plan day: it counts toward the streak, every page of the day is ticked as read,
// and the plan moves to the next day.
function markTodayDone(ctx) {
  const today = dayISO(TODAY);
  const bd = new Set(ctx.bookDates || []); bd.add(today);
  const out = { ...streakPatch(ctx, ctx.bookId), bookDates: [...bd] };
  const i = ctx.doneDays ?? 0;
  if (!ctx.days || i >= ctx.days) return out;
  const d = planSchedule(ctx)[i];
  const rs = readSet(ctx);
  if (d) readingList(ctx).forEach(p => { if (p >= d.from && p <= d.to) rs.add(p); });
  return { ...out, doneDays: i + 1, dayDates: { ...(ctx.dayDates || {}), [i]: today }, readPages: [...rs].sort((a, b) => a - b) };
}
const todayIsDone = (ctx) => bookDoneToday(ctx);

// ── Falling behind ───────────────────────────────────────────
// A plan expects one plan day per reading day (rest days aside), counted from its anchor: the day it
// started, or the last time it was re-planned, resumed or caught up. Reading days that went by without
// the plan moving on are days behind. Finishing extra days (reading ahead) catches up.
const doneTodayCount = (s) => Object.values(s.dayDates || {}).filter(v => v === dayISO(TODAY)).length;
// a fresh anchor: from today, the plan is on track
const reanchor = (s) => ({ planAnchor: { date: dayISO(TODAY), done: Math.max(0, (s.doneDays || 0) - doneTodayCount(s)) } });
function readingDaysFrom(fromISO, to, rest) { // reading days d with from <= d <= to
  const off = new Set(rest || []); if (off.size >= 7) off.clear();
  const d = new Date(fromISO + 'T00:00:00'); let n = 0;
  while (d <= to && n < 2000) { if (!off.has(d.getDay())) n++; d.setDate(d.getDate() + 1); }
  return n;
}
// ── Rest days and the finish date ────────────────────────────
// A plan set by a finish date keeps it (planBy, an ISO date): when rest days change, the pages left are
// spread over the reading days left before that date, so each day has a few more or fewer pages. Plans
// set by pages or minutes a day keep their daily amount, and the finish date moves instead.
function withRestDays(s, rest) {
  const out = { restDays: rest };
  if (!s.days || !s.planBy || s.goalType === 'chapters' || (!hasPlan(s) && !s.planDraft)) return out;
  const sched = planSchedule(s), done = Math.min(s.doneDays || 0, sched.length);
  const left = sched.slice(done).reduce((a, d) => a + d.count, 0);
  if (left <= 0) return out;
  const from = done && bookDoneToday(s) ? shiftDay(TODAY, 1) : TODAY;
  const avail = readingDaysFrom(dayISO(from), new Date(s.planBy + 'T00:00:00'), rest);
  if (avail < 1) return out; // the date has passed: keep the daily amount, the finish date moves
  const R = Math.min(left, avail);
  const base = Math.floor(left / R), rem = left - base * R;
  const counts = [...sched.slice(0, done).map(d => d.count), ...Array.from({ length: R }, (_, i) => base + (i < rem ? 1 : 0))];
  const pd = s.planDays && s.planDays.ver === (s.planVer || 0) ? s.planDays : {};
  return { ...out, days: done + R, ppd: Math.ceil(left / R), planDays: { ver: s.planVer || 0, counts, skipped: (pd.skipped || []).filter(i => i < done) }, ...(hasPlan(s) ? reanchor(s) : {}) };
}
// When the plan finishes as it stands (its last reading day)
function finishOf(s) {
  const rest = restDaysOf(s), left = Math.max(1, (s.days || 1) - (s.doneDays || 0));
  const restToday = rest.length < 7 && rest.includes(TODAY.getDay());
  const start = ((s.doneDays || 0) && bookDoneToday(s)) || restToday ? 1 : 0;
  return addReadingDays(TODAY, left - 1 + start, rest);
}

// { days, from, to, pages, upTo } or null. days: plan days behind. from–to: the pages to read today to be
// back on track (the missed days plus today's), pages: how many that is.
// Behind: missed reading days are owed. Once only today's own reading is left, the plan is on track again.
function behindOf(s) {
  const o = owedOf(s);
  return o && !(o.ownDay && (s.doneDays || 0) === o.upTo) ? o : null;
}
// Plan days owed by the end of today (missed days, then today's own reading once today has been touched)
function owedOf(s) {
  if (!hasPlan(s) || s.paused || s.finishedAt) return null;
  const a = s.planAnchor || (s.planStartDate ? { date: s.planStartDate, done: 0 } : null); // plans from before anchors
  if (!a || !a.date) return null;
  const N = s.days || 1, done = s.doneDays || 0;
  if (done >= N) return null;
  const rest = restDaysOf(s);
  const todayReads = !new Set(rest).has(TODAY.getDay()) || rest.length >= 7;
  const due = a.done + readingDaysFrom(a.date, shiftDay(TODAY, -1), rest);
  const pendingToday = todayReads && !touchedToday(s) ? 1 : 0;
  const days = Math.min(N - done, Math.max(0, due + (todayReads ? 1 : 0) - done - pendingToday));
  if (!days) return null;
  const sched = planSchedule(s);
  const upTo = Math.min(N - 1, done + days - 1 + pendingToday);
  let pages = 0; for (let i = done; i <= upTo; i++) pages += sched[i].count;
  return { days, from: sched[done].from, to: sched[upTo].to, pages, upTo, ownDay: todayReads }; // ownDay: day upTo is today's own reading
}

// ── Streak strip ──────────────────────────────────────────────
function StreakWeek({ ctx, compact, style = {} }) {
  const set = doneSet(ctx);
  const n = streakCount(set);
  const todayDone = set.has(dayISO(TODAY));
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(TODAY, i - 6));
  const L = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return (
    <div style={{ padding: compact ? 0 : 16, borderRadius: 'var(--card-radius)', border: compact ? 'none' : '1px solid var(--line)', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Icon name="flame" size={20} style={{ color: 'var(--sage)' }} />
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.2 }}>{n ? `${n}-day streak` : 'Start a streak'}</span>
        </div>
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: todayDone ? 'var(--sage)' : 'var(--ink-2)', fontWeight: todayDone ? 600 : 400 }}>{todayDone ? 'Today done' : n ? 'Read today to keep it' : 'Read today to start'}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {days.map((d, i) => {
          const done = set.has(dayISO(d));
          const isToday = i === 6;
          const read = done ? booksOn(ctx, dayISO(d)).map(id => Lib.get(id)).filter(Boolean) : [];
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div style={{ position: 'relative', width: 36, height: 36, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: done ? 'var(--sage)' : 'var(--fill)', color: '#fff',
                border: isToday && !done ? '1.5px dashed var(--ink-3)' : '1.5px solid transparent',
                animation: isToday && done ? 'pop .4s cubic-bezier(.2,1.4,.4,1)' : 'none' }}>
                {done && <Icon name="check" size={18} weight="bold" />}
                {/* more than one book read that day: their covers, stacked on the corner */}
                {read.length > 1 && (
                  <div style={{ position: 'absolute', left: 25, top: 25, display: 'flex' }}>
                    {read.slice(0, 2).map((e, k) => (
                      <div key={e.id} style={{ position: 'relative', marginLeft: k ? -6 : 0 }}>
                        <MiniCover entry={e} size={13} style={{ boxShadow: '0 0 0 1.5px var(--cream)' }} />
                        {/* three or more books: the second cover carries a "+" for the rest */}
                        {k === 1 && read.length > 2 && (
                          <span aria-label={`${read.length} books`} style={{ position: 'absolute', inset: 0, borderRadius: 999, background: 'rgba(20,20,20,.62)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Icon name="plus" size={9} weight="bold" />
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <span style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, fontWeight: isToday ? 600 : 400, color: isToday ? 'var(--ink)' : 'var(--ink-3)' }}>{L[d.getDay()]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Round book thumbnail (streak days)
function MiniCover({ entry, size = 28, ring = 'var(--cream)', style = {} }) {
  const b = entryBook(entry);
  return (
    <div style={{ width: size, height: size, borderRadius: 999, overflow: 'hidden', boxShadow: `0 0 0 1.5px ${ring}`, background: '#fff', flexShrink: 0, ...style }}>
      <BookCover book={b} w={size} radius={0} style={{ width: size, height: size * 1.5, marginTop: -size * 0.1 }} />
    </div>
  );
}

// ── Page renderers ────────────────────────────────────────────
const RenderQ = { active: 0, max: 4, q: [],
  run(job) { return new Promise((res, rej) => { this.q.push({ job, res, rej }); this.pump(); }); },
  pump() { while (this.active < this.max && this.q.length) { const { job, res, rej } = this.q.shift(); this.active++; job().then(res, rej).finally(() => { this.active--; this.pump(); }); } },
};

// Renders one page sharply: the canvas is drawn at the device's pixel density (capped so very large
// zooms don't run out of memory), into an offscreen canvas first so the old image stays until the new
// one is ready (no blank flash while zooming). The text layer enables selection, copy and search hits.
const MAX_CANVAS_PX = 16e6;
function PdfPage({ doc, n, width, onSize, textLayer, onText }) {
  const ref = React.useRef(null);
  const tl = React.useRef(null);
  // A new size (zoom) takes effect in the same frame: the current image is stretched to it until the
  // sharp one is drawn, so the page never shows at its old size for a moment.
  React.useLayoutEffect(() => {
    const c = ref.current;
    if (c && c.width && c.height) { c.style.width = width + 'px'; c.style.height = (width * c.height / c.width) + 'px'; }
  }, [width]);
  React.useEffect(() => {
    let task, ttask, cancelled = false;
    const thumb = width <= 120;
    const work = () => doc.getPage(n).then(page => {
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      let px = scale * Math.min(thumb ? 2 : 2.5, window.devicePixelRatio || 1);
      const area = base.width * base.height * px * px;
      if (area > MAX_CANVAS_PX) px *= Math.sqrt(MAX_CANVAS_PX / area);
      const vp = page.getViewport({ scale: px });
      const c = ref.current; if (!c) return;
      const cssH = base.height * scale;
      c.style.width = width + 'px'; c.style.height = cssH + 'px';
      onSize && onSize(cssH);
      const off = document.createElement('canvas');
      off.width = Math.floor(vp.width); off.height = Math.floor(vp.height);
      const g = off.getContext('2d', { alpha: false });
      g.fillStyle = '#fff'; g.fillRect(0, 0, off.width, off.height);
      task = page.render({ canvasContext: g, viewport: vp, intent: 'display' });
      if (textLayer && tl.current && window.pdfjsLib.renderTextLayer) {
        const box = tl.current; box.style.setProperty('--scale-factor', scale);
        page.getTextContent({ includeMarkedContent: false }).then(tc => {
          if (cancelled) return;
          box.innerHTML = '';
          ttask = window.pdfjsLib.renderTextLayer({ textContentSource: tc, container: box, viewport: page.getViewport({ scale }), textDivs: [] });
          if (ttask.promise) ttask.promise.then(() => {
            if (cancelled) return;
            // as in pdf.js's viewer: while selecting, this block fills the gaps between lines so a drag
            // doesn't jump to the end of the page (see .vp-selecting in index.html)
            const end = document.createElement('div'); end.className = 'endOfContent'; box.appendChild(end);
            if (onText) onText(box);
          }).catch(() => {});
        });
      }
      if (!thumb && n < doc.numPages) doc.getPage(n + 1); // warm next page (reader only)
      return task.promise.then(() => {
        if (cancelled || !ref.current) return;
        const v = ref.current; v.width = off.width; v.height = off.height;
        v.getContext('2d', { alpha: false }).drawImage(off, 0, 0);
      }).catch(() => {});
    });
    if (thumb) RenderQ.run(() => cancelled ? Promise.resolve() : work()); else work();
    return () => { cancelled = true; task && task.cancel(); ttask && ttask.cancel && ttask.cancel(); };
  }, [doc, n, width, textLayer]);
  if (!textLayer) return <canvas ref={ref} style={{ display: 'block', background: '#fff' }} />;
  const press = () => { const b = tl.current; if (!b) return; b.classList.add('vp-press'); const up = () => { b.classList.remove('vp-press'); document.removeEventListener('pointerup', up); }; document.addEventListener('pointerup', up); };
  return (
    <div style={{ position: 'relative' }}>
      <canvas ref={ref} style={{ display: 'block', background: '#fff' }} />
      <div ref={tl} className="textLayer" onPointerDown={press} />
    </div>
  );
}

// ── Continue-reading progress card ────────────────────────────
function ProgressCard({ book, page, total, onClick, style = {} }) {
  page = Math.max(0, Math.min(total, page));
  const pct = Math.min(100, Math.round((page / Math.max(1, total)) * 100));
  return (
    <button onClick={onClick} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 12, borderRadius: 20, border: '1px solid var(--line)', background: 'var(--surface)', cursor: 'pointer', textAlign: 'left', width: '100%', ...style }}>
      <BookCover book={book} w={56} radius={7} style={{ boxShadow: 'none' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 16, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', letterSpacing: -0.2 }}>{book.title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{book.author && book.author !== 'PDF' && book.author !== 'On this phone' ? `By ${book.author}` : (book.paper ? 'Physical book' : 'On this phone')}</div>
        <div style={{ margin: '12px 0 8px' }}><ProgressBar value={pct} height={5} fill="var(--ink)" /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
          <span>{pct}% complete</span><span>Page {Math.max(1, page)} of {total}</span>
        </div>
      </div>
    </button>
  );
}
function currentBook(ctx) {
  const plan = planOf(ctx);
  const entry = (ctx.bookId && Lib.get(ctx.bookId)) || { id: ctx.bookId || 'current', title: plan.title, author: ctx.author || '', pages: plan.pages, paper: !ctx.hasPdf };
  const book = entryBook(entry, { ...ctx, bookId: entry.id });
  return { book, page: Math.max(0, (ctx.page || plan.from) - 1), total: plan.pages };
}
const bookPage = (b) => b.page != null ? b.page : Math.round((b.planPct / 100) * b.pages);

// ── Page picker: tap pages that aren't reading (covers, contents, notes) ──
function parseRanges(txt, total) {
  const out = [];
  txt.split(/[,\s]+/).forEach(part => {
    const m = part.match(/^(\d+)(?:[-\u2013](\d+))?$/); if (!m) return;
    let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a, b] = [b, a];
    for (let p = Math.max(1, a); p <= Math.min(total, b); p++) out.push(p);
  });
  return out;
}
function compactRanges(pages) {
  const s = [...pages].sort((a, b) => a - b), out = [];
  for (let i = 0; i < s.length; i++) { let j = i; while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++; out.push(i === j ? `${s[i]}` : `${s[i]}\u2013${s[j]}`); i = j; }
  return out;
}

function Thumb({ n, doc, off, locked, onClick, show, w, chNo }) {
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => { if (show && !seen) setSeen(true); }, [show]);
  return (
    <button onClick={onClick} disabled={locked} style={{ background: 'none', border: 'none', padding: 0, cursor: locked ? 'default' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ position: 'relative', width: '100%', aspectRatio: '1/1.42', borderRadius: 6, overflow: 'hidden', background: '#fff',
        border: off || chNo ? '1.5px solid var(--sage)' : '1px solid var(--line)', opacity: off ? 0.45 : 1, transition: 'opacity .12s' }}>
        {doc && seen && w > 0 ? <PdfPage doc={doc} n={n} width={w} /> : (
          <div style={{ padding: '18% 14%', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[90, 100, 95, 100, 70, 100, 85].map((w, i) => <div key={i} style={{ height: 2, width: w + '%', background: '#E4E4E4', borderRadius: 2 }} />)}
          </div>
        )}
        {off && <div style={{ position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 999, background: 'var(--sage)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={12} weight="bold" /></div>}
        {chNo ? <div style={{ position: 'absolute', left: 0, right: 0, top: 0, padding: '4px 0', background: 'var(--sage)', color: '#fff', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 9.5, textAlign: 'center' }}>Ch. {chNo}</div> : null}
      </div>
      <span style={{ fontFamily: 'var(--font-ui)', fontSize: 11, color: off || chNo ? 'var(--sage)' : 'var(--ink-2)', fontWeight: chNo ? 600 : 400, fontVariantNumeric: 'tabular-nums' }}>{n}</span>
    </button>
  );
}

// variant 'chapters': tap the first page of each chapter instead of pages to skip.
// docId: the book's PDF (null for a paper book: numbered tiles only).
function PagePicker({ total, initial, locked, onDone, close, variant, docId }) {
  const chap = variant === 'chapters';
  const [off, setOff] = React.useState(() => new Set(initial));
  const mine = (d) => (docId === undefined || PdfStore.id === docId ? d : null);
  const [doc, setDoc] = React.useState(() => (docId === null ? null : mine(PdfStore.doc)));
  const [txt, setTxt] = React.useState('');
  const [top, setTop] = React.useState(0);
  const [tileW, setTileW] = React.useState(0);
  const scrollRef = React.useRef(null);
  React.useEffect(() => {
    if (docId === null) return;
    const un = PdfStore.subscribe(d => setDoc(mine(d)));
    if (mine(PdfStore.doc)) setDoc(PdfStore.doc); else (docId ? PdfStore.openId(docId) : PdfStore.restore()).then(d => d && setDoc(mine(d))).catch(() => {});
    return un;
  }, []);
  React.useLayoutEffect(() => {
    const el = scrollRef.current; if (!el) return;
    const measure = () => setTileW(Math.floor((el.clientWidth - 8 - 4 * 10) / 5));
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);
  const VIEW = 360, rowH = tileW * 1.42 + 5 + 15 + 10;
  const firstRow = rowH ? Math.max(0, Math.floor(top / rowH) - 1) : 0;
  const lastRow = rowH ? Math.ceil((top + VIEW) / rowH) + 1 : 3;
  const isShown = (p) => { if (tileW <= 0) return false; const row = Math.floor((p - 1) / 5); return row >= firstRow && row <= lastRow; };
  const sortedOff = React.useMemo(() => [...off].sort((a, b) => a - b), [off]);
  const chNum = (p) => sortedOff.indexOf(p) + 1;
  const toggle = (p) => setOff(s => { const x = new Set(s); x.has(p) ? x.delete(p) : x.add(p); return x; });
  const addTxt = () => { const add = parseRanges(txt, total).filter(p => !locked.has(p)); if (add.length) setOff(s => new Set([...s, ...add])); setTxt(''); };
  return (
    <BottomSheet>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
        <div>
          <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.4 }}>{chap ? 'Mark chapters' : 'Skip pages'}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>{chap ? 'Tap the first page of each chapter.' : 'Tap pages to be skipped.'}</div>
        </div>
        <span style={{ flexShrink: 0, padding: '4px 10px', borderRadius: 999, background: chap && off.size ? 'var(--sage)' : 'var(--fill)', fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600, color: chap && off.size ? '#fff' : 'var(--ink)' }}>{chap ? `${off.size} chapter${off.size === 1 ? '' : 's'}` : `${off.size} skipped`}</span>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <input value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTxt()} placeholder={chap ? 'Type start pages, e.g. 1, 23, 46' : 'Type pages, e.g. 45-48, 120'}
          style={{ flex: 1, minWidth: 0, height: 44, padding: '0 14px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--fill)', outline: 'none', fontFamily: 'var(--font-ui)', fontSize: 14.5, color: 'var(--ink)' }} />
        <Button style={{ height: 44, padding: '0 16px', fontSize: 14 }} onClick={addTxt}>Add</Button>
      </div>
      <div ref={scrollRef} onScroll={e => setTop(e.currentTarget.scrollTop)} style={{ maxHeight: VIEW, overflowY: 'auto', margin: '0 -4px', padding: '0 4px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 10 }}>
          {Array.from({ length: total }, (_, i) => i + 1).map(p => (
            <Thumb key={p} n={p} doc={doc} w={tileW} show={isShown(p)} off={!chap && (off.has(p) || locked.has(p))} chNo={chap && off.has(p) ? chNum(p) : 0} locked={locked.has(p)} onClick={() => toggle(p)} />
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={() => setOff(new Set())}>Clear</Button>
        <Button style={{ flex: 2 }} onClick={() => { onDone([...off]); close(); }}>Save</Button>
      </div>
    </BottomSheet>
  );
}

Lib.heal();
Object.assign(window, { withRestDays, finishOf, behindOf, owedOf, touchedToday, reanchor, doneTodayCount, startPageOf, PDF_OPTS, chapterCounts, hasPlan, bookDoneToday, booksOn, streakPatch, MiniCover, normTitle, applyImported, planSchedule, readSet, readInRange, todayIsDone, Lib, BOOK_FIELDS, pickBook, clearBook, PAGES_PER_HOUR, PagePicker, parseRanges, compactRanges, readingList, readIdx, ProgressCard, currentBook, bookPage, PdfStore, loadPdfJs, planOf, doneSet, streakCount, markTodayDone, dayISO, StreakWeek, PdfPage });
