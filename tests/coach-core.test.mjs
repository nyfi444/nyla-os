// Life Coach data layer: dreams, memory, action buttons, reply parsing and
// the context the Coach sees. Each test starts from empty storage.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../js/coach-core.js');

let store;
beforeEach(() => { store = C.memoryStorage(); C.useStorage(store); });
const get = k => JSON.parse(store.getItem(k) || 'null');
const put = (k, v) => store.setItem(k, JSON.stringify(v));

test('a dream needs a name; unknown area and status fall back safely', () => {
  assert.throws(() => C.upsertDream({ title: '   ' }), /needs a name/);
  const d = C.upsertDream({ title: ' Own a home in Charleston ', area: 'castle', status: 'nope', targetDate: '2030-13-40' });
  assert.equal(d.title, 'Own a home in Charleston');
  assert.equal(d.area, 'life');
  assert.equal(d.status, 'dreaming');
  assert.equal(d.targetDate, null);
  assert.equal(C.loadDreams().length, 1);
});

test('editing a dream keeps its id and created date', () => {
  const d = C.upsertDream({ title: 'Paris for my 21st', area: 'travel' });
  const e = C.upsertDream({ id: d.id, why: 'Because I promised myself' });
  assert.equal(e.id, d.id);
  assert.equal(e.created, d.created);
  assert.equal(e.title, 'Paris for my 21st');
  assert.equal(C.loadDreams().length, 1);
});

test('dream images: only https links or small inline photos are kept', () => {
  assert.equal(C.normalizeDream({ title: 'x', image: { kind: 'url', ref: 'javascript:alert(1)' } }).image, null);
  assert.equal(C.normalizeDream({ title: 'x', image: { kind: 'url', ref: 'http://a.com/p.jpg' } }).image, null);
  assert.deepEqual(C.normalizeDream({ title: 'x', image: { kind: 'url', ref: 'https://a.com/p.jpg' } }).image, { kind: 'url', ref: 'https://a.com/p.jpg' });
  assert.equal(C.normalizeDream({ title: 'x', image: { kind: 'data', ref: 'data:image/svg+xml;base64,AAAA' } }).image, null);
  assert.equal(C.normalizeDream({ title: 'x', image: { kind: 'data', ref: 'data:image/jpeg;base64,' + 'A'.repeat(130000) } }).image, null);
});

test('dream progress averages its goals and a real dream is 100', () => {
  const d = C.upsertDream({ title: 'Launch Lunar Love' });
  const goals = [{ id: 1, dreamId: d.id, progress: 40 }, { id: 2, dreamId: d.id, progress: 80 }, { id: 3, progress: 10 }];
  assert.equal(C.dreamProgress(d, goals, []), 60);
  assert.equal(C.dreamProgress(d, [], []), 0);
  assert.equal(C.dreamProgress({ ...d, status: 'real' }, [], []), 100);
  assert.equal(C.dreamProgress(d, goals, [], () => 150), 100); // clamped
});

test('memory: adds skip duplicates, removes by text, secrets never stored', () => {
  const p0 = C.emptyProfile();
  const { profile: p1, applied } = C.applyMemoryUpdates(p0, [
    { op: 'add', field: 'values', text: 'Freedom' },
    { op: 'add', field: 'values', text: ' freedom ' },
    { op: 'add', field: 'commitments', text: 'Gym 3x a week' },
    { op: 'add', field: 'openLoops', text: 'my key is sk-ant-abcdefghijklmnop' },
    { op: 'add', field: 'passwords', text: 'x' },
  ]);
  assert.equal(applied.length, 2);
  assert.deepEqual(p1.values.map(v => v.text), ['Freedom']);
  assert.equal(p1.openLoops.length, 0);
  assert.equal(p0.values.length, 0, 'pure: the old profile is untouched');
  const { profile: p2 } = C.applyMemoryUpdates(p1, [{ op: 'remove', field: 'commitments', text: 'GYM 3X A WEEK' }]);
  assert.equal(p2.commitments.length, 0);
});

test('profile loads with safe defaults from junk', () => {
  put(C.KEYS.profile, { values: [{ text: 'Faith' }, null, { nope: 1 }], mode: 'chaos' });
  const p = C.loadProfile();
  assert.deepEqual(p.values.map(v => v.text), ['Faith']);
  assert.equal(p.mode, 'strategist');
  assert.equal(p.cosmicOn, false);
});

test('reply parsing: JSON in a fence, bare JSON, or plain text', () => {
  const d = C.upsertDream({ title: 'Semester HQ to 1,000 subscribers', area: 'business' });
  const fenced = 'Sure.\n```json\n{"reply":"Do the outreach.","actions":[{"type":"task","text":"Email 5 clubs","date":"today"},{"type":"roadmap","dream":"semester hq to 1,000 subscribers","text":"100 paying by March"},{"type":"event","text":"no date"},{"type":"launch-rocket","text":"x"}],"memory":[{"op":"add","field":"commitments","text":"Outreach daily"}]}\n```';
  const r = C.parseReply(fenced, [d]);
  assert.equal(r.structured, true);
  assert.equal(r.reply, 'Do the outreach.');
  assert.deepEqual(r.actions.map(a => a.type), ['task', 'roadmap']);
  assert.equal(r.actions[0].date, C.dateKey());
  assert.equal(r.actions[1].dreamId, d.id);
  assert.equal(r.memory.length, 1);
  assert.equal(C.parseReply('{"reply":"hi"}').reply, 'hi');
  const plain = C.parseReply('Just words, no JSON');
  assert.equal(plain.structured, false);
  assert.equal(plain.reply, 'Just words, no JSON');
  assert.deepEqual(plain.actions, []);
});

test('a roadmap action for a dream that does not exist is dropped', () => {
  assert.equal(C.normalizeAction({ type: 'roadmap', text: 'x', dream: 'ghost' }, []), null);
  assert.equal(C.normalizeAction({ type: 'event', text: 'Call', date: '2026-12-02', time: '25:00' }).time, null);
});

test('action buttons add to Nyla OS data and undo only what they added', () => {
  put(C.KEYS.tasks, [{ id: 1, text: 'existing', done: false }]);
  const t = C.applyAction({ type: 'task', text: 'Draft pitch', date: '2026-12-01' });
  assert.equal(get(C.KEYS.tasks).length, 2);
  assert.equal(get(C.KEYS.tasks)[1].calendarDate, '2026-12-01');
  t.undo();
  assert.deepEqual(get(C.KEYS.tasks).map(x => x.text), ['existing']);

  const e = C.applyAction({ type: 'event', text: 'Advisor meeting', date: '2026-12-03', time: '14:00' });
  assert.equal(get(C.KEYS.events)[0].time, '14:00');
  e.undo();
  assert.equal(get(C.KEYS.events).length, 0);

  const i = C.applyAction({ type: 'idea', text: 'Campus ambassador kit', note: '<b>x</b>' });
  assert.match(get(C.KEYS.ideas)[0].content, /&lt;b&gt;/);
  i.undo();
  assert.equal(get(C.KEYS.ideas).length, 0);
});

test('roadmap actions build one roadmap goal per dream and move it to planning', () => {
  const d = C.upsertDream({ title: 'Study abroad', area: 'school', targetDate: '2027-08-01' });
  const a = C.applyAction({ type: 'roadmap', dreamId: d.id, text: 'Pick a program' });
  C.applyAction({ type: 'roadmap', dreamId: d.id, text: 'Apply for the scholarship' });
  const goals = get(C.KEYS.goals);
  assert.equal(goals.length, 1);
  assert.equal(goals[0].dreamId, d.id);
  assert.equal(goals[0].category, 'Education');
  assert.equal(goals[0].periodValue, '2027');
  assert.deepEqual(goals[0].milestones.map(m => m.text), ['Pick a program', 'Apply for the scholarship']);
  assert.equal(C.loadDreams()[0].status, 'planning');
  a.undo(); // removes only the first milestone; the goal stays
  assert.deepEqual(get(C.KEYS.goals)[0].milestones.map(m => m.text), ['Apply for the scholarship']);
});

test('threads are capped and newest first', () => {
  for (let i = 0; i < C.LIMITS.threads + 5; i++) C.saveThread({ ...C.newThread(), id: i + 1 });
  const all = C.loadThreads();
  assert.equal(all.length, C.LIMITS.threads);
  assert.equal(all[0].id, C.LIMITS.threads + 5);
  const t = C.newThread('hype');
  t.messages = Array.from({ length: 200 }, (_, n) => ({ id: n, role: 'user', text: 'm' + n }));
  assert.equal(C.saveThread(t).messages.length, C.LIMITS.messagesPerThread);
  assert.equal(C.newThread('nonsense').mode, 'strategist');
});

test('context: dreams, due tasks and calendar in; cycle data and secrets out', () => {
  const today = '2026-12-01';
  C.upsertDream({ title: 'Debt free', area: 'life', why: 'Peace' });
  put(C.KEYS.tasks, [
    { id: 1, text: 'Pay card', done: false, calendarDate: '2026-11-30' },
    { id: 2, text: 'paste sk-ant-abcdefghijklmnopqrst here', done: false, calendarDate: today },
    { id: 3, text: 'Ship', done: true, completedDate: '2026-11-29' },
    { id: 4, text: 'block', source: 'calendar', calendarDate: today },
  ]);
  put(C.KEYS.events, [{ id: 9, date: '2026-12-02', time: '09:00', text: 'Exam' }, { id: 10, date: '2026-12-20', text: 'Far away' }]);
  put('nylaos_periods', [{ id: 1, start: '2026-11-20' }]);
  put(C.KEYS.profile, { commitments: [{ text: 'No new ventures until May' }] });
  const ctx = C.buildContext({ today, page: 'Dream Vault' });
  assert.match(ctx, /Debt free/);
  assert.match(ctx, /overdue 2026-11-30/);
  assert.match(ctx, /Exam/);
  assert.doesNotMatch(ctx, /Far away/);
  assert.match(ctx, /No new ventures until May/);
  assert.match(ctx, /FINISHED IN THE LAST 7 DAYS: 1/);
  assert.doesNotMatch(ctx, /sk-ant-/);
  assert.doesNotMatch(ctx, /2026-11-20|period|cycle/i);
  assert.doesNotMatch(ctx, /block/);
});

test('undoing the only milestone of a roadmap goal it created removes that goal', () => {
  const d = C.upsertDream({ title: 'Publish a book', area: 'life' });
  const a = C.applyAction({ type: 'roadmap', dreamId: d.id, text: 'Outline chapters' });
  assert.equal(get(C.KEYS.goals).length, 1);
  a.undo();
  assert.equal(get(C.KEYS.goals).length, 0);
});

test('a roadmap goal files under its target year on the Goals page (periodValue)', () => {
  const d = C.upsertDream({ title: 'Masters abroad', area: 'school', targetDate: '2028-05-01' });
  C.applyAction({ type: 'roadmap', dreamId: d.id, text: 'Shortlist schools' });
  const g = get(C.KEYS.goals)[0];
  assert.equal(g.periodType, 'yearly');
  assert.equal(g.periodValue, '2028');
});

test('a dream with a roadmap goal takes its progress from the roadmap, not an average with new quarterly goals', () => {
  const d = C.upsertDream({ title: 'Roadmapped', area: 'business' });
  const goals = [{ id: 1, dreamId: d.id, layer: 'roadmap', progress: 50 }, { id: 2, dreamId: d.id, layer: 'quarter', progress: 0 }, { id: 3, dreamId: d.id, layer: 'quarter', progress: 0 }];
  assert.equal(C.dreamProgress(d, goals, []), 50);
});
