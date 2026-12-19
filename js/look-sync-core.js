/* ── Look pictures: what to sync (Dec 18 2026) ──────────────────────────
   Pictures live in IndexedDB on each device (js/look-store.js). When she is
   signed in they are also kept in Firestore, owner only:
     nylaos/{uid}/pictures/{id}     small record, read on every open
     nylaos/{uid}/pictureData/{id}  the bytes, read only when missing here
   This file decides what to move; js/look-cloud.js does the moving.

   plan(local, cloud, uid) with local = [{ id, synced, syncedUid, size }] and
   cloud = [{ id }]. A picture synced to another account that signed in on
   this device is left alone: that account's cloud decides about it, not this one.
     download     in the cloud, not here
     upload       here, never synced, small enough
     removeLocal  here and synced before, gone from the cloud (deleted on
                  another device)
     tooBig       here, never synced, over the limit (stays on this device)
     markSynced   in both places but not marked (same pack file added on two
                  devices), so a later delete elsewhere still reaches it
     dropCloud    deleted on this device while offline or signed out
                  (deleted = ids still waiting to be removed from the cloud)

   Global: window.nylaLookSync only. */
(function (root) {
  const MAX_BYTES = 900000;
  const ID = /^[A-Za-z0-9_-]{1,80}$/;
  const KINDS = ['banner', 'folder', 'photo'];

  const plan = (local, cloud, uid, deleted) => {
    const gone = new Set(deleted || []);
    const here = new Map((local || []).filter(r => r && ID.test(r.id) && !gone.has(r.id)).map(r => [r.id, r]));
    const there = new Set((cloud || []).filter(c => c && ID.test(c.id)).map(c => c.id));
    const out = { download: [], upload: [], removeLocal: [], tooBig: [], markSynced: [], dropCloud: [] };
    there.forEach(id => {
      if (gone.has(id)) out.dropCloud.push(id);
      else if (!here.has(id)) out.download.push(id);
    });
    here.forEach((r, id) => {
      if (there.has(id)) { if (!r.synced) out.markSynced.push(id); return; }
      if (r.synced && r.syncedUid && uid && r.syncedUid !== uid) return;
      if (r.synced) out.removeLocal.push(id);
      else if ((r.size || 0) > MAX_BYTES) out.tooBig.push(id);
      else out.upload.push(id);
    });
    return out;
  };

  // The record saved in Firestore for one picture: only the fields the rules allow.
  const metaOf = rec => ({
    kind: KINDS.includes(rec.kind) ? rec.kind : 'photo',
    name: String(rec.name || 'Picture').slice(0, 80),
    type: /^(image|video)\/[a-z0-9.+-]{1,40}$/.test(rec.type || '') ? rec.type : 'image/webp',
    w: Math.round(Number(rec.w) || 0), h: Math.round(Number(rec.h) || 0),
    moving: rec.moving === true,
    added: Math.round(Number(rec.added) || 0),
    bytes: Math.round(Number(rec.size) || 0),
  });

  root.nylaLookSync = { MAX_BYTES, plan, metaOf };
})(typeof window !== 'undefined' ? window : globalThis);
