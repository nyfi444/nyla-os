// What the picture sync moves: js/look-sync-core.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const win = {};
new Function('window', readFileSync(join(here, '..', 'js', 'look-sync-core.js'), 'utf8'))(win);
const S = win.nylaLookSync;

test('new on this device goes up; new in the cloud comes down', () => {
  const p = S.plan([{ id: 'a', size: 10 }], [{ id: 'b' }]);
  assert.deepEqual(p, { download: ['b'], upload: ['a'], removeLocal: [], tooBig: [], markSynced: [], dropCloud: [] });
});

test('a picture deleted on another device is removed here, not uploaded again', () => {
  const p = S.plan([{ id: 'a', synced: true, size: 10 }], []);
  assert.deepEqual(p.removeLocal, ['a']);
  assert.deepEqual(p.upload, []);
});

test('pictures synced to another account on this device are left alone', () => {
  const p = S.plan([{ id: 'a', synced: true, syncedUid: 'other', size: 10 }], [], 'me');
  assert.deepEqual(p, { download: [], upload: [], removeLocal: [], tooBig: [], markSynced: [], dropCloud: [] });
  assert.deepEqual(S.plan([{ id: 'a', synced: true, syncedUid: 'me', size: 10 }], [], 'me').removeLocal, ['a']);
});

test('pictures in both places are left alone', () => {
  assert.deepEqual(S.plan([{ id: 'a', synced: true }], [{ id: 'a' }]), { download: [], upload: [], removeLocal: [], tooBig: [], markSynced: [], dropCloud: [] });
});

test('a big video stays on this device and is never deleted by sync', () => {
  const p = S.plan([{ id: 'v', size: S.MAX_BYTES + 1 }], []);
  assert.deepEqual(p.tooBig, ['v']);
  assert.deepEqual(p.removeLocal, []);
});

test('ids the rules would refuse are ignored', () => {
  const p = S.plan([{ id: '../x', size: 1 }], [{ id: 'a b' }]);
  assert.deepEqual(p, { download: [], upload: [], removeLocal: [], tooBig: [], markSynced: [], dropCloud: [] });
});

test('the saved record holds only the fields the rules allow', () => {
  const m = S.metaOf({ id: 'a', kind: 'folder', name: 'x'.repeat(100), type: 'text/html', w: 10.6, h: 4, moving: 'yes', added: 5, size: 99, blob: {}, url: 'u' });
  assert.deepEqual(Object.keys(m).sort(), ['added', 'bytes', 'h', 'kind', 'moving', 'name', 'type', 'w']);
  assert.equal(m.name.length, 80);
  assert.equal(m.type, 'image/webp');
  assert.equal(m.moving, false);
  assert.equal(m.w, 11);
});

test('a picture deleted here while offline or signed out is never downloaded again', () => {
  const p = S.plan([], [{ id: 'x' }], 'me', ['x']);
  assert.deepEqual(p.download, []);
  assert.deepEqual(p.dropCloud, ['x']);
});

test('the same pack picture added on two devices is marked synced, so deletes reach it', () => {
  const p = S.plan([{ id: 'p-folder-pink-bow', size: 10 }], [{ id: 'p-folder-pink-bow' }], 'me');
  assert.deepEqual(p.markSynced, ['p-folder-pink-bow']);
});
