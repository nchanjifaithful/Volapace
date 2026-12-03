// Form fields: number and time inputs, and the step indicator.

import React from 'react';
import { Icon } from './theme.jsx';

export function Stepper({ label, onClick }) {
  return (
    <button onClick={onClick} style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--fill)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontSize: 22, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>{label}</button>
  );
}

export function NumField({ value, onChange, min, max, suffix }) {
  const [txt, setTxt] = React.useState(String(value));
  React.useEffect(() => setTxt(String(value)), [value]);
  const commit = (v) => { const n = Math.max(min, Math.min(max, parseInt(v) || min)); onChange(n); setTxt(String(n)); };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Stepper label={'\u2212'} onClick={() => commit(value - 1)} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 6, height: 56, borderRadius: 14, border: '1.5px solid var(--ink)', background: 'var(--surface)', padding: '0 12px' }}>
        <input inputMode="numeric" value={txt} onChange={e => { const v = e.target.value.replace(/\D/g, ''); setTxt(v); if (v) onChange(Math.max(min, Math.min(max, +v))); }} onBlur={e => commit(e.target.value)}
          style={{ width: 70, textAlign: 'right', border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', letterSpacing: -1, height: 54, fontVariantNumeric: 'tabular-nums' }} />
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 15, color: 'var(--ink-2)' }}>{suffix}</span>
      </div>
      <Stepper label="+" onClick={() => commit(value + 1)} />
    </div>
  );
}

export function TimeField({ value, onChange, compact }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: compact ? 6 : 10, height: 50, padding: compact ? '0 10px' : '0 14px', minWidth: 0, borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)', cursor: 'pointer' }}>
      {!compact && <Icon name="clock" size={20} style={{ color: 'var(--ink-2)' }} />}
      <input type="time" value={value} onChange={e => e.target.value && onChange(e.target.value)}
        style={{ flex: 1, minWidth: 0, width: '100%', border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15.5, color: 'var(--ink)', colorScheme: 'light dark' }} />
    </label>
  );
}
