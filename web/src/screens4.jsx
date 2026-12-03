// screens4.jsx — Today (home) + Progress (analytics)

const H1 = { fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', margin: 0, letterSpacing: -0.6, lineHeight: 1.1 };
const SCREEN_PAD = { minHeight: '100%', padding: 'calc(var(--sat) + 12px) 20px calc(var(--sab) + 120px)', boxSizing: 'border-box' };

// Books with a live plan that aren't finished or paused. Each has its own day and its own progress;
// only the streak is shared.
function activeBooks(ctx) {
  const out = [];
  for (const e of Lib.visible()) {
    const cur = e.id === ctx.bookId;
    const s0 = cur ? ctx : (e.snap || {});
    if (!hasPlan(s0) || s0.finishedAt || e.finishedAt || s0.paused) continue;
    const s = { ...s0, title: e.title, author: e.author || '', pages: s0.pages || e.pages, bookId: e.id, hasPdf: !e.paper };
    const plan = planOf(s);
    if (plan.finished) continue;
    out.push({ entry: e, s, plan, cur });
  }
  return out.sort((a, b) => (b.cur - a.cur) || ((b.entry.lastOpened || b.entry.addedAt || 0) - (a.entry.lastOpened || a.entry.addedAt || 0)));
}

// Books being read without a plan (started, not finished): they show their progress, not a plan.
function freeBooks(ctx, skip) {
  return Lib.visible().filter(e => !skip.has(e.id)).map(e => entryBook(e, ctx))
    .filter(b => b.status === 'active' && !b.planned)
    .sort((a, b) => (b.id === ctx.bookId) - (a.id === ctx.bookId) || (b.entry.lastOpened || 0) - (a.entry.lastOpened || 0));
}
// Pages first ticked (or logged) in one book today
const bookPagesToday = (ctx, id) => { const x = logDay(ctx, dayISO(TODAY)); return (x && x.bp && x.bp[id]) || 0; };

function TodayScreen({ go, ctx = {}, account, openBook }) {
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

// ════════════════════════════════════════════════════════════
// PROGRESS — every figure comes from the local history (stats.jsx)
// ════════════════════════════════════════════════════════════
function GoalCalendar({ range, ctx }) {
  const set = doneSet(ctx);
  const day = (i) => shiftDay(TODAY, -i);
  // 3 = goal met, 1 = read but goal not met, 0 = nothing
  const level = (d) => { const iso = dayISO(d); if (set.has(iso)) return 3; const x = logDay(ctx, iso); return x && (x.s >= 60 || x.p > 0) ? 1 : 0; };
  const cell = (lv, extra = {}) => ({ borderRadius: 8, background: lv === 0 ? 'var(--fill)' : `color-mix(in srgb, var(--sage) ${25 + lv * 25}%, var(--surface))`, ...extra });

  if (range === 'week') {
    const mon = weekStart();
    const days = Array.from({ length: 7 }, (_, k) => shiftDay(mon, k));
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {days.map((d, k) => {
          const done = set.has(dayISO(d)), today = dayISO(d) === dayISO(TODAY), future = d > TODAY;
          return (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: future ? 0.45 : 1 }}>
              <span style={{ fontFamily: 'var(--font-ui)', fontSize: 11, color: 'var(--ink-3)' }}>{'MTWTFSS'[k]}</span>
              <div style={{ width: '100%', aspectRatio: '1 / 1.25', borderRadius: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
                background: done ? 'var(--sage)' : 'var(--fill)', color: done ? '#fff' : 'var(--ink)', border: today && !done ? '1.5px dashed var(--ink-3)' : '1.5px solid transparent' }}>
                <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 16 }}>{d.getDate()}</span>
                {done ? <Icon name="check" size={14} weight="bold" /> : <span style={{ height: 13 }} />}
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  if (range === 'month') {
    const y = TODAY.getFullYear(), mo = TODAY.getMonth(), last = new Date(y, mo + 1, 0).getDate();
    const lead = (new Date(y, mo, 1).getDay() + 6) % 7; // blanks before the 1st (weeks start Monday)
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {'MTWTFSS'.split('').map((l, k) => <div key={'l' + k} style={{ textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 11, color: 'var(--ink-3)', marginBottom: 2 }}>{l}</div>)}
        {Array.from({ length: lead }, (_, k) => <div key={'b' + k} />)}
        {Array.from({ length: last }, (_, k) => {
          const d = new Date(y, mo, k + 1), future = d > TODAY, today = k + 1 === TODAY.getDate();
          return <div key={k} title={d.toDateString()} style={cell(future ? 0 : level(d), { aspectRatio: '1', opacity: future ? 0.45 : 1, outline: today ? '1.5px solid var(--ink)' : 'none', outlineOffset: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 500, color: !future && level(d) >= 2 ? '#fff' : 'var(--ink-3)' })}>{k + 1}</div>;
        })}
      </div>
    );
  }
  const met = monthsMet(ctx);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
      {met.map((v, i) => (
        <div key={i} style={{ padding: '10px 10px 8px', borderRadius: 12, background: v == null ? 'var(--fill)' : `color-mix(in srgb, var(--sage) ${15 + v * 0.75}%, var(--surface))`, color: v != null && v > 55 ? '#fff' : 'var(--ink)', opacity: v == null ? 0.55 : 1, outline: i === TODAY.getMonth() ? '1.5px solid var(--ink)' : 'none', outlineOffset: 1 }}>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 11.5, fontWeight: 500 }}>{MONTH_ABBR[i]}</div>
          <div style={{ fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 600, marginTop: 6 }}>{v == null ? '–' : v + '%'}</div>
        </div>
      ))}
    </div>
  );
}

function ProgressScreen({ ctx = {}, go, update, openModal, closeModal }) {
  const [range, setRange] = React.useState('week');
  const R = React.useMemo(() => rangeStats(ctx, range), [ctx.log, ctx.finished, range]);
  const life = lifetimeStats(ctx);
  const sum = R.summary || { pages: life.pages, secs: life.secs, books: life.books };
  const tp = timeParts(sum.secs);
  const [sel, setSel] = React.useState(null);
  const bars = R.bars, maxV = Math.max(0.0001, ...bars.map(d => d.v));
  const anyBar = bars.some(d => d.v > 0);
  const curIdx = range === 'year' ? TODAY.getMonth() : range === 'week' ? (TODAY.getDay() + 6) % 7 : Math.floor((TODAY.getDate() - 1) / 7);
  const selIdx = sel == null || sel >= bars.length ? curIdx : sel;
  const selBar = bars[selIdx];
  const set = doneSet(ctx);
  // "3/5 days" counts only the days since you started, never the days before you had the app
  const fa = firstActiveDay(ctx), since = fa ? Math.floor((TODAY - new Date(fa + 'T00:00:00')) / 864e5) + 1 : 0;
  const span = Math.min(since, range === 'week' ? Math.round((TODAY - weekStart()) / 864e5) + 1 : range === 'month' ? TODAY.getDate() : 0);
  const metDays = span ? Array.from({ length: span }, (_, i) => set.has(dayISO(shiftDay(TODAY, -i)))).filter(Boolean).length : null;
  const pickRange = (k) => { setRange(k); setSel(null); };
  const tm = todayMinutes(ctx);
  const timePlans = activeBooks(ctx).filter(b => b.plan.goalType === 'time');
  // a target only when there is one: the minutes of time-based plans; otherwise none is made up
  const minTarget = timePlans.length ? timePlans.reduce((n, b) => n + (b.plan.minutes || 0), 0) : null;
  const target = tm.hasAvg ? tm.avg : minTarget;
  const pace = readingPace(ctx);
  // the time chart: totals, the daily average so far, and where a real target sits
  const rangeName = range === 'week' ? 'This week' : range === 'month' ? 'This month' : 'This year';
  const rangeWord = rangeName.toLowerCase();
  const totMins = Math.round(sum.secs / 60);
  const totalLabel = totMins < 120 ? { n: totMins, unit: 'min' } : { n: String(Math.round(totMins / 6) / 10), unit: 'h' };
  const elapsed = range === 'week' ? Math.round((TODAY - weekStart()) / 864e5) + 1 : range === 'month' ? TODAY.getDate() : Math.floor((TODAY - new Date(TODAY.getFullYear(), 0, 1)) / 864e5) + 1;
  const fa0 = firstActiveDay(ctx), sinceStart = fa0 ? Math.floor((TODAY - new Date(fa0 + 'T00:00:00')) / 864e5) + 1 : 0;
  const avgDay = totMins > 0 ? Math.round(totMins / Math.max(1, Math.min(elapsed, sinceStart || elapsed))) : null;
  // colours: red is now (today, this week, this month); green is the best one before it; the rest are ink
  const bestIdx = bars.reduce((k, d, i) => i < curIdx && d.v > 0 && (k < 0 || d.v > bars[k].v) ? i : k, -1);
  const chartMax = Math.max(1, ...bars.map(d => d.v), range === 'week' && target ? target * 60 * 1.25 : 0);
  const targetTop = range === 'week' && target ? target * 60 / chartMax * 100 : null;
  const DAYNAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const barName = (i) => range === 'week' ? DAYNAMES[i] : range === 'month' ? `Week ${i + 1}` : new Date(TODAY.getFullYear(), i, 1).toLocaleDateString(undefined, { month: 'long' });
  const shortTime = (v) => { const m = Math.round(v / 60); return m === 0 ? '0' : m < 60 ? `${m}m` : `${Math.round(m / 6) / 10}h`; };
  const cheer = range === 'year'
    ? (() => {
        // pace counts from when you started (this year's first recorded day, not January 1), and only
        // once there are two weeks to judge by; before that there's no ahead/behind to show
        const y0 = new Date(TODAY.getFullYear(), 0, 1), y1 = new Date(TODAY.getFullYear(), 11, 31);
        const f = firstActiveDay(ctx), from = f && new Date(f + 'T00:00:00') > y0 ? new Date(f + 'T00:00:00') : y0;
        const gone = Math.floor((TODAY - from) / 864e5) + 1, span = Math.floor((y1 - from) / 864e5) + 1;
        const judged = !!f && gone >= 14;
        const exp = judged ? life.goal * gone / span : null; const diff = judged ? life.books - exp : 0;
        return { title: `${life.books} of ${life.goal} books this year`, sub: life.books >= life.goal ? 'Goal reached. Anything more is a bonus.' : `${life.goal - life.books} to go.${!judged ? '' : Math.abs(diff) < 0.5 ? ' Right on pace.' : diff > 0 ? ` ${diff.toFixed(1)} books ahead of pace.` : ` ${(-diff).toFixed(1)} books behind pace.`}`, pct: (life.books / life.goal) * 100, marker: judged ? (exp / life.goal) * 100 : null, edit: true }; })()
    : (() => {
        const word = range === 'week' ? 'this week' : 'this month', last = R.prevLabel;
        const d = sum.pages - R.prev;
        const sub = sum.pages === 0 && R.prev === 0 ? 'Pages you read or log will show up here.'
          : R.prev === 0 ? 'Your first stretch of history. Keep it going.'
          : d > 0 ? `${d} more than ${last}. Keep it going.` : d === 0 ? `Same as ${last}.` : `${-d} fewer than ${last}.`;
        return { title: `${sum.pages.toLocaleString()} ${sum.pages === 1 ? 'page' : 'pages'} ${word}`, sub, pct: R.prev ? Math.min(100, (sum.pages / (R.prev * 1.2)) * 100) : sum.pages ? 100 : 0 };
      })();

  return (
    <div style={SCREEN_PAD}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 16 }}>
        <h1 style={H1}>Progress</h1>
        {set.size > 0 && <IconBtn name="share" label="Share your streak card" onClick={() => go('streak')} />}
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[['week', 'This week'], ['month', 'This month'], ['year', 'This year']].map(([k, l]) => <Chip key={k} on={range === k} onClick={() => pickRange(k)}>{l}</Chip>)}
      </div>

      <div key={range} style={{ animation: 'fadeUp .28s cubic-bezier(.2,.8,.2,1)' }}>
        {life.streak > 0 && (
        <button onClick={() => go('streak')} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', cursor: 'pointer', padding: 16, borderRadius: 'var(--card-radius)', marginBottom: 12, background: 'var(--sage)', border: 'none', color: '#fff' }}>
          <div style={{ width: 46, height: 46, borderRadius: 999, background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="flame" size={24} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 20, letterSpacing: -0.3 }}>{life.streak}-day streak</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, opacity: 0.85, marginTop: 2 }}>{life.streak >= life.longest ? 'Your longest yet' : `Best is ${plural(life.longest, 'day')}`}</div>
          </div>
          <span style={{ height: 32, padding: '0 14px', borderRadius: 999, background: '#fff', color: 'var(--sage)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center' }}>Share card</span>
        </button>
        )}

        <PCard>
          <PHead title="Goal calendar" sub={metDays != null ? `${metDays}/${span} goal days` : range === 'year' ? `${TODAY.getFullYear()} · days goal met` : null} />
          <GoalCalendar range={range} ctx={ctx} />
        </PCard>

        {range === 'year' && (
          <PCard>
            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15.5, color: 'var(--ink)', letterSpacing: -0.2 }}>{cheer.title}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.4 }}>{cheer.sub}</div>
            <div style={{ marginTop: 12, position: 'relative' }}>
              <ProgressBar value={cheer.pct} height={6} />
              {cheer.marker != null && <div title="Where you should be today" style={{ position: 'absolute', left: `${Math.min(100, cheer.marker)}%`, top: -3, width: 2, height: 12, borderRadius: 1, background: 'var(--ink)' }} />}
            </div>
            <TextBtn onClick={() => openModal(<YearGoalSheet close={closeModal} value={life.goal} done={life.books} onSave={v => update({ yearGoal: v })} />)} style={{ padding: 0, marginTop: 12, color: 'var(--ink)' }}>Change goal</TextBtn>
          </PCard>
        )}

        {/* time: a track per day (week), week (month) or month (year), filling from the bottom */}
        <SectionHead title="Time invested" style={{ marginTop: 8 }} />
        <PCard style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 14, fontFamily: 'var(--font-ui)' }}>
            <span style={{ fontSize: 13.5, color: 'var(--ink-2)' }}><b style={{ fontWeight: 600, fontSize: 22, color: 'var(--ink)', letterSpacing: -0.4 }}>{totalLabel.n}</b> {totalLabel.unit} {rangeWord}</span>
            {/* with a dashed line on the chart, this names it (your daily average, or your plans' daily target) */}
            {targetTop != null
              ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}><span style={{ width: 14, borderTop: '1.5px dashed var(--ink-3)' }} />{tm.hasAvg ? 'Daily average' : 'Daily target'} <b style={{ fontWeight: 600, color: 'var(--ink)' }}>{target} min</b></span>
              : avgDay != null && <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>{avgDay} min a day on average</span>}
          </div>
          <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${bars.length}, 1fr)`, gap: range === 'year' ? 4 : 8, alignItems: 'end' }}>
            {bars.map((d, i) => {
              const future = i > curIdx, cur = i === curIdx, on = anyBar && selIdx === i && !future;
              const h = d.v ? Math.max(6, d.v / chartMax * 100) : 0;
              const fill = cur ? 'var(--sage)' : i === bestIdx ? READ_GREEN : 'var(--ink)';
              return (
                <button key={i} onClick={() => !future && setSel(i)} aria-label={`${barName(i)}: ${fmtTime(d.v)}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: 0, cursor: future ? 'default' : 'pointer', minWidth: 0 }}>
                  <span style={{ height: 14, fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 600, color: cur ? 'var(--sage)' : 'var(--ink-2)', whiteSpace: 'nowrap' }}>{future ? '' : shortTime(d.v)}</span>
                  <div style={{ position: 'relative', width: '100%', maxWidth: 30, height: 100, borderRadius: 10, background: future ? 'transparent' : 'var(--fill)', border: future ? '1px solid var(--line)' : 'none', boxSizing: 'border-box', overflow: 'hidden', outline: on && !cur ? '1.5px solid var(--ink)' : 'none', outlineOffset: 1 }}>
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${h}%`, background: fill, borderRadius: 10, transformOrigin: 'bottom', animation: `barRise .5s cubic-bezier(.2,.8,.2,1) ${i * 0.03}s both` }} />
                  </div>
                  <span style={{ fontFamily: 'var(--font-ui)', fontSize: range === 'year' ? 9.5 : 11, fontWeight: cur ? 600 : 500, color: cur ? 'var(--sage)' : 'var(--ink-3)' }}>{range === 'year' ? d.m[0] : d.m}</span>
                </button>
              );
            })}
            {targetTop != null && (
              <div style={{ position: 'absolute', left: 0, right: 0, top: 20 + (100 - targetTop), borderTop: '1.5px dashed var(--ink-3)', pointerEvents: 'none' }}>
                <span style={{ position: 'absolute', right: 0, top: -16, fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 600, color: 'var(--ink-2)', background: 'var(--surface)', padding: '0 2px' }}>{target}m</span>
              </div>
            )}
          </div>
          {/* the key: what the colors and the dashed line mean */}
          {anyBar && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 12, fontFamily: 'var(--font-ui)', fontSize: 11.5, color: 'var(--ink-2)' }}>
              <LegendDot color="var(--sage)" label={range === 'week' ? 'Today' : range === 'month' ? 'This week' : 'This month'} />
              {bestIdx >= 0 && <LegendDot color={READ_GREEN} label={range === 'week' ? 'Best day' : range === 'month' ? 'Best week' : 'Best month'} />}
              <LegendDot color="var(--ink)" label={range === 'week' ? 'Other days' : range === 'month' ? 'Other weeks' : 'Other months'} />
            </div>
          )}
          <div key={range + selIdx} style={{ marginTop: 12, fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', animation: 'fadeUp .25s' }}>
            {anyBar ? <>{barName(selIdx)} &middot; {fmtTime(selBar.v)}{selBar.top && <> &middot; Mostly <i style={{ color: 'var(--ink)', fontWeight: 600 }}>{selBar.top}</i></>}</>
              : <>No reading time yet. Open a book in the reader and it&rsquo;s counted here.</>}
          </div>
        </PCard>


        {/* today's minutes (This week only), against a real target only: your daily average, or your time-based plans */}
        {range === 'week' && <PCard style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px' }}>
          {target && tm.mins > 0 && tm.mins >= target
            ? <div key="hit" style={{ width: 36, height: 36, borderRadius: 999, background: READ_GREEN, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, animation: 'pop .4s cubic-bezier(.2,1.4,.4,1)' }}><Icon name="check" size={20} weight="bold" /></div>
            : <Ring value={target ? Math.min(100, tm.mins / Math.max(1, target) * 100) : 0} size={36} stroke={4}><Icon name="clock" size={14} style={{ color: 'var(--ink)' }} /></Ring>}
          <div style={{ flex: 1, fontFamily: 'var(--font-ui)' }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{tm.mins} min today</div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 1 }}>
              {!target ? 'Your daily average shows after a day of reading'
                : !tm.hasAvg ? (tm.mins >= minTarget ? `Past today’s ${minTarget}-minute target` : `${minTarget - tm.mins} min to today’s ${minTarget}-minute target`)
                : tm.diff > 0 ? <><b style={{ color: READ_GREEN, fontWeight: 600 }}>+{tm.diff} min</b> over your daily average</>
                : tm.diff === 0 ? 'Right on your daily average'
                : <>{-tm.diff} min under your daily average of {tm.avg}</>}
            </div>
          </div>
        </PCard>}

        {/* this week / month / year: three figures as rows */}
        <SectionHead title={rangeName} style={{ marginTop: 8 }} />
        <div style={{ borderRadius: 'var(--card-radius)', background: 'var(--fill)', padding: '2px 14px' }}>
          {[['pages', 'Pages read', sum.pages.toLocaleString()], ['clock', 'Time reading', tp.n, tp.short], ['bookCheck', 'Books finished', sum.books]].map(([ic, l, v, u], k) => (
            <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 48, borderBottom: k < 2 ? '1px solid var(--line)' : 'none' }}>
              <span style={{ width: 30, height: 30, borderRadius: 999, background: 'var(--surface)', color: 'var(--ink-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={ic} size={16} /></span>
              <span style={{ flex: 1, fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 14, color: 'var(--ink-2)' }}>{l}</span>
              <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 18, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums', letterSpacing: -0.3 }}>{v}{u ? <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)' }}> {u}</span> : null}</span>
            </div>
          ))}
        </div>
        {range !== 'year' && <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-2)', margin: '8px 2px 0' }}>{cheer.sub}</div>}

        <SectionHead title="Reading habits" style={{ marginTop: SP.section }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={bento}>
            <StatHead icon="bolt" label="Velocity" />
            {/* no figure until it's real: a dash, no unit */}
            <div style={{ ...bigNum, color: pace.pph != null ? 'var(--ink)' : 'var(--ink-3)' }}>{pace.pph != null ? <>{pace.pph}<span style={unit}> pg/hr</span></> : '–'}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 8 }}>{pace.pph != null ? 'Pages per hour in the reader' : 'Shows after 10 minutes in the reader'}</div>
          </div>
          <div style={bento}>
            <StatHead icon="clock" label="Endurance" />
            <div style={{ ...bigNum, color: pace.session != null ? 'var(--ink)' : 'var(--ink-3)' }}>{pace.session != null ? <>{pace.session}<span style={unit}> min</span></> : '–'}</div>
            <div style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--ink-2)', marginTop: 8 }}>{pace.session != null ? 'Average session length' : 'Shows after your first session'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const bento = { padding: 16, borderRadius: 16, background: 'var(--fill)' };
const bigNum = { fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 30, color: 'var(--ink)', lineHeight: 1, letterSpacing: -0.8 };
const unit = { fontSize: 14, fontWeight: 500, color: 'var(--ink-2)', letterSpacing: 0 };

function PCard({ children, style = {} }) {
  return <div style={{ padding: 16, borderRadius: 'var(--card-radius)', background: 'var(--surface)', border: '1px solid var(--line)', marginBottom: 12, ...style }}>{children}</div>;
}
function PHead({ title, sub }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
      <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15.5, color: 'var(--ink)' }}>{title}</span>
      {sub && <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, color: 'var(--ink-3)' }}>{sub}</span>}
    </div>
  );
}
function StatHead({ icon, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, color: 'var(--ink-2)' }}>
      <Icon name={icon} size={16} />
      <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 500, fontSize: 12.5 }}>{label}</span>
    </div>
  );
}

Object.assign(window, { freeBooks, bookPagesToday, activeBooks, TodayCard, TodayScreen, ProgressScreen, H1, SCREEN_PAD });
