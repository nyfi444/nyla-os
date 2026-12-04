// Checking tasks off (js/tasks-core.js, moved out of nyla-os.html Dec 4 2026 with no change in behavior).
// Run: node --test tests/tasks-core.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const T = require('../js/tasks-core.js');

const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = key(new Date());
const plus = (n, from) => { const d = from ? new Date(from + 'T00:00') : new Date(); d.setDate(d.getDate() + n); return key(d); };

test('checking a one-off task marks it done today, nothing added', () => {
  const r = T.toggleTaskIn([{ id: 1, text: 'a', done: false }], 1);
  assert.equal(r.nowDone, true); assert.equal(r.spawned, null);
  assert.equal(r.list.length, 1); assert.equal(r.list[0].done, true); assert.equal(r.list[0].completedDate, today);
});

test('checking a repeating task adds its next copy, linked by spawnedId', () => {
  const r = T.toggleTaskIn([{ id: 1, text: 'a', done: false, repeat: 'weekly', calendarDate: today }], 1);
  assert.equal(r.list.length, 2); assert.ok(r.spawned);
  assert.equal(r.spawned.calendarDate, plus(7)); assert.equal(r.spawned.done, false);
  assert.equal(r.list[0].spawnedId, r.spawned.id);
});

test('unchecking takes back an untouched next copy', () => {
  const first = T.toggleTaskIn([{ id: 1, text: 'a', done: false, repeat: 'daily' }], 1);
  const back = T.toggleTaskIn(first.list, 1);
  assert.equal(back.nowDone, false); assert.equal(back.list.length, 1);
  assert.equal(back.list[0].done, false); assert.equal(back.list[0].completedDate, null); assert.equal(back.list[0].spawnedId, undefined);
});

test('unchecking keeps a next copy that was already done', () => {
  const first = T.toggleTaskIn([{ id: 1, text: 'a', done: false, repeat: 'daily' }], 1);
  const list = first.list.map((x) => (x.id === first.spawned.id ? { ...x, done: true } : x));
  assert.equal(T.toggleTaskIn(list, 1).list.length, 2);
});

test('an unknown id changes nothing', () => {
  const list = [{ id: 1, text: 'a', done: false }];
  const r = T.toggleTaskIn(list, 99); assert.equal(r.list, list); assert.equal(r.spawned, null);
});

test('repeat dates: daily, weekdays skip the weekend, weekly, monthly, a future date counts from itself', () => {
  assert.equal(T.nextRepeatDate({ repeat: 'daily' }), plus(1));
  assert.equal(T.nextRepeatDate({ repeat: 'weekly', calendarDate: plus(3) }), plus(10));
  const fri = '2030-01-04'; assert.equal(T.nextRepeatDate({ repeat: 'weekdays', calendarDate: fri }), '2030-01-07');
  assert.equal(T.nextRepeatDate({ repeat: 'monthly', calendarDate: '2030-01-15' }), '2030-02-15');
  assert.deepEqual(T.REPEAT_OPTS.map((o) => o[0]), ['', 'daily', 'weekdays', 'weekly', 'monthly']);
});
