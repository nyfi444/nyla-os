/* ── Business link: the rules (Dec 4 2026) ─────────────────────────
   Each business's to-dos show in Nyla OS as linked tasks, and a check
   in either place reaches the other. Plan: the Obsidian note
   03 Projects/Nyla OS/Business Link Plan.md. The page side is
   js/biz-link.js; the Worker side nyla-ai-proxy/src/biz.js.

   A linked task is an ordinary task in nylaos_tasks with
     id 'biz:<business>:<to-do id>', source 'biz', venture <business name>,
     biz: { key, id, status, repeat, area, priority }
   biz.status is what the business last said ('todo' or 'done'). When the
   task's own done differs from it, Nyla OS changed it and the change is
   waiting to be sent (pending). That is the whole outbox: it lives in the
   task, so it syncs with her tasks and survives a closed tab.

     mergeSummary(tasks, key, name, summary, state) → { tasks, state, changed }
         A refresh. New open to-dos come in; title and due date follow the
         business; a to-do checked or unchecked there follows, unless she
         changed it here and that is still waiting to go. An open one the
         business deleted goes; a done one stays. One she deleted here is
         remembered in state.hidden and not brought back (nothing is ever
         deleted in the business). state = { placed:[lid], hidden:['key:id'] },
         kept on this device by the page.
     pending(tasks)  → [{ biz, id, lid, action:'done'|'reopen' }]
     settle(tasks, lid, status) → tasks with biz.status set after a send
     context(tasks, today) → a few lines for the Coach

   Only the business makes the next copy of a repeating to-do
   (tasks-core.js toggleTaskIn never does for a linked task).
   Pure: no storage, no network. The only global is nylaBizCore.
   Test: node --test tests/biz-link-core.test.mjs
──────────────────────────────────────────────────────────────── */
(function (root) {
  'use strict';
  var dateKey = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var lidOf = function (key, id) { return 'biz:' + key + ':' + id; };
  var isLinked = function (t) { return !!(t && t.biz && typeof t.biz.key === 'string' && typeof t.biz.id === 'string'); };
  var dayOf = function (iso) { var d = new Date(iso); return isNaN(d) ? null : dateKey(d); };
  var str = function (v, n) { return String(v == null ? '' : v).slice(0, n); };

  function fromTodo(key, name, s, prev) {
    var done = s.status === 'done';
    var t = Object.assign({}, prev || {}, {
      id: lidOf(key, s.id), text: str(s.title, 200) || 'Untitled', calendarDate: str(s.due, 10) || '', venture: name, source: 'biz',
      done: done, completedDate: done ? (dayOf(s.doneAt) || (prev && prev.completedDate) || null) : null,
      biz: { key: key, id: s.id, status: done ? 'done' : 'todo', repeat: str(s.repeat, 12), area: str(s.area, 40), priority: str(s.priority, 10), time: str(s.time, 5) },
    });
    if (!prev) t.created = new Date().toISOString();
    return t;
  }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };

  function mergeSummary(tasks, key, name, summary, state) {
    state = state || {};
    var placed = Array.isArray(state.placed) ? state.placed : [];
    var hidden = Array.isArray(state.hidden) ? state.hidden : [];
    if (!summary || !Array.isArray(summary.todos)) return { tasks: tasks, state: { placed: placed, hidden: hidden }, changed: false };
    var server = new Map(); summary.todos.forEach(function (s) { if (s && typeof s.id === 'string') server.set(s.id, s); });
    var mineNow = new Set(tasks.filter(function (t) { return isLinked(t) && t.biz.key === key; }).map(function (t) { return t.id; }));
    var prefix = 'biz:' + key + ':';
    // placed here before and gone from her list while the business still has it: she deleted it here
    var hide = new Set(hidden.filter(function (h) { return h.indexOf(key + ':') === 0 ? server.has(h.slice(key.length + 1)) : true; }));
    placed.forEach(function (lid) { if (lid.indexOf(prefix) === 0 && !mineNow.has(lid) && server.has(lid.slice(prefix.length))) hide.add(key + ':' + lid.slice(prefix.length)); });
    var changed = false; var out = [];
    tasks.forEach(function (t) {
      if (!isLinked(t) || t.biz.key !== key) { out.push(t); return; }
      var s = server.get(t.biz.id);
      if (!s) { if (t.done) out.push(t); else changed = true; return; }   // the business deleted it (an open one) or it aged out (done)
      var waiting = !!t.done !== (t.biz.status === 'done');
      var next = fromTodo(key, name, s, t);
      if (waiting) { next.done = t.done; next.completedDate = t.completedDate; next.biz = Object.assign({}, next.biz, { status: t.biz.status }); }
      if (same(next, t)) out.push(t); else { next.updatedAt = new Date().toISOString(); out.push(next); changed = true; }
    });
    server.forEach(function (s, id) {
      var lid = lidOf(key, id);
      if (mineNow.has(lid) || hide.has(key + ':' + id) || s.status === 'done') return;
      out.push(fromTodo(key, name, s, null)); changed = true;
    });
    var nowPlaced = placed.filter(function (l) { return l.indexOf(prefix) !== 0; })
      .concat(out.filter(function (t) { return isLinked(t) && t.biz.key === key; }).map(function (t) { return t.id; }));
    return { tasks: changed ? out : tasks, state: { placed: nowPlaced, hidden: Array.from(hide) }, changed: changed };
  }

  function pending(tasks) {
    return tasks.filter(function (t) { return isLinked(t) && !!t.done !== (t.biz.status === 'done'); })
      .map(function (t) { return { biz: t.biz.key, id: t.biz.id, lid: t.id, action: t.done ? 'done' : 'reopen' }; });
  }
  function settle(tasks, lid, status) {
    return tasks.map(function (t) { return t.id === lid && isLinked(t) ? Object.assign({}, t, { biz: Object.assign({}, t.biz, { status: status === 'done' ? 'done' : 'todo' }), updatedAt: new Date().toISOString() }) : t; });
  }
  function context(tasks, today) {
    var by = {};
    tasks.filter(function (t) { return isLinked(t) && !t.done; }).forEach(function (t) { (by[t.venture || t.biz.key] = by[t.venture || t.biz.key] || []).push(t); });
    var lines = [];
    Object.keys(by).forEach(function (name) {
      var list = by[name].slice().sort(function (a, b) { return (a.calendarDate || '9999') < (b.calendarDate || '9999') ? -1 : 1; });
      var late = list.filter(function (t) { return t.calendarDate && t.calendarDate < today; }).length;
      lines.push(name + ': ' + list.length + ' open to-dos' + (late ? ', ' + late + ' overdue' : '') + '.');
      list.slice(0, 8).forEach(function (t) { lines.push('- ' + t.text + (t.calendarDate ? ' (due ' + t.calendarDate + (t.calendarDate < today ? ', overdue' : '') + ')' : '')); });
    });
    return lines.length ? '\n\nBUSINESS TO-DOS (from her Business OS dashboards):\n' + lines.join('\n') : '';
  }

  var api = { mergeSummary: mergeSummary, pending: pending, settle: settle, context: context, isLinked: isLinked, lidOf: lidOf };
  root.nylaBizCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
