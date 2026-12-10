// The streak screen: share your streak as a card.

import React from 'react';
import { plural } from '../core/format.js';
import { Platform, blobToB64 } from '../core/platform.js';
import { lifetimeStats } from '../core/stats.js';
import { SAVERS_MAX, SAVER_EVERY, saversOf, streakShare } from '../core/streak.js';
import { shortDate } from '../core/dates.js';
import { CARD_THEMES, StreakCardView, cardBlob, drawStreakCard } from './streak-card.jsx';
import { ScreenTop } from '../ui/layout.jsx';
import { Button, Icon, ProgressBar, SP } from '../ui/theme.jsx';

// ── Streak screen ──
export function StreakScreen({ ctx, update, onBack, account }) {
  // the preview fills the width between the page edges, so it lines up with everything below it
  const rootRef = React.useRef(null);
  const [vw, setVw] = React.useState(() => window.innerWidth);
  React.useLayoutEffect(() => {
    const on = () => setVw(rootRef.current ? rootRef.current.clientWidth : window.innerWidth);
    on(); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on);
  }, []);
  const scale = (Math.min(vw, 520) - 2 * SP.edge) / 320;
  const [theme, setTheme] = React.useState(ctx.cardTheme || 'red');
  const [busy, setBusy] = React.useState('');
  const [note, setNote] = React.useState('');
  const s = lifetimeStats(ctx);
  // only the streak running now can be shared, or the one that just ended (dated its last day)
  const sh = streakShare(ctx) || { n: 0, end: new Date(), live: true };
  const savers = saversOf(ctx);
  const pick = (k) => { setTheme(k); update && update({ cardTheme: k }); };
  const flash = (m) => { setNote(m); setTimeout(() => setNote(''), 2200); };

  const save = async () => {
    setBusy('save');
    try {
      const blob = await cardBlob(await drawStreakCard(ctx, theme, account));
      const ok = await Platform.saveFile(`volapace-streak-${sh.n}.png`, 'image/png', await blobToB64(blob));
      if (ok) flash('Image saved');
    } catch (e) { flash('Couldn’t create the image'); }
    setBusy('');
  };
  const share = async () => {
    setBusy('share');
    try {
      const blob = await cardBlob(await drawStreakCard(ctx, theme, account));
      await Platform.shareFile(`volapace-streak-${sh.n}.png`, 'image/png', await blobToB64(blob), sh.live ? `${sh.n}-day reading streak on Volapace` : `${sh.n}-day reading streak on Volapace, ${shortDate(sh.end)}`);
    } catch (e) { flash('Couldn’t create the image'); }
    setBusy('');
  };

  return (
    <div ref={rootRef} style={{ minHeight: '100%', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 20px)', boxSizing: 'border-box', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <ScreenTop back={onBack} step={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: sh.live ? 'var(--sage)' : 'var(--ink-2)' }}><Icon name="flame" size={15} />{sh.live ? `${plural(sh.n, 'day')} and counting` : `Ended ${shortDate(sh.end)}`}</span>}
        title={sh.live ? 'Share your streak' : `Your ${sh.n}-day streak`} sub={sh.live ? 'Pick a color, then save the card or send it.' : 'It ended, but you can still share it, dated its last day. Read today to start a new one.'} />

      <div key={theme} style={{ width: 320 * scale, height: 400 * scale, marginBottom: SP.card, animation: 'pop .3s cubic-bezier(.2,1.1,.4,1)', borderRadius: 22 * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}><StreakCardView ctx={ctx} theme={theme} account={account} /></div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginBottom: SP.card }}>
        {Object.entries(CARD_THEMES).map(([k, t]) => (<div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <button key={k} onClick={() => pick(k)} title={t.label} aria-label={t.label} style={{ width: 34, height: 34, borderRadius: 999, cursor: 'pointer', background: t.bg, border: '1px solid var(--line)', boxShadow: theme === k ? '0 0 0 2px var(--cream), 0 0 0 4px var(--ink)' : 'none', transition: 'box-shadow .15s' }} aria-pressed={theme === k} />
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, fontWeight: theme === k ? 600 : 500, color: theme === k ? 'var(--ink)' : 'var(--ink-3)' }}>{t.label}</span>
        </div>))}
      </div>


      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: SP.tile }}>
        <div style={{ padding: '10px 12px 11px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, color: 'var(--ink)', letterSpacing: -0.5, lineHeight: 1.1 }}><Icon name="star" size={16} style={{ color: 'var(--ink-3)', flexShrink: 0 }} />{plural(s.longest, 'day')}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 3 }}>Longest streak</div>
        </div>
        <div style={{ padding: '10px 12px 11px', borderRadius: 16, background: s.streak >= s.longest ? 'var(--sage-soft)' : 'var(--surface)', border: s.streak >= s.longest ? '1px solid var(--sage-ring)' : '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, color: 'var(--ink)', letterSpacing: -0.5, lineHeight: 1.1 }}><Icon name="flame" size={16} style={{ color: s.streak >= s.longest ? 'var(--sage)' : 'var(--ink-3)', flexShrink: 0 }} />{s.streak >= s.longest ? 'Record' : `${plural(s.longest - s.streak, 'day')} to go`}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 3 }}>{s.streak >= s.longest ? 'You\u2019re at your best' : 'To beat your record'}</div>
          {s.streak < s.longest && <div style={{ marginTop: 10 }}><ProgressBar value={s.streak / Math.max(1, s.longest) * 100} height={4} /></div>}
        </div>
      </div>

      {/* streak savers: what keeps a missed day from ending the streak */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: SP.tile, padding: '10px 12px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
          {Array.from({ length: SAVERS_MAX }, (_, i) => <Icon key={i} name="shield" size={18} style={{ color: i < savers ? 'var(--sage)' : 'var(--ink-3)', opacity: i < savers ? 1 : 0.5 }} />)}
        </div>
        <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{savers === 1 ? '1 streak saver' : `${savers} streak savers`}</div>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 1, lineHeight: 1.35 }}>Each one covers a missed day. Earn one every {SAVER_EVERY} days in a row, up to {SAVERS_MAX}.</div>
        </div>
      </div>

      {/* actions within thumb reach: at the bottom, at least a card gap below the stats */}
      <div style={{ display: 'flex', gap: SP.tile, marginTop: 'auto', paddingTop: SP.card }}>
        <Button variant="soft" icon="upload" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={save} disabled={!!busy}>{busy === 'save' ? 'Saving\u2026' : 'Save image'}</Button>
        <Button icon="share" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={share} disabled={!!busy}>{busy === 'share' ? 'Preparing\u2026' : 'Share'}</Button>
      </div>

      {note && <div style={{ position: 'absolute', left: '50%', bottom: 'calc(var(--sab) + 84px)', transform: 'translateX(-50%)', padding: '10px 16px', borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', fontFamily: 'var(--font-ui)', fontSize: 13.5, fontWeight: 500, whiteSpace: 'nowrap', animation: 'fadeUp .25s' }}>{note}</div>}
    </div>
  );
}
