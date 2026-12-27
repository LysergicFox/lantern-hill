import { guide } from './cultivation.js';
import { finguide } from './finance.js';

/* Every page needs an entry named "p-" and the page's address. tests/check.mjs fails when one is missing, when a ? opens
   nothing, or when an entry about money ends up in the Guide. */
export const GUIDES = { guide, finguide };
