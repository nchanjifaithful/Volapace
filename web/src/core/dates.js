// Calendar days and date formatting. Every date is a local calendar day on the phone.

import { TODAY } from './platform.js';

export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export const WDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export const fmtDate = (d) => `${WDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;

export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fmt12 = (hm) => { const [h, m] = hm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

export const sameDay = (a, b) => a.toDateString() === b.toDateString();

export const mondayOf = (d) => shiftDay(d, -((d.getDay() + 6) % 7));

export const shortRange = (a, b) => a.getMonth() === b.getMonth() ? `${MONTHS[a.getMonth()]} ${a.getDate()}–${b.getDate()}` : `${MONTHS[a.getMonth()]} ${a.getDate()}–${MONTHS[b.getMonth()]} ${b.getDate()}`;

export const shortDate = (d) => d.toDateString() === TODAY.toDateString() ? 'today' : `${MONTHS[d.getMonth()]} ${d.getDate()}`;

// A date as 'YYYY-MM-DD' (local time), and the date n days away
export const dayISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const shiftDay = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 'HH:MM' ↔ minutes since midnight (toHM rounds to 15 minutes)
export const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

export const toHM = (n) => { n = ((Math.round(n / 15) * 15) % 1440 + 1440) % 1440; return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
