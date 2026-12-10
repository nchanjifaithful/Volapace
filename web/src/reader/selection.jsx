// The reader's own selection bar and highlight bar (Android's text menu is hidden).

import React from 'react';
import { HL_COLORS, HL_KEYS, HL_NAMES, HL_SWATCH } from '../core/highlights.js';
import { Icon } from '../ui/theme.jsx';

// Floating bars over the page (selected text, a tapped highlight). The outer box is positioned by
// placeBar() straight in the DOM (it follows scrolling frame by frame); the inner card pops in.
const FloatBar = React.forwardRef(function FloatBar({ label, onPress, children }, ref) {
  return (
    <div ref={ref} role="toolbar" aria-label={label} onPointerDown={(e) => { onPress && onPress(); e.preventDefault(); }} onMouseDown={(e) => e.preventDefault()} onClick={(e) => e.stopPropagation()}
      style={{ position: 'absolute', left: -9999, top: 0, zIndex: 7, width: 292, visibility: 'hidden', transition: 'opacity .14s', userSelect: 'none', WebkitUserSelect: 'none' }}>
      <div style={{ boxSizing: 'border-box', padding: '6px 4px 4px', borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: 'var(--shadow-float)', animation: 'pop .18s cubic-bezier(.2,.9,.3,1.2)' }}>{children}</div>
    </div>
  );
});

function BarSwatches({ color, onColor, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, paddingBottom: 4, borderBottom: '1px solid var(--line)', margin: '0 6px' }}>
      {HL_KEYS.map(c => (
        <button key={c} onClick={() => onColor(c)} aria-label={`Highlight ${HL_NAMES[c].toLowerCase()}`} aria-pressed={c === color}
          style={{ width: 26, height: 28, borderRadius: 999, border: 'none', padding: 0, cursor: 'pointer', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ width: 18, height: 18, borderRadius: 999, background: HL_SWATCH[c], boxShadow: c === color ? '0 0 0 2px var(--surface), 0 0 0 3.5px var(--ink)' : 'inset 0 0 0 1px rgba(0,0,0,0.08)', transition: 'box-shadow .15s' }} />
        </button>
      ))}
      <span style={{ flex: 1 }} />
      {right}
    </div>
  );
}

function BarActs({ acts, color }) {
  return (
    <div style={{ display: 'flex', marginTop: 2 }}>
      {acts.map(([ic, l, fn, tone]) => (
        <button key={l} onClick={fn} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '4px 0 2px', border: 'none', borderRadius: 12, background: 'none', cursor: 'pointer', color: tone === 'red' ? 'var(--sage)' : 'var(--ink)' }}>
          <span style={{ width: 30, height: 30, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: tone === 'hl' ? HL_COLORS[color] : tone === 'red' ? 'var(--sage-soft)' : 'var(--fill)' }}><Icon name={ic} size={16} /></span>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 9.5, color: tone === 'red' ? 'var(--sage)' : 'var(--ink-2)', whiteSpace: 'nowrap' }}>{l}</span>
        </button>
      ))}
    </div>
  );
}

const barLink = { height: 28, padding: '0 8px', borderRadius: 999, border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 11.5, color: 'var(--ink-2)' };

// Selected text: colours on top (a tap highlights in that colour) with Search in book, then the actions.
export const SelectionBar = React.forwardRef(function SelectionBar({ color, onPress, onColor, onSearch, onHighlight, onCopy, onNote, onSelectAll, onShare, onSpeak }, ref) {
  return (
    <FloatBar ref={ref} label="Selected text" onPress={onPress}>
      <BarSwatches color={color} onColor={onColor} right={<button onClick={onSearch} style={barLink}><Icon name="search" size={14} />Search</button>} />
      <BarActs color={color} acts={[
        ['highlighter', 'Highlight', onHighlight, 'hl'],
        ['copy', 'Copy', onCopy],
        ['note', 'Add note', onNote],
        ['selectAll', 'Select all', onSelectAll],
        ['share', 'Share', onShare],
        ['speaker', 'Read aloud', onSpeak],
      ]} />
    </FloatBar>
  );
});

// A highlight that was tapped: change its colour, write or edit its note, copy, share, read it, remove it.
export const HighlightBar = React.forwardRef(function HighlightBar({ h, onColor, onNote, onCopy, onShare, onSpeak, onRemove }, ref) {
  return (
    <FloatBar ref={ref} label="Highlight">
      <BarSwatches color={h.color === 'red' ? 'pink' : h.color} onColor={onColor} right={<span style={{ ...barLink, cursor: 'default' }}>p. {h.page}</span>} />
      <BarActs color={h.color} acts={[
        ['note', h.note ? 'Edit note' : 'Add note', onNote],
        ['copy', 'Copy', onCopy],
        ['share', 'Share', onShare],
        ['speaker', 'Read aloud', onSpeak],
        ['trash', 'Remove', onRemove, 'red'],
      ]} />
    </FloatBar>
  );
});
