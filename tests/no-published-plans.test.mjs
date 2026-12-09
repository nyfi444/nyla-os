// This repo is published to GitHub Pages, so everything tracked is public.
// Plans and progress notes stay private in the ignored docs/ folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);

test('no planning or progress notes are published', () => {
  const plans = tracked.filter(f => /(^|\/)(NYLA_OS_[A-Z_]+\.md|docs\/)/.test(f));
  assert.deepEqual(plans, []);
});
