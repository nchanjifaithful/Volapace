// Highlight colours and geometry (page-relative rects, merged into one bar per line).

// Highlighter colours (older highlights saved as "red" show as pink)
export const HL_KEYS = ['yellow', 'orange', 'green', 'blue', 'purple', 'pink'];

export const HL_NAMES = { yellow: 'Yellow', orange: 'Orange', green: 'Green', blue: 'Blue', purple: 'Purple', pink: 'Pink' };

export const HL_COLORS = { yellow: 'rgba(255,214,0,0.45)', orange: 'rgba(255,149,0,0.34)', green: 'rgba(52,199,89,0.32)', blue: 'rgba(10,132,255,0.24)', purple: 'rgba(175,82,222,0.26)', pink: 'rgba(255,45,135,0.24)', red: 'rgba(255,45,135,0.24)' };

export const HL_SWATCH = { yellow: '#FFD600', orange: '#FF9500', green: '#34C759', blue: '#0A84FF', purple: '#AF52DE', pink: '#FF2D87', red: '#FF2D87' };

// Selection rectangles (0–1 of the page) → one clean bar per line. A text layer gives a ragged pile of
// rects (one per span, overlapping, uneven heights) that look striped when drawn; rects on the same line
// are joined, gaps between words are bridged, and every bar takes the line's full height.
// aspect = page height / width, so gaps are compared in the same units as the line height.
export function lineRects(rects, aspect = 1.4) {
  const rs = (rects || []).filter(r => r[2] > 0 && r[3] > 0).map(r => [...r]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const lines = [];
  for (const r of rs) {
    const mid = r[1] + r[3] / 2;
    const L = lines.find(l => mid > l.top && mid < l.bot && r[3] < (l.bot - l.top) * 2.2 && (l.bot - l.top) < r[3] * 2.2);
    if (L) { L.items.push(r); L.top = Math.min(L.top, r[1]); L.bot = Math.max(L.bot, r[1] + r[3]); }
    else lines.push({ top: r[1], bot: r[1] + r[3], items: [r] });
  }
  const out = [];
  for (const l of lines) {
    const h = l.bot - l.top, gap = h * aspect * 0.9;
    let cur = null;
    for (const r of l.items.sort((a, b) => a[0] - b[0])) {
      if (cur && r[0] <= cur[1] + gap) cur[1] = Math.max(cur[1], r[0] + r[2]);
      else { if (cur) out.push([cur[0], l.top, cur[1] - cur[0], h]); cur = [r[0], r[0] + r[2]]; }
    }
    if (cur) out.push([cur[0], l.top, cur[1] - cur[0], h]);
  }
  return out;
}

export const HL_FRESH = 1500; // a highlight made in the last moment sweeps in
