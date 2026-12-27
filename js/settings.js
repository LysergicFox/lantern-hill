/* Every rule of the (fictional) company, kept in one place. All numbers here are invented. */
export const ROOM_ORDER = [1, 3, 5, 2, 4]; // the order in which the rooms are loaded

export const SETTINGS = {
  targetCycles: 4, // a target looks at this many finished cycles
  targetMinArea: 80, // sq ft. Smaller blocks are tests and never set a target
  price: { Flower: 1.4, Popcorn: 1.4, Trim: 0.2 }, // per gram. Popcorn is valued together with flower, at the Flower price
  retail: { Flower: [24, 3.5], Popcorn: [55, 14], Trim: [90, 453.592] }, // store price estimates: [dollars, grams]
  grade: {
    // how a finished batch is graded, see gradeParts in model/batches.js
    thc: [27, 24, 20, 17], // at or above these: 4, 3, 2 and 1 points. In percent
    yield: [64, 53, 41, 28], // the same for yield, in g/sq ft
    lowThc: -1, // points when THC is under thcMin (the THC penalty)
    floor: 13, // under this THC the grade is always an F
    popcorn: 0.4, // how much popcorn counts in the quality score
    up: 0.62, // a quality score from here on moves the grade up a letter
    down: 0.44, // under this it moves down a letter
  },
  estimate: {
    // final weight of batches that are cut but not finished
    cycles: 4,
    minBatches: 2,
    cover: 0.8, // ranges hold 8 of 10 past batches
    offBy: 0.04, // warn when the packages are further than this from the shucked weight
  },
  trimLimitDays: 45,
  yieldUnder: 0.12,
  thcMin: 20,
  taskDays: 7,
  lowGrades: ['D', 'F'],
  dryDays: 12,
  week: {
    // the weekly sheet
    finalTop: 12, // moms get their final topping this many days before they are cut for clones
    extras: [
      { weeks: [1, 2], items: ['Check drip lines'], day: 'M Th' },
      { weeks: [6], items: ['Swap air filters'] },
    ], // by week of flower
    turnover: ['Cut-day prep', 'Cut', 'Wash and reset'], // the week a room is cut
    standing: [
      ['Veg', ['Wipe down benches', 'Space out trays', 'Check tray moisture']],
      ['Mom', ['Prune (Tue)', 'Check labels', 'Rotate benches (Fri)']],
      [
        'All rooms',
        [
          'Calibrate meters (Mon)',
          'Refill nutrient tanks',
          'Empty sticky cards (Thu)',
          'Sweep hallway',
          'Restock gloves',
          'Log room climate',
          'Test alarms (Wed)',
        ],
      ],
    ],
  },
  plan: {
    // the Planner page
    rows: 5,
    perRow: 48, // plants in a full row
    rowArea: 168, // sq ft in a full row
    shortRows: { 2: 1, 3: 1, 4: 1 }, // rooms with a row that has a gap
    shortPlants: { 2: 6, 3: 6, 4: 6 }, // and what that row holds less
    shortArea: 21,
    cutsPerRow: 60,
    perTray: 50,
    extra: 1.15, // transplant 15% more than needed
    decideDays: 10, // remind this many days before mom cuts are due
    recent: 3, // batches in "recent yield"
    proven: 3, // batches before a strain counts as proven
    thcCycles: 4,
    thcWatch: 21.5,
    thcAverage: 23,
  },
  momTransplantDays: 14, // for mom groups that have no transplant date of their own
  work: {
    // the Room progress page
    tasks: {
      // day: planned day of the cycle. max: how many days after it before the task counts as late
      clean1: { name: 'Under-clean 1', day: 10, max: 4 },
      defol1: { name: 'Defoliation 1', day: 20, max: 5 },
      trellis: { name: 'Upper trellis', day: 26, max: 4 },
      clean2: { name: 'Under-clean 2', day: 34, max: 4, optional: true },
      defol2: { name: 'Defoliation 2', day: 43, max: 5 },
      finalClean: { name: 'Final clean-up', day: 56, max: 5 },
    },
    sections: 8, // in a full row
    split: {
      // rows with a gap: 'room-row': [[name, sections], ...], top of the map first. 0 sections puts the gap at that end
      '2-3': [
        ['', 3],
        ['', 4],
      ],
      '3-1': [
        ['1B', 2],
        ['1A', 5],
      ],
      '4-4': [
        ['', 0],
        ['', 7],
      ],
    },
    door: { 1: 3, 2: 1, 3: 5, 4: 4, 5: 2 }, // room: row that the door is in front of
  },
  sellDays: [45, 60], // half of a batch is invoiced this many days after the cut, half at the second number
};
