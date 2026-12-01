/* ── Life Coach: data layer (no UI) ────────────────────────────────────
   Everything the Coach stores, and the pure rules over it, in one place
   that node tests can load (tests/coach-core.test.mjs).

   Plain script. One global: window.nylaCoach (module.exports in node).
   Nothing at the top level touches the app's globals.

   Storage (all keys start with nylaos_ so they sync like everything else;
   lists are records with an id, so sync merges them record by record)
     nylaos_dreams         [{ id, title, area, image:{kind:'url'|'data', ref} | null,
                              why, targetDate, status, created, updated }]
     nylaos_coach_profile  { values[], commitments[], openLoops[] (each {id,text,created}),
                              mode, cosmicOn, updated }
     nylaos_coach_threads  [{ id, mode, title, messages[{id, role, text, actions[], memory[], at}], updated }]
   Shared with the rest of Nyla OS (the Coach adds fields, never a copy)
     nylaos_goals   goals gain dreamId; progress still comes from goalProgress
     nylaos_tasks   tasks gain dreamId (goalId already existed)
     nylaos_events, nylaos_ideas   added to by action buttons

   Never read here: period and cycle logs, passwords or key-shaped text. */
(function (root) {
  'use strict';

  const KEYS = {
    dreams: 'nylaos_dreams',
    profile: 'nylaos_coach_profile',
    threads: 'nylaos_coach_threads',
    goals: 'nylaos_goals',
    tasks: 'nylaos_tasks',
    events: 'nylaos_events',
    ideas: 'nylaos_ideas',
  };

  // tone: the quiet solid color behind a dream with no photo (Dec 1: the emoji and
  // multicolor mesh read as childish to her, so the cards use tone). emoji/deep are unused.
  const DREAM_AREAS = [
    { id: 'life',          label: 'Life',          glyph: '✦', emoji: '✨', ink: '#c4607a', wash: ['#f6d6de', '#ecdff8'], deep: ['#e07a9a', '#8f5fc4', '#f3c58f'], tone: '#7d4a58' },
    { id: 'business',      label: 'Business',      glyph: '◆', emoji: '💼', ink: '#7b5ea7', wash: ['#e4dcf6', '#f4e2ea'], deep: ['#5b3a96', '#c4607a', '#e9c27d'], tone: '#3b3446' },
    { id: 'school',        label: 'School',        glyph: '❖', emoji: '🎓', ink: '#4a7ec4', wash: ['#dce8f6', '#ece4fa'], deep: ['#3f6fbf', '#9a78d6', '#f0c9a0'], tone: '#3c5063' },
    { id: 'wellness',      label: 'Wellness',      glyph: '❀', emoji: '🌿', ink: '#4f9d8a', wash: ['#d8eee6', '#f2ecf6'], deep: ['#3f9a84', '#9fcf9a', '#f2d3a6'], tone: '#4f6355' },
    { id: 'relationships', label: 'Relationships', glyph: '♡', emoji: '💕', ink: '#c0587e', wash: ['#f8dce6', '#f6ead8'], deep: ['#d0527e', '#f39ab0', '#c79be0'], tone: '#8c5860' },
    { id: 'travel',        label: 'Travel',        glyph: '✈', emoji: '✈️', ink: '#c4844a', wash: ['#f6e4d2', '#e6e0f6'], deep: ['#e08a4f', '#e86f8f', '#7c8fe0'], tone: '#7f6447' },
  ];
  const AREA_IDS = DREAM_AREAS.map(a => a.id);
  const DREAM_STATUSES = ['dreaming', 'planning', 'active', 'real'];

  const MODES = [
    { id: 'strategist',     label: 'Strategist',     hint: 'Big picture, leverage, sequencing' },
    { id: 'accountability', label: 'Accountability', hint: 'What you said, what you did, what is next' },
    { id: 'reflective',     label: 'Reflective',     hint: 'Slow down and make sense of it' },
    { id: 'student',        label: 'Student',        hint: 'Classes, exams, school and business together' },
    { id: 'hype',           label: 'Hype',           hint: 'Energy, proof and momentum' },
  ];
  const MODE_IDS = MODES.map(m => m.id);

  const ACTION_TYPES = ['task', 'event', 'idea', 'roadmap'];
  const MEMORY_FIELDS = ['values', 'commitments', 'openLoops'];

  const LIMITS = { threads: 30, messagesPerThread: 80, profileItems: 40, text: 2000 };

  /* ── small helpers ─────────────────────────────────────────────── */
  let _seq = 0;
  const uid = () => Date.now() * 100 + ((_seq = (_seq + 1) % 100));
  const nowIso = () => new Date().toISOString();
  const dateKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const isDateKey = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00'));
  const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const clean = (s, max = LIMITS.text) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();

  // Text that looks like a credential never goes into a prompt or the profile.
  const SECRET_RE = /(sk-ant-[\w-]{8,}|sk_(live|test)_[\w]{8,}|AIza[\w-]{20,}|ghp_[\w]{20,}|xox[abprs]-[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
  const holdsSecret = s => SECRET_RE.test(String(s || ''));

  /* ── storage (injectable so node tests can use a Map) ──────────── */
  const memoryStorage = () => {
    const m = new Map();
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  };
  let storage = (typeof localStorage !== 'undefined') ? localStorage : memoryStorage();
  const useStorage = s => { storage = s; };
  const read = (key, fallback) => {
    try { const raw = storage.getItem(key); return raw == null ? fallback : JSON.parse(raw); } catch (e) { return fallback; }
  };
  const write = (key, value) => {
    storage.setItem(key, JSON.stringify(value));
    if (typeof window !== 'undefined' && window.dispatchEvent) {
      try { window.dispatchEvent(new CustomEvent('nyla-coach-changed', { detail: { key } })); } catch (e) {}
      if (key === KEYS.tasks) { try { window.dispatchEvent(new Event('nyla-tasks-changed')); } catch (e) {} }
    }
    return value;
  };

  /* ── dreams ────────────────────────────────────────────────────── */
  const normalizeImage = img => {
    if (!img || typeof img !== 'object') return null;
    if (img.kind === 'url' && /^https:\/\/[^\s"'<>]+$/i.test(img.ref || '')) return { kind: 'url', ref: img.ref };
    if (img.kind === 'data' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img.ref || '') && img.ref.length <= 120000) return { kind: 'data', ref: img.ref };
    return null;
  };
  const normalizeDream = (d, now = nowIso()) => {
    const title = clean(d && d.title, 140);
    if (!title) return null;
    return {
      id: d.id || uid(),
      title,
      area: AREA_IDS.includes(d.area) ? d.area : 'life',
      image: normalizeImage(d.image),
      why: clean(d.why, 1200),
      targetDate: isDateKey(d.targetDate) ? d.targetDate : null,
      status: DREAM_STATUSES.includes(d.status) ? d.status : 'dreaming',
      blueprintPillar: d.blueprintPillar ? clean(d.blueprintPillar, 40) : null,
      created: d.created || now,
      updated: now,
    };
  };
  const loadDreams = () => (read(KEYS.dreams, []) || []).filter(d => d && d.id && d.title);
  const saveDreams = list => write(KEYS.dreams, list);
  const upsertDream = input => {
    const list = loadDreams();
    const existing = input.id ? list.find(d => d.id === input.id) : null;
    const next = normalizeDream({ ...(existing || {}), ...input, created: existing ? existing.created : undefined });
    if (!next) throw new Error('A dream needs a name.');
    saveDreams(existing ? list.map(d => (d.id === next.id ? next : d)) : [next, ...list]);
    return next;
  };
  const removeDream = id => {
    const list = loadDreams();
    const gone = list.find(d => d.id === id);
    saveDreams(list.filter(d => d.id !== id));
    return gone || null;
  };
  const areaOf = id => DREAM_AREAS.find(a => a.id === id) || DREAM_AREAS[0];

  // A dream's progress: its roadmap goal's progress, or else the average of its
  // goals (goalProgress is passed in so the Goals page and the Coach always
  // agree). A dream marked real is 100. With no goals yet it is 0.
  const dreamGoals = (dream, goals) => (goals || []).filter(g => g && g.dreamId === dream.id);
  const dreamProgress = (dream, goals, tasks, progressOf) => {
    if (dream.status === 'real') return 100;
    const all = dreamGoals(dream, goals);
    if (!all.length) return 0;
    // The roadmap's milestones are the path to the dream, so they set its progress when there is one.
    const road = all.filter(g => g.layer === 'roadmap');
    const gs = road.length ? road : all;
    const fn = typeof progressOf === 'function' ? progressOf : (g => Number(g.progress) || 0);
    const sum = gs.reduce((a, g) => a + Math.max(0, Math.min(100, Number(fn(g, tasks || [])) || 0)), 0);
    return Math.round(sum / gs.length);
  };
  const daysUntil = (key, today = dateKey()) => {
    if (!isDateKey(key)) return null;
    return Math.round((new Date(key + 'T00:00:00') - new Date(today + 'T00:00:00')) / 86400000);
  };

  /* ── profile (the Coach's memory of her) ───────────────────────── */
  const emptyProfile = () => ({ values: [], commitments: [], openLoops: [], mode: 'strategist', cosmicOn: false, cycleOn: false, updated: null });
  const loadProfile = () => {
    const p = read(KEYS.profile, null) || {};
    const base = emptyProfile();
    MEMORY_FIELDS.forEach(f => {
      base[f] = (Array.isArray(p[f]) ? p[f] : []).filter(x => x && x.text).map(x => ({ id: x.id || uid(), text: clean(x.text, 300), created: x.created || null }));
    });
    base.mode = MODE_IDS.includes(p.mode) ? p.mode : 'strategist';
    base.cosmicOn = !!p.cosmicOn;
    base.cycleOn = !!p.cycleOn;   // she chose to let the week planner use her cycle phase
    base.updated = p.updated || null;
    return base;
  };
  const saveProfile = p => write(KEYS.profile, { ...p, updated: nowIso() });

  // updates: [{ op:'add'|'remove', field:'values'|'commitments'|'openLoops', text }]
  // Adds skip duplicates (case-insensitive); removes match by text. Pure.
  const applyMemoryUpdates = (profile, updates) => {
    const next = { ...profile };
    MEMORY_FIELDS.forEach(f => { next[f] = [...(profile[f] || [])]; });
    const applied = [];
    (updates || []).forEach(u => {
      const m = normalizeMemory(u);
      if (!m) return;
      const list = next[m.field];
      if (m.op === 'add') {
        if (list.some(x => same(x.text, m.text))) return;
        if (list.length >= LIMITS.profileItems) list.shift();
        list.push({ id: uid(), text: m.text, created: nowIso() });
      } else {
        const i = list.findIndex(x => same(x.text, m.text));
        if (i < 0) return;
        list.splice(i, 1);
      }
      applied.push(m);
    });
    return { profile: next, applied };
  };
  const normalizeMemory = u => {
    if (!u || !MEMORY_FIELDS.includes(u.field)) return null;
    const op = u.op === 'remove' ? 'remove' : 'add';
    const text = clean(u.text, 300);
    if (!text || holdsSecret(text)) return null;
    return { op, field: u.field, text };
  };
  const MEMORY_LABEL = { values: 'Value', commitments: 'Commitment', openLoops: 'Open loop' };

  /* ── action buttons on coach replies ───────────────────────────── */
  // Every action the model proposes is checked here before a button is shown.
  const normalizeAction = (a, dreams = []) => {
    if (!a || !ACTION_TYPES.includes(a.type)) return null;
    const text = clean(a.text || a.title, 240);
    if (!text || holdsSecret(text)) return null;
    const date = a.date === 'today' ? dateKey() : (isDateKey(a.date) ? a.date : null);
    if (a.type === 'task') return { type: 'task', text, date, dreamId: matchDream(a, dreams) };
    if (a.type === 'event') {
      if (!date) return null;
      return { type: 'event', text, date, time: isTime(a.time) ? a.time : null };
    }
    if (a.type === 'idea') return { type: 'idea', text, note: clean(a.note, 800) };
    if (a.type === 'roadmap') {
      const dreamId = matchDream(a, dreams);
      if (!dreamId) return null;
      return { type: 'roadmap', text, dreamId, date };
    }
    return null;
  };
  const matchDream = (a, dreams) => {
    if (!a) return null;
    const byId = dreams.find(d => String(d.id) === String(a.dreamId));
    if (byId) return byId.id;
    const byTitle = a.dream && dreams.find(d => same(d.title, a.dream));
    return byTitle ? byTitle.id : null;
  };
  const ACTION_LABEL = { task: 'Make it a task', event: 'Add to calendar', idea: 'Save to Idea Vault', roadmap: 'Add to roadmap' };

  // Applies one action to Nyla OS data. Returns { done, undo } where undo()
  // takes back only what this added, and leaves anything changed since.
  const applyAction = action => {
    const a = action;
    const stamp = nowIso();
    if (a.type === 'task') {
      const task = { id: uid(), text: a.text, done: false, calendarDate: a.date || null, created: stamp, source: 'coach' };
      if (a.dreamId) task.dreamId = a.dreamId;
      write(KEYS.tasks, [...read(KEYS.tasks, []), task]);
      return { done: a.date ? 'Task added for ' + a.date : 'Task added', undo: () => removeById(KEYS.tasks, task.id) };
    }
    if (a.type === 'event') {
      const ev = { id: uid(), date: a.date, text: a.text, time: a.time || null, color: 'rose', source: 'coach' };
      write(KEYS.events, [...read(KEYS.events, []), ev]);
      return { done: 'On your calendar for ' + a.date, undo: () => removeById(KEYS.events, ev.id) };
    }
    if (a.type === 'idea') {
      const idea = { id: uid(), title: a.text, content: a.note ? '<p>' + escapeHtml(a.note) + '</p>' : '', category: 'personal', created: stamp, source: 'coach' };
      write(KEYS.ideas, [idea, ...read(KEYS.ideas, [])]);
      return { done: 'Saved to Ideas', undo: () => removeById(KEYS.ideas, idea.id) };
    }
    if (a.type === 'roadmap') {
      const dream = loadDreams().find(d => d.id === a.dreamId);
      if (!dream) throw new Error('That dream is no longer here.');
      const goals = read(KEYS.goals, []);
      let goal = goals.find(g => g.dreamId === dream.id && g.layer === 'roadmap');
      const ms = { id: uid(), text: a.text, done: false, date: a.date || null };
      let created = false;
      if (!goal) {
        goal = { id: uid(), title: dream.title, description: dream.why || '', category: dreamCategory(dream.area), periodType: 'yearly',
          periodValue: (dream.targetDate || dateKey()).slice(0, 4), targetDate: dream.targetDate || null,
          dreamId: dream.id, layer: 'roadmap', milestones: [ms], created: stamp };
        created = true;
        write(KEYS.goals, [...goals, goal]);
      } else {
        write(KEYS.goals, goals.map(g => (g.id === goal.id ? { ...g, milestones: [...(g.milestones || []), ms] } : g)));
      }
      if (dream.status === 'dreaming') upsertDream({ id: dream.id, status: 'planning' });
      const goalId = goal.id;
      return {
        done: 'Added to "' + dream.title + '"',
        undo: () => {
          const now = read(KEYS.goals, []);
          // The goal this made goes too, unless milestones were added to it since.
          const g0 = now.find(g => g.id === goalId);
          if (created && g0 && (g0.milestones || []).every(m => m.id === ms.id)) { write(KEYS.goals, now.filter(g => g.id !== goalId)); return; }
          write(KEYS.goals, now.map(g => (g.id === goalId ? { ...g, milestones: (g.milestones || []).filter(m => m.id !== ms.id) } : g)));
        },
      };
    }
    throw new Error('Unknown action');
  };
  const removeById = (key, id) => write(key, read(key, []).filter(x => x.id !== id));
  const dreamCategory = area => ({ business: 'Business', school: 'Education', wellness: 'Health', relationships: 'Personal', travel: 'Personal', life: 'Personal' }[area] || 'Personal');
  const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ── reading a coach reply ─────────────────────────────────────── */
  // The model is asked for one JSON object: { reply, actions[], memory[] }.
  // Anything else still shows as plain text, with no buttons.
  const parseReply = (raw, dreams = []) => {
    const text = String(raw || '').trim();
    let obj = null;
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    const candidates = [fenced && fenced[1], text, text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)];
    for (const c of candidates) {
      if (!c) continue;
      try { const o = JSON.parse(c); if (o && typeof o === 'object' && typeof o.reply === 'string') { obj = o; break; } } catch (e) {}
    }
    if (!obj) return { reply: text || '(no reply)', actions: [], memory: [], structured: false };
    const actions = (Array.isArray(obj.actions) ? obj.actions : []).map(a => normalizeAction(a, dreams)).filter(Boolean).slice(0, 5);
    const memory = (Array.isArray(obj.memory) ? obj.memory : []).map(normalizeMemory).filter(Boolean).slice(0, 5);
    return { reply: obj.reply.trim() || '(no reply)', actions, memory, structured: true };
  };

  /* ── threads ───────────────────────────────────────────────────── */
  const loadThreads = () => (read(KEYS.threads, []) || []).filter(t => t && t.id && Array.isArray(t.messages));
  const saveThread = thread => {
    const t = { ...thread, messages: thread.messages.slice(-LIMITS.messagesPerThread), updated: nowIso() };
    const rest = loadThreads().filter(x => x.id !== t.id);
    write(KEYS.threads, [t, ...rest].slice(0, LIMITS.threads));
    return t;
  };
  const deleteThread = id => write(KEYS.threads, loadThreads().filter(t => t.id !== id));
  const newThread = (mode = 'strategist') => ({ id: uid(), mode: MODE_IDS.includes(mode) ? mode : 'strategist', title: 'New conversation', messages: [], updated: nowIso() });

  /* ── context the Coach sees ────────────────────────────────────── */
  // A compact, plain-text picture of her life right now. Built from local
  // data only. Leaves out cycle logs and anything key-shaped.
  const buildContext = (opts = {}) => {
    const today = opts.today || dateKey();
    const progressOf = opts.progressOf;
    const tasks = read(KEYS.tasks, []).filter(t => t && t.source !== 'calendar');
    const goals = read(KEYS.goals, []);
    const events = read(KEYS.events, []);
    const ideas = read(KEYS.ideas, []);
    const dreams = loadDreams();
    const p = loadProfile();
    const safe = s => (holdsSecret(s) ? '[hidden]' : clean(s, 200));
    const lines = [];
    lines.push('TODAY: ' + today + ' (' + new Date(today + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' }) + ')');
    if (opts.page) lines.push('SHE IS LOOKING AT: ' + clean(opts.page, 80));
    const mem = f => p[f].map(x => '- ' + safe(x.text)).join('\n');
    if (p.values.length) lines.push('VALUES\n' + mem('values'));
    if (p.commitments.length) lines.push('COMMITMENTS SHE MADE\n' + mem('commitments'));
    if (p.openLoops.length) lines.push('OPEN LOOPS\n' + mem('openLoops'));
    if (dreams.length) {
      lines.push('DREAMS (id: title, area, status, target, progress, why)\n' + dreams.slice(0, 20).map(d =>
        '- ' + d.id + ': ' + safe(d.title) + ' | ' + d.area + ' | ' + d.status + ' | ' + (d.targetDate || 'no date') + ' | ' +
        dreamProgress(d, goals, tasks, progressOf) + '% | ' + safe(d.why).slice(0, 140)).join('\n'));
    }
    const openGoals = goals.filter(g => (Number(g.progress) || 0) < 100).slice(0, 15);
    if (openGoals.length) {
      lines.push('OPEN GOALS\n' + openGoals.map(g => '- ' + safe(g.title) + ' (' + (progressOf ? progressOf(g, tasks) : (g.progress || 0)) + '%' +
        (g.targetDate ? ', by ' + g.targetDate : '') + (g.venture ? ', ' + safe(g.venture) : '') + ')' +
        ((g.milestones || []).filter(m => !m.done).slice(0, 3).map(m => '\n    next milestone: ' + safe(m.text)).join(''))).join('\n'));
    }
    const open = tasks.filter(t => !t.done);
    const due = open.filter(t => t.calendarDate && t.calendarDate <= today);
    const soon = open.filter(t => t.calendarDate && t.calendarDate > today && (daysUntil(t.calendarDate, today) || 0) <= 7);
    const fmtTask = t => '- ' + safe(t.text) + (t.calendarDate ? ' [' + (t.calendarDate < today ? 'overdue ' : '') + t.calendarDate + ']' : '') + (t.venture ? ' (' + safe(t.venture) + ')' : '');
    lines.push('TASKS: ' + open.length + ' open, ' + due.length + ' due today or overdue, ' + soon.length + ' due in the next 7 days');
    if (due.length) lines.push('DUE NOW\n' + due.slice(0, 15).map(fmtTask).join('\n'));
    if (soon.length) lines.push('THIS WEEK\n' + soon.slice(0, 15).map(fmtTask).join('\n'));
    const done7 = tasks.filter(t => t.done && t.completedDate && (daysUntil(t.completedDate, today) || 0) >= -7);
    lines.push('FINISHED IN THE LAST 7 DAYS: ' + done7.length + (done7.length ? '\n' + done7.slice(-8).map(t => '- ' + safe(t.text)).join('\n') : ''));
    const evs = events.filter(e => e && isDateKey(e.date) && e.date >= today && (daysUntil(e.date, today) || 0) <= 7)
      .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    if (evs.length) lines.push('CALENDAR, NEXT 7 DAYS\n' + evs.slice(0, 20).map(e => '- ' + e.date + (e.time ? ' ' + e.time : '') + ' ' + safe(e.text)).join('\n'));
    const recentIdeas = ideas.slice(0, 8);
    if (recentIdeas.length) lines.push('RECENT IDEAS\n' + recentIdeas.map(i => '- ' + safe(i.title || i.text || 'Idea')).join('\n'));
    if (opts.extra) lines.push(String(opts.extra).slice(0, 4000));
    return lines.join('\n\n');
  };

  const api = {
    KEYS, DREAM_AREAS, DREAM_STATUSES, MODES, ACTION_TYPES, ACTION_LABEL, MEMORY_FIELDS, MEMORY_LABEL, LIMITS,
    uid, dateKey, isDateKey, holdsSecret, useStorage, memoryStorage, read, write,
    normalizeDream, loadDreams, saveDreams, upsertDream, removeDream, areaOf, dreamGoals, dreamProgress, daysUntil,
    emptyProfile, loadProfile, saveProfile, applyMemoryUpdates, normalizeMemory,
    normalizeAction, applyAction, parseReply,
    loadThreads, saveThread, deleteThread, newThread,
    buildContext,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.nylaCoach = api;
})(typeof window !== 'undefined' ? window : globalThis);
