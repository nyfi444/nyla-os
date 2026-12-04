/* ── Business link: the page side (Dec 4 2026) ──────────────────────
   Brings each business's to-dos into Nyla OS and sends her checks back.
   The rules are in js/biz-link-core.js; this file only talks to the
   Worker and saves. Plan: the Obsidian note 03 Projects/Nyla OS/
   Business Link Plan.md.

   Talks only to her own Worker (the same one as AI: AI_PROXY in
   nyla-os.html), signed in with Google (_fbUser). The Worker holds the
   business links and the Access token; this page never sees them.
     POST /biz/summary            every 5 minutes, on opening, when she comes back to the tab
     POST /biz/done | /biz/reopen a few seconds after she checks a linked task (soon(), called
                                  from the localStorage hook in nyla-os.html when nylaos_tasks changes)
   Saved on this device only (not nylaos_, so never synced or backed up):
     nylabiz_cache  { at, businesses:[{ key, name, ok, error, counts, numbers, at }] }  for the Today card
     nylabiz_state  { placed, hidden } per business (biz-link-core.js mergeSummary)
   A check that could not be sent stays pending in the task itself and goes next time.
   window.nylaBiz: refresh(), flush(), soon(), cache(), context()
──────────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var EVERY_MS = 5 * 60 * 1000;
  var running = null; var soonTimer = null; var started = false;
  var core = function () { return window.nylaBizCore; };
  var base = function () { return typeof AI_PROXY === 'string' ? AI_PROXY.replace(/\/v1\/messages$/, '') : ''; };   // eslint-disable-line no-undef
  var user = function () { return typeof _fbUser !== 'undefined' ? _fbUser : null; };   // eslint-disable-line no-undef
  var read = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  var tasks = function () { var v = read('nylaos_tasks', []); return Array.isArray(v) ? v : []; };
  var saveTasks = function (list) {
    localStorage.setItem('nylaos_tasks', JSON.stringify(list));
    try { window.dispatchEvent(new CustomEvent('nyla-tasks-changed')); } catch (e) { /* old browser */ }
  };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  async function post(path, body) {
    var u = user(); if (!u || !base() || !navigator.onLine) return null;
    var token; try { token = await u.getIdToken(); } catch (e) { return null; }
    var r; try { r = await fetch(base() + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body || {}) }); } catch (e) { return null; }
    var j = await r.json().catch(function () { return {}; });
    return { status: r.status, body: j };
  }

  // send every check that is waiting; a business that already has it that way counts as sent
  async function flush() {
    var C = core(); if (!C) return;
    var waiting = C.pending(tasks());
    for (var i = 0; i < waiting.length; i++) {
      var p = waiting[i];
      var r = await post('/biz/' + p.action, { biz: p.biz, id: p.id });
      if (!r) return;   // offline or signed out: try again later
      var msg = String((r.body && r.body.error && r.body.error.message) || '');
      var sent = r.status === 200 || (r.status === 409 && /Already done|Not done yet|No to-do/.test(msg));
      if (sent) saveTasks(C.settle(tasks(), p.lid, p.action === 'done' ? 'done' : 'todo'));
    }
  }

  async function refresh() {
    if (running) return running;
    running = (async function () {
      await flush();   // her checks first, so the summary already has them
      var r = await post('/biz/summary', {});
      if (!r || r.status !== 200 || !r.body || !Array.isArray(r.body.businesses)) return;
      var C = core(); var states = read('nylabiz_state', {}); var list = tasks(); var changed = false;
      var cache = { at: new Date().toISOString(), businesses: [] };
      r.body.businesses.forEach(function (b) {
        if (!b || typeof b.key !== 'string') return;
        if (b.ok && b.summary) {
          var m = C.mergeSummary(list, b.key, b.name, b.summary, states[b.key]);
          list = m.tasks; states[b.key] = m.state; changed = changed || m.changed;
          cache.businesses.push({ key: b.key, name: b.name, ok: true, counts: b.summary.counts || {}, numbers: Array.isArray(b.summary.numbers) ? b.summary.numbers.slice(0, 3) : [], at: b.summary.at });
        } else cache.businesses.push({ key: b.key, name: b.name, ok: false, error: String(b.error || 'Could not reach it.').slice(0, 120) });
      });
      if (changed) saveTasks(list);
      localStorage.setItem('nylabiz_state', JSON.stringify(states));
      localStorage.setItem('nylabiz_cache', JSON.stringify(cache));
      try { window.dispatchEvent(new CustomEvent('nyla-biz-changed')); } catch (e) { /* old browser */ }
    })().finally(function () { running = null; });
    return running;
  }

  function soon() {
    var C = core(); if (!C || !C.pending(tasks()).length) return;
    clearTimeout(soonTimer); soonTimer = setTimeout(function () { flush().then(function () { try { window.dispatchEvent(new CustomEvent('nyla-biz-changed')); } catch (e) { /* */ } }); }, 3000);
  }

  function start() {
    if (started) return; started = true;
    setTimeout(refresh, 4000);
    setInterval(function () { if (document.visibilityState === 'visible') refresh(); }, EVERY_MS);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') refresh(); });
    window.addEventListener('online', refresh);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.nylaBiz = {
    refresh: refresh, flush: flush, soon: soon,
    cache: function () { return read('nylabiz_cache', null); },
    context: function () { var C = core(); return C ? C.context(tasks(), today()) : ''; },
  };
})();
