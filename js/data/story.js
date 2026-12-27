/* What happens at Lantern Hill, written down once and moved along with the calendar.

   A new room is loaded every 14 days. Each of those loads is a "turn", and its age says how long ago it was:
   0 is the room loaded last, 4 the oldest one still growing, 5 to 7 are cut and being processed, 8 and up are packaged,
   and negative ages are still to come. The story is told by age, so on any day there is a room mid-cycle, a late task
   and a batch that went wrong, whatever the date is. */

/* Strains and rows per turn. Older turns than these are drawn at random, always the same way. */
export const PLANTED = {
  '-8': [
    ['Velvet Static', 2],
    ['Porchlight', 3],
  ], // only a draft on the Planner page
  '-7': [
    ['Copper Comet', 2],
    ['Night Ferry', 3],
  ],
  '-6': [
    ['Harbor Fog', 3],
    ['Velvet Static', 2],
  ],
  '-5': [
    ['Lamplighter', 2],
    ['Porchlight', 3],
  ],
  '-4': [
    ['Copper Comet', 3],
    ['Orchard Ghost', 2],
  ],
  '-3': [
    ['Night Ferry', 2],
    ['Juniper Drift', 1],
    ['Paper Lantern', 2],
  ],
  '-2': [
    ['Porchlight', 3],
    ['Harbor Fog', 2],
  ],
  '-1': [
    ['Lamplighter', 3],
    ['Cinder Plum', 2],
  ],
  0: [
    ['Velvet Static', 2],
    ['Night Ferry', 3],
  ],
  1: [
    ['Paper Lantern', 3],
    ['Copper Comet', 2],
  ],
  2: [
    ['Harbor Fog', 2],
    ['Marmalade Moth', 1],
    ['Lamplighter', 2],
  ], // Marmalade Moth is new, so it has no target yet
  3: [
    ['Porchlight', 2],
    ['Juniper Drift', 3],
  ],
  4: [
    ['Night Ferry', 3],
    ['Copper Comet', 2],
  ],
  5: [
    ['Orchard Ghost', 2],
    ['Paper Lantern', 3],
  ],
  6: [
    ['Lamplighter', 3],
    ['Velvet Static', 2],
  ],
  7: [
    ['Harbor Fog', 3],
    ['Cinder Plum', 2],
  ],
  8: [
    ['Copper Comet', 3],
    ['Juniper Drift', 2],
  ],
  9: [
    ['Orchard Ghost', 2],
    ['Porchlight', 3],
  ],
  10: [
    ['Night Ferry', 3],
    ['Velvet Static', 2],
  ],
  11: [
    ['Lamplighter', 2],
    ['Paper Lantern', 3],
  ],
  12: [
    ['Cinder Plum', 2],
    ['Harbor Fog', 3],
  ],
  13: [
    ['Porchlight', 1],
    ['Copper Comet', 2],
    ['Night Ferry', 2],
  ],
  14: [
    ['Juniper Drift', 2],
    ['Lamplighter', 3],
  ],
  15: [
    ['Velvet Static', 3],
    ['Paper Lantern', 2, ['Porchlight', 3]],
  ], // 3 sections of the last row: Porchlight's test block
  31: [
    ['Quiet Thunder', 2],
    ['Harbor Fog', 3],
  ], // tried once, then dropped
};

/* Strains that older turns are drawn from, with the oldest and newest age they were planted at */
export const OLDER = [
  ['Lamplighter', 99, 16],
  ['Copper Comet', 99, 16],
  ['Harbor Fog', 99, 16],
  ['Night Ferry', 38, 16],
  ['Velvet Static', 99, 16],
  ['Paper Lantern', 34, 16],
  ['Orchard Ghost', 99, 16],
  ['Cinder Plum', 99, 16],
  ['Juniper Drift', 30, 16],
  ['Blue Ledger', 99, 21],
  ['Tin Whistle', 99, 26],
];

/* The batches that need a second look, by age and strain */
export const EVENTS = {
  '7 Cinder Plum': { noFinishDate: true }, // all weights are in, but nobody entered the date
  '8 Juniper Drift': { stuckInTrim: true }, // past the trim limit
  '10 Velvet Static': { yield: 26, trim: 0.47, thc: 23.1 }, // a failed batch
  '11 Paper Lantern': { missing: 0.09 }, // packages that were never written down
  '12 Cinder Plum': { thc: 19.2 }, // under the store limit, so it gets the THC penalty
};

/* Orchard Ghost tests a little lower every time and is now close to the limit */
export const slippingThc = (strain, age) =>
  strain === 'Orchard Ghost' ? Math.min(26, 20.7 + (age - 9) * 0.22) : null;
