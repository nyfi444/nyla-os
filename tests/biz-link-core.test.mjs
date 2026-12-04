// The business link's rules (js/biz-link-core.js), Dec 4 2026.
// Run: node --test tests/biz-link-core.test.mjs
// Plan: the Obsidian note 03 Projects/Nyla OS/Business Link Plan.md, "The two-way check-off".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const B = require('../js/biz-link-core.js');
const T = require('../js/tasks-core.js');

const todo = (id, x = {}) => ({ id, title: 'To-do ' + id, due: '2026-12-10', time: '', priority: 'medium', area: 'Admin', status: 'todo', doneAt: '', repeat: '', ...x });
const sum = (todos) => ({ business: 'Semester HQ', at: '2026-12-04T12:00:00Z', today: '2026-12-04', todos, counts: {}, numbers: [] });
const mine = [{ id: 1, text: 'My own task', done: false }];
const merge = (tasks, todos, state = {}) => B.mergeSummary(tasks, 'shq', 'Semester HQ', sum(todos), state);
const linked = (tasks) => tasks.filter((t) => t.biz);

test('new business to-dos come in as linked tasks with the business label and due date', () => {
  const r = merge(mine, [todo('a'), todo('b', { due: '' })]);
  assert.equal(r.tasks.length, 3); assert.equal(r.changed, true);
  const a = r.tasks.find((t) => t.id === 'biz:shq:a');
  assert.equal(a.text, 'To-do a'); assert.equal(a.calendarDate, '2026-12-10'); assert.equal(a.venture, 'Semester HQ'); assert.equal(a.source, 'biz');
  assert.deepEqual({ key: a.biz.key, id: a.biz.id, status: a.biz.status }, { key: 'shq', id: 'a', status: 'todo' });
  assert.equal(r.tasks[0], mine[0], 'her own task untouched');
});

test('done to-dos she never saw do not come in; done ones she has update', () => {
  const r = merge([], [todo('a', { status: 'done', doneAt: '2026-12-03T10:00:00Z' })]);
  assert.equal(r.tasks.length, 0);
});

test('checked off in the business: Nyla OS checks it off on the next refresh', () => {
  const one = merge([], [todo('a')]);
  const two = merge(one.tasks, [todo('a', { status: 'done', doneAt: '2026-12-04T15:00:00Z' })], one.state);
  const a = two.tasks[0]; assert.equal(a.done, true); assert.equal(a.biz.status, 'done'); assert.match(a.completedDate, /^2026-12-0[45]$/);
});

test('checked off in Nyla OS: no repeat copy, it is pending, and a refresh does not undo it', () => {
  const one = merge([], [todo('a', { repeat: 'weekly' })]);
  const t = T.toggleTaskIn(one.tasks, 'biz:shq:a');
  assert.equal(t.spawned, null, 'only the business makes the next one'); assert.equal(t.list.length, 1);
  assert.deepEqual(B.pending(t.list), [{ biz: 'shq', id: 'a', lid: 'biz:shq:a', action: 'done' }]);
  const r = merge(t.list, [todo('a', { repeat: 'weekly' })], one.state);
  assert.equal(r.tasks[0].done, true, 'still done while waiting to be sent');
});

test('once sent, settle records the business status and nothing is pending', () => {
  const one = merge([], [todo('a')]);
  const t = T.toggleTaskIn(one.tasks, 'biz:shq:a').list;
  const s = B.settle(t, 'biz:shq:a', 'done');
  assert.deepEqual(B.pending(s), []); assert.equal(s[0].biz.status, 'done');
});

test('unchecked in Nyla OS goes out as reopen', () => {
  const one = merge([], [todo('a', { status: 'todo' })]);
  const done = B.settle(T.toggleTaskIn(one.tasks, 'biz:shq:a').list, 'biz:shq:a', 'done');
  const back = T.toggleTaskIn(done, 'biz:shq:a').list;
  assert.deepEqual(B.pending(back).map((p) => p.action), ['reopen']);
});

test('the next occurrence the business made comes in as its own task', () => {
  const one = merge([], [todo('a', { repeat: 'weekly' })]);
  const two = merge(one.tasks, [todo('a', { repeat: 'weekly', status: 'done', doneAt: '2026-12-04T15:00:00Z' }), todo('a2', { repeat: 'weekly', due: '2026-12-17' })], one.state);
  assert.equal(linked(two.tasks).length, 2); assert.equal(two.tasks.find((t) => t.id === 'biz:shq:a2').calendarDate, '2026-12-17');
});

test('title and due date follow the business', () => {
  const one = merge([], [todo('a')]);
  const two = merge(one.tasks, [todo('a', { title: 'Renamed', due: '2026-12-12' })], one.state);
  assert.equal(two.tasks[0].text, 'Renamed'); assert.equal(two.tasks[0].calendarDate, '2026-12-12');
});

test('deleted in the business: an open one goes from Nyla OS, a done one stays', () => {
  const one = merge([], [todo('a'), todo('b')]);
  const b = B.settle(T.toggleTaskIn(one.tasks, 'biz:shq:b').list, 'biz:shq:b', 'done');
  const two = merge(b, [], one.state);
  assert.deepEqual(two.tasks.map((t) => t.id), ['biz:shq:b']);
});

test('deleted in Nyla OS: hidden there, never deleted in the business, and not brought back', () => {
  const one = merge(mine, [todo('a')]);
  const gone = one.tasks.filter((t) => t.id !== 'biz:shq:a');
  const two = merge(gone, [todo('a')], one.state);
  assert.equal(linked(two.tasks).length, 0, 'not brought back'); assert.deepEqual(two.state.hidden, ['shq:a']);
  assert.deepEqual(B.pending(two.tasks), [], 'nothing sent to the business');
  const three = merge(two.tasks, [], two.state); assert.deepEqual(three.state.hidden, [], 'forgotten once the business drops it');
});

test('another business is left alone', () => {
  const hq = [{ id: 'biz:hq:z', text: 'HQ one', done: false, source: 'biz', biz: { key: 'hq', id: 'z', status: 'todo' } }];
  const r = merge(hq, [todo('a')]);
  assert.ok(r.tasks.find((t) => t.id === 'biz:hq:z'));
});

test('a refresh that changes nothing says so (no needless save)', () => {
  const one = merge([], [todo('a')]);
  const two = merge(one.tasks, [todo('a')], one.state);
  assert.equal(two.changed, false); assert.equal(two.tasks, one.tasks);
});

test('a summary that is not a list of to-dos changes nothing', () => {
  for (const s of [null, {}, { todos: 'x' }]) { const r = B.mergeSummary(mine, 'shq', 'Semester HQ', s, {}); assert.equal(r.changed, false); assert.equal(r.tasks, mine); }
});

test('context for the Coach: open business to-dos by business, no ids', () => {
  const one = merge([], [todo('a', { due: '2026-12-01' }), todo('b')]);
  const c = B.context(one.tasks, '2026-12-04');
  assert.match(c, /Semester HQ/); assert.match(c, /To-do a/); assert.match(c, /overdue/); assert.ok(!c.includes('biz:shq'));
});
