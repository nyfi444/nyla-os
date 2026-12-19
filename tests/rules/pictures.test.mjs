// Firestore rules for Nyla OS pictures (Dec 18 2026). Runs against the local
// emulator only: `cd tests/rules && npm test` (run.mjs starts it on port 8287).
import assert from 'node:assert/strict';
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, deleteDoc, Bytes } from 'firebase/firestore';

const here = dirname(fileURLToPath(import.meta.url));
const RULES = process.env.RULES_FILE || join(here, '..', '..', 'firestore.rules');
let env;
const ME = 'nyla-test-uid', OTHER = 'someone-else';
const meta = (o = {}) => ({ kind: 'photo', name: 'Pink moon', type: 'image/webp', w: 800, h: 600, moving: true, added: 1, bytes: 1000, ...o });
const bytes = n => Bytes.fromUint8Array(new Uint8Array(n));

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'nyla-os-rules-test', firestore: { host: '127.0.0.1', port: 8287, rules: readFileSync(RULES, 'utf8').replaceAll('__PICTURE_OWNER_UID__', ME) } });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const as = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

test('she can save, read and delete her own picture record and bytes', async () => {
  const db = as(ME);
  await assertSucceeds(setDoc(doc(db, `nylaos/${ME}/pictures/p-photo-pink-moon`), meta()));
  await assertSucceeds(setDoc(doc(db, `nylaos/${ME}/pictureData/p-photo-pink-moon`), { data: bytes(1000) }));
  await assertSucceeds(getDoc(doc(db, `nylaos/${ME}/pictures/p-photo-pink-moon`)));
  await assertSucceeds(getDoc(doc(db, `nylaos/${ME}/pictureData/p-photo-pink-moon`)));
  await assertSucceeds(deleteDoc(doc(db, `nylaos/${ME}/pictureData/p-photo-pink-moon`)));
  await assertSucceeds(deleteDoc(doc(db, `nylaos/${ME}/pictures/p-photo-pink-moon`)));
});

test('another signed-in account cannot read, write or delete her pictures', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), `nylaos/${ME}/pictures/a`), meta());
    await setDoc(doc(c.firestore(), `nylaos/${ME}/pictureData/a`), { data: bytes(10) });
  });
  const db = as(OTHER);
  await assertFails(getDoc(doc(db, `nylaos/${ME}/pictures/a`)));
  await assertFails(getDoc(doc(db, `nylaos/${ME}/pictureData/a`)));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictures/b`), meta()));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictureData/a`), { data: bytes(10) }));
  await assertFails(deleteDoc(doc(db, `nylaos/${ME}/pictures/a`)));
  await assertFails(deleteDoc(doc(db, `nylaos/${ME}/pictureData/a`)));
});

test('signed out: nothing', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), `nylaos/${ME}/pictures/a`), meta()); });
  const db = as(null);
  await assertFails(getDoc(doc(db, `nylaos/${ME}/pictures/a`)));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictures/b`), meta()));
});

test('oversized, odd or extra data is refused', async () => {
  const db = as(ME);
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictureData/big`), { data: bytes(900001) }));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictureData/str`), { data: 'not bytes' }));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictureData/x`), { data: bytes(10), extra: 1 }));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictures/k`), meta({ kind: 'script' })));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictures/k`), meta({ type: 'text/html' })));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictures/k`), meta({ bytes: 900001 })));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictures/k`), meta({ url: 'https://x' })));
  await assertFails(setDoc(doc(db, `nylaos/${ME}/pictures/bad.id`), meta()));
  await assertSucceeds(setDoc(doc(db, `nylaos/${ME}/pictureData/ok`), { data: bytes(900000) }));
});

test('the main sync document works as before, owner only', async () => {
  await assertSucceeds(setDoc(doc(as(ME), `nylaos/${ME}`), { snapshot: '{}', savedAt: 1 }));
  await assertSucceeds(getDoc(doc(as(ME), `nylaos/${ME}`)));
  await assertFails(getDoc(doc(as(OTHER), `nylaos/${ME}`)));
  await assertFails(setDoc(doc(as(OTHER), `nylaos/${ME}`), { snapshot: '{}' }));
});

test('another account cannot fill the free storage with its own pictures', async () => {
  const db = as(OTHER);
  await assertFails(setDoc(doc(db, `nylaos/${OTHER}/pictures/a`), meta()));
  await assertFails(setDoc(doc(db, `nylaos/${OTHER}/pictureData/a`), { data: bytes(900000) }));
  await assertSucceeds(setDoc(doc(db, `nylaos/${OTHER}`), { snapshot: '{}' }));
});

test('the rules in the repo never name her account', () => {
  const raw = readFileSync(RULES, 'utf8');
  if (!process.env.RULES_FILE) assert.match(raw, /'__PICTURE_OWNER_UID__'/);
});

test('nothing else in the database is open', async () => {
  await assertFails(setDoc(doc(as(ME), 'other/thing'), { a: 1 }));
  await assertFails(setDoc(doc(as(ME), `nylaos/${ME}/notes/a`), { a: 1 }));
});
