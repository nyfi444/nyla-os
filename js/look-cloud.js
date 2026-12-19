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
  let uid = null, running = null, again = false;
  let status = { state: 'off', tooBig: 0, error: '' };
  const setStatus = s => { status = { ...status, ...s }; try { window.dispatchEvent(new Event('nyla-look-cloud')); } catch (e) {} };

  const db = () => (window.firebase && firebase.apps && firebase.apps.length && firebase.firestore) ? firebase.firestore() : null;
  const col = name => db().collection('nylaos').doc(uid).collection(name);
  const toBytes = async blob => firebase.firestore.Blob.fromUint8Array(new Uint8Array(await blob.arrayBuffer()));

  const upload = async rec => {
    const S = window.nylaLookSync;
    if (!rec || !rec.blob || rec.blob.size > S.MAX_BYTES) return false;
    // Bytes first, then the record: a record in the cloud always has its bytes.
    await col('pictureData').doc(rec.id).set({ data: await toBytes(rec.blob) });
    await col('pictures').doc(rec.id).set(S.metaOf({ ...rec, size: rec.blob.size }));
    await window.nylaLook.markSynced(rec.id, uid);
    return true;
  };

  const download = async (id, meta) => {
    const snap = await col('pictureData').doc(id).get();
    if (!snap.exists) return false;
    const bytes = snap.data().data;
    const blob = new Blob([bytes.toUint8Array()], { type: meta.type || 'image/webp' });
    const { bytes: _n, ...rest } = meta;
    await window.nylaLook.putSynced({ id, ...rest, blob }, uid);
    return true;
  };

  const syncOnce = async () => {
    if (!uid || !db() || !window.nylaLook || !window.nylaLookSync) return;
    setStatus({ state: 'syncing', error: '' });
    const cloudSnap = await col('pictures').get();
    const cloud = cloudSnap.docs.map(d => ({ id: d.id, meta: d.data() }));
    const local = await window.nylaLook.listLocal();
    const p = window.nylaLookSync.plan(local.map(r => ({ id: r.id, synced: r.synced === true, syncedUid: r.syncedUid, size: r.blob ? r.blob.size : 0 })), cloud, uid);
    let changed = false;
    for (const id of p.download) changed = (await download(id, cloud.find(c => c.id === id).meta)) || changed;
    for (const id of p.upload) await upload(local.find(r => r.id === id));
    for (const id of p.removeLocal) { await window.nylaLook.removeLocal(id); changed = true; }
    if (changed) window.nylaLook.changed();
    setStatus({ state: 'on', tooBig: p.tooBig.length });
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

  // Called by look-store when she deletes a picture on this device.
  const drop = async id => {
    if (!uid || !db()) return;
    try {
      await col('pictures').doc(id).delete();       // record first: other devices stop seeing it
      await col('pictureData').doc(id).delete();
    } catch (e) { setStatus({ state: 'error', error: String(e && e.message || e) }); }
  };

  const start = () => {
    if (!window.firebase || !firebase.apps || !firebase.apps.length || !firebase.auth) { setTimeout(start, 1500); return; }
    firebase.auth().onAuthStateChanged(u => {
      uid = u ? u.uid : null;
      if (uid) sync(); else setStatus({ state: 'off', tooBig: 0, error: '' });
    });
    window.addEventListener('online', () => { if (uid) sync(); });
  };
  if (typeof window !== 'undefined' && typeof document !== 'undefined') setTimeout(start, 0);

  window.nylaLookCloud = { sync, drop, status: () => status };
})();
