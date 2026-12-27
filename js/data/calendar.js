import { addDays, daysBetween, toIso, weekday } from '../lib/format.js';
import { ROOM_ORDER, SETTINGS } from '../settings.js';

/* The rhythm of the building: one room is loaded every 14 days, always on a Monday, and cut 66 days later on a Thursday */
const TURN_DAYS = 14;
const FLOWER_DAYS = 66;
const FIRST_LOAD = '2024-01-01';

/* The turn that was loaded last, on the date given */
export const latestTurn = today => Math.floor(daysBetween(FIRST_LOAD, today) / TURN_DAYS);

/* Every planned date of one turn */
export function turnDates(n) {
  const start = addDays(FIRST_LOAD, n * TURN_DAYS);
  const cut = addDays(start, FLOWER_DAYS);
  const tasks = Object.entries(SETTINGS.work.tasks).map(([k, t]) => [k, addDays(start, t.day)]);
  return {
    c: Math.floor(n / ROOM_ORDER.length) + 1,
    r: ROOM_ORDER[((n % ROOM_ORDER.length) + ROOM_ORDER.length) % ROOM_ORDER.length],
    clone: addDays(start, -27),
    transplant: addDays(start, -12),
    start,
    ...Object.fromEntries(tasks),
    cut,
    reset: addDays(cut, 1),
    takedown: addDays(cut, SETTINGS.dryDays),
  };
}

/* Public holidays, shown on the IPM calendar */
export function holidays(year) {
  const nth = (month, day, n) => {
    const first = `${year}-${String(month).padStart(2, '0')}-01`;
    return addDays(first, ((day - weekday(first) + 7) % 7) + (n - 1) * 7);
  };
  return {
    [`${year}-01-01`]: 'New Year’s Day',
    [nth(5, 1, 5).slice(5, 7) === '05' ? nth(5, 1, 5) : nth(5, 1, 4)]: 'Memorial Day',
    [`${year}-07-04`]: 'Independence Day',
    [nth(9, 1, 1)]: 'Labor Day',
    [nth(11, 4, 4)]: 'Thanksgiving',
    [toIso(Date.UTC(year, 11, 25))]: 'Christmas Day',
  };
}
