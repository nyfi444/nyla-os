// Every page that keeps nylaos_tasks in React state reloads it when another part of the app writes tasks.
// Run: node --test tests/tasks-fresh.test.mjs
// Bug (review, Dec 4 2026): the Tasks page, the board, Projects, the calendar and the matrix kept the list they read on
// opening. The business link (js/biz-link.js), Close the Day and the Coach write tasks in the background and fire
// 'nyla-tasks-changed'; the next save from one of those pages wrote its old copy back over them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../nyla-os.html', import.meta.url), 'utf8');
const KEYS = /useState\(\s*\(\)\s*=>\s*JSON\.parse\(localStorage\.getItem\((?:'nylaos_tasks'|KEY|storageKey)\)/;

test('each tasks useState is followed by a reload on nyla-tasks-changed (useTasksFresh)', () => {
  const lines = html.split('\n'); const missing = []; let n = 0;
  lines.forEach((line, i) => {
    if (!/\[tasks, ?setTasks\]/.test(line) || !KEYS.test(line)) return;
    n++;
    const near = lines.slice(i, i + 20).join('\n');
    if (!/useTasksFresh\(setTasks/.test(near)) missing.push(`line ${i + 1}`);
  });
  assert.ok(n >= 6, `found ${n} pages that keep tasks`);
  assert.deepEqual(missing, [], 'pages that never reload their tasks');
});

test('useTasksFresh listens for nyla-tasks-changed and cleans up', () => {
  const m = /const useTasksFresh = [^\n]+/.exec(html); assert.ok(m, 'defined in nyla-os.html');
  assert.match(m[0], /addEventListener\('nyla-tasks-changed'/); assert.match(m[0], /removeEventListener\('nyla-tasks-changed'/);
});
