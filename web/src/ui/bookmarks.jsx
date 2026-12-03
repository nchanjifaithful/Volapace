// A list of bookmarked pages (book page, Notes and Profile).

import React from 'react';
import { chaptersFor } from '../core/plan.js';
import { Icon } from './theme.jsx';

// Saved pages, each opening the reader at that page
export function BookmarkList({ pages, chs, highlights = [], onOpen, title }) {
  return (
    <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
      {[...pages].sort((a, b) => a - b).map((p, k, arr) => {
        const ch = chaptersFor(p, p, chs);
        const notes = highlights.filter(h => h.page === p).length;
        return (
          <button key={p} onClick={() => onOpen(p)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'none', border: 'none', borderBottom: k < arr.length - 1 ? '1px solid var(--line)' : 'none', cursor: 'pointer', textAlign: 'left' }}>
            <div style={{ width: 34, height: 34, borderRadius: 999, background: 'var(--sage-soft)', color: 'var(--sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="bookmarkOn" size={18} /></div>
            <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)' }}>
              <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--ink)' }}>{title ? `${title} · ` : ''}Page {p}</div>
              {(ch || notes > 0) && <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{[ch, notes ? `${notes} note${notes === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}</div>}
            </div>
            <Icon name="chevronRight" size={18} style={{ color: 'var(--ink-3)' }} />
          </button>
        );
      })}
    </div>
  );
}
