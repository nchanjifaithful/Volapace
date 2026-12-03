// Full-screen phone layout and the tab bar. Content scrolls under a transparent status bar;
// screen padding uses --sat / --sab (status / navigation bar heights from the Android shell).

import React from 'react';
import { Icon } from './theme.jsx';

export function TabBar({ active, onNav }) {
  const tabs = [['home', 'Today', 'today'], ['chart', 'Progress', 'progress'], ['note', 'Notes', 'notes'], ['library', 'Library', 'library'], ['user', 'Profile', 'you']];
  return (
    <div style={{ padding: '10px 6px calc(var(--sab) + 12px)', background: 'var(--tabbar)', backdropFilter: 'blur(20px) saturate(160%)', WebkitBackdropFilter: 'blur(20px) saturate(160%)', borderTop: '1px solid var(--line)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-around' }}>
        {tabs.map(([icon, label, key]) => {
          const on = active === key;
          return (
            <button key={label} onClick={() => onNav && onNav(key)} style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', minWidth: 58, flex: 1,
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
              color: on ? 'var(--ink)' : 'var(--ink-3)', transition: 'color .15s',
            }}>
              <Icon name={icon} size={24} weight={on ? 'bold' : 'regular'} />
              <span style={{ fontFamily: 'var(--font-ui)', fontWeight: on ? 600 : 500, fontSize: 11 }}>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const ScrollCtx = React.createContext(null);

export function PhoneShell({ children, tabBar, overlay, scrollRef, bg }) {
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: bg }}>
      {/* status bar backdrop: content scrolls underneath it, never over the clock */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 'var(--sat)', zIndex: 9, pointerEvents: 'none', background: 'var(--cream)' }} />
      <ScrollCtx.Provider value={scrollRef}>
        <div ref={scrollRef} style={{ position: 'absolute', inset: 0, overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>{children}</div>
      </ScrollCtx.Provider>
      {tabBar && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 45 }}>{tabBar}</div>}
      {overlay && <div style={{ position: 'absolute', inset: 0, zIndex: 58 }}>{overlay}</div>}
    </div>
  );
}
