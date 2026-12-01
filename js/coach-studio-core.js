/* ── Life Coach: ideas, clarity, decisions, wins (no UI) ───────────────
   Plain script. One global: window.nylaCoachStudio (module.exports in
   node). Needs coach-core for storage. Tests: tests/coach-studio-core.test.mjs.

   Idea Studio   Brain dumps are clustered into themes; each idea is scored
                 against her goals, time and energy and gets a verdict
                 (now / park / drop) and a next step. Saved ideas go into the
                 SAME list as her Ideas page (nylaos_ideas), with extra fields:
                 coachStatus 'spark'|'now'|'park'|'drop'|'active', coachScore
                 {goals,time,energy} 1-5, theme, nextStep, venture, source 'coach'.
                 nylaos_coach_dumps [{ id, text, result, created }]
   Clarity       nylaos_clarity_maps [{ id, title, input, cards:[{id,lane,text}], nextStep, created, updated }]
                 lanes: happening | matters | ignore | next
   Decisions     nylaos_decisions [{ id, question, context, options:[{name,pros,cons,risks,fit}],
                 recommendation, why, firstStep, revisitOn, chosen, created }]
   Wins          worked out from her own data (finished tasks, milestones,
                 plans, evening wins, dreams made real, focus) plus
                 nylaos_wins [{ id, date, text }] she adds by hand. */
(function (root) {
  'use strict';
  const NC = (typeof module !== 'undefined' && module.exports) ? require('./coach-core.js') : root.nylaCoach;
  const KEYS = { ideas: 'nylaos_ideas', dumps: 'nylaos_coach_dumps', maps: 'nylaos_clarity_maps', decisions: 'nylaos_decisions', wins: 'nylaos_wins' };
  const VERDICTS = ['now', 'park', 'drop'];
  const IDEA_STATUS = ['spark', 'now', 'active', 'park', 'drop'];
  const STATUS_LABEL = { spark: 'New', now: 'Do now', active: 'In progress', park: 'Parked', drop: 'Dropped' };
  const LANES = ['happening', 'matters', 'ignore', 'next'];
  const LANE_LABEL = { happening: "What's actually going on", matters: 'What matters', ignore: 'What to let go of', next: 'Next steps' };
  const clean = (s, max = 300) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  const ok = s => !!s && !NC.holdsSecret(s);
  const score = v => { const n = Math.round(Number(v)); return n >= 1 && n <= 5 ? n : null; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = () => new Date().toISOString();

  /* ── ideas ─────────────────────────────────────────────────────── */
  const normalizeCluster = obj => {
    if (!obj || !Array.isArray(obj.themes)) return null;
    const themes = obj.themes.map(t => ({
      name: clean(t && t.name, 60), summary: clean(t && t.summary, 240),
      ideas: (Array.isArray(t && t.ideas) ? t.ideas : []).map(i => ({
        title: clean(i && i.title, 120), note: clean(i && i.note, 400),
        verdict: VERDICTS.includes(i && i.verdict) ? i.verdict : 'park',
        score: { goals: score(i && i.score && i.score.goals), time: score(i && i.score && i.score.time), energy: score(i && i.score && i.score.energy) },
        nextStep: clean(i && i.nextStep, 200), why: clean(i && i.why, 200), venture: clean(i && i.venture, 60) || null,
      })).filter(i => ok(i.title)).slice(0, 8),
    })).filter(t => ok(t.name) && t.ideas.length).slice(0, 6);
    return themes.length ? { themes, strongest: clean(obj.strongest, 300) } : null;
  };
  const normalizeSparks = obj => {
    const list = (obj && Array.isArray(obj.ideas) ? obj.ideas : []).map(i => ({
      title: clean(i && i.title, 120), note: clean(i && i.note, 400), why: clean(i && i.why, 240), nextStep: clean(i && i.nextStep, 200), venture: clean(i && i.venture, 60) || null,
    })).filter(i => ok(i.title)).slice(0, 6);
    return list.length ? list : null;
  };
  const loadIdeas = () => (NC.read(KEYS.ideas, []) || []).filter(i => i && i.id);
  const ideaStatus = i => (IDEA_STATUS.includes(i.coachStatus) ? i.coachStatus : 'spark');
  const ideaTitle = i => clean(i.title || i.text || 'Idea', 160);
  // Adds an idea from the Studio; the same title is never added twice.
  const saveIdea = ({ title, note, verdict, score: sc, nextStep, theme, venture }) => {
    const list = loadIdeas();
    const t = clean(title, 120);
    if (!ok(t)) throw new Error('An idea needs a name.');
    const existing = list.find(i => ideaTitle(i).toLowerCase() === t.toLowerCase());
    if (existing) return { idea: existing, added: false };
    const idea = { id: NC.uid(), title: t, content: note ? '<p>' + esc(note) + '</p>' : '', category: venture ? 'business' : 'personal', created: now(), source: 'coach',
      coachStatus: VERDICTS.includes(verdict) ? verdict : 'spark', coachScore: sc || null, nextStep: clean(nextStep, 200), theme: clean(theme, 60) || null, venture: venture || null };
    NC.write(KEYS.ideas, [idea, ...list]);
    return { idea, added: true };
  };
  const updateIdea = (id, patch) => {
    const p = { ...patch };
    if (p.coachStatus && !IDEA_STATUS.includes(p.coachStatus)) delete p.coachStatus;
    if ('nextStep' in p) p.nextStep = clean(p.nextStep, 200);
    NC.write(KEYS.ideas, loadIdeas().map(i => (i.id === id ? { ...i, ...p, updated: now() } : i)));
  };
  const saveDump = (text, result) => {
    const d = { id: NC.uid(), text: clean(text, 4000), result, created: now() };
    NC.write(KEYS.dumps, [d, ...(NC.read(KEYS.dumps, []) || [])].slice(0, 40));
    return d;
  };

  /* ── clarity ───────────────────────────────────────────────────── */
  const normalizeClarity = obj => {
    if (!obj || typeof obj !== 'object') return null;
    const cards = [];
    LANES.forEach(l => (Array.isArray(obj[l]) ? obj[l] : []).forEach(x => {
      const text = clean(typeof x === 'string' ? x : x && x.text, 240);
      if (ok(text) && cards.filter(c => c.lane === l).length < 7) cards.push({ id: NC.uid(), lane: l, text });
    }));
    if (!cards.length) return null;
    return { title: clean(obj.title, 80) || 'Untitled', cards, nextStep: clean(obj.nextStep, 240) };
  };
  const loadMaps = () => (NC.read(KEYS.maps, []) || []).filter(m => m && m.id && Array.isArray(m.cards));
  const saveMap = m => { const x = { ...m, updated: now() }; NC.write(KEYS.maps, [x, ...loadMaps().filter(y => y.id !== x.id)].slice(0, 50)); return x; };
  const moveCard = (mapId, cardId, lane) => {
    if (!LANES.includes(lane)) return;
    const m = loadMaps().find(x => x.id === mapId); if (!m) return;
    saveMap({ ...m, cards: m.cards.map(c => (c.id === cardId ? { ...c, lane } : c)) });
  };
  const deleteMap = id => NC.write(KEYS.maps, loadMaps().filter(m => m.id !== id));

  /* ── decisions ─────────────────────────────────────────────────── */
  const list = (a, n, max = 160) => (Array.isArray(a) ? a : []).map(x => clean(x, max)).filter(ok).slice(0, n);
  const normalizeDecision = obj => {
    if (!obj || !Array.isArray(obj.options)) return null;
    const options = obj.options.map(o => ({ name: clean(o && o.name, 80), pros: list(o && o.pros, 5), cons: list(o && o.cons, 5), risks: list(o && o.risks, 4),
      fit: Math.max(0, Math.min(10, Math.round(Number(o && o.fit) || 0))) })).filter(o => ok(o.name)).slice(0, 5);
    if (options.length < 2) return null;
    const rec = options.find(o => o.name.toLowerCase() === clean(obj.recommendation, 80).toLowerCase());
    return { options, recommendation: rec ? rec.name : options.slice().sort((a, b) => b.fit - a.fit)[0].name, why: clean(obj.why, 700),
      firstStep: clean(obj.firstStep, 240), revisitOn: NC.isDateKey(obj.revisitOn) ? obj.revisitOn : null, watch: list(obj.watch, 3, 200) };
  };
  const loadDecisions = () => (NC.read(KEYS.decisions, []) || []).filter(d => d && d.id);
  const saveDecision = d => { const x = { ...d, updated: now() }; NC.write(KEYS.decisions, [x, ...loadDecisions().filter(y => y.id !== x.id)].slice(0, 60)); return x; };

  /* ── wins ──────────────────────────────────────────────────────── */
  const addWin = (text, date = NC.dateKey()) => {
    const t = clean(text, 240); if (!ok(t)) throw new Error('Write the win first.');
    const w = { id: NC.uid(), date: NC.isDateKey(date) ? date : NC.dateKey(), text: t };
    NC.write(KEYS.wins, [w, ...(NC.read(KEYS.wins, []) || [])]);
    return w;
  };
  const removeWin = id => NC.write(KEYS.wins, (NC.read(KEYS.wins, []) || []).filter(w => w.id !== id));
  // Evidence from the last `days` days, newest first, plus totals.
  const collectWins = ({ today = NC.dateKey(), days = 90 } = {}) => {
    const from = (() => { const d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() - days); return NC.dateKey(d); })();
    const inRange = k => NC.isDateKey(k) && k >= from && k <= today;
    const out = [];
    const tasks = NC.read(NC.KEYS.tasks, []).filter(t => t && t.done && t.source !== 'calendar');
    const doneInRange = tasks.filter(t => inRange(t.completedDate));
    // Count every finished task; list the ones that meant something.
    doneInRange.filter(t => t.goalId || t.dreamId || t.venture || t.priority === 'high' || /^coach/.test(t.source || ''))
      .forEach(t => out.push({ date: t.completedDate, kind: 'task', text: clean(t.text, 200) + (t.venture ? ' · ' + clean(t.venture, 40) : '') }));
    (NC.read('nylaos_coach_plans', []) || []).filter(p => p && !p.undoneAt && inRange((p.appliedAt || '').slice(0, 10))).forEach(p => {
      const d = NC.loadDreams().find(x => x.id === p.dreamId);
      out.push({ date: p.appliedAt.slice(0, 10), kind: 'plan', text: 'Built a plan for "' + (d ? d.title : 'a dream') + '"' });
    });
    const checkins = NC.read('nylaos_checkins', {}) || {};
    Object.keys(checkins).filter(inRange).forEach(k => { const w = checkins[k] && checkins[k].evening && checkins[k].evening.wins; if (w && ok(w)) out.push({ date: k, kind: 'reflection', text: clean(w, 240) }); });
    NC.loadDreams().filter(d => d.status === 'real' && inRange((d.updated || '').slice(0, 10))).forEach(d => out.push({ date: d.updated.slice(0, 10), kind: 'dream', text: 'Made "' + d.title + '" real' }));
    (NC.read(KEYS.wins, []) || []).filter(w => w && inRange(w.date)).forEach(w => out.push({ date: w.date, kind: 'manual', text: w.text, id: w.id }));
    const goals = NC.read(NC.KEYS.goals, []);
    const milestonesDone = goals.reduce((a, g) => a + (g.milestones || []).filter(m => m.done).length, 0);
    const focus = (NC.read('nylaos_focus_sessions', []) || []).filter(s => s && inRange(s.date)).reduce((a, s) => a + (Number(s.minutes) || 0), 0);
    out.sort((a, b) => b.date.localeCompare(a.date));
    return { items: out, stats: { tasksDone: doneInRange.length, milestonesDone, focusHours: Math.round(focus / 6) / 10, checkins: Object.keys(checkins).filter(inRange).length, dreamsReal: NC.loadDreams().filter(d => d.status === 'real').length } };
  };

  const api = { KEYS, VERDICTS, IDEA_STATUS, STATUS_LABEL, LANES, LANE_LABEL,
    normalizeCluster, normalizeSparks, loadIdeas, ideaStatus, ideaTitle, saveIdea, updateIdea, saveDump,
    normalizeClarity, loadMaps, saveMap, moveCard, deleteMap,
    normalizeDecision, loadDecisions, saveDecision,
    addWin, removeWin, collectWins };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.nylaCoachStudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
