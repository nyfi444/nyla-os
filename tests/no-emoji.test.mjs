// Nyla asked for no emoji anywhere in the app (Dec 19 2026). Text symbols are fine
// (✓ ✕ ↗ ☾ ○ ●, the zodiac and planet glyphs), picture emoji are not.
// Saved values from before that day are kept as \u{...} escapes, which this allows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const files = ['nyla-os.html', ...readdirSync(new URL('js/', root)).filter(f => /\.(js|jsx)$/.test(f)).map(f => 'js/' + f)];
// Extended_Pictographic covers the picture emoji; these few text symbols are in it too but read as type.
const ALLOWED = new Set([...'✓✕✔✗↻↺↩↪↔⇥↵↗▶✦✧☉☽☾♀♂♃♄♅♆♇☊☋♈♉♊♋♌♍♎♏♐♑♒♓☿⚸☌⚹⚻☍⌘★☆☐✎❚❖❀⬡❝♡✴☼↯©®™']);

test('no picture emoji in the app', () => {
  const found = [];
  for (const f of files) {
    readFileSync(new URL(f, root), 'utf8').split('\n').forEach((line, i) => {
      for (const ch of line.match(/\p{Extended_Pictographic}/gu) || []) {
        if (!ALLOWED.has(ch)) found.push(`${f}:${i + 1} ${ch}`);
      }
    });
  }
  assert.deepEqual(found.slice(0, 30), [], `${found.length} emoji left`);
});
