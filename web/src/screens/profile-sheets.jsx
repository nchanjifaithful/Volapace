// Profile sheets: account, reminders time, yearly goal, export / import, bookmarks, updates, about.

import React from 'react';
import { buildExport, importData, parseCSV, toCSV } from '../core/data-io.js';
import { dayISO } from '../core/dates.js';
import { Lib, PdfStore } from '../core/library.js';
import { Platform, TODAY, textToB64 } from '../core/platform.js';
import { READER_TYPES } from '../core/settings.js';
import { BookmarkList } from '../ui/bookmarks.jsx';
import { NumField } from '../ui/fields.jsx';
import { Avatar } from '../ui/layout.jsx';
import { VolapaceLogo } from '../ui/logo.jsx';
import { BottomSheet, Popup, SheetHeader } from '../ui/sheets.jsx';
import { Button, Chip, Icon, Segmented, Toggle } from '../ui/theme.jsx';

// Check for updates: a progress bar while it asks for the latest release, then the outcome.
export function UpdateSheet({ close }) {
  const [r, setR] = React.useState(null); // null while checking
  const [prog, setProg] = React.useState(0);
  const run = () => {
    setR(null); setProg(0);
    const t0 = Date.now();
    Platform.checkUpdate().then(x => {
      const wait = Math.max(0, 700 - (Date.now() - t0)); // let the bar be seen
      setTimeout(() => { setProg(100); setTimeout(() => setR(x || { error: 'Couldn’t check right now.' }), 350); }, wait);
    });
  };
  React.useEffect(run, []);
  React.useEffect(() => { // the bar creeps toward 90% until the answer comes
    if (r || prog >= 100) return;
    const id = setTimeout(() => setProg(p => Math.min(90, p + (90 - p) * 0.25 + 2)), 120);
    return () => clearTimeout(id);
  }, [prog, r]);
  const cur = Platform.appVersion();
  const notes = r && r.newer && r.notes ? r.notes.split('\n').map(l => l.replace(/^#+\s*|\*\*|`/g, '').replace(/^[-*]\s*/, '').trim()).filter(l => l && !/^volapace\s/i.test(l) && !/^v?\d+(\.\d+)+$/.test(l)).slice(0, 5) : [];
  const state = !r ? 'checking' : r.error ? 'error' : r.newer ? 'new' : 'ok';
  const title = { checking: 'Checking for updates…', ok: 'You’re up to date', new: `Version ${r && r.latest} is available`, error: 'Couldn’t check for updates' }[state];
  const sub = { checking: `Version ${cur} on this phone`, ok: `Version ${(r && r.current) || cur} is the latest.`, new: `You have version ${(r && r.current) || cur}.`, error: r && r.error }[state];
  const bar = state === 'checking' ? 'var(--ink)' : state === 'error' ? 'var(--ink-3)' : state === 'ok' ? 'var(--ok)' : 'var(--sage)';
  return (
    <Popup>
      {/* the app, centred */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <VolapaceLogo size={52} />
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 22, color: 'var(--ink)', letterSpacing: -0.6, marginTop: 10 }}>Volapace</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>Version {(r && r.current) || cur} on this phone</div>
      </div>
      {/* progress, then the outcome */}
      <div style={{ height: 6, borderRadius: 999, background: 'var(--track-off)', overflow: 'hidden', margin: '20px 0 16px' }}>
        <div style={{ height: '100%', width: `${state === 'checking' ? prog : 100}%`, borderRadius: 999, background: bar, transition: 'width .3s ease, background .3s' }} />
      </div>
      <div key={state} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, animation: state === 'checking' ? 'none' : 'fadeUp .25s' }}>
        {state !== 'checking' && (
          <span style={{ width: 22, height: 22, borderRadius: 999, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: state === 'ok' ? 'var(--ok)' : state === 'new' ? 'var(--sage)' : 'var(--fill)', color: state === 'error' ? 'var(--ink-2)' : '#fff' }}>
            <Icon name={state === 'ok' ? 'check' : state === 'new' ? 'download' : 'close'} size={12} weight="bold" />
          </span>
        )}
        <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 16, color: 'var(--ink)', letterSpacing: -0.2 }}>{title}</span>
      </div>
      {state !== 'checking' && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', textAlign: 'center', marginTop: 4, lineHeight: 1.4 }}>{state === 'new' ? 'A newer version is ready to download.' : sub}</div>}
      {notes.length > 0 && (
        <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 14, background: 'var(--fill)', animation: 'fadeUp .3s' }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink)', marginBottom: 4 }}>What&rsquo;s new</div>
          {notes.map((l, i) => <div key={i} style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.45, marginTop: 4 }}><span style={{ color: 'var(--sage)' }}>&bull;</span><span>{l}</span></div>)}
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        {state === 'new' ? <>
          <Button variant="soft" style={{ flex: 1 }} onClick={close}>Not now</Button>
          <Button style={{ flex: 1.4 }} icon="download" onClick={() => { Platform.openUrl(r.apk || r.url); close(); }}>Download</Button>
        </> : state === 'error' ? <>
          <Button variant="soft" style={{ flex: 1 }} onClick={close}>Close</Button>
          <Button style={{ flex: 1 }} onClick={run}>Try again</Button>
        </> : <Button full variant={state === 'ok' ? 'primary' : 'soft'} onClick={close}>{state === 'ok' ? 'Done' : 'Cancel'}</Button>}
      </div>
      {state === 'new' && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-3)', textAlign: 'center', marginTop: 10 }}>Installs over this version. Your books and progress stay.</div>}
    </Popup>
  );
}

// About: what Volapace is for, in two short paragraphs, then its key features
export function AboutSheet({ close }) {
  const feats = ['Reading plans by pages, time or chapters', 'One shared streak across all your books', 'Highlights, notes and bookmarks', 'Progress stats and a yearly goal', 'Works fully offline, nothing leaves your phone'];
  const para = { fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5, margin: '0 0 10px' };
  return (
    <Popup>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <VolapaceLogo size={44} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.5 }}>Volapace</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>Version {Platform.appVersion()}</div>
        </div>
      </div>
      <p style={para}>Volapace helps you read more, and more steadily. Add a book, choose a pace, and it turns the book into a few pages a day.</p>
      <p style={{ ...para, marginBottom: 16 }}>As you read, it tracks your pages, time and streak, so you can see your progress and adjust your plan to fit your life.</p>
      <div style={{ paddingTop: 14, borderTop: '1px solid var(--line)' }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5, color: 'var(--ink)', marginBottom: 6 }}>Key features</div>
        {feats.map(f => (
          <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 0', fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink)' }}>
            <span style={{ width: 18, height: 18, borderRadius: 999, background: 'var(--sage-soft)', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="check" size={12} weight="bold" /></span>{f}
          </div>
        ))}
      </div>
      <Button full onClick={close} style={{ marginTop: 16 }}>Close</Button>
    </Popup>
  );
}

export function AccountSheet({ close, account, onSave }) {
  const [name, setName] = React.useState(account.name || '');
  const [since, setSince] = React.useState(/^\d{4}-\d{2}-\d{2}$/.test(account.since || '') ? account.since : '');
  const [type, setType] = React.useState(account.readerType || ''); // same choice as on first run; it sets the pace new plans start with
  const [photo, setPhoto] = React.useState(account.photo || ''); // applied with Save, like the other fields
  const pickPhoto = async () => { const p = await Platform.pickImage(); if (p) setPhoto(p); };
  const field = (label, value, set, props = {}) => (
    <label style={{ display: 'block', padding: '10px 14px', borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)' }}>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)' }}>{label}</div>
      <input value={value} onChange={e => set(e.target.value)} {...props}
        style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', colorScheme: 'light dark', minHeight: 24, padding: '4px 0 0', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 16, color: 'var(--ink)' }} />
    </label>
  );
  return (
    <BottomSheet>
      <SheetHeader icon="user" title="Profile details" sub="Kept on this phone only" />
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
        <div style={{ position: 'relative' }}>
          <Avatar account={{ name, photo }} size={64} onClick={pickPhoto} />
          <span style={{ position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 999, background: 'var(--ink)', color: 'var(--cream)', border: '2px solid var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}><Icon name="camera" size={12} /></span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="soft" icon="camera" style={{ height: 38, padding: "0 14px", fontSize: 14 }} onClick={pickPhoto}>{photo ? 'Change photo' : 'Add photo'}</Button>
          {photo && <Button variant="soft" style={{ height: 38, padding: "0 14px", fontSize: 14 }} onClick={() => setPhoto('')}>Remove</Button>}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {field('Display name', name, setName, { autoComplete: 'name', placeholder: 'Your name' })}
        {field('Reading since', since, setSince, { type: 'date', max: dayISO(TODAY) })}
      </div>
      {/* reader type: a dropdown, same choices as on first run; it sets the pace new plans start with */}
      <label style={{ position: 'relative', display: 'block', marginTop: 10, padding: '10px 14px', borderRadius: 14, background: 'var(--fill)', border: '1px solid var(--line)' }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)' }}>What kind of reader are you?</div>
        <select value={type} onChange={e => setType(e.target.value)}
          style={{ width: '100%', appearance: 'none', WebkitAppearance: 'none', border: 'none', outline: 'none', background: 'transparent', colorScheme: 'light dark', minHeight: 24, padding: '4px 28px 0 0', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 16, color: type ? 'var(--ink)' : 'var(--ink-3)', cursor: 'pointer' }}>
          <option value="">Not set</option>
          {READER_TYPES.map(t => <option key={t.k} value={t.k}>{t.label}</option>)}
        </select>
        <Icon name="chevronDown" size={18} style={{ position: 'absolute', right: 14, bottom: 12, color: 'var(--ink-3)', pointerEvents: 'none' }} />
      </label>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', margin: '6px 4px 0' }}>New plans start at a pace that suits it.</div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
        <Button style={{ flex: 2 }} onClick={() => { const a = { ...account, name: name.trim(), since: since || '' }; delete a.email; if (type) a.readerType = type; else delete a.readerType; if (photo) a.photo = photo; else delete a.photo; onSave(a); close(); }}>Save changes</Button>
      </div>
    </BottomSheet>
  );
}

export function ExportSheet({ close, ctx, account }) {
  const [fmt, setFmt] = React.useState('csv');
  const [inc, setInc] = React.useState({ books: true, streak: true, bookmarks: true, highlights: true, account: false });
  const [done, setDone] = React.useState(false);
  const opts = [['books', 'Books & progress', 'Titles, pages, daily reading'], ['streak', 'Streak history', 'Every day you met your goal'], ['bookmarks', 'Bookmarks', 'Saved pages'], ['highlights', 'Highlights & notes', 'Passages and your thoughts'], ['account', 'Profile', 'Your name and reader type']];
  const any = Object.values(inc).some(Boolean);
  const run = async () => {
    const data = buildExport(ctx, account, inc);
    const body = fmt === 'json' ? JSON.stringify(data, null, 2) : toCSV(data);
    const ok = await Platform.saveFile(`volapace-export-${dayISO(TODAY)}.${fmt}`, fmt === 'json' ? 'application/json' : 'text/csv', textToB64(body));
    if (ok) { setDone(true); setTimeout(close, 900); }
  };
  return (
    <BottomSheet>
      <SheetHeader icon="upload" title="Export data" sub="A copy of your reading history" />
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginBottom: 8 }}>Format</div>
      <Segmented value={fmt} onChange={setFmt} style={{ marginBottom: 16 }} options={[['csv', 'CSV · spreadsheets'], ['json', 'JSON · developers']]} />
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginBottom: 8 }}>Include</div>
      <div style={{ borderRadius: 16, border: '1px solid var(--line)', overflow: 'hidden' }}>
        {opts.map(([k, t, sub], i) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderBottom: i < opts.length - 1 ? '1px solid var(--line)' : 'none' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>{t}</div>
              <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{sub}</div>
            </div>
            <Toggle on={inc[k]} onChange={v => setInc(s => ({ ...s, [k]: v }))} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
        <Button icon={done ? 'check' : 'upload'} style={{ flex: 2 }} disabled={!any} onClick={run}>{done ? 'Saved' : `Export ${fmt.toUpperCase()}`}</Button>
      </div>
    </BottomSheet>
  );
}

export function YearGoalSheet({ close, value, done = 0, onSave }) {
  const [v, setV] = React.useState(value);
  return (
    <BottomSheet>
      <SheetHeader icon="target" title="Yearly goal" sub={`How many books in ${TODAY.getFullYear()}?`} />
      <NumField value={v} onChange={setV} min={1} max={200} suffix={v === 1 ? 'book' : 'books'} />
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {[6, 12, 24, 52].map(n => <Chip key={n} on={v === n} onClick={() => setV(n)} style={{ flex: 1 }}>{n}</Chip>)}
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 14, lineHeight: 1.4 }}>
        That&rsquo;s about one book every {Math.max(1, Math.round(365 / v)) === 1 ? 'day' : `${Math.round(365 / v)} days`}. You&rsquo;ve finished {done} so far.
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
        <Button style={{ flex: 2 }} onClick={() => { onSave(v); close(); }}>Save goal</Button>
      </div>
    </BottomSheet>
  );
}

// Every bookmark in every book, grouped by book
export function AllBookmarksSheet({ ctx, close, onOpen }) {
  const books = Lib.list().map(e => ({ e, s: e.id === ctx.bookId ? ctx : (e.snap || {}) })).filter(x => (x.s.bookmarks || []).length);
  return (
    <BottomSheet>
      <SheetHeader icon="bookmark" title="Bookmarks" sub="Saved pages across your books" />
      <div style={{ maxHeight: '55vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {books.length === 0 && <div style={{ padding: 16, borderRadius: 16, background: 'var(--fill)', fontFamily: 'var(--font-ui)', fontSize: 14, color: 'var(--ink-2)', textAlign: 'center' }}>No bookmarks yet. Tap the bookmark in the reader to save a page.</div>}
        {books.map(({ e, s }) => (
          <div key={e.id}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--ink-2)', margin: '0 4px 6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.title}</div>
            <BookmarkList pages={s.bookmarks} highlights={s.highlights || []} chs={e.id === PdfStore.id ? PdfStore.chapters : []} onOpen={p => onOpen(e, p)} />
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16 }}><Button full variant="soft" onClick={close}>Close</Button></div>
    </BottomSheet>
  );
}

export function ImportSheet({ close, ctx, update, account, setAccount }) {
  const [state, setState] = React.useState(null); // null | 'busy' | { error } | result
  const pick = async () => {
    setState('busy');
    const f = await Platform.pickText();
    if (!f) { setState(null); return; }
    if (f.error) { setState({ error: 'Couldn’t read that file.' }); return; }
    try {
      const txt = f.text.replace(/^﻿/, '');
      const data = /^\s*\{/.test(txt) ? JSON.parse(txt) : parseCSV(txt);
      const r = importData(data, ctx, update, account, setAccount);
      if (!r.days && !r.streak && !r.books && !r.marks && !r.notes) { setState({ error: 'Nothing to import in that file. Pick a Volapace export.' }); return; }
      setState(r);
    } catch (e) { setState({ error: 'That doesn’t look like a Volapace export.' }); }
  };
  const r = state && typeof state === 'object' && !state.error ? state : null;
  const line = (n, l) => n ? <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--line)', fontFamily: 'var(--font-ui)', fontSize: 14.5 }}><span style={{ color: 'var(--ink-2)' }}>{l}</span><b style={{ fontWeight: 600, color: 'var(--ink)' }}>{n}</b></div> : null;
  return (
    <BottomSheet>
      <SheetHeader icon="download" title="Import data" sub="From a Volapace CSV or JSON export" />
      {!r ? <>
        <div style={{ padding: 14, borderRadius: 16, background: 'var(--fill)', fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.45, marginBottom: 14 }}>
          Your reading history, streak and finished books come back even if the PDFs aren&rsquo;t on this phone. Progress, bookmarks and notes join their books by title &mdash; books that aren&rsquo;t here yet pick them up when you add the PDF.
        </div>
        {state && state.error && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--sage)', margin: '0 4px 12px' }}>{state.error}</div>}
        <div style={{ display: 'flex', gap: 10 }}>
          <Button variant="soft" style={{ flex: 1 }} onClick={close}>Cancel</Button>
          <Button icon="download" style={{ flex: 2 }} disabled={state === 'busy'} onClick={pick}>{state === 'busy' ? 'Reading…' : 'Choose a file'}</Button>
        </div>
      </> : <>
        <div style={{ borderRadius: 16, border: '1px solid var(--line)', overflow: 'hidden', marginBottom: 14 }}>
          {line(r.days, 'Reading days')}{line(r.streak, 'New streak days')}{line(r.books, 'Books')}{line(r.waiting, 'Waiting for their PDF')}{line(r.marks, 'Bookmarks')}{line(r.notes, 'Highlights & notes')}
        </div>
        <Button full icon="check" onClick={close}>Done</Button>
      </>}
    </BottomSheet>
  );
}
