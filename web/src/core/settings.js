// Global settings with their defaults: reminders, quiet hours and the kinds of reader.

const DEFAULT_NOTIFY = { on: true, time: '20:00', rescue: true, rescueTime: '21:00' };

const DEFAULT_QUIET = { on: false, from: '09:00', to: '17:00', days: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: false, Sun: false } };

export const notifyOf = (ctx) => ({ ...DEFAULT_NOTIFY, ...(ctx.notify || {}) });

export const quietOf = (ctx) => ({ ...DEFAULT_QUIET, ...(ctx.quiet || {}), days: { ...DEFAULT_QUIET.days, ...((ctx.quiet && ctx.quiet.days) || {}) } });

// The kinds of reader (first run and Profile). Each suggests a pace for new plans.
export const READER_TYPES = [
  { k: 'first', label: 'First-timer', sub: 'Building a reading habit', icon: 'sparkle', mode: 'scholar' },
  { k: 'casual', label: 'Casual reader', sub: 'A book now and then', icon: 'clock', mode: 'casual' },
  { k: 'avid', label: 'Avid reader', sub: 'Always mid-book', icon: 'flame', mode: 'sprinter' },
  { k: 'student', label: 'Student / researcher', sub: 'Papers, guides and set texts', icon: 'pages', mode: 'casual' },
];
