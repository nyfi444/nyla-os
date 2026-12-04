/* ── Business link: the rules (Dec 4 2026) ─────────────────────────
   Each business's to-dos show in Nyla OS as linked tasks, and a check
   in either place reaches the other. Plan: the Obsidian note
   03 Projects/Nyla OS/Business Link Plan.md. The page side is
   js/biz-link.js; the Worker side nyla-ai-proxy/src/biz.js.

   A linked task is an ordinary task in nylaos_tasks with
     id 'biz:<business>:<to-do id>', source 'biz', venture <business name>,
     biz: { key, id, status, due, repeat, area, priority, time }
   biz.status is what the business last said ('todo' or 'done'). When the
   task's own done differs from it, Nyla OS changed it and the change is
   waiting to be sent (pending). That is the whole outbox: it lives in the
   task, so it syncs with her tasks and survives a closed tab.

     mergeSummary(tasks, key, name, summary, deleted) → { tasks, changed }
         A refresh. Open to-dos come in; the title follows the business,
         and so does the due date unless she moved it here and the business
         has not moved it since (biz.due is the business's date last seen).
         A to-do checked or unchecked there follows, unless she changed it
         here and that is still waiting to go. An open one the business
         deleted goes; a done one stays, and so does one with a check
         waiting. One missing from her list comes back unless she deleted it:
         deleted = the linked ids in Recently Deleted (deletedLids), so it
         stays out until she restores it or the trash is emptied. Nothing is
         ever deleted in the business. (Absence alone never hides one: a page
         saving an old copy of the list used to hide it for good. Review,
         Dec 4 2026.)
     deletedLids(trash) → the linked task ids in nylaos_trash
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
    var done = s.status === 'done'; var due = str(s.due, 10);
    // her own date stays while the business keeps the date it had when she moved it
    var moved = prev && prev.biz && typeof prev.biz.due === 'string' && prev.calendarDate !== prev.biz.due && prev.biz.due === due;
    var t = Object.assign({}, prev || {}, {
      id: lidOf(key, s.id), text: str(s.title, 200) || 'Untitled', calendarDate: moved ? prev.calendarDate : due, venture: name, source: 'biz',
      done: done, completedDate: done ? (dayOf(s.doneAt) || (prev && prev.completedDate) || null) : null,
      biz: { key: key, id: s.id, status: done ? 'done' : 'todo', due: due, repeat: str(s.repeat, 12), area: str(s.area, 40), priority: str(s.priority, 10), time: str(s.time, 5) },
    });
    if (!prev) t.created = new Date().toISOString();
    return t;
  }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var waitingOf = function (t) { return !!t.done !== (t.biz.status === 'done'); };

  function mergeSummary(tasks, key, name, summary, deleted) {
    if (!summary || !Array.isArray(summary.todos)) return { tasks: tasks, changed: false };
    var server = new Map(); summary.todos.forEach(function (s) { if (s && typeof s.id === 'string') server.set(s.id, s); });
    var gone = new Set(Array.isArray(deleted) ? deleted : []);
    var have = new Set();
    var changed = false; var out = [];
    tasks.forEach(function (t) {
      if (!isLinked(t) || t.biz.key !== key) { out.push(t); return; }
      have.add(t.id);
      var s = server.get(t.biz.id); var waiting = waitingOf(t);
      // not in the summary: the business deleted it (an open one goes) or it aged out (a done one stays); a check waiting to go stays
      if (!s) { if (t.done || waiting) out.push(t); else changed = true; return; }
      var next = fromTodo(key, name, s, t);
      if (waiting) { next.done = t.done; next.completedDate = t.completedDate; next.biz = Object.assign({}, next.biz, { status: t.biz.status }); }
      if (same(next, t)) out.push(t); else { next.updatedAt = new Date().toISOString(); out.push(next); changed = true; }
    });
    server.forEach(function (s, id) {
      var lid = lidOf(key, id);
      if (have.has(lid) || gone.has(lid) || s.status === 'done') return;
      out.push(fromTodo(key, name, s, null)); changed = true;
    });
    return { tasks: changed ? out : tasks, changed: changed };
  }

  function deletedLids(trash) {
    if (!Array.isArray(trash)) return [];
    return trash.filter(function (x) { return x && typeof x === 'object' && x.storageKey === 'nylaos_tasks' && isLinked(x.data); }).map(function (x) { return x.data.id; });
  }

  function pending(tasks) {
    return tasks.filter(function (t) { return isLinked(t) && waitingOf(t); })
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

  var api = { mergeSummary: mergeSummary, deletedLids: deletedLids, pending: pending, settle: settle, context: context, isLinked: isLinked, lidOf: lidOf };
  root.nylaBizCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
