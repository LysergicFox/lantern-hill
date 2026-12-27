import { average, isPositive } from '../lib/format.js';
import { SETTINGS } from '../settings.js';
import { batches, lastFull, worth } from './batches.js';

/* ===== estimated final weight of a cut batch =====
   Packaged weight (flower, popcorn and trim) is a steady share of the shucked weight, and a fairly steady share of the wet weight.
   The shares come from the 5 finished cycles before the batch: the strain's own batches if there are enough, otherwise every strain.
   The ranges are measured, not guessed: they are wide enough to have held 8 of 10 past batches, each estimated without its own results. */
export const ESTIMATE_RULES = SETTINGS.estimate;

const packagedGrams = b => (b.gf || 0) + (b.gp || 0) + (b.gt || 0);
const flowerGrams = b => (b.gf || 0) + (b.gp || 0);
const okShucked = b => isPositive(b.sh) && packagedGrams(b) / b.sh > 0.9 && packagedGrams(b) / b.sh < 1.02; // packaged cannot be more than was shucked
const learnFrom = batches.filter(b => b.status === 'Finished' && isPositive(b.wet) && packagedGrams(b) > 0);

function share(b, gap, ok, f) {
  const z = Math.min(b.cycle - gap, lastFull);
  const g = learnFrom.filter(x => x !== b && x.cycle <= z && x.cycle > z - ESTIMATE_RULES.cycles && ok(x));
  const own = g.filter(x => x.strain === b.strain);
  const use = own.length >= ESTIMATE_RULES.minBatches ? own : g;
  return use.length >= ESTIMATE_RULES.minBatches ? average(use.map(f)) : null;
}

function guess(b, from, gap = 1) {
  const w = from === 'shucked' ? b.sh : b.wet;
  const k = isPositive(w)
    ? from === 'shucked'
      ? share(b, gap, okShucked, x => packagedGrams(x) / x.sh)
      : share(
          b,
          gap,
          () => true,
          x => packagedGrams(x) / x.wet,
        )
    : null;
  const s = share(
    b,
    gap,
    () => true,
    x => flowerGrams(x) / packagedGrams(x),
  );
  return k && s ? { total: w * k, flower: w * k * s } : null;
}

/* How far off past estimates were. Each past batch is estimated only from cycles at least two before it, as it would have been then. */
export const pastMisses = (() => {
  const o = {};
  ['wet', 'shucked'].forEach(from =>
    ['total', 'flower'].forEach(k => {
      const e = learnFrom
        .filter(b => from === 'wet' || okShucked(b))
        .map(b => {
          const g = guess(b, from, 2);
          return g && Math.abs(g[k] / (k === 'total' ? packagedGrams(b) : flowerGrams(b)) - 1);
        })
        .filter(x => x != null)
        .sort((x, y) => x - y);
      o[from + k] =
        e.length >= 10
          ? {
              range: e[Math.min(e.length - 1, Math.ceil(e.length * ESTIMATE_RULES.cover) - 1)],
              mean: average(e),
              worst: e.at(-1),
              n: e.length,
            }
          : { range: from === 'wet' ? 0.1 : 0.03, mean: null, n: e.length };
    }),
  );
  return o;
})();

const estimates = new Map();

export function estimateFor(b) {
  if (estimates.has(b)) return estimates.get(b);
  let o = null;
  if (b.status === 'Drying' || b.status === 'Trimming') {
    const w = guess(b, 'wet');
    const s = guess(b, 'shucked');
    const odd = !!(w && s && (s.total < w.total * 0.75 || s.total > w.total * 1.35));
    const from = s && !odd ? 'shucked' : w ? 'wet' : null;
    const g = from === 'shucked' ? s : w;
    if (g) {
      const p = packagedGrams(b);
      const total = Math.max(g.total, p);
      const e = pastMisses[from + 'total'].range;
      const f = pastMisses[from + 'flower'].range;
      const top = Math.max(flowerGrams(b), total - (b.gt || 0));
      const fit = x => Math.min(top, Math.max(flowerGrams(b), x)); // what is already packaged narrows the range
      o = {
        from,
        odd,
        total,
        off: e,
        lo: Math.max(p, total * (1 - e)),
        hi: total * (1 + e),
        flower: fit(g.flower),
        fLo: fit(g.flower * (1 - f)),
        fHi: fit(g.flower * (1 + f)),
        packed: p,
      };
      o.trim = total - o.flower;
      o.tLo = total - o.fHi;
      o.tHi = total - o.fLo;
    }
  }
  estimates.set(b, o);
  return o;
}

/* A finished batch against its own shucked weight: about 0 when every package was recorded */
export const offShucked = b => {
  if (b.status !== 'Finished' || !isPositive(b.sh) || !packagedGrams(b)) return null;
  const k = share(b, 1, okShucked, x => packagedGrams(x) / x.sh);
  return k ? packagedGrams(b) / (b.sh * k) - 1 : null;
};

export const IN_PROCESS = batches
  .filter(b => b.status === 'Drying' || b.status === 'Trimming')
  .sort((a, b) => (a.cut < b.cut ? -1 : a.cut > b.cut ? 1 : a.room - b.room));

export const estimatedValue = b => {
  const e = estimateFor(b);
  return e ? worth(e.flower, e.trim) : null;
};
