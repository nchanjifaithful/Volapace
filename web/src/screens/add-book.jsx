// Adding a book: pick a PDF, set up a physical book (title, pages, cover), and the
// "Add to library?" sheet after "Open with Volapace".

import React from 'react';
import { COVER_THEMES, entryBook } from '../core/books.js';
import { plural } from '../core/format.js';
import { Lib, PdfStore, useLib } from '../core/library.js';
import { Platform } from '../core/platform.js';
import { BookCover } from '../ui/covers.jsx';
import { Stepper } from '../ui/fields.jsx';
import { ScreenTop } from '../ui/layout.jsx';
import { Brand } from '../ui/logo.jsx';
import { ProgressCard } from '../ui/progress.jsx';
import { Popup } from '../ui/sheets.jsx';
import { BackBtn, Button, HScroll, Icon, SectionHead, TextBtn } from '../ui/theme.jsx';

export function UploadScreen({ go, startBook, openBook, onClose, onSkip }) {
  const mine = useLib();
  // books that could get a plan: in the library, no plan yet, not finished (most recent first)
  const recent = mine.filter(e => !e.hidden).map(e => entryBook(e)).filter(b => !b.planned && b.status !== 'completed')
    .sort((a, b) => (b.entry.lastOpened || b.entry.addedAt || 0) - (a.entry.lastOpened || a.entry.addedAt || 0));
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState('');

  const choose = async () => {
    if (busy) return;
    setErr(''); setBusy(true);
    try {
      const r = await PdfStore.importPicked();
      if (!r) { setBusy(false); return; }
      let e = r.entry;
      if (e.hidden) { Lib.upsert({ id: e.id, hidden: false }); e = Lib.get(e.id); } // removed earlier: it comes back
      if (e.snap && e.snap.days) { openBook(e); return; } // already in the library with a plan
      // known book without a plan (pages read, notes, or progress from an import): keep all of it
      if (e.snap) { openBook(e, 0, 'pace'); return; }
      startBook({ pages: r.doc.numPages, title: e.title, author: e.author || '', hasPdf: true, bookId: e.id, page: 1, doneDays: 0 });
    } catch (e) { setErr('Couldn’t open that PDF.'); setBusy(false); }
  };

  return (
    <div style={{ minHeight: '100%', padding: 'calc(var(--sat) + 12px) 20px calc(var(--sab) + 40px)', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        {onClose ? <BackBtn onClick={onClose} /> : <Brand logo={30} size={26} />}
        {onClose ? <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>Add a book</span> : null}
        {/* first run: Skip goes on to Today with an empty library (remembered, so the app opens there next time) */}
        {onClose ? <div style={{ width: 40 }} /> : <TextBtn onClick={onSkip}>Skip</TextBtn>}
      </div>

      <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 34, lineHeight: 1.08, color: 'var(--ink)', margin: '0 0 8px', letterSpacing: -0.8 }}>What are you<br/>reading next?</h1>
      <p style={{ fontFamily: 'var(--font-ui)', fontSize: 15, color: 'var(--ink-2)', margin: '0 0 24px', lineHeight: 1.4 }}>Pick a PDF from your phone, or add the book you&rsquo;re holding.</p>

      <div onClick={choose}
        style={{ borderRadius: 'var(--card-radius)', padding: '40px 20px', textAlign: 'center', cursor: 'pointer', marginBottom: 12,
          border: '1.5px dashed var(--dash)', background: 'var(--fill)', transition: 'all .15s' }}>
        <div style={{ width: 56, height: 56, borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
          {busy ? <div className="spin" style={{ width: 22, height: 22, borderRadius: 999, border: '2.5px solid var(--fill-2)', borderTopColor: 'var(--sage)' }} /> : <Icon name="upload" size={24} />}
        </div>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)' }}>{busy ? 'Opening your book…' : 'Pick a PDF'}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: err ? 'var(--sage)' : 'var(--ink-2)', marginTop: 4 }}>{err || 'from Downloads, Drive or any folder'}</div>
      </div>

      <Button full icon="upload" onClick={choose} disabled={busy}>Choose a PDF</Button>
      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        <Button variant="soft" icon="book" style={{ flex: 1, fontSize: 14.5 }} onClick={() => go('scan')}>I&rsquo;m reading a physical book</Button>
      </div>
      <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 14, lineHeight: 1.45, textAlign: 'center' }}>
        <FolderHint />
      </div>

      {recent.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <SectionHead title="No plan yet" action={recent.length > 4 ? 'See all' : null} onAction={() => go('library')} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recent.slice(0, 4).map(b => <ProgressCard key={b.id} book={b} page={b.page} total={b.pages} onClick={() => openBook(b.entry, 0, 'pace')} />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ── A physical book: title and author, pages, cover ──
// Three short steps, one at a time: the book (title, then author), how many pages, and its cover (a photo
// of your copy, or one of the cover styles). It's tracked by recording the pages you read.
export function ScanScreen({ back, startBook }) {
  const [step, setStep] = React.useState(0); // 0: the book · 1: pages · 2: cover
  const [title, setTitle] = React.useState('');
  const [author, setAuthor] = React.useState('');
  const [pages, setPages] = React.useState(0);
  const [photo, setPhoto] = React.useState('');
  const [theme, setTheme] = React.useState(0);
  const t = title.trim(), a = author.trim();
  const book = { title: t || 'Your book', author: a, paper: true, coverImg: photo || null, coverTheme: theme };
  const add = () => {
    const id = 'p' + Date.now().toString(36);
    Lib.upsert({ id, paper: true, title: t, author: a, pages, addedAt: Date.now(), ...(photo ? { cover: photo } : { coverTheme: theme }) });
    startBook({ pages, title: t, author: a, hasPdf: false, bookId: id, page: 1, doneDays: 0, fromScan: true });
  };
  const pickPhoto = async () => { const p = await Platform.pickImage('cover'); if (p) setPhoto(p); };
  const steps = [
    { title: 'What are you reading?', ok: !!t },
    { title: 'How many pages?', ok: pages > 0 },
    { title: 'Pick a cover', ok: true },
  ];
  const s = steps[step];
  const next = () => (step < 2 ? setStep(step + 1) : add());
  const input = (value, set, props) => (
    <input value={value} onChange={e => set(e.target.value)} {...props}
      style={{ width: '100%', boxSizing: 'border-box', height: 54, padding: '0 16px', borderRadius: 16, border: '1.5px solid var(--line)', outline: 'none', background: 'var(--surface)', fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 17, color: 'var(--ink)' }}
      onFocus={e => { e.target.style.borderColor = 'var(--ink)'; }} onBlur={e => { e.target.style.borderColor = 'var(--line)'; }} />
  );
  return (
    <div style={{ minHeight: '100%', padding: 'calc(var(--sat) + 16px) 20px calc(var(--sab) + 28px)', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      <ScreenTop back={step ? () => setStep(step - 1) : back} step={`Physical book · ${step + 1} of 3`} title={s.title} />

      <div key={step} style={{ animation: 'fadeUp .3s cubic-bezier(.2,.8,.2,1)' }}>
        {step === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {input(title, setTitle, { placeholder: 'Book title', autoCapitalize: 'words', autoFocus: true, onKeyDown: e => { if (e.key === 'Enter' && t) setStep(1); } })}
            {/* the author shows once there's a title */}
            {t && <div style={{ animation: 'fadeUp .25s' }}>{input(author, setAuthor, { placeholder: 'Author (optional)', autoCapitalize: 'words', onKeyDown: e => { if (e.key === 'Enter') setStep(1); } })}</div>}
          </div>
        )}

        {step === 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '20px 0' }}>
            <Stepper label={'−'} onClick={() => setPages(p => Math.max(0, p - 1))} />
            <input inputMode="numeric" autoFocus value={pages || ''} placeholder="0" onChange={e => setPages(Math.min(9999, Math.max(0, parseInt(e.target.value.replace(/\D/g, '') || '0'))))}
              onKeyDown={e => { if (e.key === 'Enter' && pages > 0) setStep(2); }}
              style={{ width: 120, height: 64, textAlign: 'center', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 32, color: 'var(--ink)', background: 'var(--surface)', border: '1.5px solid var(--ink)', borderRadius: 16, outline: 'none', letterSpacing: -0.8 }} />
            <Stepper label="+" onClick={() => setPages(p => Math.min(9999, p + 1))} />
          </div>
        )}

        {step === 2 && <>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <BookCover book={book} w={128} radius={10} style={{ boxShadow: 'none' }} />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 20 }}>
            <Button size="sm" variant="soft" icon="camera" style={{ boxShadow: 'inset 0 0 0 1px var(--line)' }} onClick={pickPhoto}>{photo ? 'Change photo' : 'Add a photo'}</Button>
            {photo && <Button size="sm" variant="soft" style={{ boxShadow: 'inset 0 0 0 1px var(--line)' }} onClick={() => setPhoto('')}>Use a style</Button>}
          </div>
          {!photo && <>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', margin: '0 2px 10px' }}>Or pick a style</div>
            <HScroll gap={10}>
              {COVER_THEMES.map((_, k) => (
                <button key={k} onClick={() => setTheme(k)} aria-label={`Cover style ${k + 1}`} aria-pressed={theme === k} style={{ flexShrink: 0, padding: 3, borderRadius: 12, border: 'none', background: 'none', cursor: 'pointer', scrollSnapAlign: 'start', outline: theme === k ? '2px solid var(--ink)' : 'none', outlineOffset: 0 }}>
                  <BookCover book={{ ...book, coverImg: null, coverTheme: k }} w={64} radius={8} style={{ boxShadow: 'none' }} />
                </button>
              ))}
            </HScroll>
          </>}
        </>}
      </div>

      <div style={{ flex: 1, minHeight: 20 }} />
      <Button full icon="arrowRight" disabled={!s.ok} onClick={next}>{step < 2 ? 'Continue' : 'Set my reading pace'}</Button>
    </div>
  );
}

// Where PDFs come from, and (until it's allowed) a way to use a top-level Volapace folder
function FolderHint({ style = {} }) {
  const [info, setInfo] = React.useState(() => Platform.folderInfo());
  React.useEffect(() => Platform.onResume(() => setInfo(Platform.folderInfo())), []);
  return (
    <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)', lineHeight: 1.45, textAlign: 'center', ...style }}>
      PDFs you copy into <b style={{ fontWeight: 600, color: 'var(--ink-2)' }}>{info.shared ? 'the Volapace folder' : info.path}</b> show up here automatically.
      {info.canShare && <><br /><button onClick={() => Platform.requestFolderAccess()} style={{ marginTop: 6, background: 'none', border: 'none', padding: 4, cursor: 'pointer', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, color: 'var(--sage)', textDecoration: 'underline' }}>Use a Volapace folder in main storage</button></>}
    </div>
  );
}

// A PDF opened with Volapace from another app: keep it in the library, or not
export function IncomingSheet({ entry, onAdd, onCancel }) {
  const b = entryBook(entry);
  return (
    <Popup>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <BookCover book={b} w={84} radius={8} style={{ boxShadow: 'none', border: '1px solid var(--line)' }} />
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.3, lineHeight: 1.25, marginTop: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{b.title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>PDF{b.pages ? ` · ${plural(b.pages, 'page')}` : ''}</div>
        <div style={{ width: '100%', height: 1, background: 'var(--line)', margin: '16px 0' }} />
        <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 21, color: 'var(--ink)', letterSpacing: -0.4 }}>Add to your library?</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.4 }}>Volapace saves a copy in its folder so you can plan it and track your reading.</div>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        <Button variant="soft" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={onCancel}>Not now</Button>
        <Button icon="plus" style={{ flex: 1, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={onAdd}>Add book</Button>
      </div>
    </Popup>
  );
}
