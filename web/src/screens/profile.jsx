// Profile (You): stats, settings and data.

import React from 'react';
import { fmt12 } from '../core/dates.js';
import { plural, timeParts } from '../core/format.js';
import { Lib, useLib } from '../core/library.js';
import { Platform, TODAY } from '../core/platform.js';
import { READER_TYPES, notifyOf } from '../core/settings.js';
import { lifetimeStats } from '../core/stats.js';
import { AboutSheet, AccountSheet, ExportSheet, ImportSheet, UpdateSheet, YearGoalSheet } from './profile-sheets.jsx';
import { Avatar, H1, SCREEN_PAD } from '../ui/layout.jsx';
import { VolapaceLogo } from '../ui/logo.jsx';
import { BottomSheet, SheetHeader } from '../ui/sheets.jsx';
import { Button, Icon, SectionHead, Segmented, Toggle } from '../ui/theme.jsx';

const sinceLabel = (s) => { if (!s) return ''; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const d = new Date(s + 'T00:00:00'); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); } return s; };

export function YouScreen({ theme, setTheme, openModal, closeModal, account, setAccount, ctx = {}, update, go }) {
  const themes = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'contrast']];
  const editAccount = () => openModal(<AccountSheet close={closeModal} account={account} onSave={setAccount} />);
  const name = (account.name || '').trim();
  const lib = useLib();
  const life = lifetimeStats(ctx);
  const tp = timeParts(life.secs);
  const stats = [[life.booksAll, 'Books finished', 'bookCheck'], [life.streak, 'Day streak', 'flame'], [tp.n, tp.unit === 'reading' ? 'Time reading' : `Total ${tp.unit}`, 'clock']];
  const n = notifyOf(ctx);
  const [folder, setFolder] = React.useState(() => Platform.folderInfo());
  React.useEffect(() => Platform.onResume(() => setFolder(Platform.folderInfo())), []);
  const [rescanned, setRescanned] = React.useState(false);
  const changePhoto = () => openModal(<PhotoSheet close={closeModal} account={account} setAccount={setAccount} />);
  const reminderSub = n.on ? `Daily at ${fmt12(n.time)}${n.rescue ? ` · rescue ${fmt12(n.rescueTime)}` : ''}` : 'Off';
  const iconBtn = (icon, label, onClick) => <button onClick={onClick} aria-label={label} title={label} style={{ width: 38, height: 38, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}><Icon name={icon} size={18} /></button>;
  return (
    <div style={SCREEN_PAD}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 16 }}>
        <h1 style={H1}>Profile</h1>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
        <div style={{ position: 'relative' }}>
          <Avatar account={account} size={64} onClick={changePhoto} />
          <span style={{ position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', border: '2px solid var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}><Icon name="camera" size={12} /></span>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, color: name ? 'var(--ink)' : 'var(--ink-3)', letterSpacing: -0.3 }}>{name || 'Your name'}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 2 }}>{[(typeof READER_TYPES !== 'undefined' && (READER_TYPES.find(t => t.k === account.readerType) || {}).label) || '', account.since ? `Reading since ${sinceLabel(account.since)}` : 'Stored only on this phone'].filter(Boolean).join(' · ')}</div>
        </div>
        <button onClick={() => editAccount()} style={{ height: 34, padding: '0 14px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 13, cursor: 'pointer' }}>Edit</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
        {/* compact: the icon sits on the number's line, in ink like the rest of the page */}
        {stats.map(([v, l, ic]) => (
          <div key={l} style={{ minWidth: 0, padding: '10px 10px 11px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--line)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, color: 'var(--ink)', letterSpacing: -0.5, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
              <Icon name={ic} size={16} style={{ color: 'var(--ink-3)', flexShrink: 0 }} />{v}
            </div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>
          </div>
        ))}
      </div>

      <SectionHead title="Appearance" />
      <Segmented value={theme} onChange={setTheme} style={{ marginBottom: 20 }} options={themes.map(([k, label, icon]) => [k, label, icon])} />

      <SectionHead title="Preferences" />
      <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: '1px solid var(--line)' }}>
          <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="refresh" size={18} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>Smart catch-up</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{ctx.autoCatchUp ? 'Spreads missed pages over the next days' : 'Asks before spreading missed pages'}</div>
          </div>
          <Toggle on={!!ctx.autoCatchUp} onChange={v => update({ autoCatchUp: v })} label="Smart catch-up" />
        </div>
        <PrefRow icon="bell" title="Reminders & rest days" sub={reminderSub} onClick={() => go('reminders')} />
        <PrefRow icon="target" title="Yearly goal" sub={`${plural(life.goal, 'book')} in ${TODAY.getFullYear()}`} onClick={() => openModal(<YearGoalSheet close={closeModal} value={life.goal} done={life.books} onSave={v => update({ yearGoal: v })} />)} />
        <PrefRow icon="upload" title="Export data" sub="Save your reading history as a file" onClick={() => openModal(<ExportSheet close={closeModal} ctx={ctx} account={account} />)} />
        <PrefRow icon="download" title="Import data" sub="From a Volapace CSV or JSON export" onClick={() => openModal(<ImportSheet close={closeModal} ctx={ctx} update={update} account={account} setAccount={setAccount} />)} last />
      </div>

      <SectionHead title="Storage" />
      <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', overflow: 'hidden', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: folder.canShare ? '1px solid var(--line)' : 'none' }}>
          <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 4 }}><Icon name="library" size={18} /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>Books folder</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rescanned ? `Checked · ${lib.length} book${lib.length === 1 ? '' : 's'}` : folder.shared ? 'Volapace (main storage)' : folder.path}</div>
          </div>
          {iconBtn('refresh', 'Look for new PDFs', () => { Platform.rescan(); Lib.sync(); setRescanned(true); setTimeout(() => setRescanned(false), 2200); })}
          {iconBtn('arrowRight', 'Open folder', () => Platform.openFolder())}
        </div>
        {folder.canShare && <PrefRow icon="pages" title="Use a Volapace folder" sub="Keep books in main storage, easy to find over USB" onClick={() => Platform.requestFolderAccess()} last />}
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', margin: '0 4px 20px', lineHeight: 1.45 }}>
        Everything stays on this phone. Volapace has no account and no sync.
      </div>

      <SectionHead title="About" />
      <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', overflow: 'hidden' }}>
        <PrefRow icon="info" title="About Volapace" sub={`Version ${Platform.appVersion()} · how it works`} onClick={() => openModal(<AboutSheet close={closeModal} />)} />
        <PrefRow icon="refresh" title="Check for updates" sub={`You have version ${Platform.appVersion()}`} onClick={() => openModal(<UpdateSheet close={closeModal} />)} last />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 20 }}>
        <VolapaceLogo size={20} /><span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)' }}>Volapace {Platform.appVersion()}</span>
      </div>
    </div>
  );
}

function PhotoSheet({ close, account, setAccount }) {
  const pick = async () => { const p = await Platform.pickImage(); if (p) setAccount({ ...account, photo: p }); close(); };
  return (
    <BottomSheet>
      <SheetHeader icon="camera" title="Profile photo" sub="Shown on Today and in your profile" />
      <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 20px' }}><Avatar account={account} size={96} /></div>
      <div style={{ display: 'flex', gap: 10 }}>
        {account.photo && <Button variant="soft" style={{ flex: 1 }} onClick={() => { const a = { ...account }; delete a.photo; setAccount(a); close(); }}>Remove</Button>}
        <Button icon="camera" style={{ flex: 2 }} onClick={pick}>{account.photo ? 'Choose another' : 'Choose a photo'}</Button>
      </div>
    </BottomSheet>
  );
}

function PrefRow({ icon, title, sub, onClick, last }) {
  return (
    <button onClick={onClick} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', background: 'none', border: 'none', borderBottom: last ? 'none' : '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--fill)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={18} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>{title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>
      </div>
      <Icon name="chevronRight" size={18} style={{ color: 'var(--ink-3)' }} />
    </button>
  );
}
