import { TODAY } from '../clock.js';
import { startingMarks } from '../data/marks.js';
import { render } from '../router.js';

/* ===== saving =====
   Room progress, the Planner and the weekly sheet can be edited. The demo's own marks are made fresh for every date
   (data/marks.js). Only what a visitor changes is kept, in this browser, and is laid over them on the next visit.
   (The real tool saves to a small shared file next to the page instead.) */
const KEY = 'lantern-edits';

/* Everything that can be edited: cycles (marks by "cycle-room"), plans (by cycle), weeks (by Monday) and standing */
export const saved = {};

/* What the edit buttons need to know. undo: marks, undoP: plans, undoW: weekly sheet */
export const editor = { msg: '', at: null, undo: [], undoP: [], undoW: [], date: null };

const copy = x => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const original = startingMarks(TODAY);

function readEdits() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function load() {
  const edits = readEdits();
  const now = copy(original);
  for (const [key, tasks] of Object.entries(edits.tasks || {})) {
    const cycle = (now.cycles[key] ||= { marks: {}, skip: {} });
    for (const [task, { marks, skip }] of Object.entries(tasks)) {
      cycle.marks[task] = marks;
      if (skip) cycle.skip[task] = skip;
      else delete cycle.skip[task];
    }
  }
  for (const [cycle, plan] of Object.entries(edits.plans || {})) {
    if (plan) now.plans[cycle] = plan;
    else delete now.plans[cycle];
  }
  if (edits.weeks) now.weeks = edits.weeks;
  if (edits.standing) now.standing = edits.standing;
  if (edits.at) now.at = edits.at;
  Object.keys(saved).forEach(k => delete saved[k]);
  Object.assign(saved, now);
}

/* Only the differences from the demo's own marks */
function edits() {
  const tasks = {};
  for (const [key, { marks, skip }] of Object.entries(saved.cycles)) {
    const was = original.cycles[key] || { marks: {}, skip: {} };
    for (const task of new Set([...Object.keys(marks), ...Object.keys(skip), ...Object.keys(was.skip)])) {
      if (same(marks[task] || {}, was.marks[task] || {}) && skip[task] === was.skip[task]) continue;
      (tasks[key] ||= {})[task] = { marks: marks[task] || {}, skip: skip[task] };
    }
  }
  const plans = {};
  for (const cycle of new Set([...Object.keys(saved.plans), ...Object.keys(original.plans)]))
    if (!same(saved.plans[cycle], original.plans[cycle])) plans[cycle] = saved.plans[cycle] || null;
  return { tasks, plans, weeks: saved.weeks, standing: saved.standing, at: saved.at };
}

export function save() {
  editor.at = new Date();
  saved.at = editor.at.toISOString();
  try {
    localStorage.setItem(KEY, JSON.stringify(edits()));
    editor.msg = '';
  } catch {
    editor.msg = 'This browser does not keep data, so changes last until the page closes.';
  }
}

const forgetUndo = () => Object.assign(editor, { undo: [], undoP: [], undoW: [], date: null });

export function resetEdits() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing was kept */
  }
  forgetUndo();
  Object.assign(editor, { msg: '', at: null });
  load();
}

/* Draw the page again after an edit. Not while a button is held down, or the click on it would be lost. */
let held = false;
let waiting = false;
export const redraw = () => {
  if (held) waiting = true;
  else render(document.activeElement?.dataset?.k || '');
};
addEventListener('pointerdown', e => (held = !e.target.closest?.('select,input')), true);
['pointerup', 'pointercancel'].forEach(name =>
  addEventListener(
    name,
    () => {
      held = false;
      if (!waiting) return;
      waiting = false;
      setTimeout(redraw);
    },
    true,
  ),
);

/* A message beside the page title, or '' for none */
export const say = msg => {
  if (msg) editor.msg = msg;
  redraw();
};

/* The same demo open in a second tab: take over what was changed there */
addEventListener('storage', e => {
  if (e.key !== KEY && e.key !== null) return;
  forgetUndo();
  load();
  redraw();
});

load();
