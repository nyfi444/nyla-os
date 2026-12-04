/* ── Tasks: checking off and repeating ─────────────────────────────
   Moved out of nyla-os.html on Dec 4 2026 with no change in behavior,
   so the business link (js/biz-link.js) can share one rule.

     toggleTaskIn(list, id) → { list, spawned, nowDone }
       Checks a task off (or back on). A repeating task makes its next
       copy when it's done; unchecking it takes that copy back if it
       hasn't been touched. A business to-do (t.biz, js/biz-link-core.js)
       never makes a copy: its business does.
     nextRepeatDate(task) → 'YYYY-MM-DD'
     REPEAT_OPTS          the repeat choices the task editor shows

   Pure: no storage, no DOM. The only global is nylaTasks.
   Test: node --test tests/tasks-core.test.mjs
──────────────────────────────────────────────────────────────── */
(function (root) {
  'use strict';
  // the same as toDateKey in nyla-os.html: a local calendar day
  var dateKey = function (d) { var dt = d || new Date(); return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); };

  var REPEAT_OPTS = [['','Does not repeat'],['daily','Every day'],['weekdays','Every weekday'],['weekly','Every week'],['monthly','Every month']];
  var nextRepeatDate = function (t) {
    var base = t.calendarDate && t.calendarDate > dateKey() ? t.calendarDate : dateKey();
    var d = new Date(base + 'T00:00');
    if (t.repeat === 'daily') d.setDate(d.getDate() + 1);
    else if (t.repeat === 'weekdays') { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6); }
    else if (t.repeat === 'weekly') d.setDate(d.getDate() + 7);
    else if (t.repeat === 'monthly') d.setMonth(d.getMonth() + 1);
    return dateKey(d);
  };

  var toggleTaskIn = function (list, id) {
    var t = list.find(function (x) { return x.id === id; }); if (!t) return { list: list, spawned: null };
    var today = dateKey();
    if (!t.done) {
      var spawned = null;
      var stamp = t.biz ? { updatedAt: new Date().toISOString() } : {};   // a business to-do carries when it changed, for the sync
      var next = list.map(function (x) { return x.id === id ? Object.assign({}, x, { done: true, completedDate: today }, stamp) : x; });
      if (t.repeat && !t.biz) {   // a business to-do: only the business makes the next one (biz-link-core.js)
        spawned = Object.assign({}, t, { id: Date.now(), done: false, completedDate: null, spawnedId: undefined, calendarDate: nextRepeatDate(t), created: new Date().toISOString() });
        next = next.map(function (x) { return x.id === id ? Object.assign({}, x, { spawnedId: spawned.id }) : x; });
        next.push(spawned);
      }
      return { list: next, spawned: spawned, nowDone: true };
    }
    var back = list.filter(function (x) { return !(t.spawnedId && x.id === t.spawnedId && !x.done); })
      .map(function (x) { return x.id === id ? Object.assign({}, x, { done: false, completedDate: null, spawnedId: undefined }, t.biz ? { updatedAt: new Date().toISOString() } : {}) : x; });
    return { list: back, spawned: null, nowDone: false };
  };

  var api = { REPEAT_OPTS: REPEAT_OPTS, nextRepeatDate: nextRepeatDate, toggleTaskIn: toggleTaskIn };
  root.nylaTasks = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
