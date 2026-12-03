// PDF text: the outline (contents), page text (cached) and in-book search.

import React from 'react';

export async function pdfOutline(doc) {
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

// Search state lives in the reader (and in the book's saved state), so closing the sheet and coming
// back keeps the query, the results and which one you opened.
export function useBookSearch(doc, total, saved, onSave) {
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
