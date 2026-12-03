// First run: splash (matches the Android launch screen) and the intro pages.

import React from 'react';
import { Brand, VolapaceLogo } from '../../ui/logo.jsx';
import { Button, Eyebrow, Icon, TextBtn } from '../../ui/theme.jsx';

const RED = '#D90429';

// ── Splash: matches the Android launch screen (red, white mark), then fades into the app ──
export function AppSplash({ onDone }) {
  const [out, setOut] = React.useState(false);
  React.useEffect(() => {
    const a = setTimeout(() => setOut(true), 900), b = setTimeout(onDone, 1250);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: RED, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12,
      opacity: out ? 0 : 1, transition: 'opacity .35s ease' }}>
      <div style={{ animation: 'splashIn .6s cubic-bezier(.2,.9,.25,1.15) both' }}><VolapaceLogo size={112} variant="white" bookmark={RED} /></div>
      <div style={{ fontFamily: 'var(--font-brand)', fontWeight: 800, fontSize: 34, color: '#fff', letterSpacing: -1.3, animation: 'fadeUpIn .5s .2s cubic-bezier(.2,.8,.2,1) both' }}>Volapace</div>
    </div>
  );
}

// ── Intro: what Volapace is, before "What are you reading next?" ──
// Same visual language as the rest of the app: white page, ink type, bordered cards, red as the accent.
const INTRO = [
  { k: 'plan', eyebrow: 'Welcome to Volapace', title: 'Read a little, every day', body: 'Books change lives, one page at a time. Volapace helps you keep reading, day after day.' },
  { k: 'pace', eyebrow: 'Your plan', title: 'Know what to read today', body: 'Add a book and pick a pace. Each day you get a short read you can finish.' },
  { k: 'streak', eyebrow: 'Your growth', title: 'Watch the habit grow', body: 'Every day you read adds to your streak. Every book you finish moves you forward.' },
];

function IntroArt({ k }) {
  const card = { background: 'var(--surface)', borderRadius: 'var(--card-radius)', border: '1px solid var(--line)' };
  if (k === 'plan') return <div style={{ animation: 'floaty 4s ease-in-out infinite' }}><VolapaceLogo size={150} /></div>;
  if (k === 'pace') return (
    <div style={{ width: 260, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {[['Today', '1–15', true], ['Tomorrow', '16–30', false], ['Monday', '31–45', false]].map(([d, p, on], i) => (
        <div key={i} style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, animation: `fadeUpIn .5s ${0.1 + i * 0.12}s both`, border: on ? '1.5px solid var(--ink)' : card.border }}>
          <div style={{ width: 30, height: 30, borderRadius: 999, background: on ? 'var(--sage)' : 'var(--fill)', color: on ? '#fff' : 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13 }}>{on ? <Icon name="check" size={16} weight="bold" /> : i + 1}</div>
          <div style={{ flex: 1, fontFamily: 'var(--font-ui)' }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{d}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>Pages {p}</div>
          </div>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 12.5, color: on ? 'var(--sage)' : 'var(--ink-3)' }}>15 pages</span>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ ...card, width: 260, padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--sage)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="flame" size={20} /></div>
        <div style={{ fontFamily: 'var(--font-ui)' }}><div style={{ fontWeight: 600, fontSize: 17, color: 'var(--ink)' }}>12-day streak</div><div style={{ fontSize: 12, color: 'var(--ink-2)' }}>Your longest yet</div></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {'MTWTFSS'.split('').map((d, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, animation: `fadeUpIn .4s ${0.1 + i * 0.07}s both` }}>
            <div style={{ width: 26, height: 26, borderRadius: 999, background: i < 6 ? 'var(--sage)' : 'var(--fill)', border: i === 6 ? '1.5px dashed var(--ink-3)' : 'none', boxSizing: 'border-box', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i < 6 && <Icon name="check" size={13} weight="bold" />}</div>
            <span style={{ fontFamily: 'var(--font-ui)', fontSize: 10.5, color: 'var(--ink-3)' }}>{d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function IntroScreen({ onDone }) {
  const [i, setI] = React.useState(0);
  const sx = React.useRef(null);
  const last = i === INTRO.length - 1;
  const next = () => (last ? onDone() : setI(i + 1));
  const s = INTRO[i];
  return (
    <div onPointerDown={e => { sx.current = e.clientX; }} onPointerUp={e => { if (sx.current == null) return; const d = e.clientX - sx.current; sx.current = null; if (d < -50 && !last) setI(i + 1); if (d > 50 && i > 0) setI(i - 1); }}
      style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: 'calc(var(--sat) + 12px) 20px calc(var(--sab) + 28px)', boxSizing: 'border-box', touchAction: 'pan-y', background: 'var(--cream)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}>
        <Brand logo={30} size={26} />
        {!last && <TextBtn onClick={onDone}>Skip</TextBtn>}
      </div>
      <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', animation: 'introIn .4s cubic-bezier(.2,.8,.2,1) both' }}>
        <div style={{ display: 'flex', justifyContent: 'center', minHeight: 230, alignItems: 'center', marginBottom: 32 }}><IntroArt k={s.k} /></div>
        <Eyebrow style={{ marginBottom: 6 }}>{s.eyebrow}</Eyebrow>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 34, lineHeight: 1.08, color: 'var(--ink)', margin: '0 0 10px', letterSpacing: -0.8 }}>{s.title}</h1>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 15, lineHeight: 1.4, margin: 0, color: 'var(--ink-2)' }}>{s.body}</p>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, margin: '24px 0 16px' }}>{INTRO.map((_, k) => <button key={k} onClick={() => setI(k)} aria-label={`Slide ${k + 1}`} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 999, border: 'none', padding: 0, background: k === i ? 'var(--ink)' : 'var(--fill-2)', transition: 'all .25s', cursor: 'pointer' }} />)}</div>
      <Button full icon={last ? 'arrowRight' : null} onClick={next}>{last ? 'Get started' : 'Next'}</Button>
    </div>
  );
}
