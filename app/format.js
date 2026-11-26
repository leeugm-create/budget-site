// format.js — small display helpers shared by every view: money, dates, percents.
// All money in the app is stored as dollars in data.js and rounded to cents here
// and in store.js, so what a page shows always matches what the sums say.

export function fmtMoney(n, { cents = true } = {}) {
  const v = Math.round(n * 100) / 100;
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  const text = cents
    ? abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(abs).toLocaleString('en-US');
  return `${sign}$${text}`;
}

export function fmtSigned(n) {
  if (n === 0) return fmtMoney(0);
  return (n > 0 ? '+' : '-') + fmtMoney(Math.abs(n)).slice(0);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// '2026-11-04' -> 'Wed 4 Nov'
export function fmtDate(iso) {
  const d = new Date(iso + 'T12:00:00');
  return `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

// '2026-11-04' -> '4 November 2026'
export function fmtDateLong(iso) {
  const d = new Date(iso + 'T12:00:00');
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// '2026-11' -> 'November 2026'
export function fmtMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function fmtMonthShort(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]} ${y}`;
}

export function fmtPct(x, digits = 0) {
  return `${(x * 100).toFixed(digits)}%`;
}

// Whole days from one ISO date to another (b - a).
export function daysBetween(a, b) {
  const ms = new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00');
  return Math.round(ms / 86400000);
}

export function esc(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
