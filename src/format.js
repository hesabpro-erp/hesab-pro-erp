const MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function money(value, currency = 'ج') {
  const n = Number(value || 0);
  // non-breaking space: the figure and its currency never split across lines
  return `${nf.format(n)} ${currency}`;
}

export function money2(value, currency = 'ج') {
  const n = Number(value || 0);
  return `${nf2.format(n)} ${currency}`;
}

export function num(value) {
  return nf.format(Number(value || 0));
}

export function pct(value) {
  return `${nf.format(Number(value || 0))}%`;
}

export function isoDate(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function arDate(input) {
  const d = new Date(input);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function arShortDate(input) {
  const d = new Date(input);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function arDay(input) {
  return DAYS[new Date(input).getDay()];
}

// the date comes from the instant, the clock comes from the company's timezone -
// never from whatever clock the server happens to run on
export function arDateTime(input) {
  if (!input) return '';
  const d = new Date(input);
  return `${arShortDate(d)} · ${clockTime(input)}`;
}

export function daysAgo(n) {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

export { MONTHS, DAYS };

// Timestamps are stored as UTC instants and must be shown on the company's clock,
// not on whatever clock the server happens to run. 24-hour form, so there is no
// AM/PM suffix that can end up on the wrong half of the day.
export function clockTime(input) {
  if (!input) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(input));
}

// the same treatment for a date and time together
export function dateTime(input) {
  if (!input) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(input));
}

// a count and its noun agree
export function plural(n, one, many) {
  return Number(n) === 1 ? one : many;
}

// A count reads as a phrase, not as a number glued to a noun. Arabic takes a
// different noun for 1, 2, 3-10 and 11+, and the dictionary maps each form to
// its English word, so neither view prints "1 pcs" or "9 فاتورة".
export function countLabel(n, one, few, many = few, two = few) {
  const v = Number(n) || 0;
  if (v === 1) return one;
  if (v === 2) return `${nf.format(v)} ${two}`;
  if (v >= 3 && v <= 10) return `${nf.format(v)} ${few}`;
  return `${nf.format(v)} ${many}`;
}
