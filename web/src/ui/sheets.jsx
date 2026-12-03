// Bottom sheets and popups (the app renders the backdrop; these position the panel).

import React from 'react';
import { Button, Icon } from './theme.jsx';

// A confirm pop-up with a clear choice: the options are radio cards (one is picked to start with),
// then a single button carries out the picked option. Cancel leaves everything as it was.
export function ChoicePopup({ icon, title, sub, note, options, value, onChange, action, onAction, onCancel, busy, calm }) {
  return (
    <Popup>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div style={{ width: 52, height: 52, borderRadius: 999, background: calm ? 'var(--fill)' : 'var(--sage-soft)', color: calm ? 'var(--ink)' : 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} /></div>
        <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.4, marginTop: 12, lineHeight: 1.2 }}>{title}</div>
        {sub && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{sub}</div>}
      </div>
      {options && options.length > 0 && (
        <div role="radiogroup" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
          {options.map(([k, l, d]) => {
            const on = value === k;
            return (
              <button key={k} role="radio" aria-checked={on} onClick={() => onChange(k)} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px', borderRadius: 16, cursor: 'pointer', textAlign: 'left',
                background: on ? 'var(--surface)' : 'var(--fill)', border: on ? '1.5px solid var(--ink)' : '1.5px solid transparent', transition: 'border-color .15s, background .15s' }}>
                <span style={{ width: 20, height: 20, borderRadius: 999, flexShrink: 0, marginTop: 1, boxSizing: 'border-box', border: on ? '6px solid var(--ink)' : '1.5px solid var(--ink-3)', background: 'var(--surface)', transition: 'border .15s' }} />
                <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
                  <span style={{ display: 'block', fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{l}</span>
                  <span style={{ display: 'block', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.4 }}>{d}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {note && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', textAlign: 'center', marginTop: 12, lineHeight: 1.4 }}>{note}</div>}
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1, padding: '0 12px' }} onClick={onCancel}>Cancel</Button>
        <Button variant={calm ? 'primary' : 'accent'} style={{ flex: 1.3, padding: '0 12px', whiteSpace: 'nowrap' }} disabled={busy} onClick={onAction}>{action}</Button>
      </div>
    </Popup>
  );
}

export function BottomSheet({ children }) {
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2,
      animation: 'sheetUp .32s cubic-bezier(.2,.8,.2,1)',
    }}>
      <div style={{
        background: 'var(--surface)', borderRadius: '28px 28px 0 0', padding: '10px 20px calc(var(--sab) + 28px)', maxHeight: 'calc(100vh - var(--sat) - 20px)', overflowY: 'auto', boxSizing: 'border-box',
        border: '1px solid var(--line)', borderBottom: 'none',
      }}>
        <div style={{ width: 38, height: 5, borderRadius: 999, background: 'var(--dash)', margin: '0 auto 16px' }} />
        {children}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// MODALS & SHEETS
// ════════════════════════════════════════════════════════════

// A centred dialog (About, Check for updates). The app draws the dimmed backdrop; tapping it closes.
export function Popup({ children }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'calc(var(--sat) + 20px) 20px calc(var(--sab) + 20px)', boxSizing: 'border-box', pointerEvents: 'none' }}>
      <div style={{ pointerEvents: 'auto', width: '100%', maxWidth: 380, maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: 24, borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', animation: 'pop .26s cubic-bezier(.2,1.1,.4,1)' }}>
        {children}
      </div>
    </div>
  );
}

export function SheetHeader({ icon, title, sub }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
      <div style={{ width: 44, height: 44, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={24} />
      </div>
      <div>
        <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.4 }}>{title}</div>
        {sub && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}
