import { addDays, daysBetween } from '../lib/format.js';
import { roomSpots } from '../model/layout.js';
import { SETTINGS } from '../settings.js';
import { latestTurn, turnDates } from './calendar.js';
import { PLANTED } from './story.js';

/* What the crew has "already" marked on Room progress, and one draft on the Planner. Visitors' own edits go on top.
   Everything is done on time, except the newest task that has run out of days: that one is the late task in the story. */
export function startingMarks(today) {
  const latest = latestTurn(today);
  const cycles = {};
  const tasks = [];
  for (let age = 0; age <= 7; age++) {
    const turn = turnDates(latest - age);
    const key = `${turn.c}-${turn.r}`;
    Object.entries(SETTINGS.work.tasks).forEach(([k, t]) => {
      if (turn[k] <= today)
        tasks.push({ key, k, t, age, room: turn.r, date: turn[k], by: addDays(turn[k], t.max) });
    });
    cycles[key] = { marks: {}, skip: {} };
  }
  const late = tasks
    .filter(x => x.age <= 4 && x.by < today && !x.t.optional)
    .sort((a, b) => (a.by < b.by ? 1 : -1))[0];
  for (const x of tasks) {
    const { marks, skip } = cycles[x.key];
    if (x.t.optional && x.age % 2) {
      skip[x.k] = x.date;
      continue;
    }
    const running = x.by >= today;
    const days = running ? daysBetween(x.date, today) : x.t.max;
    const share = x === late ? 0.62 : running ? (days / (x.t.max + 1)) * 0.9 : 1;
    const spots = roomSpots(x.room);
    const done = spots.slice(0, Math.round(spots.length * share));
    /* the crew works from row 1 on, a bit every day, so the dates climb with the rows */
    if (done.length)
      marks[x.k] = Object.fromEntries(
        done.map((s, i) => [
          s,
          addDays(x.date, Math.min(days, Math.floor((i / done.length) * Math.max(1, days)))),
        ]),
      );
  }
  const draft = turnDates(latest + 8);
  return {
    cycles,
    plans: {
      [draft.c]: {
        rooms: { [draft.r]: PLANTED[-8].map(([s, rows]) => ({ s, rows })) },
        needs: [
          { s: 'Porchlight', rows: 2 },
          { s: 'Copper Comet', rows: 3 },
        ],
        note: 'Stores want more Porchlight for spring.',
      },
    },
  };
}
