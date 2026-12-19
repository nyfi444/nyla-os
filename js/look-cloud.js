/* ── Look pictures: keep them in her account (Dec 18 2026) ─────────────
   When she is signed in, every picture she uploads in Settings > Look &
   Photos is also saved to Firestore, owner only (rules: firestore.rules):
     nylaos/{uid}/pictures/{id}     small record, read on each sign-in
     nylaos/{uid}/pictureData/{id}  the bytes, read only when missing here
   Another device downloads what it lacks into its own IndexedDB, so each
   picture crosses the network once per device. js/look-sync-core.js decides
   what to move. Pictures never go in the main synced document.

   Signed out, or offline: nothing happens and pictures stay on the device.
   GIFs and videos over 900 KB stay on the device they were added on.

   Fires 'nyla-look-cloud' on window when the status changes.
   Global: window.nylaLookCloud only. */
(function () {
  let uid = null, running = null, again = false, tries = 0;
  // A Firestore write only settles once the server confirms it; offline that
  // can be never. Give up after a while so the next sync can run.
  const within = (p, ms = 20000) => {
    let t;
    const late = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timed out')), ms); });
    return Promise.race([p, late]).finally(() => clearTimeout(t));
  };
  let status = { state: 'off', tooBig: 0, error: '' };
  const setStatus = s => { status = { ...status, ...s }; try { window.dispatchEvent(new Event('nyla-look-cloud')); } catch (e) {} };

  const db = () => (window.firebase && firebase.apps && firebase.apps.length && firebase.firestore) ? firebase.firestore() : null;
  const col = name => db().collection('nylaos').doc(uid).collection(name);
  const toBytes = async blob => firebase.firestore.Blob.fromUint8Array(new Uint8Array(await blob.arrayBuffer()));

  const upload = async rec => {
    const S = window.nylaLookSync;
    if (!rec || !rec.blob || rec.blob.size > S.MAX_BYTES) return false;
    // Bytes first, then the record: a record in the cloud always has its bytes.
    await within(col('pictureData').doc(rec.id).set({ data: await toBytes(rec.blob) }));
    await within(col('pictures').doc(rec.id).set(S.metaOf({ ...rec, size: rec.blob.size })));
    await window.nylaLook.markSynced(rec.id, uid);
    return true;
  };

  const download = async (id, meta) => {
    const snap = await within(col('pictureData').doc(id).get());
    if (!snap.exists) return false;
    if (window.nylaLook.deleted().includes(id)) return false;   // she deleted it during this sync
    const bytes = snap.data().data;
    const blob = new Blob([bytes.toUint8Array()], { type: meta.type || 'image/webp' });
    const { bytes: _n, ...rest } = meta;
    await window.nylaLook.putSynced({ id, ...rest, blob }, uid);
    return true;
  };

  const syncOnce = async () => {
    if (!uid || !db() || !window.nylaLook || !window.nylaLookSync) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    setStatus({ state: 'syncing', error: '' });
    const cloudSnap = await within(col('pictures').get());
    const cloud = cloudSnap.docs.map(d => ({ id: d.id, meta: d.data() }));
    const local = await window.nylaLook.listLocal();
    const p = window.nylaLookSync.plan(local.map(r => ({ id: r.id, synced: r.synced === true, syncedUid: r.syncedUid, size: r.blob ? r.blob.size : 0 })), cloud, uid, window.nylaLook.deleted());
    let changed = false, failed = 0;
    // One picture failing never stops the others.
    const each = async (ids, fn) => { for (const id of ids) { try { await fn(id); } catch (e) { failed++; } } };
    await each(p.dropCloud, id => drop(id, true));
    await each(p.download, async id => { if (await download(id, cloud.find(c => c.id === id).meta)) changed = true; });
    await each(p.upload, id => upload(local.find(r => r.id === id)));
    await each(p.markSynced, id => window.nylaLook.markSynced(id, uid));
    await each(p.removeLocal, async id => { await window.nylaLook.removeLocal(id); changed = true; });
    if (changed) window.nylaLook.changed();
    setStatus(failed ? { state: 'error', error: failed + ' failed', tooBig: p.tooBig.length } : { state: 'on', tooBig: p.tooBig.length });
  };

  // One sync at a time; a request during a run runs once more after it.
  const sync = () => {
    if (running) { again = true; return running; }
    running = syncOnce().catch(e => setStatus({ state: 'error', error: String(e && e.message || e) })).finally(() => {
      running = null;
      if (again) { again = false; sync(); }
    });
    return running;
  };

  // Called by look-store when she deletes a picture on this device (and by
  // sync for deletes made offline). Once both are gone, the pending delete is
  // forgotten; until then the next sync tries again.
  const drop = async (id, rethrow) => {
    if (!uid || !db()) return;
    try {
      await within(col('pictures').doc(id).delete());       // record first: other devices stop seeing it
      await within(col('pictureData').doc(id).delete());
      window.nylaLook.forget(id);
    } catch (e) {
      if (rethrow) throw e;
      setStatus({ state: 'error', error: String(e && e.message || e) });
    }
  };

  const start = () => {
    if (!window.firebase || !firebase.apps || !firebase.apps.length || !firebase.auth) {
      if (++tries < 40) setTimeout(start, 1500);   // about a minute, then stay off
      return;
    }
    firebase.auth().onAuthStateChanged(u => {
      uid = u ? u.uid : null;
      if (uid) sync(); else setStatus({ state: 'off', tooBig: 0, error: '' });
    });
    window.addEventListener('online', () => { if (uid) sync(); });
  };
  if (typeof window !== 'undefined' && typeof document !== 'undefined') setTimeout(start, 0);

  window.nylaLookCloud = { sync, drop, status: () => status };
})();
