// Book covers (page-1 thumbnail, photo or generated cover) and status badges.

import React from 'react';
import { STATUS_META, coverStyleFor, entryBook } from '../core/books.js';

// ── Typographic cover (original artwork, parameterized) ───────
export function BookCover({ book, w = 150, radius = 10, style = {}, foot = 0, head = 0 }) {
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
export function StatusBadge({ status, style = {} }) {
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

// Round book thumbnail (streak days)
export function MiniCover({ entry, size = 28, ring = 'var(--cream)', style = {} }) {
  const b = entryBook(entry);
  return (
    <div style={{ width: size, height: size, borderRadius: 999, overflow: 'hidden', boxShadow: `0 0 0 1.5px ${ring}`, background: '#fff', flexShrink: 0, ...style }}>
      <BookCover book={b} w={size} radius={0} style={{ width: size, height: size * 1.5, marginTop: -size * 0.1 }} />
    </div>
  );
}
