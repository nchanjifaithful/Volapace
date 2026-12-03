// Rendering PDF pages to canvas (a small render queue), page thumbnails and the page picker.

import React from 'react';
import { PdfStore } from '../core/library.js';
import { parseRanges } from '../core/plan.js';
import { BottomSheet } from './sheets.jsx';
import { Button, Icon } from './theme.jsx';

// ── Page renderers ────────────────────────────────────────────
const RenderQ = { active: 0, max: 4, q: [],
  run(job) { return new Promise((res, rej) => { this.q.push({ job, res, rej }); this.pump(); }); },
  pump() { while (this.active < this.max && this.q.length) { const { job, res, rej } = this.q.shift(); this.active++; job().then(res, rej).finally(() => { this.active--; this.pump(); }); } },
};

// Renders one page sharply: the canvas is drawn at the device's pixel density (capped so very large
// zooms don't run out of memory), into an offscreen canvas first so the old image stays until the new
// one is ready (no blank flash while zooming). The text layer enables selection, copy and search hits.
const MAX_CANVAS_PX = 16e6;

export function PdfPage({ doc, n, width, onSize, textLayer, onText }) {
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

// ── Page picker: tap pages that aren't reading (covers, contents, notes) ──
// variant 'chapters': tap the first page of each chapter instead of pages to skip.
// docId: the book's PDF (null for a paper book: numbered tiles only).
export function PagePicker({ total, initial, locked, onDone, close, variant, docId }) {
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
