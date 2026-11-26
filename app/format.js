// format.js — every number and date the reader sees passes through here.
// Money is kept as plain dollars in data.js and only rounded to cents at
// the point of display, so a figure on a page can never disagree with the
// sum underneath it. Dates are parsed from their ISO text by hand rather
// than by trusting the local timezone, which keeps "today" fixed.

const MONEY_WITH_CENTS = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const MONEY_WHOLE = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const toCents = (n) => Math.round(n * 100) / 100;

// "$1,234.56", or "$1,235" when the caller only wants whole dollars.
// A negative input prints its minus in front of the dollar sign.
export function fmtMoney(n, opts) {
  const cents = opts === undefined ? true : opts.cents !== false;
  const rounded = toCents(n);
  const sign = rounded < 0 ? '-' : '';
  const digits = cents ? MONEY_WITH_CENTS.format(Math.abs(rounded)) : MONEY_WHOLE.format(Math.round(Math.abs(rounded)));
  return sign + '$' + digits;
}

// "+$12.34" for money in, "-$12.34" for money out, "$0.00" for nothing.
export function fmtSigned(n) {
  if (n === 0) return fmtMoney(0);
  return (n > 0 ? '+' : '-') + fmtMoney(Math.abs(n));
}

const MONTH_NAMES = 'January February March April May June July August September October November December'.split(' ');
const MONTH_ABBR = MONTH_NAMES.map((name) => name.slice(0, 3));
const WEEKDAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Split an ISO date into its parts without ever building a Date in the
// reader's timezone; noon UTC keeps the weekday stable everywhere.
function partsOf(iso) {
  const [y, m, d] = iso.split('-').map((p) => parseInt(p, 10));
  return { year: y, month: m, day: d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

// '2026-11-04' -> 'Wed 4 Nov'
export function fmtDate(iso) {
  const p = partsOf(iso);
  return WEEKDAY_ABBR[p.weekday] + ' ' + p.day + ' ' + MONTH_ABBR[p.month - 1];
}

// '2026-11-04' -> '4 November 2026'
export function fmtDateLong(iso) {
  const p = partsOf(iso);
  return p.day + ' ' + MONTH_NAMES[p.month - 1] + ' ' + p.year;
}

// '2026-11' -> 'November 2026'
export function fmtMonth(key) {
  const [y, m] = key.split('-');
  return MONTH_NAMES[parseInt(m, 10) - 1] + ' ' + y;
}

// '2026-11' -> 'Nov 2026'
export function fmtMonthShort(key) {
  const [y, m] = key.split('-');
  return MONTH_ABBR[parseInt(m, 10) - 1] + ' ' + y;
}

// A 0..1 share as a percent string, e.g. 0.35 -> '35%'.
export function fmtPct(x, digits) {
  const places = digits === undefined ? 0 : digits;
  return (x * 100).toFixed(places) + '%';
}

// Whole days from a to b (b - a); noon-anchored so DST never leaks in.
export function daysBetween(a, b) {
  const start = new Date(a + 'T12:00:00');
  const end = new Date(b + 'T12:00:00');
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

const ESCAPE_TABLE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

// Make a string safe to drop into HTML as text.
export function esc(s) {
  return String(s).replace(/[&<>"]/g, (ch) => ESCAPE_TABLE[ch]);
}
