// The app shell: onboarding, the four tabs, screens, sheets, persistence and the Android hooks
// (back button, widget, reminders, "Open with").

import React from 'react';
import { dayISO } from './core/dates.js';
import { Lib, PdfStore, clearBook, pickBook } from './core/library.js';
import { activeBooks, freeBooks, startPageOf } from './core/plan.js';
import { Platform, TODAY } from './core/platform.js';
import { reminderPayload } from './core/notify.js';
import { widgetToday } from './core/today.js';
import { applyHistory } from './core/stats.js';
import { doneSet } from './core/streak.js';
import { ReaderScreen } from './reader/reader.jsx';
import { IncomingSheet, ScanScreen, UploadScreen } from './screens/add-book.jsx';
import { PlanScreen } from './screens/book.jsx';
import { LibraryScreen } from './screens/library.jsx';
import { NotesScreen } from './screens/notes.jsx';
import { HelloScreen } from './screens/onboarding/hello.jsx';
import { AppSplash, IntroScreen } from './screens/onboarding/intro.jsx';
import { RemindersScreen } from './screens/onboarding/reminders.jsx';
import { SummaryScreen, WelcomeScreen } from './screens/onboarding/summary.jsx';
import { PaceScreen } from './screens/pace.jsx';
import { YouScreen } from './screens/profile.jsx';
import { ProgressScreen } from './screens/progress.jsx';
import { StreakScreen } from './screens/streak.jsx';
import { TodayScreen } from './screens/today.jsx';
import { PhoneShell, TabBar } from './ui/shell.jsx';
import { Icon } from './ui/theme.jsx';

const ACCENT = '#D90429';

const TABS = ['today', 'progress', 'notes', 'library', 'you'];

const PUSHED = ['book', 'reader', 'streak'];

const FULL = ['reader', 'intro', 'welcome', 'streak']; // screens that fill the viewport exactly

// A plan being set up (Pace → Reminders → Summary) is a draft until Start. Leaving the setup without
// starting puts the book back exactly as it was: no plan if it had none, or its old plan.
const PLAN_KEYS = ['days', 'ppd', 'doneDays', 'goalType', 'chPerDay', 'minutes', 'mode', 'restDays', 'planStart', 'planVer', 'planDays', 'dayDates', 'skip', 'finishedAt', 'paused', 'planStartDate', 'planAnchor', 'planBy', 'page'];

const SETUP = ['pace', 'reminders', 'summary', 'welcome'];

function endDraft(c) {
  if (!c.planDraft) return c;
  const n = { ...c }; PLAN_KEYS.forEach(k => delete n[k]); delete n.planDraft; delete n.draftPrev;
  return { ...n, ...(c.draftPrev || {}) };
}

const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };

const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

export function App() {
  const [ctx, setCtx] = React.useState(() => endDraft(readJSON('vp_ctx', {}))); // the app never reopens inside a plan setup
  // A fresh start always opens on Today (or the first steps, before there's anything to read)
  const [screen, setScreen] = React.useState(() => {
    if (!localStorage.getItem('vp_intro')) return 'intro';
    return Lib.list().length || readJSON('vp_ctx', {}).days || localStorage.getItem('vp_skip_add') ? 'today' : 'upload';
  });
  const [themeMode, setThemeMode] = React.useState(() => localStorage.getItem('vp_theme') || 'system');
  const [account, setAccountRaw] = React.useState(() => ({ name: '', since: '', ...readJSON('vp_account', {}) }));
  const [anim, setAnim] = React.useState('in');
  const [modal, setModal] = React.useState(null);
  const [libSel, setLibSel] = React.useState(null); // Library: ids of selected books, or null when not selecting
  const [splash, setSplash] = React.useState(true);
  // the bar at the bottom for short messages ("Added to favorites" with Undo, "Copied"…)
  const [toast, setToast] = React.useState(null);
  const toastT = React.useRef(0);
  window.__vpToast = (text, opts = {}) => {
    clearTimeout(toastT.current);
    setToast({ text, icon: opts.icon, action: opts.action, k: Date.now() });
    toastT.current = setTimeout(() => setToast(null), opts.action ? 4000 : 2400);
  };
  const prevRef = React.useRef('today'); // where a pushed screen was opened from
  const bookFrom = React.useRef('today'); // the tab a book page was opened from (its Back goes there, even after the reader)
  const paceFrom = React.useRef('upload'); // where Back on "Choose your pace" goes
  const confettiRef = React.useRef(null);
  const scrollRef = React.useRef(null);
  const ctxRef = React.useRef(ctx); ctxRef.current = ctx;

  React.useEffect(() => { writeJSON('vp_ctx', ctx); }, [ctx]);
  React.useEffect(() => { try { localStorage.setItem('vp_theme', themeMode); } catch (e) {} }, [themeMode]);
  const setAccount = (a) => { setAccountRaw(a); writeJSON('vp_account', a); };

  // first launch: "Reading since" is the month the app was first opened
  React.useEffect(() => { if (!account.since && !localStorage.getItem('vp_since_set')) { localStorage.setItem('vp_since_set', '1'); setAccount({ ...account, since: dayISO(TODAY) }); } }, []);

  // ── theme ──
  const [sysDark, setSysDark] = React.useState(() => window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  React.useEffect(() => {
    if (!window.matchMedia) return;
    const mq = matchMedia('(prefers-color-scheme: dark)'); const on = (e) => setSysDark(e.matches);
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, []);
  const effTheme = themeMode === 'system' ? (sysDark ? 'dark' : 'light') : themeMode;
  const isDark = effTheme === 'dark';
  React.useEffect(() => { Platform.setTheme(isDark); document.body.style.background = isDark ? '#000' : '#fff'; }, [isDark]);

  // ── navigation ──
  const navigate = (next, data) => {
    if (data) setCtx(c => applyHistory(c, data));
    if (!SETUP.includes(next)) setCtx(c => (c.planDraft ? endDraft(c) : c));
    setModal(null); setLibSel(null);
    setAnim('out');
    setTimeout(() => { setScreen(next); setAnim('in'); if (scrollRef.current) scrollRef.current.scrollTop = 0; }, 160);
  };
  const go = (next, data) => {
    // entering the plan setup: remember the book's plan as it is now, to put back if the setup is left
    if (data && data.planDraft && !ctxRef.current.planDraft) { const c = ctxRef.current; data = { ...data, draftPrev: PLAN_KEYS.reduce((o, k) => (c[k] !== undefined ? { ...o, [k]: c[k] } : o), {}) }; }
    if (next === 'reader' && !(data ? { ...ctxRef.current, ...data } : ctxRef.current).hasPdf) next = 'book';
    if (next === 'book' && TABS.includes(screen)) bookFrom.current = screen;
    if (PUSHED.includes(next) || next === 'upload' || (next === 'reminders' && !ctxRef.current.planDraft && !(data && data.planDraft))) prevRef.current = TABS.includes(screen) || screen === 'book' ? screen : prevRef.current || 'today';
    navigate(next, data);
  };
  // past the first-book step: something to read, or the user chose Skip on it
  const hasAnything = () => Lib.list().length > 0 || !!ctxRef.current.days || !!localStorage.getItem('vp_skip_add');
  const back = () => {
    if (screen === 'pace') navigate(paceFrom.current || 'today');
    else if (screen === 'scan') navigate('upload');
    else if (screen === 'upload') navigate(TABS.includes(prevRef.current) ? prevRef.current : 'today');
    else if (screen === 'reminders') navigate(ctx.planDraft ? 'pace' : (TABS.includes(prevRef.current) || prevRef.current === 'book' ? prevRef.current : 'you'));
    else if (screen === 'summary') navigate('reminders');
  };
  const bookBack = () => navigate(screen === 'book' ? (TABS.includes(bookFrom.current) ? bookFrom.current : 'today') : (prevRef.current || 'today'));
  const update = (data) => setCtx(c => applyHistory(c, data));

  // keep each book's progress snapshot in the library (batched, so reading and scrolling stay smooth)
  const snapT = React.useRef(null);
  const flushSnap = (leaving) => {
    clearTimeout(snapT.current); snapT.current = null;
    const c = leaving ? endDraft(ctxRef.current) : ctxRef.current; const e = c.bookId ? Lib.get(c.bookId) : null;
    if (e && (!c.pages || !e.pages || c.pages === e.pages)) Lib.upsert({ id: c.bookId, snap: pickBook(c), lastOpened: Date.now(), ...(c.finishedAt ? { finishedAt: c.finishedAt } : {}) });
  };
  React.useEffect(() => { clearTimeout(snapT.current); snapT.current = setTimeout(flushSnap, 500); }, [ctx]);
  React.useEffect(() => { const f = () => { if (document.visibilityState === 'hidden') flushSnap(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);

  // pick up a better title / author found in the PDF's metadata
  React.useEffect(() => { const fix = () => {
    const c = ctxRef.current; const e = c.bookId && Lib.get(c.bookId);
    if (e && e.metaTitle && (e.title !== c.title || (e.author || '') !== (c.author || ''))) setCtx(x => x.bookId === e.id ? { ...x, title: e.title, author: e.author || '' } : x);
  }; fix(); return Lib.subscribe(fix); }, [ctx.bookId]);
  const startBook = (data) => { flushSnap(true); paceFrom.current = data.fromScan ? 'scan' : 'upload'; setCtx(c => ({ ...clearBook(c), ...data })); navigate('pace'); };
  // Make a book the open one. Every book keeps its own pages, plan and notes (its snapshot);
  // only the streak, settings and history are shared.
  const selectBook = (entry, extra = {}) => {
    const c = ctxRef.current;
    if (entry.id === c.bookId) { if (Object.keys(extra).length) setCtx(x => ({ ...x, ...extra })); return; }
    flushSnap(true);
    const snap = endDraft({ ...(entry.snap || {}) }); // an unfinished setup isn't a plan
    const base = { pages: entry.pages || snap.pages, page: 1, doneDays: 0, ...snap };
    setCtx(x => ({ ...clearBook(x), ...base, title: entry.title, author: entry.author || '', hasPdf: !entry.paper, bookId: entry.id, ...extra }));
    if (!entry.paper) PdfStore.openId(entry.id).catch(() => {});
  };
  // openBook(entry)            -> the book's page (its plan, or reading without one)
  // openBook(entry, page)      -> the reader at that page
  // openBook(entry, 0, 'reader' | 'pace')
  const openBook = (entry, atPage, to) => {
    const target = to || (atPage ? 'reader' : 'book');
    // the reader opens where there's reading to do: today's first unread page, or where you left off
    if (!atPage && target === 'reader' && !entry.paper) {
      const c = ctxRef.current;
      atPage = startPageOf(entry.id === c.bookId ? c : endDraft({ pages: entry.pages, ...(entry.snap || {}) }));
    }
    selectBook(entry, atPage ? { page: atPage } : {});
    const from = TABS.includes(screen) || screen === 'book' ? screen : 'library';
    if (target === 'pace') { paceFrom.current = from; navigate('pace'); return; }
    if (target === 'book' && TABS.includes(from)) bookFrom.current = from;
    prevRef.current = from === 'book' && target === 'book' ? 'today' : from;
    navigate(target === 'reader' && entry.paper ? 'book' : target);
  };
  const planBook = () => { paceFrom.current = screen === 'book' ? 'book' : TABS.includes(screen) ? screen : 'today'; navigate('pace'); };
  const forget = () => setCtx(c => clearBook(c)); // current book was removed
  const jump = (s) => navigate(s);
  const restart = () => { setCtx(c => clearBook(c)); navigate('upload'); };

  // onDismiss runs when the sheet is closed without choosing (backdrop tap, Back)
  const modalDismiss = React.useRef(null);
  const openModal = (node, onDismiss) => { modalDismiss.current = onDismiss || null; setModal(node); };
  const closeModal = () => { const f = modalDismiss.current; modalDismiss.current = null; setModal(null); if (f) f(); };
  const settleModal = () => { modalDismiss.current = null; setModal(null); }; // a choice was made

  // ── library: folder index, Android "Open with", resume, day change ──
  React.useEffect(() => {
    Lib.heal();
    // A PDF opened with Volapace from another app. The shell has already copied it into the books
    // folder; a book that was already there just opens, a new one asks first (Not now removes the copy).
    const take = async (given) => {
      const inc = given || Platform.takeIncoming();
      if (!inc) return;
      await Lib.sync();
      const e = Lib.get(inc.id) || (given ? { id: inc.id, title: inc.title || 'Book', pages: inc.pages || 0 } : null);
      if (!e) return;
      if (inc.existed && !e.hidden) { openBook(e); return; }
      const decline = () => { if (inc.existed) Lib.hide(e.id); else Lib.remove(e.id).catch(() => {}); };
      openModal(<IncomingSheet entry={e} onAdd={() => { settleModal(); if (e.hidden) Lib.upsert({ id: e.id, hidden: false }); openBook(Lib.get(e.id) || e); }}
        onCancel={() => { settleModal(); decline(); }} />, decline);
    };
    if (!Platform.native) window.__vpIncoming = take; // browser testing
    Lib.sync().then(take);
    if (ctxRef.current.hasPdf && ctxRef.current.bookId) PdfStore.openId(ctxRef.current.bookId).catch(() => {});
    const un1 = Platform.onLibrary(() => Lib.sync());
    const un2 = Platform.onResume(() => {
      if (dayISO(new Date()) !== dayISO(TODAY)) { location.reload(); return; }
      Lib.sync().then(take);
    });
    return () => { un1(); un2(); };
  }, []);

  // ── reminders (local notifications, scheduled by the Android shell; what they say: core/notify.js) ──
  React.useEffect(() => { const timer = setTimeout(() => { // batched: reading changes pages often
    const active = activeBooks(ctx), first = active[0];
    const done = [...doneSet(ctx)].sort();
    Platform.setReminder(reminderPayload(ctx));
    // the covers of the books being read (plans first), for the widget; `total` lets it show +N for the rest
    const all = [...active.map(b => b.entry), ...freeBooks(ctx, new Set(active.map(b => b.entry.id))).map(b => b.entry)];
    Platform.setWidget({ days: done.slice(-400), frozen: (ctx.frozenDates || []).slice(-60), book: first ? first.plan.title : '', total: all.length,
      covers: all.slice(0, 3).map(e => ({ id: e.id, title: e.title || '', paper: !!e.paper })), today: widgetToday(ctx, Lib.list()) });
  }, 800); return () => clearTimeout(timer); }, [ctx.readPages, ctx.paperDay, ctx.page, ctx.notify, ctx.quiet, ctx.doneDates, ctx.bookId, ctx.days, ctx.doneDays, ctx.finishedAt, ctx.paused, ctx.planDraft, ctx.restDays, ctx.planVer, ctx.planDays, ctx.skip, ctx.goalType, ctx.minutes, ctx.title, ctx.frozenDates, ctx.streakSavers]);

  // A reminder or widget about one book opens that book: the reader at the page to read (or the book page
  // for a paper book); a book that's gone falls back to Today. Not during the first run or a plan setup.
  const openFromNotice = () => {
    const o = Platform.takeOpen();
    if (!o || !o.id) return;
    if (!localStorage.getItem('vp_intro') || ctxRef.current.planDraft) return;
    const e = Lib.get(o.id);
    if (!e || e.hidden) { window.__vpHome(); return; }
    if (modal) settleModal();
    openBook(e, 0, e.paper || o.to === 'book' ? 'book' : 'reader');
  };
  const noticeRef = React.useRef(null); noticeRef.current = openFromNotice; // the latest screen and state
  React.useEffect(() => { const run = () => Lib.sync().then(() => noticeRef.current()); run(); return Platform.onOpen(run); }, []);

  // Tapping a general reminder or the streak widget lands on Today
  window.__vpHome = () => {
    // first run, or in the middle of setting up a plan: stay where you are
    if (!localStorage.getItem('vp_intro') || screen === 'intro' || screen === 'hello' || ctxRef.current.planDraft || !hasAnything()) return;
    if (modal) closeModal();
    if (screen !== 'today') navigate('today');
  };

  // ── Android back button ──
  window.__vpBack = () => {
    if (modal) { closeModal(); return true; }
    if (libSel) { setLibSel(null); return true; }
    if (screen === 'reader' && window.__vpReaderBack && window.__vpReaderBack()) return true;
    if (PUSHED.includes(screen)) { bookBack(); return true; }
    if (['pace', 'scan', 'reminders', 'summary'].includes(screen)) { back(); return true; }
    if (screen === 'welcome') { navigate('today'); return true; }
    if (screen === 'hello') { navigate('intro'); return true; }
    if (screen === 'upload' && hasAnything()) { back(); return true; }
    if (TABS.includes(screen) && screen !== 'today') { navigate('today'); return true; }
    return false;
  };

  const renderScreen = () => {
    switch (screen) {
      case 'intro':    return <IntroScreen onDone={() => navigate('hello')} />;
      case 'hello':    return <HelloScreen account={account} onBack={() => navigate('intro')} onDone={(a) => { setAccount({ ...account, ...a }); try { localStorage.setItem('vp_intro', '1'); } catch (e) {} navigate(hasAnything() ? 'today' : 'upload'); }} />;
      case 'reminders': return <RemindersScreen ctx={ctx} update={update} go={go} back={back} onboarding={!!ctx.planDraft} />;
      case 'summary':  return <SummaryScreen ctx={ctx} update={update} go={go} back={back} />;
      case 'welcome':  return <WelcomeScreen ctx={ctx} go={(s) => { prevRef.current = 'today'; navigate(s); }} hostRef={confettiRef} />;
      case 'upload':   return <UploadScreen go={go} startBook={startBook} openBook={openBook} onClose={hasAnything() ? back : null} onSkip={() => { try { localStorage.setItem('vp_skip_add', '1'); } catch (e) {} navigate('today'); }} />;
      case 'scan':     return <ScanScreen go={go} back={back} ctx={ctx} startBook={startBook} />;
      case 'pace':     return <PaceScreen go={go} back={back} ctx={ctx} update={update} openModal={openModal} closeModal={closeModal} account={account} />;
      case 'today':    return <TodayScreen go={go} ctx={ctx} update={update} account={account} openBook={openBook} />;

      case 'progress': return <ProgressScreen ctx={ctx} go={go} update={update} openModal={openModal} closeModal={closeModal} />;
      case 'streak':   return <StreakScreen ctx={ctx} update={update} onBack={bookBack} account={account} />;
      case 'library':  return <LibraryScreen go={go} ctx={ctx} update={update} openBook={openBook} forget={forget} openModal={openModal} closeModal={closeModal} sel={libSel} setSel={setLibSel} />;
      case 'notes':    return <NotesScreen ctx={ctx} update={update} openBook={openBook} openModal={openModal} closeModal={closeModal} />;
      case 'you':      return <YouScreen go={go} theme={themeMode} setTheme={setThemeMode} openModal={openModal} closeModal={closeModal} account={account} setAccount={setAccount} ctx={ctx} update={update} />;
      case 'book':     return <PlanScreen key={(ctx.bookId || 's') + ':' + (ctx.planVer || 0)} openModal={openModal} closeModal={closeModal} ctx={ctx} update={update} go={go} restart={restart} hostRef={confettiRef} onBack={bookBack} planBook={planBook} onRemoved={() => { forget(); navigate(TABS.includes(bookFrom.current) ? bookFrom.current : 'library'); }} />;
      case 'reader':   return <ReaderScreen key={ctx.bookId || 'r'} ctx={ctx} update={update} hostRef={confettiRef} onBack={bookBack} />;
      default:         return null;
    }
  };

  const showTabs = TABS.includes(screen);
  const overlayNode = modal ? (
    <>
      <div onClick={closeModal} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.36)', backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)', animation: 'veilIn .2s ease' }} />
      {modal}
    </>
  ) : null;

  return (
    <div className="vp-root" data-theme={effTheme} style={{ position: 'fixed', inset: 0, '--sage': ACCENT, '--card-radius': '20px', '--font-serif': '"Geist", system-ui, sans-serif', fontFamily: 'var(--font-ui)' }}>
      <PhoneShell bg="var(--cream)" scrollRef={scrollRef}
        tabBar={showTabs ? <TabBar active={screen} onNav={jump} /> : null}
        overlay={overlayNode}>
        <div style={{ position: 'relative', minHeight: '100%', height: FULL.includes(screen) ? '100%' : 'auto', background: 'var(--cream)' }}>
          <div key={screen} style={{ height: FULL.includes(screen) ? '100%' : 'auto', minHeight: '100%', animation: anim === 'in' ? 'screenIn .32s cubic-bezier(.2,.8,.2,1)' : 'screenOut .16s ease-in forwards' }}>
            {renderScreen()}
          </div>
        </div>
      </PhoneShell>
      {/* add a book: floating action button on Today and Library */}
      {(screen === 'today' || screen === 'library') && !modal && !libSel && (

        <button onClick={() => go('upload')} aria-label="Add a book" style={{ position: 'fixed', right: 20, bottom: toast ? 'calc(var(--sab) + 150px)' : 'calc(var(--sab) + 86px)', transition: 'bottom .22s cubic-bezier(.2,.8,.2,1)', zIndex: 50, width: 58, height: 58, borderRadius: 999, border: 'none', cursor: 'pointer', background: 'var(--ink)', color: 'var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pop .3s cubic-bezier(.2,1.3,.4,1)' }}>
          <Icon name="plus" size={24} weight="bold" />
        </button>
      )}
      {toast && (
        <div key={toast.k} role="status" style={{ position: 'fixed', left: 16, right: 16, bottom: showTabs ? 'calc(var(--sab) + 84px)' : 'calc(var(--sab) + 20px)', zIndex: 60, display: 'flex', alignItems: 'center', gap: 10,
          padding: toast.action ? '8px 8px 8px 14px' : '12px 16px', borderRadius: 16, background: 'var(--ink)', color: 'var(--cream)', boxShadow: 'var(--shadow-float)', animation: 'fadeUp .22s cubic-bezier(.2,.8,.2,1)', maxWidth: 520, margin: '0 auto' }}>
          {toast.icon && <Icon name={toast.icon} size={18} style={{ color: toast.icon === 'starOn' ? 'var(--sage)' : 'var(--cream)', flexShrink: 0 }} />}
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 14 }}>{toast.text}</span>
          {toast.action && <button onClick={() => { clearTimeout(toastT.current); setToast(null); toast.action.fn(); }} style={{ height: 32, padding: '0 14px', borderRadius: 999, border: 'none', background: 'var(--cream)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, cursor: 'pointer', flexShrink: 0 }}>{toast.action.label}</button>}
        </div>
      )}
      {splash && <AppSplash onDone={() => setSplash(false)} />}
      {/* confetti overlay */}
      <div ref={confettiRef} style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 80 }} />
    </div>
  );
}
