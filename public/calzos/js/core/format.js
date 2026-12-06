const LOCALE = 'en-GB';

export function fmtTime(d, { h24 = true, seconds = false } = {}) {
  return new Intl.DateTimeFormat(LOCALE, { hour: h24 ? '2-digit' : 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12: !h24 }).format(d);
}

export function fmtDate(d, style = 'long') {
  if (style === 'off') return '';
  const opts = style === 'short' ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' };
  return new Intl.DateTimeFormat(LOCALE, opts).format(d);
}

export function fmtDay(iso) {
  const d = new Date(iso + 'T12:00:00');
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const diff = Math.round((d - today) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return new Intl.DateTimeFormat(LOCALE, { weekday: 'short' }).format(d);
}

export function fmtShortDate(iso) {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(new Date(iso + 'T12:00:00'));
}

/** "Sat 9 Nov, 15:00" with relative day where useful. */
export function fmtKickoff(ts, h24 = true) {
  const d = new Date(ts);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const rel = fmtDay(iso);
  const day = rel === 'Today' || rel === 'Tomorrow' ? rel : new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
  return `${day}, ${fmtTime(d, { h24 })}`;
}
