// Screen layout pieces: page titles, screen padding, grouped setting rows, the profile avatar.

import React from 'react';
import { BackBtn, Eyebrow, Icon, SP, snapIcon } from './theme.jsx';

export const H1 = { fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', margin: 0, letterSpacing: -0.6, lineHeight: 1.1 };

export const SCREEN_PAD = { minHeight: '100%', padding: 'calc(var(--sat) + 12px) 20px calc(var(--sab) + 120px)', boxSizing: 'border-box' };

// Round avatar: the profile photo if there is one, else initials, else a person icon
export function Avatar({ account, size = 46, onClick, style = {} }) {
  const name = (account && account.name || '').trim();
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} aria-label={onClick ? 'Profile photo' : undefined} style={{ width: size, height: size, borderRadius: 999, border: 'none', padding: 0, flexShrink: 0, overflow: 'hidden', background: 'var(--sage)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: Math.round(size * 0.38), cursor: onClick ? 'pointer' : 'default', ...style }}>
      {account && account.photo ? <img src={account.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : initials || <Icon name="user" size={snapIcon(size * 0.45)} />}
    </Tag>
  );
}

export function ScreenTop({ back, step, title, sub, right }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><BackBtn onClick={back} />{right}</div>
      <div style={{ marginTop: 16, marginBottom: 20 }}>
        {step && <Eyebrow style={{ marginBottom: 4 }}>{step}</Eyebrow>}
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', margin: 0, lineHeight: 1.1, letterSpacing: -0.6 }}>{title}</h1>
        {sub && <p style={{ fontFamily: 'var(--font-ui)', fontSize: 15, color: 'var(--ink-2)', margin: '6px 0 0', lineHeight: 1.4 }}>{sub}</p>}
      </div>
    </>
  );
}

export function Group({ title, children, style = {} }) {
  return (
    <div style={{ marginBottom: SP.section, ...style }}>
      {title && <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)', margin: '0 4px 12px', letterSpacing: -0.2 }}>{title}</div>}
      <div style={{ borderRadius: 'var(--card-radius)', border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>{children}</div>
    </div>
  );
}

export function Row({ icon, title, sub, control, children, last }) {
  return (
    <div style={{ borderBottom: last ? 'none' : '1px solid var(--line)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}>
        {icon && <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={icon} size={18} /></div>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>{title}</div>
          {sub && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>}
        </div>
        {control}
      </div>
      {children && <div style={{ padding: '0 16px 14px' }}>{children}</div>}
    </div>
  );
}

// First-run guide: steps (numbered, or a plain list) in one bordered card (Today and Progress before there's any reading).
// steps: [[icon, title, sub], …]
export function HowItWorks({ title = 'How Volapace works', steps, numbered = true, style = {} }) {
  return (
    <div style={{ padding: '14px 16px 4px', borderRadius: 'var(--card-radius)', border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 12, ...style }}>
      <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)', marginBottom: 4 }}>{title}</div>
      {steps.map(([icon, t, sub], i) => (
        <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: i < steps.length - 1 ? '1px solid var(--line)' : 'none' }}>
          <div style={{ position: 'relative', width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icon name={icon} size={18} />
            {numbered && <span style={{ position: 'absolute', right: -3, top: -3, width: 16, height: 16, borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>}
          </div>
          <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
            <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{t}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 1, lineHeight: 1.35 }}>{sub}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
