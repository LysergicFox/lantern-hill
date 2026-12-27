import { trophies } from '../greenhouse/records.js';
import { h } from '../lib/dom.js';
import {
  average,
  dayCount,
  number,
  percent,
  poundRange,
  signedPercent,
  sum,
  toPounds,
  unique,
  versusTarget,
} from '../lib/format.js';
import { alertRules, thcRules } from '../model/alerts.js';
import {
  FIRST_CYCLE,
  againstTarget,
  batches,
  expectedGrams,
  finished,
  gradeParts,
  gradeText,
  lastFull,
  pastResults,
  points,
} from '../model/batches.js';
import { ESTIMATE_RULES, IN_PROCESS, estimateFor, pastMisses } from '../model/estimates.js';
import { PLAN_RULES, thcRecord } from '../model/plans.js';
import { WORK_RULES, WORK_TASKS } from '../model/progress.js';
import { roomNow } from '../model/schedule.js';
import { ROOM_ORDER, SETTINGS } from '../settings.js';
import { strainLabel } from '../ui/labels.js';
import { numeric, table } from '../ui/table.js';
import {
  E,
  and,
  b,
  calc,
  cuts,
  ex,
  go,
  n1,
  newest,
  nm,
  ol,
  p,
  plural,
  pts,
  steps,
  trust,
  ul,
} from './parts.js';

/* The Guide page: everything except money. Limits are read from SETTINGS and examples from the batches, so they stay right by themselves. */
const G = SETTINGS.grade;

export const guide = [
  {
    g: 'Start here',
    id: 'start',
    t: 'What this dashboard is',
    b: () => [
      p(
        'One place to see how the five flower rooms are doing: what is growing, what is due, how finished batches turned out, and what to expect next. This one shows Lantern Hill, a made-up company: every strain, weight, date and dollar is generated, and follows today’s date.',
      ),
      ul([
        'In the real tool a scheduled refresh reads the team’s spreadsheets every night. Here that refresh is simulated, and Status shows what it would report.',
        'A small ? next to a heading opens the explanation for that number. The Back button on the left takes you to where you were.',
        'You can change anything. Edits are kept in this browser only, and “Reset demo” in the menu puts everything back.',
        'Click a room, a batch or an alert to see the detail behind it.',
        'Money is kept apart, under Financials, with its own explanations.',
      ]),
    ],
  },
  {
    g: 'Start here',
    id: 'terms',
    t: 'Words used everywhere',
    b: () => [
      h(
        'dl',
        { class: 'gterms' },
        [
          [
            'Cycle',
            'One round of growing. Each of the five rooms is loaded and cut once per cycle, in turn, so two cycles usually overlap.',
          ],
          [
            'Batch',
            'One strain in one room in one cycle. Most rooms hold two or three batches at a time. Nearly every number here is about a batch.',
          ],
          [
            'Canopy',
            'The floor area the plants fill, in square feet. It makes a small batch and a large batch comparable.',
          ],
          [
            'Flower, popcorn, trim',
            'What a batch is sorted into: full-size buds, small buds, and the leaf that is trimmed off.',
          ],
          ['Wet weight', 'What the plants weigh on the day they are cut.'],
          [
            'Shucked weight',
            'What is left once the dried plants are taken off the stem, before trimming and packaging.',
          ],
          ['Mom', 'A plant kept only to take clones from. Moms are replaced on their own schedule.'],
        ].flatMap(([a, z]) => [h('dt', {}, a), h('dd', {}, z)]),
      ),
    ],
  },
  {
    g: 'Start here',
    id: 'status-words',
    t: 'Growing, drying, trimming, finished',
    b: () => [
      ul([
        [b('Growing'), ': in the flower room now. ', b('Planned'), ': not loaded yet.'],
        [b('Drying'), `: cut, and not yet at its harvest date (about ${SETTINGS.dryDays} days).`],
        [b('Trimming'), ': past drying, with no trim-finished date yet.'],
        [b('Finished'), `: the trim-finished date is entered.`],
      ]),
      p(
        'Only finished batches have a yield and a grade, and only they count in averages. A cycle counts as finished once every one of its batches is. The latest fully finished cycle is ',
        b(`Cycle ${lastFull}`),
        '.',
      ),
    ],
  },

  {
    g: 'What the numbers mean',
    id: 'yield',
    t: 'Yield (g/sq ft)',
    b: () => {
      const x = E();
      return [
        p(
          'How much sellable flower a batch gave for the space it used. It is the main measure of how well a batch grew.',
        ),
        calc('Yield = (flower + popcorn, in grams) ÷ canopy in square feet'),
        ex(
          `Example: ${nm(x)}`,
          p(
            `${number(x.f)} g of flower + ${number(x.p)} g of popcorn = ${number(x.f + x.p)} g. Divided by ${n1(x.sqft)} sq ft of canopy, that is `,
            b(`${n1(x.y)} g/sq ft`),
            '.',
          ),
        ),
        p(
          'Trim is left out. When several batches are averaged, larger batches count for more, so the figure is the total weight divided by the total canopy.',
        ),
        trust(
          p(
            'Weights are the packaged totals in each batch log. The weak spot is canopy: it comes from the plant map, and when the map disagrees with Batch History the Status page says so.',
          ),
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'target',
    t: 'Target yield',
    b: () => {
      const x = E();
      const q = pastResults(x.strain, x.cycle);
      const z = Math.min(x.cycle - 1, lastFull);
      const win = finished.filter(
        y => y.strain === x.strain && y.cycle <= z && y.cycle > z - SETTINGS.targetCycles,
      );
      const out = win.filter(y => !q.from.includes(y));
      const d = finished.filter(y => y.dev != null);
      const over = d.filter(y => y.dev >= 0.005).length;
      const met = d.filter(y => Math.abs(y.dev) < 0.005).length;
      const live = unique(
        batches.filter(y => y.status === 'Growing' || y.status === 'Planned').map(y => y.strain),
      );
      const thin = live
        .map(s => [s, pastResults(s, lastFull + 1).n])
        .filter(y => y[1] > 0 && y[1] < PLAN_RULES.proven);
      const none = live.filter(s => !pastResults(s, lastFull + 1).n);
      return [
        p(
          'What a strain should yield, judged by its own good batches. It is not a number anyone picks by hand.',
        ),
        calc(
          `Target = average yield of the strain’s A and B batches in the ${SETTINGS.targetCycles} finished cycles before this one`,
        ),
        ul([
          'Batches graded C, D or F are left out. The target is what the strain does when things go well.',
          `Test blocks under ${SETTINGS.targetMinArea} sq ft are left out, because a few plants say little about a full planting.`,
          'Every batch that counts has equal weight, whatever its size.',
          'A finished batch keeps the target from the cycles before it. For rooms still growing, the target can move as earlier cycles are finished.',
        ]),
        x.tg
          ? ex(
              `Example: ${nm(x)}`,
              p(`${plural(q.n, 'batch')} counted, from Cycles ${z - SETTINGS.targetCycles + 1} to ${z}:`),
              table(
                ['Cycle', 'Room', 'Grade', numeric('Yield (g/sq ft)')],
                [...q.from]
                  .sort((a, c) => a.cycle - c.cycle || a.room - c.room)
                  .map(y => [y.cycle, `Flower ${y.room}`, y.grade, n1(y.y)]),
              ),
              p(
                'Their average is the target: ',
                b(`${n1(x.tg)} g/sq ft`),
                '.',
                out.length
                  ? ` Left out: ${and(out.map(y => `Cycle ${y.cycle}, Flower ${y.room} (${'AB'.includes(y.grade) ? 'test block' : y.grade})`))}.`
                  : '',
              ),
            )
          : null,
        trust(
          p(
            `It is a high bar, because poor batches never pull it down. Of the ${d.length} finished batches that had a target, ${over} beat it, ${met} met it and ${d.length - over - met} fell short.`,
          ),
          thin.length
            ? p(
                `A target from one or two batches is a rough guide. Right now that is ${and(thin.map(([s, n]) => `${s} (${plural(n, 'batch')})`))}.`,
              )
            : null,
          none.length
            ? p(
                `${and(none)} ${none.length > 1 ? 'have' : 'has'} no target, because there is no recent A or B batch to go by. Expected totals leave ${none.length > 1 ? 'them' : 'it'} out and say so.`,
              )
            : null,
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'against',
    t: 'Against target',
    b: () => {
      const x = E();
      return [
        p('How far a batch landed above or below its target.'),
        calc('Against target = yield ÷ target − 1'),
        x.tg
          ? ex(
              `Example: ${nm(x)}`,
              p(
                `${n1(x.y)} ÷ ${n1(x.tg)} − 1 = `,
                b(signedPercent(x.dev)),
                `, shown as “${versusTarget(x.dev)}”.`,
              ),
            )
          : null,
        p(
          'Anything within half a percent reads “On target”. For a whole room or cycle, total weight is compared with total expected weight, so large batches count for more. Batches with no target are left out.',
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'grade',
    t: 'Grade (A to F)',
    b: () => {
      const x = E();
      const a = gradeParts(x);
      const pen = newest(finished.filter(y => y.grade !== y.gradeRaw));
      const cnt = 'ABCDF'.split('').map(k => [k, finished.filter(y => y.grade === k).length]);
      const L = 'FDCBA';
      const sc = k => L[Math.min(4, Math.max(0, k))];
      return [
        p(
          'One letter that sums up a finished batch: how strong it tested, how much it gave, and how much of it was real flower instead of trim.',
        ),
        ol([
          [b('THC points and yield points'), ' are read from the tables below.'],
          [b('They are averaged'), ', and a half rounds up. 4 is an A, 3 a B, 2 a C, 1 a D and 0 an F.'],
          [
            b('The quality score can move it one letter.'),
            ` The score is the flower share of the packaged weight plus ${G.popcorn === 0.5 ? 'half' : percent(G.popcorn)} of the popcorn share. At ${number(G.up, 2)} or more the grade goes up a letter. Under ${number(G.down, 2)} it goes down a letter.`,
          ],
        ]),
        h(
          'div',
          { class: 'gtwo' },
          table(
            ['THC', numeric('Points')],
            [
              ...cuts(G.thc, '%').slice(0, SETTINGS.thcMin >= G.thc[2] ? 3 : 4),
              [`Under ${SETTINGS.thcMin}%`, String(G.lowThc).replace('-', '−')],
            ],
          ),
          table(
            ['Yield (g/sq ft)', numeric('Points')],
            [...cuts(G.yield, ''), [`Under ${G.yield.at(-1)}`, '0']],
          ),
        ),
        ex(
          `Example: ${nm(x)}`,
          steps([
            ['THC', `${n1(x.thc)}%`, pts(a.thc)],
            ['Yield', `${n1(x.y)} g/sq ft`, pts(a.yld)],
            [
              'Average, halves round up',
              `(${a.thc} + ${a.yld}) ÷ 2`,
              `${a.base}, a${sc(a.base) === 'A' || sc(a.base) === 'F' ? 'n' : ''} ${sc(a.base)}`,
            ],
            [
              'Quality score',
              number(a.q, 2),
              a.move > 0
                ? 'Up one letter' + (a.base >= 4 ? ', but it is already an A' : '')
                : a.move < 0
                  ? 'Down one letter'
                  : 'No change',
            ],
            [b('Grade'), '', b(x.thc < G.floor ? 'F' : a.grade)],
          ]),
        ),
        h('h4', { id: 'guide/penalty' }, 'The THC penalty, and why some batches show two grades'),
        p(
          `At Lantern Hill, product under ${SETTINGS.thcMin}% THC cannot go to stores. So a batch under ${SETTINGS.thcMin}% gets ${String(G.lowThc).replace('-', '−')} THC points, however well it grew. Beside its grade you also see what it would have been without the penalty, which tells you whether the growing or only the THC went wrong. The first grade is the one that counts. Under ${G.floor}% THC is always an F.`,
        ),
        pen
          ? ex(
              `Example: ${nm(pen)}`,
              p(
                `It tested ${number(pen.thc, 2)}% and yielded ${n1(pen.y)} g/sq ft. It shows as `,
                b(gradeText(pen)),
                ': it grew well enough, but the THC was too low.',
              ),
            )
          : null,
        trust(
          p(
            'THC is one lab result per batch, and a small difference can cross a line: ',
            `${n1(SETTINGS.thcMin - 0.1)}% and ${n1(SETTINGS.thcMin + 0.1)}% are ${pts(points(SETTINGS.thcMin + 0.1, G.thc) - G.lowThc)} apart. Read a grade together with its yield and THC.`,
          ),
          p(`Grades so far: ${and(cnt.filter(y => y[1]).map(([k, n]) => `${n} ${k}`))}.`),
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'thc',
    t: 'THC: Safe, Watch, Risky',
    b: () => {
      const live = unique(batches.filter(y => y.status === 'Growing').map(y => y.strain))
        .map(s => [s, thcRecord(s)])
        .sort((x, y) => y[1].rank - x[1].rank);
      return [
        p(
          `How likely a strain is to test under ${SETTINGS.thcMin}%, the lowest THC that can be sold in stores. It looks at every lab result since Cycle ${FIRST_CYCLE}.`,
        ),
        ul(thcRules()),
        live.length
          ? ex(
              'The strains growing now',
              table(
                ['Strain', 'THC', numeric('Tests'), numeric('Average'), numeric('Lowest')],
                live.map(([s, t]) => [
                  strainLabel(s),
                  h(
                    'span',
                    {
                      class:
                        t.label === 'Safe'
                          ? 'up'
                          : t.label === 'Watch'
                            ? 'warn'
                            : t.label === 'Risky'
                              ? 'down'
                              : 'sub',
                    },
                    t.label,
                  ),
                  t.n,
                  t.n ? n1(t.mean) + '%' : '',
                  t.n ? number(t.lo.labThc, 2) + '%' : '',
                ]),
              ),
            )
          : null,
        trust(
          p(
            'It is a record of past tests, not a forecast. One low test keeps a strain at Risky until it is more than ',
            `${PLAN_RULES.thcCycles} finished cycles old.`,
          ),
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'trim',
    t: 'Trim share',
    b: () => {
      const x = E();
      return [
        p('The part of the packaged weight that is trim. Lower is better: more of the batch is flower.'),
        calc('Trim share = trim ÷ (flower + popcorn + trim)'),
        ex(
          `Example: ${nm(x)}`,
          p(
            `${number(x.t)} g of trim in ${number(x.f + x.p + x.t)} g packaged is `,
            b(percent(x.t / (x.f + x.p + x.t))),
            '.',
          ),
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'expected',
    t: 'Expected yield (lb)',
    b: () => {
      const r = ROOM_ORDER.map(roomNow).find(y => !y.empty && y.g.some(z => z.tg));
      const a = r ? r.g.filter(y => y.tg) : [];
      const d = finished.filter(y => y.dev != null);
      const cy = unique(d.map(y => y.cycle))
        .sort((x, y) => x - y)
        .slice(-5);
      return [
        p('The weight of flower and popcorn a room should give if every strain hits its target.'),
        calc('Expected pounds = canopy × target ÷ 453.6 grams in a pound'),
        a.length
          ? ex(
              `Example: Flower ${r.b.room}, growing now`,
              table(
                ['Strain', numeric('Canopy (sq ft)'), numeric('Target'), numeric('Expected (lb)')],
                [
                  ...a.map(y => [
                    strainLabel(y.strain),
                    n1(y.sqft),
                    n1(y.tg),
                    number(toPounds(expectedGrams(y))),
                  ]),
                  [b('Total'), '', '', b(number(toPounds(sum(a.map(expectedGrams)))))],
                ],
              ),
            )
          : null,
        d.length
          ? trust(
              p(
                `Single batches landed ${percent(average(d.map(y => Math.abs(y.dev))))} away from their target on average, above or below. Whole cycles come closer, because highs and lows cancel out:`,
              ),
              table(
                ['Cycle', 'Actual against expected'],
                cy.map(c => [c, signedPercent(againstTarget(d.filter(y => y.cycle === c)))]),
              ),
            )
          : null,
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'estimate',
    t: 'Estimated weight after the cut',
    b: () => {
      const x = IN_PROCESS.map(y => [y, estimateFor(y)])
        .filter(y => y[1] && !y[1].odd)
        .at(-1);
      const s = pastMisses.shuckedtotal;
      const w = pastMisses.wettotal;
      return [
        p(
          'Once a room is cut, its real weight is a better guide than the target. Each cut batch gets an estimate until it is finished.',
        ),
        ul([
          `From the wet weight on cut day, then from the shucked weight once that is entered. In the past, a steady share of each ended up in packages.`,
          `The share is the strain’s own, from the ${ESTIMATE_RULES.cycles} finished cycles before it, when it has at least ${ESTIMATE_RULES.minBatches} batches. Otherwise it is the average of all strains.`,
          `Ranges are wide enough to have held ${number(ESTIMATE_RULES.cover * 10)} of 10 past batches.`,
          'A shucked weight that does not fit the wet weight is ignored until it does.',
          `Finished batches are checked the same way. If the packages add up to more than ${percent(ESTIMATE_RULES.offBy)} above or below what the shucked weight points to, the batch is listed under Missing records.`,
        ]),
        x
          ? ex(
              `Example: ${nm(x[0])}`,
              p(
                `${x[1].from === 'shucked' ? 'Shucked' : 'Wet'} weight ${number(x[1].from === 'shucked' ? x[0].sh : x[0].wet)} g. About ${percent(x[1].total / (x[1].from === 'shucked' ? x[0].sh : x[0].wet), 1)} of that is expected in packages: `,
                b(`${number(toPounds(x[1].total))} lb in total`),
                `, of which ${poundRange(x[1].fLo, x[1].fHi)} is flower and popcorn.`,
              ),
            )
          : null,
        s.mean != null && w.mean != null
          ? trust(
              p(
                `Checked on ${w.n} finished batches, each estimated only from earlier cycles. Total weight was off by ${percent(s.mean, 1)} on average from the shucked weight and ${percent(w.mean, 1)} from the wet weight. The split between flower and trim is less certain: off by ${percent(pastMisses.shuckedflower.mean, 1)} and ${percent(pastMisses.wetflower.mean, 1)}.`,
              ),
            )
          : null,
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'scorecard',
    t: 'Strain scorecard',
    b: () => [
      p('Ranks strains for planning. THC comes first, then yield.'),
      ul([
        [
          b('Yield'),
          `: average of the last ${PLAN_RULES.recent} finished batches, whatever their grade. This is not the target, which counts only A and B batches.`,
        ],
        [b('Varies'), ': how far batches usually land from the strain’s own average. Smaller is steadier.'],
        [b('Trim'), ': trim share over all its finished batches.'],
        [
          b('Reserve'),
          ': whether the Strain List approves the strain for the Reserve line, Lantern Hill’s premium label.',
        ],
        [
          b('Proven'),
          `: ${PLAN_RULES.proven} or more finished batches. Strains with fewer are listed apart and never ranked above proven ones.`,
        ],
      ]),
      trust(
        p(
          `It covers batches since Cycle ${FIRST_CYCLE}. It does not know why a batch did badly, so a strain that had a bad room looks the same as a bad strain.`,
        ),
      ),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'alerts',
    t: 'Needs attention',
    b: () => [
      p(
        'The four lists on Overview. Each line opens the room or batch it is about, and leaves by itself once the cause is fixed.',
      ),
      ul(alertRules()),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'work',
    t: 'Room work: percent done and late',
    b: () => [
      p(
        'Cleaning, defoliation and trellis work is marked by row, section and side. A full row has ',
        `${WORK_RULES.sections} sections with a left and a right side. Rows with a gap have fewer.`,
      ),
      calc('Percent done = sides marked ÷ all sides in the room'),
      p(
        `A task is late when its allowed days have passed and it is not at 100%. Allowed days after the planned date: ${WORK_TASKS.map(w => `${w.name} (${dayCount(w.max)})`).join(', ')}.${WORK_TASKS.some(w => w.optional) ? ` ${and(WORK_TASKS.filter(w => w.optional).map(w => w.name))} can be marked as not needed.` : ''}`,
      ),
      trust(
        p(
          'It shows what was marked, on the date that was entered. Work that was done but not marked looks unfinished.',
        ),
      ),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'records',
    t: 'Records (Greenhouse enhanced)',
    b: () => [
      p(
        'The best yield of a batch, the highest THC of a batch, and the best yield of a whole room. Click one to open it.',
      ),
      p(
        `Only finished batches count, since Cycle ${FIRST_CYCLE} and of ${SETTINGS.targetMinArea} sq ft or more, so a test block cannot hold a record. A room counts once all its batches are finished.`,
      ),
      p('A new record is marked “New” and mentioned on Overview for a week after its trim-finished date.'),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'trophies',
    t: 'Trophies (Greenhouse enhanced)',
    b: () => [
      p(
        `For fun, from the batch records. A strain needs ${SETTINGS.plan.proven} finished batches of ${SETTINGS.targetMinArea} sq ft or more. The filters do not change them.`,
      ),
      ul(trophies().map(x => [b(x.t), `: ${x.why}.${x.one ? ' One strain holds it at a time.' : ''}`])),
      trust(
        p(
          'They describe what happened, not what a strain will do next. Do not plan a cycle by them: the Planner has the numbers for that.',
        ),
      ),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'sources',
    t: 'Where the numbers come from',
    b: () => [
      p(
        'Every number comes from a spreadsheet the team already keeps. When two of them disagree, one always wins, and the disagreement is listed under ',
        go('status', 'Status'),
        '.',
      ),
      table(
        ['What', 'Comes from', 'If it disagrees'],
        [
          ['Weights', 'Batch log of each harvest batch', 'Batch History weights are not used'],
          ['Canopy', 'Plant map of the room', 'Then Batch History, then planned rows'],
          ['Plants harvested', 'Batch log, once cut', 'The log wins over Batch History'],
          ['THC, trim-finished date', 'Batch History', ''],
          ['Cut date', 'Batch log', 'Batch History wins if they are more than 3 days apart'],
          ['First day of flower', 'Batch log', 'The schedule wins if the log’s date cannot be right'],
          ['Planned dates and tasks', 'Room Schedule', ''],
          ['Mom room dates', 'Mom Rotation', ''],
          ['Strains in a room', 'Batch History', 'Then Cycle Plan, then a Planner draft'],
          ['Room work', 'Marks made on Room progress', ''],
          ['Drenches', 'IPM Calendar', ''],
        ],
      ),
    ],
  },

  {
    g: 'Using each page',
    id: 'p-overview',
    t: 'Overview',
    b: () => [
      p(
        'Start here. One card per flower room, then everything that needs attention. In the menu, a red light beside a page means something there is late, and an amber one that something is missing or needs a look.',
      ),
      ul([
        'Click a room for its strains, tasks and past results.',
        'The colored strip shows which strain is in which row.',
        '“Expected” is the weight if every strain hits its target. The last line is how the room did in its latest finished cycle.',
      ]),
    ],
  },
  {
    g: 'Using each page',
    id: 'look',
    t: 'Looks: Greenhouse and Greenhouse enhanced',
    b: () => [
      p(
        'Three looks with the same numbers: Plain, Greenhouse and Greenhouse enhanced. Choose one under “Look” at the bottom of the menu. This browser remembers it, and paper always gets the plain look.',
      ),
      p(b('In both greenhouse looks:')),
      ul([
        'Overview: each room has one line of plants per row. Height and buds follow the day of the cycle. Buds, and the end of each slab, have the strain\u2019s color. The lamps go from cool white after loading to deep amber near the cut, and are off in an empty room. Marks on the line under the day are planned tasks: green is done, red is late.',
        'Room progress: the room seen from above. Lit canopy is marked as done. Buds show the strain\u2019s color in rows with one strain.',
        'Schedule, by room: plants stand where they are on each date. Bright ones have been grown, faded ones are past or still to come.',
        'Schedule, by stage: cuttings stand under a dome until they are transplanted, then grow in pots. Cut plants hang and turn brown while they dry. Pots have the strain\u2019s color, gray if no strain is planned.',
        'Schedule, mom room: moms grow from cuttings into full pots. The round marks are planned dates: T is the transplant, 1 to 4 are the toppings, F is the final topping.',
        `Batches and strains: one card per strain, averaged over the finished batches the filters pick. The white marks are the target and the ${SETTINGS.thcMin}% THC limit. Click a card to see only that strain.`,
      ]),
      p(b('Only in Greenhouse enhanced:')),
      ul([
        'The sky over the building follows the clock of this computer, with the sun, the moon and its phase.',
        'Overview: a room with a drench today has dripping benches and the product’s name, from the IPM Calendar. On the planned cut day there are racks of cut plants, on the reset day clean benches, and on the loading day carts of young plants.',
        'Click a room to step inside. You see it from the door, the same way round as Room progress, with section 1 at the far end. Point at a row to see its strain. The Flower buttons or the left and right arrow keys go to the next room, and Esc goes back to Overview.',
        'Under “Show finished work”, pick a task to see its finished sections from above. This shows what was marked. Marking itself is on Room progress.',
        'Without a plant map, strains are placed by their share of the canopy, not by their real rows.',
        'Overview counts down to the next cut. From a week before until the room is loaded again, it also lists the steps of harvest week with their planned days.',
        'Room progress: a wave of light runs down the rows when a task reaches 100%.',
        'Batches and strains has a record board, and trophies on the strain cards. Point at a trophy for the numbers behind it, or open the trophy case for all of them.',
        'Planner shows the five rooms as planned, and they change as you choose strains. Rows are in the order of the list. Click a room to go to its strains.',
        'IPM shows what each room gets at the next drench. Status shows each spreadsheet as a pipe: green was read, amber was read but has things to check.',
      ]),
      trust(
        p(
          'The pictures are drawings from the schedule, not photos or measurements. They do not show how the plants really look, or how far a cut or a reset really is.',
        ),
      ),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-progress',
    t: 'Room progress',
    b: () => [
      p(
        'How far cleaning, defoliation and trellis work is, seen from the door: the door is at the bottom of the map and section 1 is at the far end.',
      ),
      ol([
        'Pick the room, then the task.',
        'Click a square for one side of one section. L, R, the row name and “Mark whole room” do more at once.',
        'If the work was done earlier, set “Date done” first.',
        'Changes save by themselves. Undo takes back the last one.',
      ]),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-week',
    t: 'Weekly sheet',
    b: () => [
      p(
        'One printed page for assigning the team, filled in from the schedule, Room progress, the mom dates and the IPM Calendar. It opens on next week from Thursday on.',
      ),
      ol([
        'Use Earlier and Later to change the week.',
        'Click a line to reword it, × to hide it, or type under a section to add one.',
        '“Change the standing list” changes the repeating items from that week on.',
        'Click Print. It always fits on one page.',
      ]),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-ipm',
    t: 'IPM',
    b: () => [
      p(
        'A month at a time of the IPM Calendar workbook: which drench is due on which day, at what dose, and in which rooms.',
      ),
      ul([
        'Use Earlier, Later or the month list to move. The outlined day is today.',
        'Flower rooms share one color, and Veg and Mom share another. The key is above the calendar.',
        'Each product has its own colored tag, the same everywhere on the page.',
        'A room loaded in the last week gets Root Tonic as well.',
        'Veg and Mom get the same drench. What is added for moms only is listed under the calendar.',
        'Cut days come from the schedule.',
        'Print gives one landscape page for the month.',
      ]),
      trust(
        p(
          'It shows what the workbook says, not what was done: drenches are not marked off here. The product names are invented.',
        ),
      ),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-schedule',
    t: 'Schedule',
    b: () => [
      p('Planned dates for every room, up to 12 months ahead.'),
      ul([
        [b('By room'), ': when each room is in flower, with tags for the planned work.'],
        [b('By stage'), ': what is in veg, in flower and drying at the same time.'],
        [
          b('Mom room'),
          ': when to take cuts that replace the moms. This is separate from taking clones for the flower rooms.',
        ],
        'Each color is a cycle. Bright bars are happening today, faded bars are past or planned.',
      ]),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-planner',
    t: 'Planner',
    b: () => [
      p(
        'Choose strains for coming cycles and see the expected weight and the warnings before mom cuts are due.',
      ),
      ol([
        'Pick the cycle. A new cycle starts as a copy of the one before.',
        'Change strains and rows room by room, or click “Keep as is” to accept the copy.',
        'Enter buyer requests to see whether the plan meets them.',
        'Type the result into Cycle Plan from the table at the bottom.',
      ]),
      p(
        'Drafts are used on the schedule right away. Once a cycle is in the workbook, the workbook is used and the draft is ignored.',
      ),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-batches',
    t: 'Batches and strains',
    b: () => [
      p('Every batch, and how strains and rooms compare.'),
      ul([
        'The filters at the top change the two charts and the table. Pick a strain or a room to see one bar per batch.',
        'Click a table heading to sort, or a row for the full record.',
        '“In processing” lists batches that are cut and not finished. “Expected yield” compares whole cycles. The filters do not change these two.',
      ]),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-status',
    t: 'Status',
    b: () => [
      p('Whether the last refresh could read each spreadsheet, and what to check in them.'),
      ul([
        'The dot next to Status in the menu is green when all is well, amber when a source was skipped and red when the refresh failed.',
        'A failed refresh leaves the last good dashboard in place.',
        'This demo reads no spreadsheets: the page shows a simulated refresh, with the kind of problems the real one reports.',
      ]),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-financials',
    t: 'Financials',
    b: () => [
      p(
        'Everything about money, on its own pages. The explanations are there too, under “How it’s calculated”.',
      ),
    ],
  },
];
