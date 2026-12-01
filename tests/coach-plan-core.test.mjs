// Dream-to-Plan Builder and Today: what the model proposes is checked, a
// plan lands in Nyla OS in one step, and comes back out in one step.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../js/coach-core.js');
const P = require('../js/coach-plan-core.js');

let store;
beforeEach(() => { store = C.memoryStorage(); C.useStorage(store); });
const get = k => JSON.parse(store.getItem(k) || 'null');
const put = (k, v) => store.setItem(k, JSON.stringify(v));
const TODAY = '2026-12-01';

test('interview: up to five clean questions, secrets dropped', () => {
  assert.deepEqual(P.normalizeQuestions({ questions: ['Where are you now?', { q: 'What is in the way?' }, '', 'sk-ant-abcdefghijklmnop?', 'a', 'b', 'c', 'd'] }),
    ['Where are you now?', 'What is in the way?', 'a', 'b', 'c']);
  assert.deepEqual(P.normalizeQuestions(null), []);
});

test('roadmap: past dates move to today, week stays inside 7 days, quarters sorted', () => {
  const r = P.normalizeRoadmap({
    summary: 'Plan',
    milestones: [{ text: 'Later', date: '2027-06-01' }, { text: 'Old', date: '2020-01-01' }, { text: 'No date' }, { text: '' }],
    quarters: [{ title: 'Q2 thing', period: '2027-Q2', milestones: ['x'] }, { title: 'Bad period', period: 'soon' }, { title: 'Past', period: '2025-Q1' }],
    week: [{ text: 'Far', date: '2027-01-30' }, { text: 'Now', date: 'nope' }],
    needs: { money: ['$200 for ads', { text: 'Domain', note: '$12' }], skills: 'not a list', people: [{ text: 'A mentor' }] },
    risks: ['Exams'],
  }, TODAY);
  assert.deepEqual(r.milestones.map(m => [m.text, m.date]), [['Old', TODAY], ['Later', '2027-06-01'], ['No date', null]]);
  assert.deepEqual(r.quarters.map(q => q.period), ['2026-Q4', '2026-Q4', '2027-Q2']);
  assert.deepEqual(r.week.map(w => [w.text, w.date]), [['Now', TODAY], ['Far', '2026-12-08']]);
  assert.equal(r.needs.money.length, 2);
  assert.deepEqual(r.needs.skills, []);
  assert.equal(r.needs.money[1].note, '$12');
  assert.equal(P.normalizeRoadmap({ summary: 'empty' }, TODAY), null);
});

test('applying a plan creates the roadmap, quarterly goals and this week\'s tasks', () => {
  const d = C.upsertDream({ title: 'Launch Lunar Love', area: 'business', targetDate: '2027-09-01' });
  const roadmap = P.normalizeRoadmap({
    milestones: [{ text: 'First 20 orders', date: '2027-03-01' }, { text: 'Brand shoot', date: '2027-01-15' }],
    quarters: [{ title: 'Validate the product', period: '2026-Q4', milestones: ['5 interviews'] }, { title: 'Open the store', period: '2027-Q1' }],
    week: [{ text: 'Write the survey', date: '2026-12-02' }, { text: 'Price 3 suppliers', date: '2026-12-04' }],
  }, TODAY);
  const sel = P.fullSelection(roadmap); sel.week[1] = false;
  const { plan, undo, counts } = P.applyPlan({ dreamId: d.id, roadmap, selection: sel, today: TODAY, interview: [{ q: 'Why?', a: 'Because' }] });
  assert.deepEqual(counts, { milestones: 2, goals: 2, tasks: 1 });
  const goals = get(C.KEYS.goals);
  const road = goals.find(g => g.layer === 'roadmap');
  assert.equal(road.periodValue, '2027');
  assert.deepEqual(road.milestones.map(m => m.text), ['Brand shoot', 'First 20 orders']);
  const q4 = goals.find(g => g.periodValue === '2026-Q4');
  assert.equal(q4.periodType, 'quarterly');
  assert.equal(q4.targetDate, '2026-12-31');
  assert.equal(q4.dreamId, d.id);
  const tasks = get(C.KEYS.tasks);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].goalId, q4.id, 'this week\'s steps hang off this quarter\'s goal');
  assert.equal(tasks[0].dreamId, d.id);
  assert.equal(C.loadDreams()[0].status, 'active');
  assert.equal(P.loadPlans()[0].id, plan.id);

  // Her own task added afterwards survives the undo.
  put(C.KEYS.tasks, [...get(C.KEYS.tasks), { id: 999, text: 'mine' }]);
  undo();
  assert.deepEqual(get(C.KEYS.tasks).map(t => t.text), ['mine']);
  assert.equal(get(C.KEYS.goals).length, 0);
  assert.ok(P.loadPlans()[0].undoneAt);
});

test('applying onto an existing roadmap goal skips milestones it already has, and undo keeps the goal', () => {
  const d = C.upsertDream({ title: 'Paris', area: 'travel' });
  C.applyAction({ type: 'roadmap', dreamId: d.id, text: 'Passport' });
  const roadmap = P.normalizeRoadmap({ milestones: [{ text: 'passport' }, { text: 'Book flights' }] }, TODAY);
  const { undo, counts } = P.applyPlan({ dreamId: d.id, roadmap, today: TODAY });
  assert.equal(counts.milestones, 1);
  assert.deepEqual(get(C.KEYS.goals)[0].milestones.map(m => m.text), ['Passport', 'Book flights']);
  undo();
  assert.deepEqual(get(C.KEYS.goals)[0].milestones.map(m => m.text), ['Passport']);
});

test('check-ins merge by day; top 3 keeps ticks only for unchanged words', () => {
  P.saveCheckin(TODAY, { energy: 4 });
  P.saveCheckin(TODAY, { mood: 5 });
  assert.equal(P.loadCheckin(TODAY).energy, 4);
  assert.equal(P.loadCheckin(TODAY).mood, 5);
  put('nylaos_top3_' + TODAY, [{ text: 'Gym', done: true }, { text: 'Essay', done: true }]);
  const t = P.writeTop3(TODAY, ['Gym', 'Essay draft', '']);
  assert.deepEqual(t.map(x => x.done), [true, false, false]);
  assert.equal(t.length, 3);
  assert.equal(P.scale(6), null);
  assert.equal(P.scale(3), 3);
});

test('One Thing prefers a task that moves an active dream over a plain due task', () => {
  const d = C.upsertDream({ title: 'Semester HQ to 1,000', area: 'business', status: 'active' });
  put(C.KEYS.goals, [{ id: 7, dreamId: d.id, layer: 'quarter' }]);
  put(C.KEYS.tasks, [
    { id: 1, text: 'Laundry', calendarDate: TODAY },
    { id: 2, text: 'Pitch the business school', goalId: 7, calendarDate: '2026-12-03' },
    { id: 3, text: 'Done already', goalId: 7, done: true },
    { id: 4, text: 'block', source: 'calendar', calendarDate: TODAY },
  ]);
  const o = P.pickOneThing({ today: TODAY });
  assert.equal(o.taskId, 2);
  assert.match(o.why, /Semester HQ to 1,000/);
  put(C.KEYS.tasks, []);
  assert.equal(P.pickOneThing({ today: TODAY }), null);
});

test('day plan: bad times dropped, sorted, unknown task ids cleared', () => {
  const p = P.normalizeDayPlan({ blocks: [{ time: '14:00', text: 'Study', taskId: 5 }, { time: '9:00', text: 'bad' }, { time: '08:30', text: 'Gym', kind: 'move', taskId: 99 }], oneThing: { text: 'Study', taskId: 5, why: 'Exam' } }, [5]);
  assert.deepEqual(p.blocks.map(b => b.time), ['08:30', '14:00']);
  assert.equal(p.blocks[0].taskId, null);
  assert.equal(p.blocks[1].taskId, 5);
  assert.equal(p.oneThing.taskId, 5);
  assert.equal(P.normalizeDayPlan({ blocks: [] }), null);
});

test('focus sessions use Focus Mode\'s shape and add up per day', () => {
  P.logFocus({ minutes: 25, dreamId: 3, date: TODAY });
  P.logFocus({ minutes: 0.2, date: TODAY });
  P.logFocus({ minutes: 50, date: TODAY });
  assert.equal(P.focusMinutes(TODAY), 75);
  assert.equal(get('nylaos_focus_sessions')[0].dreamId, 3);
  assert.equal(P.quarterOf('2026-11-30'), '2026-Q4');
  assert.equal(P.quarterEnd('2027-Q1'), '2027-03-31');
});

test('reorganize: only real open tasks move, only inside the range, and undo respects later edits', () => {
  put(C.KEYS.tasks, [
    { id: 1, text: 'Pitch deck', calendarDate: '2026-12-02', venture: 'Semester HQ' },
    { id: 2, text: 'Laundry', calendarDate: '2026-12-01' },
    { id: 3, text: 'Done', done: true, calendarDate: '2026-12-01' },
    { id: 4, text: 'Undated idea' },
  ]);
  const start = TODAY, end = P.addDays(TODAY, 6);
  const tasks = P.movableTasks(start, end);
  assert.deepEqual(tasks.map(t => t.id), [1, 2, 4]);
  const r = P.normalizeReorg({ strategy: 'Pitch in your follicular window', days: [{ date: '2026-12-03', theme: 'Connect', emoji: '🤝' }, { date: '2027-01-01', theme: 'out' }],
    moves: [{ taskId: 1, to: '2026-12-03', why: 'High-energy day' }, { taskId: 3, to: '2026-12-04' }, { taskId: 2, to: '2026-12-30' }, { taskId: 1, to: '2026-12-05' }, { taskId: 4, to: '2026-12-06' }, { taskId: 99, to: '2026-12-03' }] },
    { start, end, tasks });
  assert.deepEqual(r.moves.map(m => [m.taskId, m.to]), [[1, '2026-12-03'], [4, '2026-12-06']]);
  assert.equal(r.moves[0].venture, 'Semester HQ');
  assert.equal(r.days.length, 1);
  const undo = P.applyMoves(r.moves);
  assert.equal(get(C.KEYS.tasks).find(t => t.id === 1).calendarDate, '2026-12-03');
  // She moves task 4 again by hand before undoing.
  put(C.KEYS.tasks, get(C.KEYS.tasks).map(t => t.id === 4 ? { ...t, calendarDate: '2026-12-07' } : t));
  undo();
  const after = get(C.KEYS.tasks);
  assert.equal(after.find(t => t.id === 1).calendarDate, '2026-12-02');
  assert.equal(after.find(t => t.id === 4).calendarDate, '2026-12-07');
  assert.equal(P.normalizeReorg({ moves: [] }, { start, end, tasks }), null);
});

test('an older roadmap goal without periodValue gets its dream\'s year when a plan lands on it', () => {
  const d = C.upsertDream({ title: 'Old one', area: 'life', targetDate: '2027-08-01' });
  put(C.KEYS.goals, [{ id: 5, title: 'Old one', dreamId: d.id, layer: 'roadmap', milestones: [] }]);
  P.applyPlan({ dreamId: d.id, roadmap: P.normalizeRoadmap({ milestones: [{ text: 'Step' }] }, TODAY), today: TODAY });
  assert.equal(get(C.KEYS.goals)[0].periodValue, '2027');
  assert.equal(get(C.KEYS.goals)[0].periodType, 'yearly');
});
