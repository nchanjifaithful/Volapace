// Test books for the browser preview (dev builds only; the production build leaves this out).
// Open http://localhost:5178/?seed, or run __vpSeed() in the console. It adds PDFs with real text to the
// browser's book store and sets each one up for a case worth testing; other books are left alone.

import { dayISO, shiftDay } from '../core/dates.js';
import { clearBook } from '../core/library.js';
import { planSchedule } from '../core/plan.js';
import { TODAY } from '../core/platform.js';

export function installSeed() {
  if (window.VPNative) return;
  const iso = (n) => dayISO(shiftDay(TODAY, n));

  // A plain PDF with selectable text: `pages` pages of 30 numbered lines
  function makePdf(title, pages) {
    const objs = []; const add = (s) => { objs.push(s); return objs.length; };
    const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const esc = (t) => t.replace(/[\\()]/g, '\\$&');
    const contents = [];
    for (let p = 1; p <= pages; p++) {
      let s = `BT /F1 20 Tf 50 780 Td (${esc(title)} - page ${p}) Tj ET BT /F1 12 Tf 50 740 Td 22 TL `;
      for (let l = 1; l <= 30; l++) s += `(Page ${p}, line ${l}. Reading a few pages every day adds up to whole books.) Tj T* `;
      s += 'ET';
      contents.push(add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`));
    }
    const pagesObj = objs.length + pages + 1, kids = [];
    for (let p = 0; p < pages; p++) kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${contents[p]} 0 R >>`));
    add(`<< /Type /Pages /Kids [${kids.map(i => i + ' 0 R').join(' ')}] /Count ${pages} >>`);
    const cat = add(`<< /Type /Catalog /Pages ${pagesObj} 0 R >>`);
    let out = '%PDF-1.4\n'; const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${x}\n%%EOF`;
    return new TextEncoder().encode(out).buffer;
  }

  // A plan that started `ago` days back (no rest days), with the first `done` days finished on the given days
  const plan = ({ pages, days, ago, done = 0, doneOn = [], by }) => {
    const per = Math.floor(pages / days), dayDates = {}, read = [];
    for (let i = 0; i < done; i++) { dayDates[i] = iso(doneOn[i] != null ? doneOn[i] : -ago + i); }
    const sched = planSchedule({ pages, days });
    for (let i = 0; i < done; i++) for (let p = sched[i].from; p <= sched[i].to; p++) read.push(p);
    return { pages, days, ppd: Math.ceil(pages / days), doneDays: done, goalType: 'pages', mode: 'Casual', restDays: [], planStart: 0, planVer: 1, planDays: null,
      dayDates, bookDates: [...new Set(Object.values(dayDates))], readPages: read, countedPages: read, page: read.length + 1, planStartDate: iso(-ago), planAnchor: { date: iso(-ago), done: 0 },
      ...(by != null ? { planBy: iso(by) } : {}) };
  };

  const BOOKS = [
    { id: 'seed-catchup', title: 'Catch-Up Practice', author: '4 days behind', pages: 40, snap: plan({ pages: 40, days: 10, ago: 4 }) },
    { id: 'seed-behind1', title: 'One Day Behind', author: '1 day behind', pages: 30, snap: plan({ pages: 30, days: 10, ago: 3, done: 2 }) },
    { id: 'seed-ontrack', title: 'On Track Today', author: 'Plan starts today', pages: 30, snap: plan({ pages: 30, days: 10, ago: 0 }) },
    { id: 'seed-donetoday', title: 'Done for Today', author: 'Today finished', pages: 24, snap: plan({ pages: 24, days: 8, ago: 2, done: 3, doneOn: [-2, -1, 0] }) },
    { id: 'seed-deadline', title: 'Deadline and Rest Days', author: 'Finish date kept', pages: 60, snap: plan({ pages: 60, days: 12, ago: 0, by: 11 }) },
    { id: 'seed-free', title: 'Reading Without a Plan', author: 'No plan', pages: 20, snap: { pages: 20, page: 8, readPages: [1, 2, 3, 4, 5, 6, 7], countedPages: [1, 2, 3, 4, 5, 6, 7],
      highlights: [
        { id: 'h1', page: 2, text: 'Reading a few pages every day adds up to whole books.', rects: [[0.084, 0.16, 0.7, 0.016]], color: 'yellow', note: 'Keep this in mind', at: Date.now() - 864e5 * 2 },
        { id: 'h2', page: 3, text: 'Page 3, line 4. Reading a few pages every day', rects: [[0.084, 0.2, 0.5, 0.016]], color: 'green', note: '', at: Date.now() - 864e5 },
        { id: 'h3', page: 5, text: 'Page 5, line 2.', rects: [[0.084, 0.17, 0.2, 0.016]], color: 'pink', note: '', at: Date.now() },
      ], bookmarks: [4] } },
    { id: 'seed-saved', title: 'Saved for Later', author: 'Not started', pages: 16, snap: {} },
    { id: 'seed-paper', title: 'Paper Book Behind', author: '3 days behind', pages: 120, paper: true, snap: plan({ pages: 120, days: 12, ago: 3 }) },
    // more books being read: on plans, mid-way and up to date (today still to read)
    { id: 'seed-plan-a', title: 'Mid-Plan Novel', author: 'Plan, day 6 of 15', pages: 90, snap: plan({ pages: 90, days: 15, ago: 5, done: 5 }) },
    { id: 'seed-plan-b', title: 'Short Essays', author: 'Plan, day 3 of 6', pages: 36, snap: plan({ pages: 36, days: 6, ago: 2, done: 2 }) },
    { id: 'seed-plan-c', title: 'History of Paper', author: 'Plan, nearly done', pages: 50, snap: plan({ pages: 50, days: 10, ago: 8, done: 8 }) },
    // and without a plan, at different points
    { id: 'seed-free-b', title: 'Poems at Random', author: 'No plan, just started', pages: 24, snap: { pages: 24, page: 3, readPages: [1, 2], countedPages: [1, 2] } },
    { id: 'seed-free-c', title: 'Field Guide', author: 'No plan, half read', pages: 40, snap: { pages: 40, page: 21, readPages: Array.from({ length: 20 }, (_, i) => i + 1), countedPages: Array.from({ length: 20 }, (_, i) => i + 1) } },
    // long titles, long author names and a long book, to catch text running out of its card
    { id: 'seed-long-plan', title: 'The Remarkably Long and Winding History of Everything That Ever Happened in the Northern Hemisphere, Volume Two', author: 'Bartholomew Alexander Fitzgerald-Montgomery III and Contributors', pages: 640, snap: plan({ pages: 640, days: 90, ago: 6, done: 3 }) },
    { id: 'seed-long-free', title: 'Supercalifragilisticexpialidociousness: An Unbreakable Word in a Title', author: 'Anonymous', pages: 1200, snap: { pages: 1200, page: 437, readPages: Array.from({ length: 436 }, (_, i) => i + 1), countedPages: Array.from({ length: 436 }, (_, i) => i + 1) } },
    { id: 'seed-long-saved', title: 'A Field Guide to the Moss, Lichens, Liverworts and Hornworts of Damp Northern Woodlands', author: 'Dr. Penelope Winterbottom-Hargreaves', pages: 1, snap: {} },
    { id: 'seed-free-d', title: 'Letters Home', author: 'No plan, almost done', pages: 30, snap: { pages: 30, page: 28, readPages: Array.from({ length: 27 }, (_, i) => i + 1), countedPages: Array.from({ length: 27 }, (_, i) => i + 1) } },
  ];

  async function seed() {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('volapace-dev'); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = rej; });
    await new Promise((res, rej) => {
      const t = db.transaction('files', 'readwrite'), st = t.objectStore('files');
      BOOKS.filter(b => !b.paper).forEach((b, i) => st.put({ id: b.id, name: b.title + '.pdf', buf: makePdf(b.title, b.pages), pages: b.pages, cover: null, title: b.title, added: Date.now() - i * 1000 }, b.id));
      t.oncomplete = res; t.onerror = rej;
    });
    const now = Date.now();
    let old = []; try { old = JSON.parse(localStorage.getItem('vp_lib')) || []; } catch (e) {}
    const keep = old.filter(e => !BOOKS.some(b => b.id === e.id));
    const entries = BOOKS.map((b, i) => ({ id: b.id, file: b.paper ? undefined : b.title + '.pdf', title: b.title, author: b.author, pages: b.pages, cover: null, addedAt: now - i * 6e4, lastOpened: now - i * 6e4, metaTitle: true,
      ...(b.paper ? { paper: true } : {}), snap: { ...b.snap, title: b.title, author: b.author, bookId: b.id, hasPdf: !b.paper, pages: b.pages } }));
    put('vp_lib', JSON.stringify([...entries, ...keep]));
    // shared state: a 3-day streak (the last three days), no book open, the app past its intro
    const c = clearBook(JSON.parse(localStorage.getItem('vp_ctx') || '{}'));
    c.doneDates = [...new Set([...(c.doneDates || []), iso(-5), iso(-4), iso(-3), iso(-2), iso(-1), iso(0)])].sort();
    // the plan books' finished days, so the streak strip shows one, two and several books a day
    c.doneBooks = { ...(c.doneBooks || {}), [iso(-5)]: ['seed-plan-a'], [iso(-4)]: ['seed-plan-a', 'seed-plan-c'], [iso(-3)]: ['seed-plan-a', 'seed-plan-c'],
      [iso(-2)]: ['seed-donetoday', 'seed-plan-a', 'seed-plan-b', 'seed-plan-c'], [iso(-1)]: ['seed-donetoday', 'seed-plan-a', 'seed-plan-b', 'seed-plan-c'], [iso(0)]: ['seed-donetoday'] };
    put('vp_ctx', JSON.stringify(c));
    put('vp_intro', '1');
    location.replace(location.pathname);
  }
  // While seeding, the running app may not save anything (its open book or library list in memory would
  // otherwise be written back over the test data before the reload).
  const realSet = Storage.prototype.setItem;
  const put = (k, v) => realSet.call(localStorage, k, v);
  const hold = () => { Storage.prototype.setItem = function (k, v) { if (this === localStorage && /^vp_/.test(k)) return; return realSet.call(this, k, v); }; };
  window.__vpSeed = () => { hold(); return seed(); };
  if (/[?&]seed\b/.test(location.search)) { hold(); seed(); }
}
