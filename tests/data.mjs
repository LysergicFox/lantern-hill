// The generator alone, without a browser. The story repeats every 70 days, so 70 days in a row cover everything it can do.
// Dates far away and around New Year and leap days are added for the calendar.
import fs from 'node:fs';
import { startingMarks } from '../js/data/marks.js';
import { generate } from '../js/data/generate.js';
import { STRAINS } from '../js/data/strains.js';
import { addDays } from '../js/lib/format.js';
import { roomSpots } from '../js/model/layout.js';
import { SETTINGS } from '../js/settings.js';
import { withPreloads } from '../tools/preload.mjs';

const days = [
  ...Array.from({ length: 70 }, (_, i) => addDays('2026-12-27', i)),
  '2027-12-31',
  '2028-01-01',
  '2028-02-29',
  '2029-07-04',
  '2031-11-15',
  '2036-03-01',
];
const problems = {};
const note = (what, day) => (problems[what] ||= []).push(day);

for (const day of days) {
  const data = generate(day);
  if (JSON.stringify(data) !== JSON.stringify(generate(day))) note('the same day gives different data', day);
  const { batches, sched, maps, sales, moms, drench } = data;
  const growing = batches.filter(b => b.start <= day && b.cut >= day);
  if (new Set(growing.map(b => b.r)).size < 4) note('fewer than 4 rooms are growing', day);
  for (const r of [1, 2, 3, 4, 5]) {
    const turns = sched.filter(s => s.r === r).sort((a, b) => (a.start < b.start ? -1 : 1));
    turns
      .slice(1)
      .forEach((s, i) => s.start <= turns[i].cut && note('a room is loaded before it is cut', day));
    if (!batches.some(b => b.r === r && b.cut >= day)) note('a room has nothing growing or planned', day);
  }
  for (const b of batches) {
    if (!STRAINS[b.s]) note('unknown strain', day);
    if (b.cut >= day && (b.wet || b.f || b.thc)) note('a result before the cut', day);
    if ([b.sh, b.td].some((x, i) => x && (i ? x > day : b.cut >= day))) note('an entry from the future', day);
    if (b.td && !(b.f > 0 && b.p > 0 && b.t > 0 && b.thc > 10 && b.thc < 35 && b.sh < b.wet))
      note('an unlikely finished batch', day);
  }
  for (const [key, rows] of Object.entries(maps)) {
    const [c, r] = key.split('-').map(Number);
    if (rows.length !== 5) note('a plant map without 5 rows', day);
    for (const b of batches.filter(x => x.c === c && x.r === r)) {
      const plants = rows
        .flat()
        .filter(x => x[0] === b.s)
        .reduce((a, x) => a + x[1], 0);
      if (plants !== b.n) note('plant map and batch disagree', day);
    }
  }
  const months = new Set(sales.map(x => x[0]));
  if (months.size < 13) note('fewer than 13 months of sales', day);
  if ([...months].some(m => m > day.slice(0, 7))) note('sales in the future', day);
  if (moms.length < 40 || !drench.some(x => x.d >= day)) note('no moms or drenches ahead', day);

  const { cycles } = startingMarks(day);
  for (const [key, { marks }] of Object.entries(cycles)) {
    const [c, r] = key.split('-').map(Number);
    const turn = sched.find(s => s.r === r && s.c === c);
    for (const [task, spots] of Object.entries(marks))
      for (const [spot, date] of Object.entries(spots)) {
        if (!roomSpots(r).includes(spot)) note('a mark outside the room', day);
        if (date > day || date < turn[task] || date > addDays(turn[task], SETTINGS.work.tasks[task].max))
          note('a mark on a wrong date', day);
      }
  }
}
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
if (withPreloads(html) !== html) note('index.html does not list every module, run npm run preload', 'any');

const list = Object.entries(problems);
list.forEach(([what, on]) => console.log('FAIL ', `data: ${what}`, `(${on.length} days, first ${on[0]})`));
if (!list.length) console.log('ok   ', `data: ${days.length} different days make sense`);
process.exitCode = list.length ? 1 : 0;
