import { sum } from '../lib/format.js';
import { SETTINGS } from '../settings.js';

/* How the rows of each room are divided. A spot is one side of one section: "3-4L" = row 3, section 4, left. */
const { split, sections } = SETTINGS.work;
export const blocksOf = (room, row) => split[`${room}-${row}`] || [['', sections]];
export const sectionsOf = (room, row) => sum(blocksOf(room, row).map(x => x[1]));
export const spotsOf = (room, row, sides = 'LR') =>
  Array.from({ length: sectionsOf(room, row) }, (_, n) => [...sides].map(z => `${row}-${n + 1}${z}`)).flat();
export const roomSpots = room => [1, 2, 3, 4, 5].flatMap(row => spotsOf(room, row));
