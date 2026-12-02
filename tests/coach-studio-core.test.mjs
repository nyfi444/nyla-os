// Idea Studio, Clarity Board, Decision Room and Wins: what the model
// proposes is checked, ideas land in her real Ideas list without duplicates,
// and wins are worked out from her own data.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../js/coach-core.js');
const S = require('../js/coach-studio-core.js');

let store;
beforeEach(() => { store = C.memoryStorage(); C.useStorage(store); });
const get = k => JSON.parse(store.getItem(k) || 'null');
const put = (k, v) => store.setItem(k, JSON.stringify(v));
const TODAY = '2026-12-01';

test('clusters: bad verdicts park, scores clamp to 1-5 or null, empty themes drop', () => {
  const r = S.normalizeCluster({ strongest: 'Ambassadors', themes: [
    { name: 'Growth', ideas: [{ title: 'Campus ambassadors', verdict: 'now', score: { goals: 5, time: 9, energy: '3' }, nextStep: 'Draft the pitch' }, { title: 'Billboard', verdict: 'yolo' }] },
    { name: 'Empty', ideas: [] }, { name: '', ideas: [{ title: 'x' }] },
  ] });
  assert.equal(r.themes.length, 1);
  assert.deepEqual(r.themes[0].ideas[0].score, { goals: 5, time: null, energy: 3 });
  assert.equal(r.themes[0].ideas[1].verdict, 'park');
  assert.equal(S.normalizeCluster({ themes: [] }), null);
});

test('saving an idea joins her Ideas list once, escaped, with coach fields', () => {
  put('nylaos_ideas', [{ id: 1, title: 'Old idea', content: '' }]);
  const a = S.saveIdea({ title: 'Campus ambassadors', note: '<script>x</script>', verdict: 'now', nextStep: 'Draft', theme: 'Growth', venture: 'Semester HQ' });
  const b = S.saveIdea({ title: 'campus AMBASSADORS' });
  assert.equal(a.added, true); assert.equal(b.added, false);
  const list = get('nylaos_ideas');
  assert.equal(list.length, 2);
  assert.equal(list[0].coachStatus, 'now');
  assert.match(list[0].content, /&lt;script&gt;/);
  assert.equal(list[0].category, 'business');
  assert.equal(S.ideaStatus(list[1]), 'spark');
  S.updateIdea(a.idea.id, { coachStatus: 'nonsense', nextStep: 'Call 3 clubs' });
  assert.equal(get('nylaos_ideas')[0].coachStatus, 'now');
  assert.equal(get('nylaos_ideas')[0].nextStep, 'Call 3 clubs');
  assert.throws(() => S.saveIdea({ title: 'sk-ant-abcdefghijklmnop' }));
});

test('clarity: four lanes, at most 7 cards each, cards move between lanes', () => {
  const r = S.normalizeClarity({ title: 'Busy week', happening: ['Too many deadlines', ''], matters: ['Midterm'], ignore: Array(10).fill('noise'), next: [{ text: 'Email professor' }], nextStep: 'Email professor today' });
  assert.equal(r.cards.filter(c => c.lane === 'ignore').length, 7);
  const m = S.saveMap({ id: 5, ...r, input: 'messy' });
  const card = m.cards.find(c => c.lane === 'matters');
  S.moveCard(5, card.id, 'next');
  assert.equal(S.loadMaps()[0].cards.find(c => c.id === card.id).lane, 'next');
  S.moveCard(5, card.id, 'nowhere');
  assert.equal(S.loadMaps()[0].cards.find(c => c.id === card.id).lane, 'next');
  assert.equal(S.normalizeClarity({}), null);
});

test('decisions: need two options, recommendation must be one of them, fit clamps', () => {
  const r = S.normalizeDecision({ options: [{ name: 'Take the internship', fit: 14, pros: ['Money'] }, { name: 'Build Semester HQ', fit: 7 }], recommendation: 'Something else', why: 'Because' });
  assert.equal(r.options[0].fit, 10);
  assert.equal(r.recommendation, 'Take the internship');
  const r2 = S.normalizeDecision({ options: [{ name: 'A', fit: 3 }, { name: 'B', fit: 8 }], recommendation: 'b' });
  assert.equal(r2.recommendation, 'B');
  assert.equal(S.normalizeDecision({ options: [{ name: 'Only one' }] }), null);
});

test('wins: meaningful finished tasks, plans, evening wins, dreams made real, manual wins; old ones out', () => {
  const d = C.upsertDream({ title: 'Paris', area: 'travel' });
  C.upsertDream({ id: d.id, status: 'real' });
  put(C.KEYS.tasks, [
    { id: 1, text: 'Pitch the business school', done: true, completedDate: '2026-11-28', venture: 'Semester HQ' },
    { id: 2, text: 'Laundry', done: true, completedDate: '2026-11-29' },
    { id: 3, text: 'Ancient', done: true, completedDate: '2025-01-01', goalId: 4 },
  ]);
  put('nylaos_checkins', { '2026-11-30': { evening: { wins: 'Sent all 5 emails' } } });
  put('nylaos_coach_plans', [{ id: 9, dreamId: d.id, appliedAt: '2026-11-30T10:00:00Z' }, { id: 10, dreamId: d.id, appliedAt: '2026-11-30T11:00:00Z', undoneAt: 'x' }]);
  S.addWin('Got my first press mention', '2026-11-27');
  const { items, stats } = S.collectWins({ today: TODAY });
  const texts = items.map(i => i.text);
  assert.ok(texts.some(t => /Pitch the business school · Semester HQ/.test(t)));
  assert.ok(!texts.includes('Laundry'));
  assert.ok(!texts.includes('Ancient'));
  assert.ok(texts.includes('Sent all 5 emails'));
  assert.equal(texts.filter(t => /Built a plan/.test(t)).length, 1);
  assert.ok(texts.includes('Got my first press mention'));
  assert.equal(stats.tasksDone, 2);
  assert.deepEqual(items.map(i => i.date), [...items.map(i => i.date)].sort().reverse());
});
