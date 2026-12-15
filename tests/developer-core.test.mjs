// The Developer section's rules (js/developer-core.js), Dec 15 2026.
// Run: node --test tests/developer-core.test.mjs
// Every project, branch and skill here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('../js/developer-core.js');

const NOW = Date.parse('2026-12-15T15:00:00Z');
const daysAgo = (n) => new Date(NOW - n * 86400000).toISOString();
const proj = (x = {}) => ({ name: 'Sample App', folder: 'sample-app', business: 'Sample Co', branch: 'main', main: 'main', dirty: 0, fresh: 0, files: [], ahead: 0, behind: 0, sideBranches: 0, last: { at: daysAgo(1), subject: 'Fix the header' }, ...x });
const copy = (x = {}) => ({ folder: 'sample-app-task', repo: 'sample-app', branch: 'task', at: daysAgo(2), dirty: 0, merged: false, where: 'open', ...x });
const snap = (x = {}) => ({ v: 1, at: daysAgo(0), projects: [proj()], copies: [], skills: [], ...x });

test('a project with changed files that are not saved is unfinished, and says how many', () => {
  const s = D.projectState(proj({ dirty: 3 }));
  assert.equal(s.key, 'unsaved');
  assert.match(s.detail, /3 changed files/);
  assert.equal(D.projectState(proj({ dirty: 1 })).detail, '1 changed file not saved yet');
});

test('saved work that never reached GitHub is flagged, including a branch GitHub has never seen', () => {
  assert.equal(D.projectState(proj({ ahead: 2 })).key, 'unsent');
  assert.match(D.projectState(proj({ ahead: 2 })).detail, /2 saves/);
  assert.equal(D.projectState(proj({ ahead: null, branch: 'new-idea' })).key, 'unsent');
});

test('unsaved work outranks unsent work, and a side branch outranks nothing else', () => {
  assert.equal(D.projectState(proj({ dirty: 1, ahead: 4, branch: 'x' })).key, 'unsaved');
  const side = D.projectState(proj({ branch: 'pricing-page' }));
  assert.equal(side.key, 'side');
  assert.match(side.detail, /pricing-page/);
});

test('only new files that nobody added is the mild state, below unsent and above a side branch', () => {
  const s = D.projectState(proj({ fresh: 2, files: ['notes.md', 'logo.png'] }));
  assert.equal(s.key, 'loose');
  assert.match(s.detail, /2 new files/);
  assert.equal(D.projectState(proj({ fresh: 1, ahead: 1 })).key, 'unsent');
  assert.equal(D.projectState(proj({ fresh: 1, branch: 'x' })).key, 'loose');
});

test('a project on main with nothing waiting is up to date', () => {
  const s = D.projectState(proj());
  assert.equal(s.key, 'clean');
  assert.equal(s.label, 'Up to date');
});

test('a project with no saves in 30 days is quiet, not unfinished', () => {
  assert.equal(D.isQuiet(proj({ last: { at: daysAgo(31), subject: 'x' } }), NOW), true);
  assert.equal(D.isQuiet(proj(), NOW), false);
  assert.equal(D.isQuiet(proj({ last: null }), NOW), false);
});

test('a task copy that is merged and clean is ready to put away; one past 14 days is overdue', () => {
  assert.equal(D.copyState(copy({ merged: true }), NOW).key, 'ready');
  assert.equal(D.copyState(copy({ merged: true, dirty: 2 }), NOW).key, 'open', 'unsaved files keep it open');
  assert.equal(D.copyState(copy({ at: daysAgo(15) }), NOW).key, 'old');
  assert.equal(D.copyState(copy({ at: daysAgo(14) }), NOW).key, 'open');
});

test('the summary counts what is unfinished and what is fine', () => {
  const s = D.summary(snap({
    projects: [proj(), proj({ folder: 'b', dirty: 2 }), proj({ folder: 'c', ahead: 1 }), proj({ folder: 'd', branch: 'side' }), proj({ folder: 'e', fresh: 1 })],
    copies: [copy(), copy({ folder: 'x', merged: true }), copy({ folder: 'y', at: daysAgo(20) }), copy({ folder: 'z', where: 'session' })],
    skills: [{ name: 'a', about: '', from: 'yours' }, { name: 'b', about: '', from: 'installed' }],
  }), NOW);
  assert.deepEqual(s, { projects: 5, clean: 1, unfinished: 4, unsaved: 1, unsent: 1, loose: 1, side: 1, copies: 3, copiesReady: 1, copiesOld: 1, sessionCopies: 1, skills: 2 });
});

test('needs-attention lists unsaved work first, then unsent, then overdue copies, then copies to put away', () => {
  const list = D.attention(snap({
    projects: [proj({ folder: 'c', name: 'Gamma', ahead: 1 }), proj({ folder: 'b', name: 'Beta', dirty: 2 }), proj()],
    copies: [copy({ folder: 'done-copy', merged: true }), copy({ folder: 'old-copy', at: daysAgo(30) })],
  }), NOW);
  assert.deepEqual(list.map((x) => x.kind), ['unsaved', 'unsent', 'old', 'ready']);
  assert.equal(list[0].title, 'Beta');
  assert.equal(list[2].title, 'old-copy');
});

test('projects group by business, unfinished first inside each', () => {
  const g = D.byBusiness([proj({ name: 'Zed', business: 'B Co' }), proj({ name: 'Ann', business: 'A Co' }), proj({ name: 'Amy', business: 'A Co', dirty: 1 }), proj({ name: 'Solo', business: '' })]);
  assert.deepEqual(g.map((x) => x.business), ['A Co', 'B Co', 'Other']);
  assert.deepEqual(g[0].projects.map((p) => p.name), ['Amy', 'Ann']);
});

test('skills sort into plain groups, her own first, and search matches name or description', () => {
  const skills = [
    { name: 'wrangler', about: 'Cloudflare Workers CLI', from: 'installed' },
    { name: 'tidy-notes', about: 'Fold changes into the notes', from: 'yours' },
    { name: 'animate', about: 'Build an animation from scratch', from: 'installed' },
    { name: 'pdf', about: 'Do anything with PDF files', from: 'installed' },
    { name: 'mystery', about: 'Something else', from: 'installed' },
  ];
  const g = D.groupSkills(skills, '');
  assert.equal(g[0].group, 'Made for you');
  assert.deepEqual(g[0].skills.map((s) => s.name), ['tidy-notes']);
  assert.ok(g.find((x) => x.group === 'Cloudflare').skills.some((s) => s.name === 'wrangler'));
  assert.ok(g.find((x) => x.group === 'Motion').skills.some((s) => s.name === 'animate'));
  assert.ok(g.find((x) => x.group === 'Documents and files').skills.some((s) => s.name === 'pdf'));
  assert.equal(g[g.length - 1].group, 'Other');
  const found = D.groupSkills(skills, 'workers');
  assert.deepEqual(found.flatMap((x) => x.skills.map((s) => s.name)), ['wrangler']);
});

test('a broken or missing snapshot never throws: clean() returns null or a safe copy', () => {
  assert.equal(D.clean(null), null);
  assert.equal(D.clean('nope'), null);
  assert.equal(D.clean({ projects: 'x' }), null);
  const c = D.clean({ at: daysAgo(0), projects: [{ folder: 'a' }, null, 7], copies: 'bad', skills: [{ name: 'k' }, {}] });
  assert.equal(c.projects.length, 1);
  assert.equal(c.projects[0].name, 'a');
  assert.equal(c.projects[0].dirty, 0);
  assert.deepEqual(c.projects[0].files, []);
  assert.deepEqual(c.copies, []);
  assert.deepEqual(c.skills, [{ name: 'k', about: '', from: 'installed' }]);
});

test('newer() only takes a snapshot that is really newer', () => {
  const a = snap({ at: daysAgo(2) }), b = snap({ at: daysAgo(1) });
  assert.equal(D.newer(b, a), true);
  assert.equal(D.newer(a, b), false);
  assert.equal(D.newer(a, null), true);
  assert.equal(D.newer(null, a), false);
});

test('ago() and stale() read in plain words', () => {
  assert.equal(D.ago(new Date(NOW - 30 * 1000).toISOString(), NOW), 'just now');
  assert.equal(D.ago(new Date(NOW - 5 * 60000).toISOString(), NOW), '5 minutes ago');
  assert.equal(D.ago(new Date(NOW - 3 * 3600000).toISOString(), NOW), '3 hours ago');
  assert.equal(D.ago(daysAgo(1), NOW), 'yesterday');
  assert.equal(D.ago(daysAgo(9), NOW), '9 days ago');
  assert.equal(D.ago('', NOW), '');
  assert.equal(D.stale(snap({ at: daysAgo(2) }), NOW), true);
  assert.equal(D.stale(snap(), NOW), false);
});
