// Dec 19, 2026: new modules for the shell, Plan
// (This Week, Your Year) and Developer > Before & After.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const html = read('nyla-os.html');
const sw = read('sw.js');

test('every module the page loads exists and is in the offline cache', () => {
  const srcs = [...html.matchAll(/<script type="text\/nyla-jsx" src="([^"]+)"/g)].map(m => m[1]);
  assert.ok(srcs.includes('js/shell.jsx') && srcs.includes('js/plan-week.jsx') && srcs.includes('js/plan-year.jsx') && srcs.includes('js/dev-redesigns.jsx'));
  const missing = srcs.filter(s => !fs.existsSync(new URL(s, root)));
  const uncached = srcs.filter(s => !sw.includes(`'./${s}'`));
  assert.deepEqual(missing, []);
  assert.deepEqual(uncached, []);
});

test('the new modules read no app globals at load time', () => {
  // Same rule as coach-load-order: a top-level value that reads C or calls
  // toast throws before the main script has run and leaves the app blank.
  const bad = [];
  for (const f of ['js/shell.jsx', 'js/plan-week.jsx', 'js/plan-year.jsx', 'js/dev-redesigns.jsx']) {
    read(f).split('\n').forEach((line, i) => {
      if (!/^const \w+ = /.test(line) || /^const \w+ = (\(|async\b|\w+ =>|React\.)/.test(line)) return;
      if (/\bC\.\w|\btoast\(|\bNAV\b/.test(line)) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('Plan sits in the nav and the Planning group', () => {
  assert.match(html, /\{ id:'plan',\s+label:'Plan',\s+sub:\['This Week','Your Year'\] \}/);
  assert.match(read('js/shell.jsx'), /\['home','plan','calendar','tasks','lists'\]/);
});

test('Your Year puts a goal in the right quarter', () => {
  const src = read('js/plan-year.jsx');
  const fn = src.match(/const plany_quarterOf = ([\s\S]*?\n};)/)[1].replace(/;$/, '');
  const quarterOf = eval(`(${fn})`);
  assert.equal(quarterOf({ periodType: 'quarterly', periodValue: '2027-Q3' }, 2027), 3);
  assert.equal(quarterOf({ periodType: 'monthly', periodValue: '2027-05' }, 2027), 2);
  assert.equal(quarterOf({ periodType: 'monthly', periodValue: '2027-12' }, 2027), 4);
  assert.equal(quarterOf({ periodType: 'quarterly', periodValue: '2026-Q1' }, 2027), 0);
  assert.equal(quarterOf({ periodType: 'yearly', periodValue: '2027' }, 2027), 0);
});

test('every saved redesign has its pictures, and none show her real projects', () => {
  const idx = JSON.parse(read('design-history/index.json'));
  assert.ok(Array.isArray(idx.redesigns) && idx.redesigns.length >= 2);
  const missing = [];
  for (const r of idx.redesigns) {
    for (const p of r.pages) {
      if (!fs.existsSync(new URL(`design-history/${r.id}/after/${p.key}.jpg`, root))) missing.push(`${r.id}/after/${p.key}`);
      if (p.before !== false && !fs.existsSync(new URL(`design-history/${r.id}/before/${p.key}.jpg`, root))) missing.push(`${r.id}/before/${p.key}`);
    }
  }
  assert.deepEqual(missing, []);
  // The Developer overview reads her real project list from the Mac. This
  // repo is public, so its screenshot never goes in design-history.
  const files = fs.readdirSync(new URL('design-history/', root), { recursive: true }).map(String);
  assert.deepEqual(files.filter(f => /dev-overview|dev-projects|dev-skills/.test(f)), []);
});

// Pull one top-level arrow function out of a module file and run it on its own.
const fnFrom = (file, name) => {
  const src = read(file);
  const one = src.match(new RegExp(`^const ${name} = (.*);$`, 'm'));                 // a one-liner
  const many = src.match(new RegExp(`^const ${name} = ([\\s\\S]*?\\n\\}\\)?);$`, 'm')); // ends on its own line
  const body = one && !/[{(]\s*$/.test(one[1]) ? one[1] : many[1];
  return eval(`(${body})`);
};

test('a goal added on Your Year has the shape Goals saves', () => {
  const newGoal = fnFrom('js/plan-year.jsx', 'plany_newGoal');
  const q = newGoal('  Launch the spring campaign ', 2027, 1, 42);
  assert.equal(q.id, 42);
  assert.equal(q.title, 'Launch the spring campaign');
  assert.equal(q.periodType, 'quarterly'); assert.equal(q.periodValue, '2027-Q1');
  assert.deepEqual(q.milestones, []); assert.equal(q.progress, 0);
  const y = newGoal('Run a 10K', 2027, 0, 43);
  assert.equal(y.periodType, 'yearly'); assert.equal(y.periodValue, '2027');
  // And Your Year files it under the quarter it was added to.
  const quarterOf = fnFrom('js/plan-year.jsx', 'plany_quarterOf');
  assert.equal(quarterOf(q, 2027), 1);
});

test('This Week carries only unfinished tasks from earlier days', () => {
  const leftBehind = fnFrom('js/plan-week.jsx', 'planw_leftBehind');
  const tasks = [
    { id: 1, done: false, calendarDate: '2026-12-15' },          // earlier, open: carried
    { id: 2, done: true, calendarDate: '2026-12-15' },           // earlier, done: stays
    { id: 3, done: false, calendarDate: '2026-12-19' },          // today: stays
    { id: 4, done: false, calendarDate: null },                  // someday: stays
    { id: 5, done: false, calendarDate: '2026-12-10', source: 'calendar' }, // a calendar item: stays
  ];
  assert.deepEqual(leftBehind(tasks, '2026-12-19').map(t => t.id), [1]);
});

test('week numbers match the ISO calendar', () => {
  const weekNo = fnFrom('js/plan-week.jsx', 'planw_weekNo');
  assert.equal(weekNo(new Date(2026, 11, 17)), 51);
  assert.equal(weekNo(new Date(2027, 0, 1)), 53);   // Jan 1 2027 is a Friday: still week 53 of 2026
  assert.equal(weekNo(new Date(2027, 0, 4)), 1);
});
