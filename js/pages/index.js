import { batchesPage } from './batches.js';
import { financialsPage } from './financials.js';
import { finguidePage } from './finguide.js';
import { guidePage } from './guide.js';
import { ipmPage } from './ipm.js';
import { monthlyPage } from './monthly.js';
import { overviewPage } from './overview.js';
import { plannerPage } from './planner.js';
import { progressPage } from './progress.js';
import { projectionsPage } from './projections.js';
import { salesPage } from './sales.js';
import { schedulePage } from './schedule.js';
import { statusPage } from './status.js';
import { weekPage } from './week.js';

/* Every page by its address, in the order of the menu. A page has a title and draw(), which returns its elements. */
export const PAGES = {
  overview: overviewPage,
  progress: progressPage,
  week: weekPage,
  ipm: ipmPage,
  schedule: schedulePage,
  status: statusPage,
  planner: plannerPage,
  batches: batchesPage,
  financials: financialsPage,
  sales: salesPage,
  projections: projectionsPage,
  monthly: monthlyPage,
  guide: guidePage,
  finguide: finguidePage,
};
