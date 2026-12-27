import { addDays, average, percent, sum } from '../lib/format.js';
import { SETTINGS } from '../settings.js';
import { actualValue, batches, expectedValue } from './batches.js';
import { estimatedValue } from './estimates.js';
import { fullMonths, revenueIn } from './sales.js';

/* Sales by month: half of every batch is counted on each of the two days in SETTINGS.sellDays.
   Finished batches count with their real value, cut ones with their estimated weight and the rest with their target. */
export function salesForecast() {
  const byMonth = {};
  for (const b of batches) {
    const value = b.y ? actualValue(b) : estimatedValue(b) || expectedValue(b);
    for (const days of SETTINGS.sellDays) {
      const month = addDays(b.cut, days).slice(0, 7);
      byMonth[month] = (byMonth[month] || 0) + value / 2;
    }
  }
  return byMonth;
}

/* The same sum for months that are over, held against what was invoiced */
export function forecastTest() {
  const forecast = salesForecast();
  const months = fullMonths.slice(-9);
  const real = months.map(revenueIn);
  const said = months.map(m => forecast[m] || 0);
  const total = sum(said) / sum(real) - 1;
  const single = average(said.map((v, i) => Math.abs(v / real[i] - 1)));
  const direction =
    Math.abs(total) < 0.005 ? 'right on' : `${percent(Math.abs(total))} ${total < 0 ? 'low' : 'high'}`;
  return `Tested on the last ${months.length} full months, it was ${direction} in total, but single months missed by ${percent(single)} on average.`;
}
