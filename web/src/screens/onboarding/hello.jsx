// First run: the reader's name, then the kind of reader they are.

import React from 'react';
import { READER_TYPES } from '../../core/settings.js';
import { ScreenTop } from '../../ui/layout.jsx';
import { Button, Icon, SP, TextBtn } from '../../ui/theme.jsx';

export function HelloScreen({ account = {}, onDone, onBack }) {
  const [name, setName] = React.useState(account.name || '');
  const [type, setType] = React.useState(account.readerType || '');
  const [step, setStep] = React.useState(0); // 0: your name, 1: what kind of reader
  const first = name.trim().split(/\s+/)[0];
  const done = (t = type) => onDone({ name: name.trim(), ...(t ? { readerType: t } : {}) });
  const pick = (k) => { setType(k); setTimeout(() => done(k), 260); };
  return (
    <div style={{ minHeight: '100%', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 28px)', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      {step === 0 ? <>
        <ScreenTop back={onBack} step="Step 1 of 2" title="Nice to meet you" sub="What should we call you?" right={<TextBtn onClick={() => onDone({})}>Skip</TextBtn>} />
        <div style={{ animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }}>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" autoComplete="given-name" autoCapitalize="words" onKeyDown={e => { if (e.key === 'Enter' && name.trim()) setStep(1); }}
            style={{ width: '100%', boxSizing: 'border-box', height: 56, padding: '0 16px', borderRadius: 16, border: '1.5px solid var(--ink)', outline: 'none', background: 'var(--surface)', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 18, color: 'var(--ink)' }} />
        </div>
        <div style={{ flex: 1, minHeight: SP.section }} />
        <Button full icon="arrowRight" disabled={!name.trim()} onClick={() => setStep(1)}>Continue</Button>
      </> : <>
      <ScreenTop back={() => setStep(0)} step="Step 2 of 2" title={`Hi, ${first}`} sub="What kind of reader are you?" right={<TextBtn onClick={() => done('')}>Skip</TextBtn>} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: SP.tile, marginBottom: 20, animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }}>
        {READER_TYPES.map(t => {
          const on = type === t.k;
          return (
            <button key={t.k} onClick={() => pick(t.k)} aria-pressed={on} style={{ padding: '14px 12px', borderRadius: 16, cursor: 'pointer', textAlign: 'left',
              background: on ? 'var(--ink)' : 'var(--fill)', color: on ? 'var(--cream)' : 'var(--ink)', border: on ? '1px solid var(--ink)' : '1px solid var(--line)', transition: 'all .15s' }}>
              <Icon name={t.icon} size={20} />
              <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 14.5, marginTop: 10 }}>{t.label}</div>
              <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, opacity: 0.7, marginTop: 2, lineHeight: 1.3 }}>{t.sub}</div>
            </button>
          );
        })}
      </div>
      <div style={{ flex: 1, minHeight: SP.section }} />
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', textAlign: 'center' }}>Your answer sets the pace of your first plan. It never leaves your phone.</div>
      </>}
    </div>
  );
}
