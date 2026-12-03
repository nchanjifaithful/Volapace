// Today (home): one card per active book, books without a plan, and the other shelves.

import React from 'react';
import { entryBook } from '../core/books.js';
import { plural } from '../core/format.js';
import { PdfStore, useLib } from '../core/library.js';
import { activeBooks, behindOf, bookDoneToday, bookPagesToday, chaptersFor, freeBooks, paperLogged, readInRange } from '../core/plan.js';
import { TODAY } from '../core/platform.js';
import { bookSecsToday } from '../core/stats.js';
import { doneSet } from '../core/streak.js';
import { BookCover } from '../ui/covers.jsx';
import { Avatar, SCREEN_PAD } from '../ui/layout.jsx';
import { Brand } from '../ui/logo.jsx';
import { StreakWeek } from '../ui/progress.jsx';
import { HScroll, Icon, ProgressBar, SearchBar, SectionHead } from '../ui/theme.jsx';

export function TodayScreen({ go, ctx = {}, account, openBook }) {
  const lib = useLib();
  const openLib = (f) => { window.__vpLibFilter = f; go('library'); }; // See all / See more: the Library on that filter
  const active = activeBooks(ctx);
  const free = freeBooks(ctx, new Set(active.map(b => b.entry.id)));
  const ids = new Set([...active.map(b => b.entry.id), ...free.map(b => b.id)]);
  const finished = ctx.bookId && ctx.finishedAt;
  return (
    <div style={{ ...SCREEN_PAD, paddingBottom: 'calc(var(--sab) + 170px)' }}>
      <TodayHeader go={go} account={account} />
      {/* the streak right under the date: the first thing you see */}
      {doneSet(ctx).size > 0 && <button onClick={() => go('streak')} aria-label="Open your streak" style={{ display: 'block', width: '100%', padding: 0, border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', color: 'inherit' }}><StreakWeek ctx={ctx} style={{ marginBottom: 12 }} /></button>}
      {lib.length > 0 && <SearchBar placeholder="Search your library" onClick={() => go('library')} style={{ marginBottom: 16 }} />}

      {active.length === 0 && free.length === 0 ? (
        <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--sage)', color: '#fff', padding: 20, marginBottom: 12 }}>
          <div style={{ width: 48, height: 48, borderRadius: 999, background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}><Icon name={finished ? 'check' : 'book'} size={24} /></div>
          <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 21, letterSpacing: -0.3, lineHeight: 1.15 }}>{finished ? 'Book finished. What’s next?' : lib.length ? 'Pick a book to plan' : 'Start your first reading plan'}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13.5, opacity: 0.85, marginTop: 6, lineHeight: 1.4 }}>Add a book you want to read. Volapace gives you a short, doable read each day.</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button onClick={() => go('upload')} style={featBtn(true)}>Add a book</button>
            {lib.length > 0 && <button onClick={() => go('library')} style={featBtn(false)}>Open library</button>}
          </div>
        </div>
      ) : active.length > 0 ? (
        // the book that matters most gets the big card; the others ride in a row of covers below it
        <TodayCard ctx={ctx} b={active[0]} featured
          onRead={() => openBook(active[0].entry, 0, active[0].entry.paper ? 'book' : 'reader')}
          onPlan={() => openBook(active[0].entry)} />
      ) : (
        <FreeCard ctx={ctx} b={free[0]} featured
          onRead={() => openBook(free[0].entry, 0, free[0].paper ? 'book' : 'reader')}
          onPlan={() => openBook(free[0].entry, 0, 'pace')} />
      )}
      {active.length > 1 && <ShelfRow title="Also today" items={active.slice(1)} onMore={() => openLib('active')}
        tile={b => <PlanTile key={b.entry.id} ctx={ctx} b={b} onClick={() => openBook(b.entry, 0, b.entry.paper ? 'book' : 'reader')} />} />}
      {/* without a plan: the first book as a full card, the others in the same row of covers */}
      {active.length > 0 && free.length > 0 && <>
        <SectionHead title="Reading without a plan" style={{ marginTop: 8 }} />
        <FreeCard ctx={ctx} b={free[0]}
          onRead={() => openBook(free[0].entry, 0, free[0].paper ? 'book' : 'reader')}
          onPlan={() => openBook(free[0].entry, 0, 'pace')} />
      </>}
      {free.length > 1 && <ShelfRow title={active.length ? 'More without a plan' : 'Also reading'} items={free.slice(1)} onMore={() => openLib('active')}
        tile={b => <FreeTile key={b.id} ctx={ctx} b={b} onClick={() => openBook(b.entry, 0, b.paper ? 'book' : 'reader')} />} />}

      <OtherBooks ctx={ctx} lib={lib} skip={ids} openBook={openBook} openLib={openLib} />
    </div>
  );
}

// A row of book covers that scrolls sideways (Also today, no plan, Paused, On your shelf). After a few books it ends
// in a "See more" tile, and the heading has See all; both open the Library.
const SHELF_MAX = 6;

const TILE_W = 92; // every cover row on Today (Also today, no plan, Paused, On your shelf) uses this one tile

function ShelfRow({ title, items, tile, onMore }) {
  const more = items.length - SHELF_MAX;
  return (
    <>
      {title && <SectionHead title={title} action="See all" onAction={onMore} style={{ marginTop: 8 }} />}
      <HScroll style={{ marginBottom: 12 }}>
        {items.slice(0, SHELF_MAX).map(tile)}
        {more > 0 && (
          <button onClick={onMore} style={{ flex: `0 0 ${TILE_W}px`, width: TILE_W, height: TILE_W * 1.5, borderRadius: 8, border: '1.5px dashed var(--dash)', background: 'var(--fill)', cursor: 'pointer', scrollSnapAlign: 'start',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: 'var(--font-ui)', color: 'var(--ink)' }}>
            <span style={{ fontWeight: 600, fontSize: 19, letterSpacing: -0.4 }}>+{more}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 2, fontWeight: 600, fontSize: 12.5 }}>See more<Icon name="chevronRight" size={14} /></span>
          </button>
        )}
      </HScroll>
    </>
  );
}

// One book in a cover row: cover, an optional slim progress bar, the title (two lines at most) and one
// status line. Every status has the same shape (icon + short text); only its colour says how it's going.
function BookTile({ book, title, pct, tone, status, badge, onClick }) {
  const col = TONE[tone || 'plain'];
  return (
    <button onClick={onClick} style={{ flex: `0 0 ${TILE_W}px`, width: TILE_W, minWidth: 0, maxWidth: TILE_W, overflow: 'hidden', alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', alignItems: 'stretch', scrollSnapAlign: 'start', background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ position: 'relative' }}>
        <BookCover book={book} w={TILE_W} radius={8} head={badge ? 14 : 0} style={{ boxShadow: 'none' }} />
        {/* the same white badge as on Library covers */}
        {badge && <span style={{ position: 'absolute', right: 5, top: 5, height: 18, padding: '0 7px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', background: '#fff', color: '#141414', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 10.5, fontVariantNumeric: 'tabular-nums', boxShadow: '0 1px 4px rgba(0,0,0,0.25)' }}>{badge}</span>}
      </div>
      {/* the bar's row is kept even without a bar, so titles line up from row to row */}
      <div style={{ marginTop: 6, height: 3, visibility: pct == null ? 'hidden' : 'visible' }}><ProgressBar value={pct || 0} height={3} fill={col.bar} /></div>
      <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 13, color: 'var(--ink)', marginTop: 6, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>{title}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginTop: 3, fontFamily: 'var(--font-ui)', fontSize: 11.5, fontWeight: col.icon ? 600 : 400, color: col.text, whiteSpace: 'nowrap', overflow: 'hidden' }}>
        {col.icon && <Icon name={col.icon} size={11} weight="bold" style={{ flexShrink: 0 }} />}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{status}</span>
      </div>
    </button>
  );
}

const TONE = {
  plain: { text: 'var(--ink-2)', bar: 'var(--sage)' },
  free: { text: 'var(--ink-2)', bar: 'var(--ink)' },
  behind: { text: 'var(--amber)', bar: 'var(--amber)', icon: 'clock' },
  done: { text: 'var(--ok)', bar: 'var(--ok)', icon: 'check' },
  paused: { text: 'var(--st-paused)', bar: 'var(--st-paused)', icon: 'pause' },
};

function PlanTile({ ctx, b, onClick }) {
  const { s, plan, entry } = b;
  const done = bookDoneToday(s), behind = behindOf(s);
  const sched = plan.sched, d = sched[Math.min(sched.length - 1, plan.doneDays)];
  const isTime = plan.goalType === 'time';
  const mins = Math.floor(bookSecsToday(ctx, entry.id) / 60);
  const read = s.hasPdf ? readInRange(s, behind ? behind.from : d.from, behind ? behind.to : d.to) : paperLogged(s, Math.min(sched.length - 1, plan.doneDays));
  const goalN = behind ? behind.pages : d.count;
  const pct = done && !behind ? 100 : isTime && !behind ? mins / Math.max(1, plan.minutes) * 100 : read / Math.max(1, goalN) * 100;
  const status = behind ? `${plural(behind.days, 'day')} behind` : done ? 'Done today' : isTime ? `${mins}/${plan.minutes} min today` : `${read}/${plural(d.count, 'page')} today`;
  return <BookTile book={entryBook(entry, ctx)} title={plan.title} pct={pct} tone={behind ? 'behind' : done ? 'done' : null} status={status} onClick={onClick} />;
}

function FreeTile({ ctx, b, onClick }) {
  const s = b.snap || {}, total = Math.max(1, b.pages || 1);
  const readP = Math.min(total, b.pdf ? (s.readPages || []).length : b.page);
  const today = bookPagesToday(ctx, b.id);
  return <BookTile book={b} title={b.title} badge={`${readP > 0 ? Math.max(1, Math.floor(readP / total * 100)) : 0}%`} tone={today ? 'done' : 'free'} status={today ? `${today} page${today === 1 ? '' : 's'} today` : `${readP}/${total} pages`} onClick={onClick} />;
}

// The Today heading: a greeting for the time of day, with the first name when there is one. Kept in one
// function so a smarter source of greetings can replace it later.
function greeting(account, now = new Date()) {
  const h = now.getHours();
  const part = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : h >= 17 && h < 22 ? 'Good evening' : 'Good night';
  const first = ((account && account.name) || '').trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

// Logo and profile photo share one 44 px row; the full date, then the greeting as the page title.
function TodayHeader({ go, account }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, height: 44 }}>
        <Brand logo={36} size={30} />
        <Avatar account={account} size={44} onClick={() => go('you')} />
      </div>
      <div style={{ marginTop: 16 }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 13.5, color: 'var(--ink-2)' }}>{TODAY.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 26, color: 'var(--ink)', letterSpacing: -0.6, lineHeight: 1.15, marginTop: 2, overflowWrap: 'anywhere' }}>{greeting(account)}</div>
      </div>
    </div>
  );
}

// One book's reading for today. The first card is the red feature card; the others are bordered.
function TodayCard({ ctx, b, featured, onRead, onPlan }) {
  const { s, plan, entry } = b;
  const book = entryBook(entry, ctx);
  const done = bookDoneToday(s);
  const sched = plan.sched;
  const d = sched[Math.min(sched.length - 1, plan.doneDays)]; // today, or the next day once today is done
  const isTime = plan.goalType === 'time';
  const mins = Math.floor(bookSecsToday(ctx, entry.id) / 60);
  const behind = behindOf(s); // missed reading days: the card asks for the catch-up pages instead
  const read = s.hasPdf ? readInRange(s, behind ? behind.from : d.from, behind ? behind.to : d.to) : paperLogged(s, Math.min(sched.length - 1, plan.doneDays));
  const goalN = behind ? behind.pages : d.count;
  const chs = entry.chapters || (PdfStore.id === entry.id ? PdfStore.chapters : null);
  const ch = chaptersFor(d.from, d.to, chs);
  const pct = isTime && !behind ? Math.min(100, mins / plan.minutes * 100) : Math.min(100, read / Math.max(1, goalN) * 100);
  const fg = featured ? '#fff' : 'var(--ink)', sub = featured ? 'rgba(255,255,255,0.85)' : 'var(--ink-2)';
  const btn = (solid) => featured ? featBtn(solid) : {
    ...featBtn(solid), background: solid ? 'var(--ink)' : 'transparent', color: solid ? 'var(--cream)' : 'var(--ink)', border: solid ? 'none' : '1.5px solid var(--line)',
  };
  return (
    <TapCard key={done ? 'done' : 'open'} onClick={onRead} style={{ borderRadius: 'var(--card-radius)', background: featured ? 'var(--sage)' : 'var(--surface)', border: featured ? 'none' : '1px solid var(--line)', color: fg, padding: 16, marginBottom: 12, animation: done ? 'pop .4s cubic-bezier(.2,1.3,.4,1)' : 'none' }}>
      <div style={{ display: 'flex', gap: 16 }}>
      <BookCover book={book} w={featured ? 76 : 60} radius={8} style={{ boxShadow: 'none', alignSelf: 'flex-start' }} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {behind ? (
          <span style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: '0 8px', borderRadius: 999, fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600,
            background: featured ? 'rgba(255,255,255,0.18)' : 'var(--amber-soft)', color: featured ? '#fff' : 'var(--amber)' }}>
            <Icon name="clock" size={12} weight="bold" />{behind.days} day{behind.days === 1 ? '' : 's'} behind
          </span>
        ) : (
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: done && !featured ? 'var(--ok)' : sub, fontWeight: done && !featured ? 600 : 400, display: 'flex', alignItems: 'center', gap: 4 }}>
            {done && <Icon name="check" size={14} weight="bold" />}{done ? 'Done today' : `Today · Day ${plan.day} of ${plan.days}`}
          </div>
        )}
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: featured ? 21 : 18, letterSpacing: -0.3, lineHeight: 1.15, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {behind ? `Catch up ${plural(behind.pages, 'page')}` : done ? 'All caught up' : isTime ? `Read ${plan.minutes} minutes` : plan.goalType === 'chapters' && ch ? ch : `Read ${d.count} page${d.count === 1 ? "" : "s"}`}
        </div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: sub, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{plan.title} &middot; p. {behind ? behind.from : d.from}&ndash;{behind ? behind.to : d.to}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <div style={{ flex: 1 }}><ProgressBar value={pct} height={5} track={featured ? 'rgba(255,255,255,0.25)' : 'var(--track-off)'} fill={featured ? '#fff' : 'var(--sage)'} /></div>
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{isTime && !behind ? `${mins}/${plan.minutes} min` : `${read}/${goalN}`}</span>
        </div>
        {done && !behind && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: sub, marginTop: 4 }}>Day {plan.day} next{isTime ? '' : ` · ${plural(d.count, 'page')}`}{read > 0 ? ' · reading ahead' : ''}</div>}
      </div>
      </div>
      {/* actions: full width under the book, so long labels never run past the card */}
      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button onClick={stop(onRead)} style={{ ...btn(true), ...cardBtn }}>{s.hasPdf ? (behind ? 'Catch up' : done ? 'Read ahead' : read > 0 ? 'Continue reading' : 'Start reading') : 'Record reading'}</button>
        <button onClick={stop(onPlan)} style={{ ...btn(false), ...cardBtn }}>View plan</button>
      </div>
    </TapCard>
  );
}

// A card that opens the book's reading when tapped anywhere; its buttons do their own thing.
const stop = (fn) => (e) => { e.stopPropagation(); fn(); };

function TapCard({ onClick, style, children }) {
  const [press, setPress] = React.useState(false);
  return (
    <div role="button" onClick={onClick} onPointerDown={(e) => { if (!e.target.closest('button')) setPress(true); }} onPointerUp={() => setPress(false)} onPointerLeave={() => setPress(false)} onPointerCancel={() => setPress(false)}
      style={{ cursor: 'pointer', transform: press ? 'scale(0.985)' : 'none', transition: 'transform .14s', ...style }}>{children}</div>
  );
}

// A book read without a plan: its progress through the book and today's pages. No daily target.
function FreeCard({ ctx, b, featured, onRead, onPlan }) {
  const s = b.snap || {};
  const total = Math.max(1, b.pages || 1);
  const readN = (s.readPages || []).length;
  const readP = Math.min(total, b.pdf ? readN : b.page);
  const pct = Math.min(100, Math.round((readP / total) * 100));
  const today = bookPagesToday(ctx, b.id);
  const fg = featured ? '#fff' : 'var(--ink)', sub = featured ? 'rgba(255,255,255,0.85)' : 'var(--ink-2)';
  const btn = (solid) => featured ? featBtn(solid) : { ...featBtn(solid), background: solid ? 'var(--ink)' : 'transparent', color: solid ? 'var(--cream)' : 'var(--ink)', border: solid ? 'none' : '1.5px solid var(--line)' };
  return (
    <TapCard onClick={onRead} style={{ borderRadius: 'var(--card-radius)', background: featured ? 'var(--sage)' : 'var(--surface)', border: featured ? 'none' : '1px solid var(--line)', color: fg, padding: 16, marginBottom: 12 }}>
      <div style={{ display: 'flex', gap: 16 }}>
      <BookCover book={b} w={featured ? 76 : 60} radius={8} style={{ boxShadow: 'none', alignSelf: 'flex-start' }} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: today ? (featured ? '#fff' : 'var(--ok)') : sub, fontWeight: today ? 600 : 400, display: 'flex', alignItems: 'center', gap: 4 }}>
          {today > 0 && <Icon name="check" size={14} weight="bold" />}{today > 0 ? `${today} page${today === 1 ? '' : 's'} today` : 'Reading · no plan'}
        </div>
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: featured ? 21 : 18, letterSpacing: -0.3, lineHeight: 1.15, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{b.title}</div>
        <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: sub, marginTop: 4 }}>Page {Math.max(1, s.page || 1)} of {total}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <div style={{ flex: 1 }}><ProgressBar value={pct} height={5} track={featured ? 'rgba(255,255,255,0.25)' : 'var(--track-off)'} fill={featured ? '#fff' : 'var(--ink)'} /></div>
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{readP}/{total}</span>
        </div>
      </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button onClick={stop(onRead)} style={{ ...btn(true), ...cardBtn }}>{b.pdf ? 'Continue reading' : 'Record reading'}</button>
        <button onClick={stop(onPlan)} style={{ ...btn(false), ...cardBtn }}>Create a plan</button>
      </div>
    </TapCard>
  );
}

// The rest of the library, in the same cover rows: paused plans, then books saved without a plan
function OtherBooks({ ctx, lib, skip, openBook, openLib }) {
  const others = lib.filter(e => !e.hidden && !skip.has(e.id)).map(e => entryBook(e, ctx));
  const paused = others.filter(b => b.status === 'paused' || b.status === 'active');
  const saved = others.filter(b => b.status === 'unscheduled');
  const progress = (b) => Math.min(100, (b.pdf ? Math.max((b.snap.readPages || []).length, 0) : b.page) / Math.max(1, b.pages) * 100);
  return (
    <>
      {paused.length > 0 && <ShelfRow title={paused.every(b => b.status === 'paused') ? 'Paused' : 'Continue reading'} items={paused} onMore={() => openLib('paused')}
        tile={b => <BookTile key={b.id} book={b} title={b.title} pct={progress(b)} tone={b.status === 'paused' ? 'paused' : 'free'} status={b.status === 'paused' ? `Paused · p. ${Math.max(1, (b.snap && b.snap.page) || 1)}` : `${b.pdf ? (b.snap.readPages || []).length : b.page}/${plural(b.pages, 'page')}`} onClick={() => openBook(b.entry)} />} />}
      {saved.length > 0 && <ShelfRow title="On your shelf" items={saved} onMore={() => openLib('unscheduled')}
        tile={b => <BookTile key={b.id} book={b} title={b.title} status={b.pages ? plural(b.pages, 'page') : b.genre} onClick={() => openBook(b.entry)} />} />}
    </>
  );
}

const cardBtn = { flex: 1, height: 36, padding: '0 12px' };

const featBtn = (solid) => ({
  height: 34, padding: '0 14px', borderRadius: 999, cursor: 'pointer', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap',
  background: solid ? '#fff' : 'transparent', color: solid ? 'var(--sage)' : '#fff', border: solid ? 'none' : '1.5px solid rgba(255,255,255,0.8)',
});
