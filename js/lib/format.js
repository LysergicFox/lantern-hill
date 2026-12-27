const DAY = 864e5;
export const toTime = x => Date.parse(x + 'T00:00:00Z');
export const toIso = t => new Date(t).toISOString().slice(0, 10);
export const addDays = (d, n) => toIso(toTime(d) + n * DAY);
export const daysBetween = (a, b) => Math.round((toTime(b) - toTime(a)) / DAY);
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const showDate = (d, y) =>
  d ? `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}${y ? ', ' + d.slice(0, 4) : ''}` : '';
export const number = (n, d = 0) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const dollars = n => '$' + number(Math.round(n));
export const dollarsShort = n =>
  Math.abs(n) >= 1e6 ? '$' + number(n / 1e6, 2) + 'M' : '$' + number(n / 1e3) + 'K';
export const percent = (n, d = 0) => number(n * 100, d) + '%';
export const toPounds = g => g / 453.592;
export const sum = a => a.reduce((x, y) => x + y, 0);
export const average = a => (a.length ? sum(a) / a.length : null);
export const versusTarget = x =>
  Math.abs(x) < 0.005 ? 'On target' : `${number(Math.abs(x) * 100)}% ${x < 0 ? 'under' : 'over'} target`;
export const unique = a => [...new Set(a)];
export const isPositive = x => x != null && x > 0;

export const poundRange = (a, z) => {
  const x = number(toPounds(a));
  const y = number(toPounds(z));
  return x === y ? `${x} lb` : `${x} to ${y} lb`;
};

export const dayCount = n => `${n} day${n === 1 ? '' : 's'}`;

/* 1,2,3,5 becomes "1 to 3, 5" */
export const ranges = a => {
  const o = [];
  a.forEach(n => {
    const l = o.at(-1);
    if (l && n === l[1] + 1) l[1] = n;
    else o.push([n, n]);
  });
  return o.map(([x, y]) => (x === y ? `${x}` : y === x + 1 ? `${x}, ${y}` : `${x} to ${y}`)).join(', ');
};

export const addMonths = (m, n) => toIso(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).slice(0, 7);

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const monthName = (m, long) => `${(long ? MONTH_NAMES : MONTHS)[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
export const signedPercent = x => (x >= 0 ? '+' : '') + percent(x);
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekday = d => new Date(toTime(d)).getUTCDay();
export const weekdayName = d => WEEKDAYS[weekday(d)];
export const mondayOf = d => addDays(d, -((weekday(d) + 6) % 7));
export const dollarRange = (a, z) =>
  dollars(a) === dollars(z) ? dollars(a) : `${dollars(a)} to ${dollars(z)}`;
