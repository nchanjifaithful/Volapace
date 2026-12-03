// The streak screen: share your streak as a card.

import React from 'react';
import { plural } from '../core/format.js';
import { Platform, blobToB64 } from '../core/platform.js';
import { lifetimeStats } from '../core/stats.js';
import { CARD_THEMES, StreakCardView, cardBlob, drawStreakCard } from './streak-card.jsx';
import { BackBtn, Button, Icon, ProgressBar } from '../ui/theme.jsx';

// ── Streak screen ──
export function StreakScreen({ ctx, update, onBack, account }) {
  // the preview fills the width (inside the page edges), kept short enough for the rest of the screen
  const rootRef = React.useRef(null);
  const [vp, setVp] = React.useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  React.useLayoutEffect(() => {
    const on = () => { const el = rootRef.current; setVp({ w: el ? el.clientWidth : window.innerWidth, h: el ? el.clientHeight : window.innerHeight }); };
    on(); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on);
  }, []);
  const scale = Math.max(0.8, Math.min((Math.min(vp.w, 520) - 40) / 320, (vp.h - 450) / 400));
  const [theme, setTheme] = React.useState(ctx.cardTheme || 'red');
  const [busy, setBusy] = React.useState('');
  const [note, setNote] = React.useState('');
  const s = lifetimeStats(ctx);
  const pick = (k) => { setTheme(k); update && update({ cardTheme: k }); };
  const flash = (m) => { setNote(m); setTimeout(() => setNote(''), 2200); };

  const save = async () => {
    setBusy('save');
    try {
      const blob = await cardBlob(await drawStreakCard(ctx, theme, account));
      const ok = await Platform.saveFile(`volapace-streak-${s.streak}.png`, 'image/png', await blobToB64(blob));
      if (ok) flash('Image saved');
    } catch (e) { flash('Couldn’t create the image'); }
    setBusy('');
  };
  const share = async () => {
    setBusy('share');
    try {
      const blob = await cardBlob(await drawStreakCard(ctx, theme, account));
      await Platform.shareFile(`volapace-streak-${s.streak}.png`, 'image/png', await blobToB64(blob), `${s.streak}-day reading streak on Volapace`);
    } catch (e) { flash('Couldn’t create the image'); }
    setBusy('');
  };

  return (
    <div ref={rootRef} style={{ minHeight: '100%', padding: 'calc(var(--sat) + 8px) 20px calc(var(--sab) + 20px)', boxSizing: 'border-box', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}><BackBtn onClick={onBack} /></div>
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--sage)' }}><Icon name="flame" size={15} />{plural(s.streak, 'day')} and counting</div>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 28, lineHeight: 1.1, letterSpacing: -0.6, color: 'var(--ink)', margin: '4px 0 0' }}>Share your streak</h1>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', marginTop: 4 }}>Pick a color, then save the card or send it.</div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <div key={theme} style={{ width: 320 * scale, height: 400 * scale, animation: 'pop .3s cubic-bezier(.2,1.1,.4,1)', borderRadius: 22 * scale }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}><StreakCardView ctx={ctx} theme={theme} account={account} /></div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginBottom: 20 }}>
        {Object.entries(CARD_THEMES).map(([k, t]) => (<div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <button key={k} onClick={() => pick(k)} title={t.label} style={{ width: 34, height: 34, borderRadius: 999, cursor: 'pointer', background: t.bg, border: '1px solid var(--line)', boxShadow: theme === k ? '0 0 0 2px var(--cream), 0 0 0 4px var(--ink)' : 'none', transition: 'box-shadow .15s' }} aria-pressed={theme === k} />
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, fontWeight: theme === k ? 600 : 500, color: theme === k ? 'var(--ink)' : 'var(--ink-3)' }}>{t.label}</span>
        </div>))}
      </div>


      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div style={{ padding: '12px 14px 14px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--line)' }}>
          <div style={{ width: 30, height: 30, borderRadius: 999, background: 'var(--amber-soft)', color: 'var(--amber)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}><Icon name="star" size={16} /></div>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 22, color: 'var(--ink)', letterSpacing: -0.5, lineHeight: 1.1 }}>{plural(s.longest, 'day')}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3 }}>Longest streak</div>
        </div>
        <div style={{ padding: '12px 14px 14px', borderRadius: 16, background: s.streak >= s.longest ? 'var(--sage-soft)' : 'var(--surface)', border: s.streak >= s.longest ? '1px solid var(--sage-ring)' : '1px solid var(--line)' }}>
          <div style={{ width: 30, height: 30, borderRadius: 999, background: s.streak >= s.longest ? 'var(--sage)' : 'var(--sage-soft)', color: s.streak >= s.longest ? '#fff' : 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}><Icon name="flame" size={16} /></div>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 22, color: 'var(--ink)', letterSpacing: -0.5, lineHeight: 1.1 }}>{s.streak >= s.longest ? 'Record' : `${plural(s.longest - s.streak, 'day')} to go`}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3 }}>{s.streak >= s.longest ? 'You\u2019re at your best' : 'To beat your record'}</div>
          {s.streak < s.longest && <div style={{ marginTop: 10 }}><ProgressBar value={s.streak / Math.max(1, s.longest) * 100} height={4} /></div>}
        </div>
      </div>

      </div>

      {/* actions within thumb reach */}
      <div style={{ display: 'flex', gap: 10, marginTop: 'auto', paddingTop: 12 }}>
        <Button variant="soft" icon="upload" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={save} disabled={!!busy}>{busy === 'save' ? 'Saving\u2026' : 'Save image'}</Button>
        <Button icon="share" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={share} disabled={!!busy}>{busy === 'share' ? 'Preparing\u2026' : 'Share'}</Button>
      </div>

      {note && <div style={{ position: 'absolute', left: '50%', bottom: 'calc(var(--sab) + 84px)', transform: 'translateX(-50%)', padding: '10px 16px', borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', fontFamily: 'var(--font-ui)', fontSize: 13.5, fontWeight: 500, whiteSpace: 'nowrap', animation: 'fadeUp .25s' }}>{note}</div>}
    </div>
  );
}
