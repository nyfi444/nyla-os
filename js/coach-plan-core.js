/* ── Life Coach: plans and days (no UI) ────────────────────────────────
   Dream-to-Plan Builder: checks what the model proposes (interview
   questions, roadmap) and applies a plan to Nyla OS in one step that can
   be taken back. Today: morning check-in, the One Thing, focus sessions
   and the evening reflection.

   Plain script. One global: window.nylaCoachPlan (module.exports in node).
   Needs coach-core (window.nylaCoach / require) for storage.

   Storage
     nylaos_coach_plans   [{ id, dreamId, interview:[{q,a}], roadmap, applied:{goalIds,taskIds,milestones:[{goalId,id}]},
                             createdAt, appliedAt, undoneAt }]
     nylaos_checkins      { 'YYYY-MM-DD': { energy 1-5, mood 1-5, oneThing:{text,taskId,why}, dayPlan:{blocks,note,at},
                             morningAt, evening:{ wins, slipped, firstMove, at, read } } }
     nylaos_top3_<date>   [{ text, done }] x 3, shared with the Daily planner and Weekly Review
     nylaos_focus_sessions [{ id, date, minutes, taskId?, goalId?, dreamId? }], shared with Focus Mode
   Goals made here: the dream's roadmap goal (layer 'roadmap', yearly) gets the
   milestones; each quarter becomes a quarterly goal (layer 'quarter',
   periodValue 'YYYY-Qn'); this week's steps become dated tasks. */
(function (root) {
  'use strict';
  const NC = (typeof module !== 'undefined' && module.exports) ? require('./coach-core.js') : root.nylaCoach;
  const KEYS = { plans: 'nylaos_coach_plans', checkins: 'nylaos_checkins', focus: 'nylaos_focus_sessions' };
  const NEEDS = ['money', 'skills', 'people', 'tools'];
  const NEED_LABEL = { money: 'Money', skills: 'Skills', people: 'People', tools: 'Tools' };
  const CAP = { questions: 5, milestones: 8, quarters: 6, perQuarter: 5, week: 7, needs: 6, risks: 4, blocks: 12 };

  const clean = (s, max = 240) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  const addDays = (key, n) => { const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return NC.dateKey(d); };
  const quarterOf = key => { const d = new Date(key + 'T12:00:00'); return d.getFullYear() + '-Q' + (Math.floor(d.getMonth() / 3) + 1); };
  const quarterEnd = q => { const [y, n] = q.split('-Q').map(Number); return NC.dateKey(new Date(y, n * 3, 0)); };
  const isQuarter = s => typeof s === 'string' && /^\d{4}-Q[1-4]$/.test(s);
  const okText = s => !!s && !NC.holdsSecret(s);

  // The model's JSON, wherever it put it.
  const parseJson = raw => {
    const text = String(raw || '');
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    for (const c of [fenced && fenced[1], text, text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)]) {
      if (!c) continue;
      try { const o = JSON.parse(c); if (o && typeof o === 'object') return o; } catch (e) {}
    }
    return null;
  };

  /* ── interview ─────────────────────────────────────────────────── */
  const normalizeQuestions = obj => {
    const list = (obj && Array.isArray(obj.questions) ? obj.questions : []).map(q => clean(typeof q === 'string' ? q : q && q.q, 300)).filter(okText);
    return list.slice(0, CAP.questions);
  };

  /* ── roadmap ───────────────────────────────────────────────────── */
  // Dates in the past move to today; nothing past ten years out.
  const futureDate = (s, today, fallback) => {
    if (!NC.isDateKey(s)) return fallback;
    if (s < today) return today;
    if (s > addDays(today, 3650)) return addDays(today, 3650);
    return s;
  };
  const normalizeRoadmap = (obj, today = NC.dateKey()) => {
    if (!obj || typeof obj !== 'object') return null;
    const milestones = (Array.isArray(obj.milestones) ? obj.milestones : []).map(m => ({ text: clean(m && (m.text || m.title)), date: futureDate(m && m.date, today, null) }))
      .filter(m => okText(m.text)).slice(0, CAP.milestones)
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
    const quarters = (Array.isArray(obj.quarters) ? obj.quarters : []).map(q => {
      const period = isQuarter(q && q.period) ? q.period : (q && NC.isDateKey(q.date) ? quarterOf(q.date) : null);
      return { title: clean(q && (q.title || q.goal), 160), period: period && period >= quarterOf(today) ? period : quarterOf(today),
        milestones: (Array.isArray(q && q.milestones) ? q.milestones : []).map(x => clean(typeof x === 'string' ? x : x && x.text)).filter(okText).slice(0, CAP.perQuarter) };
    }).filter(q => okText(q.title)).slice(0, CAP.quarters).sort((a, b) => a.period.localeCompare(b.period));
    const weekEnd = addDays(today, 7);
    const week = (Array.isArray(obj.week) ? obj.week : []).map(w => {
      const date = futureDate(w && w.date, today, today);
      return { text: clean(w && (w.text || w.title)), date: date > weekEnd ? weekEnd : date };
    }).filter(w => okText(w.text)).slice(0, CAP.week).sort((a, b) => a.date.localeCompare(b.date));
    const needs = {};
    NEEDS.forEach(k => {
      needs[k] = (obj.needs && Array.isArray(obj.needs[k]) ? obj.needs[k] : []).map(x => typeof x === 'string' ? { text: clean(x, 160), note: '' } : { text: clean(x && x.text, 160), note: clean(x && x.note, 200) })
        .filter(x => okText(x.text)).slice(0, CAP.needs);
    });
    const risks = (Array.isArray(obj.risks) ? obj.risks : []).map(r => clean(r, 200)).filter(okText).slice(0, CAP.risks);
    const out = { summary: clean(obj.summary, 600), milestones, quarters, week, needs, risks, firstStep: clean(obj.firstStep, 200) };
    if (!milestones.length && !quarters.length && !week.length) return null;
    return out;
  };

  // Everything on, unless she unticks it.
  const fullSelection = r => ({ milestones: r.milestones.map(() => true), quarters: r.quarters.map(() => true), week: r.week.map(() => true) });

  const loadPlans = () => (NC.read(KEYS.plans, []) || []).filter(p => p && p.id && p.dreamId);
  const savePlan = p => { NC.write(KEYS.plans, [p, ...loadPlans().filter(x => x.id !== p.id)].slice(0, 60)); return p; };

  // Sends a plan to Nyla OS. Returns { plan, undo }.
  const applyPlan = ({ dreamId, roadmap, interview = [], selection, today = NC.dateKey() }) => {
    const dream = NC.loadDreams().find(d => d.id === dreamId);
    if (!dream) throw new Error('That dream is no longer here.');
    const sel = selection || fullSelection(roadmap);
    const stamp = new Date().toISOString();
    const category = { business: 'Business', school: 'Education', wellness: 'Health' }[dream.area] || 'Personal';
    let goals = NC.read(NC.KEYS.goals, []);
    const applied = { goalIds: [], taskIds: [], milestones: [] };

    // 1. Milestones on the dream's roadmap goal (made if missing). Same text twice is skipped.
    const ms = roadmap.milestones.filter((_, i) => sel.milestones[i]);
    let road = goals.find(g => g.dreamId === dream.id && g.layer === 'roadmap');
    if (ms.length) {
      if (!road) {
        road = { id: NC.uid(), title: dream.title, description: dream.why || '', category, periodType: 'yearly',
          periodValue: (dream.targetDate || today).slice(0, 4), targetDate: dream.targetDate || null, dreamId: dream.id, layer: 'roadmap', milestones: [], created: stamp };
        goals = [...goals, road];
        applied.goalIds.push(road.id);
      }
      const have = new Set((road.milestones || []).map(m => m.text.toLowerCase()));
      const add = ms.filter(m => !have.has(m.text.toLowerCase())).map(m => ({ id: NC.uid(), text: m.text, done: false, date: m.date }));
      add.forEach(m => applied.milestones.push({ goalId: road.id, id: m.id }));
      // An older roadmap goal may lack periodValue (made before Nov 30, 2026); file it under the dream's year.
      goals = goals.map(g => (g.id === road.id ? { ...g, periodType: g.periodType || 'yearly', periodValue: g.periodValue || (dream.targetDate || today).slice(0, 4), milestones: [...(g.milestones || []), ...add] } : g));
    }

    // 2. A quarterly goal per quarter.
    const quarterGoals = roadmap.quarters.filter((_, i) => sel.quarters[i]).map(q => ({
      id: NC.uid(), title: q.title, description: 'Part of "' + dream.title + '"', category, periodType: 'quarterly', periodValue: q.period,
      targetDate: quarterEnd(q.period), dreamId: dream.id, layer: 'quarter', created: stamp,
      milestones: q.milestones.map(t => ({ id: NC.uid(), text: t, done: false })),
    }));
    quarterGoals.forEach(g => applied.goalIds.push(g.id));
    goals = [...goals, ...quarterGoals];
    NC.write(NC.KEYS.goals, goals);

    // 3. This week's steps as dated tasks, linked to this quarter's goal (or the roadmap goal).
    const nowGoal = quarterGoals.find(g => g.periodValue === quarterOf(today)) || quarterGoals[0] || road;
    const tasks = roadmap.week.filter((_, i) => sel.week[i]).map(w => {
      const t = { id: NC.uid(), text: w.text, done: false, calendarDate: w.date, dreamId: dream.id, source: 'coach-plan', created: stamp };
      if (nowGoal) t.goalId = nowGoal.id;
      return t;
    });
    tasks.forEach(t => applied.taskIds.push(t.id));
    if (tasks.length) NC.write(NC.KEYS.tasks, [...NC.read(NC.KEYS.tasks, []), ...tasks]);

    if (dream.status === 'dreaming' || dream.status === 'planning') NC.upsertDream({ id: dream.id, status: 'active' });
    const plan = savePlan({ id: NC.uid(), dreamId: dream.id, interview, roadmap, applied, createdAt: stamp, appliedAt: stamp });

    const undo = () => {
      const goalIds = new Set(applied.goalIds), taskIds = new Set(applied.taskIds), msIds = new Set(applied.milestones.map(m => m.id));
      NC.write(NC.KEYS.tasks, NC.read(NC.KEYS.tasks, []).filter(t => !taskIds.has(t.id)));
      NC.write(NC.KEYS.goals, NC.read(NC.KEYS.goals, [])
        .map(g => ({ ...g, milestones: (g.milestones || []).filter(m => !msIds.has(m.id)) }))
        .filter(g => !(goalIds.has(g.id) && (g.layer === 'quarter' || !(g.milestones || []).length))));
      savePlan({ ...plan, undoneAt: new Date().toISOString() });
    };
    return { plan, undo, counts: { milestones: applied.milestones.length, goals: quarterGoals.length, tasks: tasks.length } };
  };

  /* ── today ─────────────────────────────────────────────────────── */
  const loadCheckins = () => NC.read(KEYS.checkins, {}) || {};
  const loadCheckin = (date = NC.dateKey()) => loadCheckins()[date] || {};
  const saveCheckin = (date, patch) => {
    const all = loadCheckins();
    const next = { ...(all[date] || {}), ...patch, updated: new Date().toISOString() };
    NC.write(KEYS.checkins, { ...all, [date]: next });
    return next;
  };
  const scale = v => (Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);

  const readTop3 = (date = NC.dateKey()) => {
    const raw = NC.read('nylaos_top3_' + date, null);
    const list = Array.isArray(raw) ? raw : [];
    return [0, 1, 2].map(i => ({ text: clean(list[i] && list[i].text, 200), done: !!(list[i] && list[i].done) }));
  };
  // Keeps a ticked item ticked when its words did not change.
  const writeTop3 = (date, texts) => {
    const old = readTop3(date);
    const next = [0, 1, 2].map(i => { const text = clean(texts[i], 200); return { text, done: !!text && old[i].text === text && old[i].done }; });
    NC.write('nylaos_top3_' + date, next);
    return next;
  };

  // The single open task that moves her biggest dream today.
  const pickOneThing = ({ today = NC.dateKey(), progressOf } = {}) => {
    const tasks = NC.read(NC.KEYS.tasks, []).filter(t => t && !t.done && t.source !== 'calendar' && t.text);
    const goals = NC.read(NC.KEYS.goals, []);
    const dreams = NC.loadDreams().filter(d => d.status !== 'real');
    if (!tasks.length) return null;
    // Dreams that are moving and closest to their date matter most.
    const dreamWeight = {};
    dreams.forEach(d => {
      const days = NC.daysUntil(d.targetDate, today);
      const pct = NC.dreamProgress(d, goals, tasks, progressOf);
      dreamWeight[d.id] = 4 + (d.status === 'active' ? 2 : 0) + (days != null && days < 120 ? 2 : 0) + (pct > 0 && pct < 100 ? 1 : 0);
    });
    const goalDream = {}; goals.forEach(g => { if (g.dreamId) goalDream[g.id] = g.dreamId; });
    let best = null;
    tasks.forEach(t => {
      const dreamId = t.dreamId || goalDream[t.goalId] || null;
      let s = dreamId && dreamWeight[dreamId] ? dreamWeight[dreamId] : (t.goalId ? 3 : 0);
      if (t.calendarDate && t.calendarDate < today) s += 3;
      else if (t.calendarDate === today) s += 2;
      else if (t.calendarDate && (NC.daysUntil(t.calendarDate, today) || 99) <= 3) s += 1;
      if (t.priority === 'high') s += 2;
      if (!best || s > best.s) best = { s, t, dreamId };
    });
    if (!best || best.s <= 0) return null;
    const dream = dreams.find(d => d.id === best.dreamId);
    const why = dream ? 'It moves "' + dream.title + '".'
      : best.t.calendarDate && best.t.calendarDate < today ? 'It is overdue, and it is weighing on you.'
      : best.t.calendarDate === today ? 'It is due today.' : 'It is tied to one of your goals.';
    return { taskId: best.t.id, text: best.t.text, why, dreamId: best.dreamId };
  };

  const normalizeDayPlan = (obj, taskIds = []) => {
    if (!obj || typeof obj !== 'object') return null;
    const ids = new Set(taskIds.map(String));
    const blocks = (Array.isArray(obj.blocks) ? obj.blocks : []).map(b => ({
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(b && b.time) ? b.time : null,
      end: /^([01]\d|2[0-3]):[0-5]\d$/.test(b && b.end) ? b.end : null,
      text: clean(b && b.text, 160),
      taskId: b && ids.has(String(b.taskId)) ? b.taskId : null,
      kind: ['focus', 'class', 'meeting', 'rest', 'admin', 'move'].includes(b && b.kind) ? b.kind : 'focus',
    })).filter(b => b.time && okText(b.text)).sort((a, b) => a.time.localeCompare(b.time)).slice(0, CAP.blocks);
    const ot = obj.oneThing && okText(clean(obj.oneThing.text)) ? { text: clean(obj.oneThing.text), why: clean(obj.oneThing.why, 240), taskId: ids.has(String(obj.oneThing.taskId)) ? obj.oneThing.taskId : null } : null;
    if (!blocks.length && !ot) return null;
    return { blocks, oneThing: ot, note: clean(obj.note, 400) };
  };

  const logFocus = ({ minutes, taskId = null, goalId = null, dreamId = null, date = NC.dateKey() }) => {
    const m = Math.round(Number(minutes) || 0);
    if (m < 1) return null;
    const s = { id: Date.now(), date, minutes: Math.min(m, 600) };
    if (taskId) s.taskId = taskId; if (goalId) s.goalId = goalId; if (dreamId) s.dreamId = dreamId;
    NC.write(KEYS.focus, [...(NC.read(KEYS.focus, []) || []), s]);
    return s;
  };
  const focusMinutes = (date = NC.dateKey()) => (NC.read(KEYS.focus, []) || []).filter(s => s && s.date === date).reduce((a, s) => a + (Number(s.minutes) || 0), 0);

  // Which part of the day it is, for the Today page.
  const dayPart = (h = new Date().getHours()) => (h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening');

  /* ── reorganize the week / month ──────────────────────────────── */
  // Days from start for n days, as date keys.
  const rangeDays = (start, n) => Array.from({ length: n }, (_, i) => addDays(start, i));
  // Tasks the reorganizer may move: open, hers (not calendar blocks), due in the
  // range or overdue or undated. Each keeps its venture so business work shows.
  const movableTasks = (start, end) => NC.read(NC.KEYS.tasks, []).filter(t => t && !t.done && t.source !== 'calendar' && t.text && !NC.holdsSecret(t.text)
    && (!t.calendarDate || t.calendarDate <= end)).slice(0, 80);
  const normalizeReorg = (obj, { start, end, tasks }) => {
    if (!obj || typeof obj !== 'object') return null;
    const byId = new Map(tasks.map(t => [String(t.id), t]));
    const seen = new Set();
    const moves = (Array.isArray(obj.moves) ? obj.moves : []).map(m => {
      const t = m && byId.get(String(m.taskId));
      if (!t || seen.has(String(t.id)) || !NC.isDateKey(m.to) || m.to < start || m.to > end || m.to === t.calendarDate) return null;
      seen.add(String(t.id));
      return { taskId: t.id, text: t.text, from: t.calendarDate || null, to: m.to, why: clean(m.why, 200), venture: t.venture || null };
    }).filter(Boolean).slice(0, 40);
    const days = (Array.isArray(obj.days) ? obj.days : []).filter(d => d && NC.isDateKey(d.date) && d.date >= start && d.date <= end)
      .map(d => ({ date: d.date, theme: clean(d.theme, 80), emoji: clean(d.emoji, 4), note: clean(d.note, 160) })).slice(0, 31);
    if (!moves.length && !days.length) return null;
    return { strategy: clean(obj.strategy, 700), days, moves, protect: (Array.isArray(obj.protect) ? obj.protect : []).map(x => clean(x, 160)).filter(okText).slice(0, 5) };
  };
  // Moves the chosen tasks. Undo puts back only tasks she has not moved again since.
  const applyMoves = moves => {
    const want = new Map(moves.map(m => [String(m.taskId), m]));
    NC.write(NC.KEYS.tasks, NC.read(NC.KEYS.tasks, []).map(t => (want.has(String(t.id)) ? { ...t, calendarDate: want.get(String(t.id)).to } : t)));
    return () => NC.write(NC.KEYS.tasks, NC.read(NC.KEYS.tasks, []).map(t => {
      const m = want.get(String(t.id));
      return m && t.calendarDate === m.to ? { ...t, calendarDate: m.from } : t;
    }));
  };

  const api = {
    KEYS, NEEDS, NEED_LABEL, CAP, parseJson, quarterOf, quarterEnd, addDays,
    normalizeQuestions, normalizeRoadmap, fullSelection, loadPlans, savePlan, applyPlan,
    loadCheckins, loadCheckin, saveCheckin, scale, readTop3, writeTop3, pickOneThing, normalizeDayPlan, logFocus, focusMinutes, dayPart,
    rangeDays, movableTasks, normalizeReorg, applyMoves,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.nylaCoachPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
