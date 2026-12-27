# Lantern Hill

An operations dashboard for an indoor cannabis grower: what is growing in each room, what work is due or late, how finished
batches turned out, what to plant next, and what it is all worth.

**[Open the live demo](https://lysergicfox.github.io/lantern-hill/)** (made for a computer screen)

**All data here is fictional.** The company, strains, rules, weights, dates and dollars are invented.

![Greenhouse enhanced: five flower rooms under an evening sky, each drawn with plants as tall and as ripe as they are that day](img/greenhouse.jpg)

![Inside a room: five rows of plants seen from the door, with the facts about each strain beside them](img/room.jpg)

## Where it comes from

This is based on a dashboard I built for a working cultivation facility, which kept its records in dozens of separate
spreadsheets. The original reads those workbooks with a scheduled script, checks them against each other, and writes a single
page that anyone on the team can open. No server, no accounts, nothing to install.

For this demo I replaced every name, number and house rule, and swapped the spreadsheets for a data generator.

I designed the dashboard, set its rules and checked its results. The code was written by Claude, an AI assistant, under my
direction. The dashboard itself contains no AI: every number comes from a fixed formula that its Guide page explains.

## Things to try

- **Three looks**, under "Look" in the menu. *Plain* is all business. *Greenhouse* draws the same facts as a living picture: height,
  buds and lamp color follow each room's day. *Greenhouse enhanced* goes further, with a sky that follows your clock, a countdown to
  the next harvest, records and trophies.
- **Step into a room** in Greenhouse enhanced: click one on Overview, then use the arrow keys to walk to the next.
- **Room progress**: mark work by row, section and side. Finish the late task and watch it leave the alerts.
- **Planner**: swap strains for a coming cycle and see the expected weight and warnings change.
- **Weekly sheet**: a task list that fills itself in, can be reworded, and always prints on one page.
- **The small ? beside any number**: how it is calculated, with a worked example from a current batch.

Edits stay in your browser. **Reset demo** in the menu puts everything back.

## How it works

Plain JavaScript modules, CSS and canvas. No framework, no build step and no dependencies.

| Folder | What is in it |
| --- | --- |
| `js/data` | The fictional company: strains, calendar, story and the generator that turns them into a data set |
| `js/model` | The calculations: grades, targets, weight estimates, schedule, plans, sales and forecasts |
| `js/pages` | One file per page |
| `js/ui` | Charts, dialogs, tables and the menu |
| `js/greenhouse` | The drawn plants, building and light |
| `js/guide` | The explanations behind every ? |
| `js/settings.js` | Every business rule in one place |

A few parts worth a look:

- **The demo never goes stale.** The data is generated for today's date from fixed seeds, so there is always a room mid-cycle, a
  late task and a batch that went wrong, and everyone sees the same thing on the same day. `js/data/story.js` holds the plot. Add
  `?today=2027-03-15` to the address to visit another day.
- **Targets are earned, not picked.** A strain's target is the average of its own good batches in the last few cycles
  (`js/model/batches.js`).
- **Estimates come with honest ranges.** The final weight of a cut batch is predicted from its wet or dried weight. The range is
  measured by replaying past batches with only what was known then (`js/model/estimates.js`).

## Run it

Needs [Node](https://nodejs.org) 22 or newer, and nothing else.

```
npm start    # http://localhost:5180
npm test     # drives Edge or Chrome through every page, on many different dates
```

The page has to come from a web server, because browsers do not load modules from a double-clicked file.

## License

Copyright © 2026 Jared Nathenson. All rights reserved. You are welcome to read the code and use the demo, but not to reuse it.
