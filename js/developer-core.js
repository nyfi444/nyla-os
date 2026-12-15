/* ── Developer: the rules (Dec 15 2026) ────────────────────────────
   Nyla asked for "a developer section for me that helps me see what is
   still working, unfinished etc". This file reads one snapshot of her
   workspace and says, in plain words, where each project stands.

   The snapshot is made on her Mac by tools/dev-snapshot.mjs (it is the
   only thing that can look at her folders) and saved to
   dev-data/snapshot.json, which is never committed: this repo is public.
   The page (js/developer.jsx) copies it into nylaos_dev_snapshot, so it
   syncs to her phone like everything else.

   Snapshot
     { v:1, at: ISO time it was taken,
       projects: [{ name, folder, business, branch, main, dirty, ahead,
                    behind, sideBranches, last: { at, subject } | null }],
         dirty   changed files not saved to git
         fresh   new files git has never seen (tool folders left out)
         files   up to three of those file names, to show her
         ahead   saves not sent to GitHub; null = GitHub has never seen this branch
       copies:   [{ folder, repo, branch, at, dirty, merged, where }],
         a task copy (git worktree). where: 'open' (next to the repo) or
         'session' (one a Claude session made for itself)
       skills:   [{ name, about, from }]   from: 'yours' | 'installed' | 'plugin:<name>' }

     clean(raw)                → a safe snapshot, or null when it is not one
     newer(a, b)               → true when a was taken after b
     projectState(p)           → { key, label, detail }
                                 key: 'unsaved' | 'unsent' | 'loose' | 'side' | 'clean'
     isQuiet(p, now)           → no saves in 30 days
     copyState(c, now)         → { key, label, detail }  key: 'ready' | 'old' | 'open'
     summary(snap, now)        → the counts on the Overview
     attention(snap, now)      → [{ kind, title, detail }] what needs her, worst first
     byBusiness(projects)      → [{ business, projects }] unfinished first
     groupSkills(skills, query)→ [{ group, skills }] her own first, 'Other' last
     ago(iso, now), stale(snap, now)

   Pure: no storage, no network. The only global is nylaDevCore.
   Test: node --test tests/developer-core.test.mjs
──────────────────────────────────────────────────────────────── */
(function (root) {
  'use strict';
  var DAY = 86400000;
  var COPY_LIMIT_DAYS = 14;   // AGENTS.md: a worktree is merged or archived within 14 days
  var QUIET_DAYS = 30;
  var STALE_HOURS = 24;

  var num = function (v) { var n = Number(v); return isFinite(n) && n > 0 ? Math.floor(n) : 0; };
  var str = function (v) { return typeof v === 'string' ? v : ''; };
  var time = function (iso) { var t = Date.parse(str(iso)); return isFinite(t) ? t : null; };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.projects)) return null;
    var projects = raw.projects.filter(function (p) { return p && typeof p === 'object' && str(p.folder); }).map(function (p) {
      var last = p.last && typeof p.last === 'object' && time(p.last.at) != null ? { at: p.last.at, subject: str(p.last.subject) } : null;
      return {
        name: str(p.name) || p.folder, folder: p.folder, business: str(p.business), branch: str(p.branch), main: str(p.main) || 'main',
        dirty: num(p.dirty), fresh: num(p.fresh), files: (Array.isArray(p.files) ? p.files : []).filter(function (f) { return typeof f === 'string'; }).slice(0, 3), ahead: p.ahead === null ? null : num(p.ahead), behind: num(p.behind), sideBranches: num(p.sideBranches), last: last,
      };
    });
    var copies = (Array.isArray(raw.copies) ? raw.copies : []).filter(function (c) { return c && typeof c === 'object' && str(c.folder); }).map(function (c) {
      return { folder: c.folder, repo: str(c.repo), branch: str(c.branch), at: str(c.at), dirty: num(c.dirty), merged: c.merged === true, where: c.where === 'session' ? 'session' : 'open' };
    });
    var skills = (Array.isArray(raw.skills) ? raw.skills : []).filter(function (s) { return s && typeof s === 'object' && str(s.name); }).map(function (s) {
      return { name: s.name, about: str(s.about), from: str(s.from) || 'installed' };
    });
    return { v: 1, at: str(raw.at), projects: projects, copies: copies, skills: skills };
  }

  function newer(a, b) {
    if (!a) return false;
    if (!b) return true;
    var ta = time(a.at), tb = time(b.at);
    if (ta == null) return false;
    return tb == null || ta > tb;
  }

  // 'loose' is the mild one: nothing she changed is at risk, there are only
  // new files nobody added to git yet (a notes file, a new picture).
  function projectState(p) {
    if (p.dirty > 0) return { key: 'unsaved', label: 'Unsaved work', detail: plural(p.dirty, 'changed file', 'changed files') + ' not saved yet' };
    if (p.ahead === null) return { key: 'unsent', label: 'Not on GitHub', detail: 'The branch ' + p.branch + ' has never been sent to GitHub' };
    if (p.ahead > 0) return { key: 'unsent', label: 'Not on GitHub', detail: plural(p.ahead, 'save', 'saves') + ' not sent to GitHub yet' };
    if (p.fresh > 0) return { key: 'loose', label: 'New files', detail: plural(p.fresh, 'new file', 'new files') + ' not added to git yet' };
    if (p.branch && p.branch !== p.main) return { key: 'side', label: 'On a side branch', detail: 'Sitting on ' + p.branch + ', not the main version' };
    return { key: 'clean', label: 'Up to date', detail: 'Everything is saved and on GitHub' };
  }

  function isQuiet(p, now) {
    var t = p.last ? time(p.last.at) : null;
    return t != null && now - t > QUIET_DAYS * DAY;
  }

  function copyState(c, now) {
    if (c.merged && !c.dirty) return { key: 'ready', label: 'Ready to put away', detail: 'Its work is already in the main version' };
    var t = time(c.at);
    var days = t == null ? 0 : Math.floor((now - t) / DAY);
    if (days > COPY_LIMIT_DAYS) return { key: 'old', label: 'Open too long', detail: 'No saves in ' + days + ' days. The rule is ' + COPY_LIMIT_DAYS };
    return { key: 'open', label: 'In progress', detail: c.dirty ? plural(c.dirty, 'changed file', 'changed files') + ' not saved yet' : 'Work on ' + (c.branch || 'a branch') + ' not in the main version yet' };
  }

  function summary(snap, now) {
    var s = { projects: snap.projects.length, clean: 0, unfinished: 0, unsaved: 0, unsent: 0, loose: 0, side: 0, copies: 0, copiesReady: 0, copiesOld: 0, sessionCopies: 0, skills: snap.skills.length };
    snap.projects.forEach(function (p) {
      var k = projectState(p).key;
      s[k]++;
      if (k !== 'clean') s.unfinished++;
    });
    snap.copies.forEach(function (c) {
      if (c.where === 'session') { s.sessionCopies++; return; }
      s.copies++;
      var k = copyState(c, now).key;
      if (k === 'ready') s.copiesReady++;
      if (k === 'old') s.copiesOld++;
    });
    return s;
  }

  var ORDER = { unsaved: 0, unsent: 1, old: 2, ready: 3 };
  function attention(snap, now) {
    var out = [];
    snap.projects.forEach(function (p) {
      var st = projectState(p);
      if (st.key === 'unsaved' || st.key === 'unsent') out.push({ kind: st.key, title: p.name, detail: st.detail });
    });
    snap.copies.forEach(function (c) {
      if (c.where === 'session') return;
      var st = copyState(c, now);
      if (st.key === 'old' || st.key === 'ready') out.push({ kind: st.key, title: c.folder, detail: st.detail });
    });
    return out.map(function (x, i) { return { x: x, i: i }; })
      .sort(function (a, b) { return (ORDER[a.x.kind] - ORDER[b.x.kind]) || (a.i - b.i); })
      .map(function (w) { return w.x; });
  }

  function byBusiness(projects) {
    var map = {};
    projects.forEach(function (p) { var b = p.business || 'Other'; (map[b] = map[b] || []).push(p); });
    return Object.keys(map).sort(function (a, b) { return (a === 'Other') - (b === 'Other') || a.localeCompare(b); }).map(function (b) {
      return { business: b, projects: map[b].slice().sort(function (x, y) {
        return ((projectState(x).key === 'clean') - (projectState(y).key === 'clean')) || x.name.localeCompare(y.name);
      }) };
    });
  }

  // First rule that matches wins. Names are checked before descriptions, so a
  // design skill that mentions "animation" in passing still lands in Design.
  var GROUPS = [
    ['Cloudflare', /cloudflare|wrangler|durable-objects|workers-|sandbox-|turnstile|agents-sdk|^k2$|^basin$|nextjs-on/],
    ['Motion', /animat|motion|apple-design|emil-design|sonner|mobile-native/],
    ['Checking work', /review|audit|security|break-ui|web-perf|guidelines|simplify/],
    ['Documents and files', /^pdf$|docx|pptx|xlsx|^docs$|dataviz|research|slides/],
    ['Phone', /swift|widget|expo|android|iphone/],
    ['On a timer', /schedule|loop|morning/],
    ['Design and looks', /design|taste|impeccable|ui|brand|imagegen|image-to-code|banner|visual|brutalist|minimalist|21st|prototype/],
    ['Setup and upkeep', /skill-creator|memory|config|permission|keybinding|setup|init|plugin|approvals|full-output/],
  ];
  function skillGroup(s) {
    if (s.from === 'yours') return 'Made for you';
    var name = s.name.toLowerCase();
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i][1].test(name)) return GROUPS[i][0];
    return 'Other';
  }
  function groupSkills(skills, query) {
    var q = str(query).trim().toLowerCase();
    var names = ['Made for you'].concat(GROUPS.map(function (g) { return g[0]; })).concat(['Other']);
    var map = {};
    skills.forEach(function (s) {
      if (q && (s.name + ' ' + s.about).toLowerCase().indexOf(q) < 0) return;
      var g = skillGroup(s);
      (map[g] = map[g] || []).push(s);
    });
    return names.filter(function (g) { return map[g]; }).map(function (g) {
      return { group: g, skills: map[g].slice().sort(function (a, b) { return a.name.localeCompare(b.name); }) };
    });
  }

  function ago(iso, now) {
    var t = time(iso);
    if (t == null) return '';
    var mins = Math.floor((now - t) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return plural(mins, 'minute', 'minutes') + ' ago';
    var hours = Math.floor(mins / 60);
    if (hours < 24) return plural(hours, 'hour', 'hours') + ' ago';
    var days = Math.floor(hours / 24);
    return days === 1 ? 'yesterday' : days + ' days ago';
  }
  function stale(snap, now) {
    var t = snap ? time(snap.at) : null;
    return t == null || now - t > STALE_HOURS * 3600000;
  }

  var api = { clean: clean, newer: newer, projectState: projectState, isQuiet: isQuiet, copyState: copyState, summary: summary, attention: attention,
    byBusiness: byBusiness, skillGroup: skillGroup, groupSkills: groupSkills, ago: ago, stale: stale, COPY_LIMIT_DAYS: COPY_LIMIT_DAYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.nylaDevCore = api;
})(typeof self !== 'undefined' ? self : this);
