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
