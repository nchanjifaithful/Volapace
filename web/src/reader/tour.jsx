// The reading tour: a step-by-step walkthrough on the reader itself (first open).

import React from 'react';
import { Button, TextBtn } from '../ui/theme.jsx';

// First-run walkthrough: it steps through the real reading screen, spotlighting one part at a time
// (the page, today's progress, the page title, page turning, the toolbar and ⋮) with a short card.
const READER_TOUR = [
  ['page', 'Double-tap a page', 'It marks the page as read and a tick appears. Tap the dot in its corner to undo.'],
  ['progress', 'Today’s reading', 'This bar fills as you read today’s pages.'],
  ['title', 'Jump to any page', 'Tap the title to go to a page, or back to where today starts.'],
  ['nav', 'Turn the pages', 'Swipe or scroll, or use Prev and Next. Pinch to zoom; one tap hides the controls.'],
  ['tools', 'Your tools', 'Contents, search, bookmarks, notes and display settings live here.'],
  ['more', 'More for this page', 'Mark it read, skip it, or add a note to it.'],
];

export function ReaderCoach({ rootRef, onDone }) {
  const [i, setI] = React.useState(0);
  const [box, setBox] = React.useState(null);
  const [k, title, text] = READER_TOUR[i];
  const last = i === READER_TOUR.length - 1;
  React.useLayoutEffect(() => {
    const measure = () => {
      const root = rootRef.current, el = root && root.querySelector(`[data-tour="${k}"]`);
      if (!el) { setBox(null); return; }
      const r = el.getBoundingClientRect(), R = root.getBoundingClientRect();
      const pad = k === 'page' ? -12 : 6;
      setBox({ x: r.left - R.left - pad, y: r.top - R.top - pad, w: r.width + pad * 2, h: r.height + pad * 2, H: R.height });
    };
    // the reader's own ref is set after this first runs, so measure again on the next frame (and on resize)
    measure(); const raf = requestAnimationFrame(measure); window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', measure); };
  }, [i]);
  const below = box && box.y + box.h / 2 < box.H / 2; // the card goes on the roomier side of the spotlight
  // a spotlight taller than half the screen (the page) keeps its card inside, near its foot
  const card = !box ? { top: '40%' } : box.h > box.H / 2 ? { bottom: box.H - (box.y + box.h) + 16 } : below ? { top: Math.min(box.y + box.h + 12, box.H - 220) } : { bottom: box.H - box.y + 12 };
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 9 }}>
      {/* the spotlight: a hole in a dark veil, over the real control */}
      <div style={{ position: 'absolute', left: box ? box.x : '50%', top: box ? box.y : '50%', width: box ? box.w : 0, height: box ? box.h : 0, borderRadius: 16,
        boxShadow: '0 0 0 9999px rgba(0,0,0,0.58)', border: '2px solid rgba(255,255,255,0.9)', transition: 'all .35s cubic-bezier(.2,.8,.2,1)', pointerEvents: 'none' }} />
      {k === 'page' && box && <div style={{ position: 'absolute', left: box.x + box.w / 2 - 28, top: box.y + box.h / 2 - 28, width: 56, height: 56, borderRadius: 999, border: '2px solid #fff', animation: 'tapPulse 1.4s ease-out infinite', pointerEvents: 'none' }} />}
      <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', left: 16, right: 16, ...card, padding: 16, borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }} key={i}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12, color: 'var(--sage)' }}>{i + 1} of {READER_TOUR.length}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', marginTop: 4, letterSpacing: -0.2 }}>{title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.4 }}>{text}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <div style={{ display: 'flex', gap: 5, flex: 1 }}>{READER_TOUR.map((_, j) => <span key={j} style={{ width: j === i ? 16 : 6, height: 6, borderRadius: 999, background: j === i ? 'var(--ink)' : 'var(--fill-2)', transition: 'all .25s' }} />)}</div>
          {!last && <TextBtn onClick={onDone} style={{ padding: '8px 10px' }}>Skip</TextBtn>}
          <Button size="sm" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? 'Start reading' : 'Next'}</Button>
        </div>
      </div>
    </div>
  );
}
