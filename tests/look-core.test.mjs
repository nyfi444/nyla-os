// Banners, folders and photo widgets: the rules in js/look-core.js.
// Run: node --test tests/look-core.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const win = {};
new Function('window', readFileSync(join(here, '..', 'js', 'look-core.js'), 'utf8'))(win);
const L = win.nylaLookCore;

test('nothing saved gives her own pictures: banner, eight folders, placed photos', () => {
  const p = L.normalize(null);
  assert.equal(p.banner, 'u:p-banner-pink-gold-sun');
  assert.ok(p.folders.every(f => f.cover.startsWith('u:p-folder-')), 'every folder uses one of her folder pictures');
  assert.equal(p.places['p-photo-pink-moon'], 'top:cosmic');
  assert.equal(p.bannerY, 50);
  assert.equal(p.folders.length, 8);
  assert.ok(p.clock && p.affirm);
});

test('junk in the saved prefs is cleaned, not trusted', () => {
  const p = L.normalize({ banner: 'javascript:alert(1)', bannerY: 400, folders: [{ label: 'Ok', url: 'javascript:x', cover: 'u:../x' }, null, 5], places: { a: 'home', b: 7 } });
  assert.equal(p.banner, 'u:p-banner-pink-gold-sun');
  assert.equal(p.bannerY, 100);
  assert.equal(p.folders.length, 1);
  assert.equal(p.folders[0].url, '');
  assert.equal(p.folders[0].cover, L.FALLBACK_COVER);
  assert.equal(p.places.a, 'home');
  assert.equal(p.places.b, undefined);
});

test('an empty folder list stays empty (she removed them all)', () => {
  assert.equal(L.normalize({ folders: [] }).folders.length, 0);
});

test('a banner picture this device does not have falls back to the built-in', () => {
  const p = L.normalize({ banner: 'u:abc' });
  assert.equal(L.resolveBanner(p, ['p-banner-pink-gold-sun'], '2026-12-18'), 'u:p-banner-pink-gold-sun');
  assert.equal(L.resolveBanner(p, ['abc'], '2026-12-18'), 'u:abc');
});

test('daily banners: same day, same banner; her own pictures first', () => {
  const p = L.normalize({ bannerDaily: true });
  const a = L.resolveBanner(p, ['x', 'y', 'z'], '2026-12-18');
  assert.equal(a, L.resolveBanner(p, ['x', 'y', 'z'], '2026-12-18'));
  assert.ok(a.startsWith('u:'));
  const days = new Set(['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'].map(d => L.resolveBanner(p, ['x', 'y', 'z'], d)));
  assert.ok(days.size > 1, 'it changes across days');
  assert.ok(L.resolveBanner(p, [], '2026-12-18').startsWith('b:'));
});

test('folder covers fall back when the picture is missing', () => {
  assert.equal(L.resolveCover('u:gone', []), 'b:folder');
  assert.equal(L.resolveCover('u:here', ['here']), 'u:here');
});

test('new photos land on Home; placed ones go to their page', () => {
  const places = { b: 'goals', c: 'hidden' };
  assert.deepEqual(L.photosFor('home', ['a', 'b', 'c'], places), ['a']);
  assert.deepEqual(L.photosFor('goals', ['a', 'b', 'c'], places), ['b']);
});

// A w x h RGBA picture: white everywhere, with filled rectangles.
const picture = (w, h, rects) => {
  const d = new Uint8ClampedArray(w * h * 4).fill(255);
  for (const [x0, y0, x1, y1, v] of rects)
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; }
  return d;
};

test('the white backdrop clears but white inside the subject stays', () => {
  const w = 20, h = 20;
  // A dark square with a white "highlight" in its middle.
  const d = picture(w, h, [[4, 4, 16, 16, 90], [8, 8, 12, 12, 255]]);
  L.clearWhiteBackdrop(d, w, h);
  assert.equal(d[(0 * w + 0) * 4 + 3], 0, 'corner cleared');
  assert.equal(d[(10 * w + 10) * 4 + 3], 255, 'highlight kept');
  assert.ok(d[(5 * w + 5) * 4 + 3] > 0, 'subject kept');
});

test('a sheet of folders splits into pieces in reading order; small text is dropped', () => {
  const w = 60, h = 40;
  const d = picture(w, h, [
    [2, 1, 10, 3, 0],      // a thin "title" line
    [32, 20, 52, 36, 80],  // bottom right
    [5, 20, 25, 36, 80],   // bottom left
    [5, 5, 25, 17, 80],    // top left
  ]);
  L.clearWhiteBackdrop(d, w, h);
  const alpha = new Uint8Array(w * h).map((_, i) => d[i * 4 + 3] > 0 ? 1 : 0);
  const pieces = L.findPieces(alpha, w, h, 0.05);
  assert.equal(pieces.length, 3);
  assert.deepEqual(pieces.map(p => [p.x, p.y]), [[5, 5], [5, 20], [32, 20]]);
});

test('fitSize keeps the shape and never grows a picture', () => {
  assert.deepEqual(L.fitSize(4000, 2000, 1800), { w: 1800, h: 900 });
  assert.deepEqual(L.fitSize(300, 200, 1800), { w: 300, h: 200 });
});

test('clock parts are 12-hour with AM/PM', () => {
  assert.deepEqual(L.clockParts(new Date(2026, 11, 18, 17, 5)), { h: '05', m: '05', ampm: 'PM' });
  assert.deepEqual(L.clockParts(new Date(2026, 11, 18, 0, 30)), { h: '12', m: '30', ampm: 'AM' });
});

test('her pictures are never shipped in the public repo; the pack is names only', async () => {
  const { existsSync } = await import('node:fs');
  for (const p of L.PACK) assert.equal(p.file, undefined, p.id + ' must not point at a served file');
  const ignore = readFileSync(join(here, '..', '.gitignore'), 'utf8');
  assert.match(ignore, /^look-pack\/$/m, 'look-pack/ stays out of git');
  const ids = new Set(L.PACK.map(p => p.id));
  for (const f of L.DEFAULT_FOLDERS) assert.ok(ids.has(f.cover.slice(2)), f.cover);
  assert.ok(ids.has(L.DEFAULTS.banner.slice(2)));
  for (const id of Object.keys(L.DEFAULT_PLACES)) assert.ok(ids.has(id), id);
  assert.ok(existsSync(join(here, '..', 'js', 'look-core.js')));
});

test('with no pictures on this device, banner and folders fall back to built-ins', () => {
  const p = L.normalize(null);
  assert.equal(L.resolveBanner(p, [], '2026-12-18'), 'b:blush-glow');
  assert.equal(L.resolveCover('u:p-folder-pink-bow', []), 'b:folder');
  assert.equal(L.resolveCover('u:p-folder-pink-bow', ['p-folder-pink-bow']), 'u:p-folder-pink-bow');
  assert.equal(L.resolveCover('u:gone', ['p-folder-pearl-satin']), 'u:p-folder-pearl-satin');
});

test('uploading a pack file by its name puts it back in its old place', () => {
  assert.deepEqual(L.packFor('folder-pink-bow.webp'), L.PACK.find(p => p.id === 'p-folder-pink-bow'));
  assert.equal(L.packFor('photo-pink-moon.webp').moving, true);
  assert.equal(L.packFor('IMG_2041.jpg'), null);
  assert.equal(L.packFor('folder-pink-bow (1).webp'), L.PACK.find(p => p.id === 'p-folder-pink-bow'));
});

test('a photo placed as a page header is the header, not part of that page board', () => {
  const places = { a: 'top:cosmic', b: 'cosmic', c: 'top:cosmic' };
  assert.equal(L.headerFor('cosmic', ['a', 'b', 'c'], places), 'a');
  assert.equal(L.headerFor('goals', ['a', 'b', 'c'], places), null);
  assert.deepEqual(L.photosFor('cosmic', ['a', 'b', 'c'], places), ['b']);
});

test('the pink moon starts as the moving Cosmic header and photos spread past Home', () => {
  assert.equal(L.DEFAULT_PLACES['p-photo-pink-moon'], 'top:cosmic');
  assert.ok(L.PACK.find(p => p.id === 'p-photo-pink-moon').moving);
  assert.ok(L.PACK.some(p => p.kind === 'banner' && p.moving), 'the moon is also a banner choice');
  const pages = new Set(Object.values(L.DEFAULT_PLACES).filter(v => !v.startsWith('top:')));
  assert.ok(pages.size >= 2, 'mood boards on at least two pages');
  assert.ok(!Object.values(L.DEFAULT_PLACES).includes('calendar'), 'nothing on Calendar');
});

test('a board keeps the order she dragged it into; new tiles join at the end', () => {
  const keys = ['clock', 'p1', 'affirm', 'p2'];
  assert.deepEqual(L.orderBoard('home', keys, {}), keys);
  assert.deepEqual(L.orderBoard('home', keys, { home: ['p2', 'gone', 'clock'] }), ['p2', 'clock', 'p1', 'affirm']);
  assert.deepEqual(L.orderBoard('home', [...keys, 'p3'], { home: ['affirm', 'p2', 'clock', 'p1'] }), ['affirm', 'p2', 'clock', 'p1', 'p3']);
});

test('moving a tile saves that board only and leaves the others alone', () => {
  const boards = { goals: ['g1', 'g2'] };
  const next = L.moveTile(boards, 'home', ['clock', 'p1', 'affirm', 'p2'], 3, 0);
  assert.deepEqual(next.home, ['p2', 'clock', 'p1', 'affirm']);
  assert.deepEqual(next.goals, ['g1', 'g2']);
  assert.deepEqual(boards, { goals: ['g1', 'g2'] }, 'the old object is not changed');
  assert.deepEqual(L.moveTile(boards, 'home', ['a', 'b'], 0, 9).home, ['b', 'a'], 'past the end lands last');
});

test('saved board orders are cleaned: only lists of short names survive', () => {
  const p = L.normalize({ boards: { home: ['clock', 'p-photo-x', 5, '<script>'], goals: 'nope', bad: null } });
  assert.deepEqual(p.boards, { home: ['clock', 'p-photo-x'] });
  assert.deepEqual(L.normalize(null).boards, {});
});
