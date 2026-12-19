// js/look-cloud.js end to end against the local emulator and firestore.rules:
// two devices of one account, and a stranger. Runs under run.mjs (port 8287).
import { test, before, after, beforeEach } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const here = dirname(fileURLToPath(import.meta.url));
const src = f => readFileSync(join(here, '..', '..', 'js', f), 'utf8');
const wait = ms => new Promise(r => setTimeout(r, ms));
let n = 0;
const apps = [];
const PROJECT = 'nyla-os-cloud-test', ME = 'nyla-test-uid';
let env;
before(async () => {
  const rules = readFileSync(join(here, '..', '..', 'firestore.rules'), 'utf8').replaceAll('__PICTURE_OWNER_UID__', ME);
  env = await initializeTestEnvironment({ projectId: PROJECT, firestore: { host: '127.0.0.1', port: 8287, rules } });
});
beforeEach(async () => { await env.clearFirestore(); });
after(async () => { await Promise.all(apps.map(a => a.delete())); await env?.cleanup(); });

// One "device": its own Firestore client, signed in as uid, and an in-memory picture store.
function device(uid) {
  const app = firebase.initializeApp({ projectId: PROJECT, apiKey: 'test' }, 'dev' + (n++));
  apps.push(app);
  const fs = app.firestore();
  fs.useEmulator('127.0.0.1', 8287, { mockUserToken: { user_id: uid } });
  const store = new Map(), gone = new Set();
  const win = {
    firebase: { apps: [app], firestore: Object.assign(() => fs, { Blob: firebase.firestore.Blob }), auth: () => ({ onAuthStateChanged: cb => cb({ uid }) }) },
    addEventListener() {}, dispatchEvent() {},
  };
  win.nylaLook = {
    listLocal: async () => [...store.values()],
    markSynced: async (id, u) => { store.set(id, { ...store.get(id), synced: true, syncedUid: u }); },
    putSynced: async (rec, u) => { store.set(rec.id, { ...rec, synced: true, syncedUid: u }); },
    removeLocal: async id => { store.delete(id); },
    deleted: () => [...gone],
    forget: id => gone.delete(id),
    changed() {},
  };
  new Function('window', src('look-sync-core.js'))(win);
  // Run the start-up at once (delay 0); real timers for the write time limits.
  new Function('window', 'firebase', 'document', 'setTimeout', src('look-cloud.js'))(win, win.firebase, {}, (f, ms) => (ms ? setTimeout(f, ms) : f()));
  return { win, store, gone, cloud: win.nylaLookCloud };
}
const pic = (id, size, extra = {}) => ({ id, kind: 'photo', name: id, type: 'image/webp', w: 10, h: 10, added: 1, blob: new Blob([new Uint8Array(size).fill(7)], { type: 'image/webp' }), ...extra });

test('a picture added on the laptop arrives on the phone; a delete reaches both', async () => {
  const uid = ME;
  const laptop = device(uid), phone = device(uid);
  laptop.store.set('p-photo-pink-moon', pic('p-photo-pink-moon', 5000, { moving: true }));
  await laptop.cloud.sync();
  assert.equal(laptop.store.get('p-photo-pink-moon').synced, true);

  await phone.cloud.sync();
  const got = phone.store.get('p-photo-pink-moon');
  assert.ok(got, 'phone downloaded it');
  assert.equal(got.blob.size, 5000);
  assert.equal(got.moving, true);
  assert.equal(got.kind, 'photo');

  await phone.store.delete('p-photo-pink-moon');
  await phone.cloud.drop('p-photo-pink-moon');
  await laptop.cloud.sync();
  assert.equal(laptop.store.has('p-photo-pink-moon'), false, 'deleted on the phone, gone from the laptop');
});

test('a picture deleted while signed out is removed from the cloud at the next sync, not brought back', async () => {
  const laptop = device(ME), phone = device(ME);
  laptop.store.set('p-banner-y', pic('p-banner-y', 100));
  await laptop.cloud.sync();
  await phone.cloud.sync();
  // Deleted on the phone with no network: gone locally, waiting in the delete list.
  phone.store.delete('p-banner-y'); phone.gone.add('p-banner-y');
  await phone.cloud.sync();
  assert.equal(phone.store.has('p-banner-y'), false, 'not downloaded again');
  assert.equal(phone.gone.size, 0, 'pending delete done');
  await laptop.cloud.sync();
  assert.equal(laptop.store.has('p-banner-y'), false, 'gone from the laptop too');
});

test('a big video stays on its device and is never uploaded', async () => {
  const uid = ME;
  const laptop = device(uid), phone = device(uid);
  laptop.store.set('vid', pic('vid', 950000, { type: 'video/mp4' }));
  await laptop.cloud.sync();
  assert.equal(laptop.cloud.status().tooBig, 1);
  assert.equal(laptop.store.get('vid').synced, undefined);
  await phone.cloud.sync();
  assert.equal(phone.store.size, 0);
});

test('signing in with another account on this device never deletes her pictures', async () => {
  const laptop = device(ME);
  laptop.store.set('p-banner-x', pic('p-banner-x', 100));
  await laptop.cloud.sync();
  const other = device('second-account');
  other.store = laptop.store;  // same device, same IndexedDB
  other.win.nylaLook.listLocal = laptop.win.nylaLook.listLocal;
  other.win.nylaLook.removeLocal = laptop.win.nylaLook.removeLocal;
  await other.cloud.sync();
  assert.equal(laptop.store.has('p-banner-x'), true);
});

test('a stranger signed in to the app cannot get her pictures', async () => {
  const uid = ME;
  const mine = device(uid);
  mine.store.set('secret', pic('secret', 100));
  await mine.cloud.sync();
  const stranger = device('stranger-' + Date.now());
  const fs = stranger.win.firebase.firestore();
  await assert.rejects(fs.collection('nylaos').doc(uid).collection('pictures').get());
  await assert.rejects(fs.collection('nylaos').doc(uid).collection('pictureData').doc('secret').get());
  await stranger.cloud.sync();
  assert.equal(stranger.store.size, 0);
});
