// The book library: pdf.js loading, the on-device library index (Lib), open PDFs (PdfStore),
// the per-book fields (BOOK_FIELDS) and switching books.

import React from 'react';
import { entryBook } from './books.js';
import { planOf, readIdx } from './plan.js';
import { Platform } from './platform.js';

// Favourite books: a flag on the library entry (not per plan), so it stays through new plans and resets.
export const isFav = (id) => { const e = id && Lib.get(id); return !!(e && e.fav); };

export const setFav = (id, on) => { if (id && Lib.get(id)) Lib.upsert({ id, fav: !!on }); };

export function loadPdfJs() {
  const lib = window.pdfjsLib;
  if (!lib) return Promise.reject(new Error('pdf.js missing'));
  if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
  return Promise.resolve(lib);
}

// Options for every document. The URLs must be absolute: pdf.js fetches the standard fonts from its
// worker, which would resolve a relative path against vendor/pdf.worker.min.js (vendor/vendor/…, a 404).
// Without those fonts, PDFs that don't embed Times / Arial / Courier (Word exports often don't) were
// drawn with whatever the phone has, squeezed into the original widths: cramped, illegible text.
export const PDF_OPTS = {
  isEvalSupported: false, cMapPacked: true, useSystemFonts: false,
  cMapUrl: new URL('vendor/cmaps/', location.href).href,
  standardFontDataUrl: new URL('vendor/standard_fonts/', location.href).href,
};

// ── On-device library ─────────────────────────────────────────
// The source of truth is the Volapace folder on the phone. The native side indexes it
// (content hash id, page count, cover thumbnail) and we merge that index with each book's
// progress snapshot, kept in localStorage 'vp_lib'. Paper books have no file (paper: true).
export const Lib = {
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

export function useLib() {
  const [, set] = React.useState(0);
  React.useEffect(() => Lib.subscribe(() => set(t => t + 1)), []);
  return Lib.visible();
}

// Progress imported from an export for books that aren't on this phone yet. When a PDF with the same
// title shows up in the folder, it picks up that progress.
export const normTitle = (t) => String(t || '').toLowerCase().replace(/\.pdf$/, '').replace(/[^a-z0-9]+/g, ' ').trim();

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

export const pickBook = (ctx) => BOOK_FIELDS.reduce((o, k) => (ctx[k] !== undefined ? { ...o, [k]: ctx[k] } : o), {});

export const clearBook = (ctx) => { const c = { ...ctx }; BOOK_FIELDS.forEach(k => delete c[k]); return c; };

export async function coverDataURL(doc, w = 160) {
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
export function chapterCounts(list, chs, k) {
  if (!list.length || !chs || chs.length < 2) return null;
  const starts = [...new Set(chs.map(c => c.page))].sort((a, b) => a - b).filter(p => p >= list[0] && p <= list[list.length - 1]);
  const cuts = [0];
  for (let j = k; j < starts.length; j += k) { const i = readIdx(list, starts[j]); if (i > cuts[cuts.length - 1] && i < list.length) cuts.push(i); }
  cuts.push(list.length);
  const counts = []; for (let i = 0; i < cuts.length - 1; i++) counts.push(cuts[i + 1] - cuts[i]);
  return counts.filter(c => c > 0);
}

// One open document, cached in memory
export const PdfStore = {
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

export function useChapters() {
  const [ch, set] = React.useState(() => PdfStore.chapters);
  React.useEffect(() => { const un = PdfStore.subscribe(() => set(PdfStore.chapters)); return un; }, []);
  return ch;
}

export function currentBook(ctx) {
  const plan = planOf(ctx);
  const entry = (ctx.bookId && Lib.get(ctx.bookId)) || { id: ctx.bookId || 'current', title: plan.title, author: ctx.author || '', pages: plan.pages, paper: !ctx.hasPdf };
  const book = entryBook(entry, { ...ctx, bookId: entry.id });
  return { book, page: Math.max(0, (ctx.page || plan.from) - 1), total: plan.pages };
}

export const bookPage = (b) => b.page != null ? b.page : Math.round((b.planPct / 100) * b.pages);

Lib.heal();
