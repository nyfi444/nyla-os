// Coach modules load before the main app script. A top-level constant that
// reads C (her theme colors) or calls toast throws at load time and leaves
// Nyla OS blank (it happened once, Nov 30 2026: coach-today.jsx's todayCard).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const dir = new URL('../js/', import.meta.url);
const files = fs.readdirSync(dir).filter(f => /^coach-.*\.jsx$/.test(f));

test('no coach module reads app globals at load time', () => {
  assert.ok(files.length >= 7);
  const bad = [];
  for (const f of files) {
    fs.readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((line, i) => {
      // Top-level constants that are values (not functions or components).
      if (!/^const \w+ = /.test(line) || /^const \w+ = (\(|async\b|\w+ =>|React\.)/.test(line)) return;
      if (/\bC\.\w|\btoast\(|\bNATAL\b/.test(line)) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
});
