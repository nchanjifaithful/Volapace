// Number, time and word formatting shared by the screens.

// "1 page", "3 pages": a count with its word in the right form
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export const hrs = (s) => { const h = s / 3600; return h >= 10 ? Math.round(h) : Math.round(h * 10) / 10; };

// Reading time, minutes first: under an hour it's minutes ("25 min"), then hours and minutes
// ("1 h 20 min"), and whole hours once it's 10 hours or more.
export function timeParts(s) {
  const m = Math.round((s || 0) / 60);
  if (m < 60) return { n: String(m), unit: m === 1 ? 'minute' : 'minutes', short: 'min' };
  const h = Math.floor(m / 60), r = m % 60;
  if (h >= 10 || r === 0) return { n: String(Math.round(m / 60)), unit: 'hours', short: 'h' };
  return { n: `${h}h ${r}m`, unit: 'reading', short: '' };
}

export const fmtTime = (s) => { const m = Math.round((s || 0) / 60); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return h >= 10 || !r ? `${Math.round(m / 60)} h` : `${h} h ${r} min`; };
