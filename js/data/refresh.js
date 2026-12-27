import { TODAY } from '../clock.js';
import { addDays, monthName, number, sum, unique } from '../lib/format.js';
import { DATA } from './index.js';

/* A made-up report of last night's refresh. In the real tool a script reads the spreadsheets, writes a report of this
   shape, and the Status page shows it. This one lists counts and problems that fit the generated data. */
const last = (list, test = () => true) => list.filter(test).at(-1);
const cutBatches = DATA.batches.filter(b => b.log);
const named = b => `${b.s}, Flower ${b.r}, Cycle ${b.c}`;
const noDate = cutBatches.find(b => b.t && !b.td);
const growing = last(DATA.batches, b => b.cut >= TODAY && b.start <= TODAY && b.n > 90);
const unnumbered = sum(DATA.sales.filter(x => !x[6]).map(x => x[7]));
const months = unique(DATA.sales.map(x => x[0]));
const at = (days, time) => `${addDays(TODAY, -days)}T${time}`;

const source = (name, feeds, read, savedAt, files = 1, notes = []) => ({
  name,
  feeds,
  read,
  saved: savedAt,
  files,
  file: files > 1 ? `${name} ${DATA.sched.find(s => s.start > TODAY).c}.xlsx` : `${name}.xlsx`,
  notes: notes.filter(Boolean),
});

export const REFRESH = {
  ran: DATA.built,
  next: `${addDays(TODAY, 1)}T00:01`,
  sources: [
    source(
      'Room Schedule',
      'Schedule, room days and planned tasks. Needed for every page.',
      `${DATA.sched.length} room cycles`,
      at(6, '15:12'),
    ),
    source('Mom Rotation', 'Mom room schedule', `${DATA.moms.length} groups of moms`, at(9, '10:40')),
    source(
      'IPM Calendar',
      'The IPM page, and drenches on the weekly sheet',
      `${DATA.drench.length} drenches`,
      at(13, '08:25'),
    ),
    source(
      'Plant Map',
      'Strains by row, and canopy',
      `${Object.keys(DATA.maps).length} rooms mapped`,
      at(2, '11:03'),
      Object.keys(DATA.maps).length,
      [
        growing &&
          `${named(growing)}: the map shows ${growing.n} plants and Batch History says ${growing.n - 4}. The map is used.`,
      ],
    ),
    source(
      'Batch Log',
      'Weights, plants and dates. Needed for every page.',
      `${cutBatches.length} batches`,
      at(1, '16:48'),
      cutBatches.length,
    ),
    source(
      'Cycle Plan',
      'Rows for each strain',
      `${DATA.alloc.length} strains in ${unique(DATA.alloc.map(x => `${x.c}-${x.r}`)).length} rooms`,
      at(4, '13:20'),
    ),
    source(
      'Batch History',
      'Batches, THC and finish dates. Needed for every page.',
      `${DATA.batches.length} batches`,
      at(1, '17:05'),
      1,
      [
        noDate &&
          `${named(noDate)}: weights are entered but the trim-finished date is empty. It counts as not finished.`,
      ],
    ),
    source(
      'Sales Report',
      'Sales pages',
      `${number(sum(DATA.sales.map(x => x[7])))} lines, ${monthName(months[0])} to ${monthName(months.at(-1))}`,
      at(1, '14:31'),
      1,
      [
        unnumbered &&
          `${unnumbered} sales lines have no batch number. They count by strain, but not by room or cycle.`,
      ],
    ),
  ],
};
