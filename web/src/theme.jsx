// theme.jsx — Volapace shared design tokens, icons, and UI atoms
// Exports to window. Load after React/Babel, before screens.

const FONT_UI = 'var(--font-ui)';

// ─────────────────────────────────────────────────────────────
// Icons — one system for the whole app.
// • Drawn on a 24-unit grid, content inside a 20-unit live area (2 units of padding).
// • Outline only, round caps and joins, 2-unit corner radius; solid fill only for dots and "on" states.
// • The line weight is set in screen pixels, not grid units, so a 14 px icon looks as heavy as a 24 px
//   one: about 1.75 px at 24 px, never thinner than 1.3 px. weight="bold" (×1.35) marks emphasis:
//   ticks inside filled circles and the active tab.
// • Sizes come from one scale: 12 · 14 · 16 · 18 · 20 · 24 · 28 · 32 (10 inside tiny badges only).
// ─────────────────────────────────────────────────────────────
const ICON_PATHS = {
  // actions
  check: <path d="M5 12.5l4.5 4.5L19 7.5"/>,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  flag: <path d="M6 20.5V4m0 0h11l-2.5 4.25L17 12.5H6"/>,
  minus: <path d="M5 12h14"/>,
  edit: <><path d="M15.2 4.8l4 4L9 19H5v-4z"/><path d="M13 7l4 4"/></>,
  trash: <><path d="M4.5 7h15M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.5 7l.8 11.6A1.5 1.5 0 0 0 8.8 20h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7M10 11v5M14 11v5"/></>,
  search: <><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></>,
  star: <path d="M12 3.8l2.55 5.17 5.7.83-4.12 4.02.97 5.68L12 16.82l-5.1 2.68.97-5.68L3.75 9.8l5.7-.83z"/>,
  starOn: <path d="M12 3.8l2.55 5.17 5.7.83-4.12 4.02.97 5.68L12 16.82l-5.1 2.68.97-5.68L3.75 9.8l5.7-.83z" fill="currentColor"/>,
  highlighter: <><path d="M14.8 4.2l5 5-7.6 7.6-5-5z"/><path d="M7.2 11.8l-1.4 1.4v3l-2 2h4.6l1.8-1.8M13 20h7"/></>,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></>,
  selectAll: <><path d="M4.5 8V6A1.5 1.5 0 0 1 6 4.5h2M16 4.5h2A1.5 1.5 0 0 1 19.5 6v2M19.5 16v2a1.5 1.5 0 0 1-1.5 1.5h-2M8 19.5H6A1.5 1.5 0 0 1 4.5 18v-2"/><path d="M8.5 9.5h7M8.5 12h7M8.5 14.5h4.5"/></>,
  speaker: <><path d="M4.5 9.5h3L12 5.5v13l-4.5-4h-3z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></>,
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="2"/>,
  share: <><circle cx="6.5" cy="12" r="2.5"/><circle cx="17" cy="6.5" r="2.5"/><circle cx="17" cy="17.5" r="2.5"/><path d="M8.7 10.8l6.1-3.1M8.7 13.2l6.1 3.1"/></>,
  download: <><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5"/><path d="M4.5 15.5V18a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5"/></>,
  upload: <><path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5"/><path d="M4.5 15.5V18a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5"/></>,
  refresh: <><path d="M19.4 9A8 8 0 1 0 20 13"/><path d="M20 4.5V9h-4.5"/></>,
  play: <path d="M8 5.5v13l10-6.5z"/>,
  pause: <path d="M9 5.5v13M15 5.5v13"/>,
  camera: <><path d="M4 8.5a2 2 0 0 1 2-2h1.8L9 4.5h6l1.2 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/></>,
  scan: <path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5M4 12h16"/>,
  // navigation
  arrowLeft: <path d="M19 12H5m0 0l6-6m-6 6l6 6"/>,
  arrowRight: <path d="M5 12h14m0 0l-6-6m6 6l-6 6"/>,
  chevronDown: <path d="M6 9l6 6 6-6"/>,
  chevronRight: <path d="M9 6l6 6-6 6"/>,
  more: <><circle cx="6" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none"/></>,
  list: <><path d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20"/><circle cx="5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="5" cy="17.5" r="1.2" fill="currentColor" stroke="none"/></>,
  grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></>,
  sliders: <><path d="M4 8h8.5M17.5 8H20M4 16h2.5M11.5 16H20"/><circle cx="15" cy="8" r="2.5"/><circle cx="9" cy="16" r="2.5"/></>,
  // tabs and places
  home: <path d="M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>,
  chart: <><path d="M4 4v15a1 1 0 0 0 1 1h15"/><path d="M8.5 16v-4M12.5 16V8M16.5 16v-6"/></>,
  note: <><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5V14l-6 6H6.5A1.5 1.5 0 0 1 5 18.5z"/><path d="M13 20v-4.5a1.5 1.5 0 0 1 1.5-1.5H19M8.5 8.5h7M8.5 11.5h4"/></>,
  library: <><rect x="3.5" y="4" width="4" height="16" rx="1"/><rect x="9.5" y="4" width="4" height="16" rx="1"/><path d="M15.2 5.6l2.9-.8 3.4 14.6-2.9.8z"/></>,
  user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></>,
  // reading
  book: <><path d="M12 6.5C10 5 7.3 4.5 3.5 4.6v13.6c3.8-.1 6.5.4 8.5 1.9 2-1.5 4.7-2 8.5-1.9V4.6C16.7 4.5 14 5 12 6.5z"/><path d="M12 6.5v13.6"/></>,
  bookCheck: <><path d="M5.5 18V5.5a2 2 0 0 1 2-2H19v14H7.5a2 2 0 0 0-2 2 2 2 0 0 0 2 2H19"/><path d="M9.5 10.5l2 2 3.5-4"/></>,
  pages: <><path d="M7 3.5h6.5L18.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M13.5 3.5v5h5M8.5 13h7M8.5 16.5h4.5"/></>,
  paper: <><rect x="5.5" y="3.5" width="13" height="17" rx="2"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/></>,
  bookmark: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>,
  bookmarkOn: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" fill="currentColor"/>,
  headphones: <><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="13.5" width="4" height="6.5" rx="1.5"/><rect x="16.5" y="13.5" width="4" height="6.5" rx="1.5"/></>,
  // time and goals
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></>,
  bell: <><path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4.5 1.8 6 1.8 6H4.7s1.8-1.5 1.8-6z"/><path d="M10 19.5a2 2 0 0 0 4 0"/></>,
  flame: <path d="M12 3c.6 3 2.8 4.6 4.5 6.8A7.2 7.2 0 0 1 18 14.2a6 6 0 0 1-12 0c0-2.4 1.1-4.2 2.6-5.5.2 1.9 1 3.1 2.4 3.5C10.3 9.2 10.6 5.9 12 3z"/>,
  target: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></>,
  bolt: <path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12z"/>,
  award: <><circle cx="12" cy="9" r="5"/><path d="M8.6 12.7L7 20.5l5-2.5 5 2.5-1.6-7.8"/></>,
  sparkle: <path d="M12 4l1.9 6.1L20 12l-6.1 1.9L12 20l-1.9-6.1L4 12l6.1-1.9z"/>,
  // settings and system
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/></>,
  moon: <path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z"/>,
  contrast: <><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/></>,
  info: <><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r="1.1" fill="currentColor" stroke="none"/></>,
  lock: <><rect x="5.5" y="10.5" width="13" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></>,
};
const ICON_SCALE = [10, 12, 14, 16, 18, 20, 24, 28, 32]; // 10 only inside tiny badges
const snapIcon = (n) => ICON_SCALE.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
function Icon({ name, size = 24, weight = 'regular', style = {} }) {
  const px = (size >= 12 ? Math.max(1.3, size * 0.073) : size * 0.11) * (weight === 'bold' ? 1.35 : 1); // line weight in screen pixels
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={+(px * 24 / size).toFixed(3)} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0, ...style }}>
      {ICON_PATHS[name] || null}
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────
// Primary / secondary buttons
// ─────────────────────────────────────────────────────────────
// size 'sm' is for actions inside cards and bars (36 high); the default is the page-level button (52)
function Button({ children, onClick, variant = 'primary', size, icon, full, style = {}, disabled }) {
  const sm = size === 'sm';
  const [press, setPress] = React.useState(false);
  const base = {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
    fontFamily: FONT_UI, fontWeight: 600, fontSize: sm ? 13.5 : 16, letterSpacing: -0.2, whiteSpace: 'nowrap',
    height: sm ? 36 : 52, padding: sm ? '0 14px' : '0 24px', borderRadius: 999, border: 'none', cursor: 'pointer',
    width: full ? '100%' : undefined, boxSizing: 'border-box',
    transition: 'transform .14s cubic-bezier(.2,.8,.2,1)',
    transform: press ? 'scale(0.975)' : 'scale(1)',
    opacity: disabled ? 0.45 : 1, pointerEvents: disabled ? 'none' : 'auto',
    WebkitTapHighlightColor: 'transparent', userSelect: 'none',
  };
  const variants = {
    primary: { background: 'var(--ink)', color: 'var(--cream)', boxShadow: 'none' },
    accent: { background: 'var(--sage)', color: '#fff', boxShadow: 'none' },
    soft: { background: 'var(--fill)', color: 'var(--ink)', boxShadow: 'none' },
    outline: { background: 'transparent', color: 'var(--ink)', boxShadow: 'inset 0 0 0 1.5px var(--line)' },
    // on the red feature card: white solid, or white outline
    onAccent: { background: '#fff', color: 'var(--sage)', boxShadow: 'none' },
    onAccentOutline: { background: 'transparent', color: '#fff', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.8)' },
  };
  return (
    <button onClick={onClick} disabled={disabled}
      onPointerDown={() => setPress(true)} onPointerUp={() => setPress(false)} onPointerLeave={() => setPress(false)}
      style={{ ...base, ...variants[variant], ...style }}>
      {icon && <Icon name={icon} size={sm ? 16 : 20} />}
      {children}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Card
// ─────────────────────────────────────────────────────────────
function Card({ children, style = {}, pad = 16, ...rest }) {
  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--line)',
      borderRadius: 'var(--card-radius)', padding: pad,
      boxShadow: 'var(--shadow-card)', boxSizing: 'border-box', ...style,
    }} {...rest}>{children}</div>
  );
}

// ─────────────────────────────────────────────────────────────
// Toggle switch (iOS style, sage when on)
// ─────────────────────────────────────────────────────────────
function Toggle({ on, onChange, label }) {
  return (
    <button role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)} style={{
      width: 50, height: 30, borderRadius: 999, border: 'none', cursor: 'pointer', padding: 0,
      background: on ? 'var(--sage)' : 'var(--track-off)',
      position: 'relative', transition: 'background .22s cubic-bezier(.2,.8,.2,1)',
      flexShrink: 0, WebkitTapHighlightColor: 'transparent',
    }}>
      <span style={{
        position: 'absolute', top: 2, left: 2, width: 26, height: 26, borderRadius: 999,
        background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
        transform: on ? 'translateX(20px)' : 'translateX(0)',
        transition: 'transform .22s cubic-bezier(.2,.8,.2,1)',
      }} />
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Progress bar
// ─────────────────────────────────────────────────────────────
function ProgressBar({ value, height = 6, track = 'var(--track-off)', fill = 'var(--sage)' }) {
  return (
    <div style={{ height, borderRadius: 999, background: track, overflow: 'hidden', width: '100%' }}>
      <div style={{
        height: '100%', width: `${Math.max(0, Math.min(100, value))}%`, background: fill,
        borderRadius: 999, transition: 'width .5s cubic-bezier(.2,.8,.2,1)',
      }} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Progress ring (Apple Watch style)
// ─────────────────────────────────────────────────────────────
function Ring({ value, size = 92, stroke = 10, color = 'var(--sage)', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ width: size, height: size, position: 'relative' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--track-off)" strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, value/100))}
          style={{ transition: 'stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        {children}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Eyebrow label
// ─────────────────────────────────────────────────────────────
function Eyebrow({ children, style = {} }) {
  return <div style={{
    fontFamily: FONT_UI, fontWeight: 500, fontSize: 13.5, letterSpacing: 0,
    color: 'var(--ink-2)', ...style,
  }}>{children}</div>;
}

// Section header: title + optional action ("See all")
function SectionHead({ title, action, onAction, style = {} }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12, ...style }}>
      <span style={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 17, color: 'var(--ink)', letterSpacing: -0.2 }}>{title}</span>
      {action && (onAction
        ? <button onClick={onAction} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: FONT_UI, fontWeight: 500, fontSize: 13.5, color: 'var(--ink-2)' }}>{action}</button>
        : <span style={{ fontFamily: FONT_UI, fontSize: 13.5, color: 'var(--ink-3)' }}>{action}</span>)}
    </div>
  );
}

// Spacing: one 4-point scale (2 · 4 · 8 · 12 · 16 · 20 · 24 · 32; 6 / 10 / 14 only for tight inner
// pairs such as icon-to-label). Layout rhythm: 20 page edge · 16 inside cards (20 for a hero card) ·
// 12 between stacked cards (10 between tiles in a grid) · 20 between sections, 12 under a section heading.
const SP = { edge: 20, card: 16, hero: 20, stack: 12, tile: 10, section: 20, head: 12 };

// Pill chip (black when on, light fill when off)
function Chip({ on, children, onClick, style = {} }) {
  return (
    <button onClick={onClick} style={{
      flexShrink: 0, height: 36, padding: '0 16px', borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
      fontFamily: FONT_UI, fontWeight: 500, fontSize: 14, border: on ? '1px solid var(--ink)' : '1px solid var(--line)',
      background: on ? 'var(--ink)' : 'var(--fill)', color: on ? 'var(--cream)' : 'var(--ink)',
      transition: 'background .18s, color .18s, border-color .18s', ...style,
    }}>{children}</button>
  );
}

// Round icon button (light fill)
function IconBtn({ name, onClick, size = 44, dark, label, style = {} }) {
  return (
    <button onClick={onClick} aria-label={label || name} title={label} style={{
      width: size, height: size, borderRadius: 999, border: dark ? 'none' : '1px solid var(--line)', cursor: 'pointer', flexShrink: 0,
      background: dark ? 'var(--ink)' : 'var(--fill)', color: dark ? 'var(--cream)' : 'var(--ink)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', ...style,
    }}><Icon name={name} size={snapIcon(size * 0.46)} /></button>
  );
}

// The back button on every pushed screen
const BackBtn = ({ onClick, style }) => <IconBtn name="arrowLeft" label="Back" size={40} onClick={onClick} style={style} />;

// Segmented switch: one look everywhere (fill track with a hairline, ink pill for the choice).
// options: [[key, label, icon?], ...]; label may be omitted for icon-only options.
function Segmented({ options, value, onChange, size, style = {} }) {
  const h = size === 'sm' ? 32 : 36;
  return (
    <div role="tablist" style={{ display: 'flex', padding: 3, borderRadius: 999, background: 'var(--fill)', border: '1px solid var(--line)', ...style }}>
      {options.map(([k, l, ic, aria]) => {
        const on = value === k;
        return (
          <button key={k} role="tab" aria-selected={on} aria-label={aria || (typeof l === 'string' ? l : undefined)} onClick={() => onChange(k)} style={{
            flex: l ? 1 : '0 0 auto', minWidth: l ? 0 : h + 8, height: h, padding: '0 10px', borderRadius: 999, border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, whiteSpace: 'nowrap',
            fontFamily: FONT_UI, fontWeight: on ? 600 : 500, fontSize: 13.5, background: on ? 'var(--ink)' : 'transparent', color: on ? 'var(--cream)' : 'var(--ink-2)',
            transition: 'background .18s, color .18s',
          }}>{ic && <Icon name={ic} size={16} />}{l}</button>
        );
      })}
    </div>
  );
}

// Quiet text action under a form or at the top right (Skip, Just read, Change pace)
function TextBtn({ children, onClick, style = {} }) {
  return <button onClick={onClick} style={{ border: 'none', background: 'none', padding: 8, cursor: 'pointer', fontFamily: FONT_UI, fontWeight: 600, fontSize: 14, color: 'var(--ink-2)', ...style }}>{children}</button>;
}

// Search field (tappable)
function SearchBar({ placeholder = 'Search books or authors', onClick, style = {} }) {
  return (
    <button onClick={onClick} style={{
      width: '100%', height: 48, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--fill)', cursor: 'pointer',
      display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', color: 'var(--ink-3)', textAlign: 'left', ...style,
    }}>
      <Icon name="search" size={20} />
      <span style={{ fontFamily: FONT_UI, fontSize: 15, color: 'var(--ink-3)' }}>{placeholder}</span>
    </button>
  );
}

// Horizontal scroller — clipped to the page's content edges (never bleeds to the phone edge)
function HScroll({ children, gap = 12, style = {} }) {
  return (
    <div style={{ display: 'flex', gap, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', padding: '2px 0 4px', borderRadius: 2, ...style }}>
      {children}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Confetti burst
// ─────────────────────────────────────────────────────────────
function fireConfetti(host) {
  const colors = ['#D90429', '#141414', '#9A031E', '#C9C9C9', '#FFFFFF', '#6B6B6B'];
  const N = 80;
  for (let i = 0; i < N; i++) {
    const el = document.createElement('div');
    const size = 6 + Math.random() * 7;
    el.style.cssText = `position:absolute;top:38%;left:50%;width:${size}px;height:${size*0.6}px;
      background:${colors[i % colors.length]};border-radius:2px;pointer-events:none;z-index:200;
      will-change:transform,opacity;`;
    host.appendChild(el);
    const angle = (Math.PI * 2 * i) / N + (Math.random() - 0.5);
    const vel = 120 + Math.random() * 200;
    const dx = Math.cos(angle) * vel;
    const dy = Math.sin(angle) * vel - 120;
    const rot = (Math.random() - 0.5) * 720;
    el.animate([
      { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 380}px)) rotate(${rot}deg)`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
  }
}

// "1 page", "3 pages": a count with its word in the right form
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

Object.assign(window, { plural, ICON_PATHS, ICON_SCALE, snapIcon,
  Icon, Button, Card, Toggle, ProgressBar, Ring, Eyebrow, SectionHead, Chip, IconBtn, BackBtn, Segmented, TextBtn, SearchBar, HScroll, fireConfetti, FONT_UI,
});
