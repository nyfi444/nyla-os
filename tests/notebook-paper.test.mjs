// Notebook templates and paper: js/notebook-templates.js.
// Run: node --test tests/notebook-paper.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const win = {};
new Function('window', readFileSync(join(here, '..', 'js', 'notebook-templates.js'), 'utf8'))(win);
const N = win.nylaNotebook;
const day = new Date(2026, 11, 18, 9, 0);

test('the original twelve templates are still there, dated for the given day', () => {
  const t = N.templates(day);
  for (const name of ['Meeting Notes', 'Daily Journal', 'Weekly Review', 'Shadow Work', 'Letter to Future Self']) assert.ok(t[name], name);
  assert.match(t['Daily Journal'], /Friday, December 18, 2026/);
});

test('paper is plain, lined, dots or grid; anything else reads as plain', () => {
  assert.deepEqual(N.PAPERS.map(p => p.id), ['plain', 'lined', 'dots', 'grid']);
  assert.equal(N.paperOf({ paper: 'lined' }), 'lined');
  assert.equal(N.paperOf({ paper: 'url(x)' }), 'plain');
  assert.equal(N.paperOf({}), 'plain');
  assert.equal(N.paperOf(null), 'plain');
});

test('the Daily Page opens on lined paper with the day, a schedule and a to do list', () => {
  const t = N.templates(day);
  const html = t['Daily Page'];
  assert.ok(html, 'Daily Page is a template');
  assert.match(html, /<h2>Friday<\/h2>/);
  assert.match(html, /December 18/);
  for (const label of ['Today I am focused on', 'Big three', 'Schedule', 'To do', 'Little reminders']) assert.ok(html.includes(label), label);
  assert.ok(html.includes('8 am') && html.includes('9 pm'), 'hours from morning to night');
  assert.equal(N.paperForTemplate('Daily Page'), 'lined');
  assert.equal(N.paperForTemplate('Meeting Notes'), 'plain');
  assert.ok(!/—/.test(html), 'no em dashes');
});

test('the Daily Note button makes a Daily Page on lined paper, one per day', () => {
  const n = N.dailyNote(day);
  assert.equal(n.name, 'Daily · 2026-12-18', 'same name as before, so an existing daily note is still found');
  assert.equal(n.paper, 'lined');
  assert.equal(n.content, N.templates(day)['Daily Page']);
});

test('the daily note is named by her local date, not the UTC date (late evening stays today)', () => {
  const lateEvening = new Date(2026, 11, 18, 23, 30);
  assert.equal(N.dailyNote(lateEvening).name, 'Daily · 2026-12-18');
});
