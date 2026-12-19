/* ── Look: where the pictures live ──────────────────────────────────────
   Banners, folder covers and photos (GIFs and short videos too) are kept in
   IndexedDB on this device ('nylaos_look', store 'images'). They are not in
   the synced data: a few photos would outgrow it. Signed in, js/look-cloud.js
   also keeps them in her account so every device gets them (Dec 18 2026). The choices (which banner,
   which cover, which page a photo sits on) sync through nylaos_look; see
   js/look-core.js.

   Record: { id, kind: 'banner'|'folder'|'photo', name, type, blob, w, h, added }

   On upload, stills are shrunk to a sensible size and saved as WebP/JPEG.
   Folder covers also lose their white backdrop, and a picture holding
   several folders (a sheet from Pinterest) is cut into one cover per folder.
   GIFs and videos are kept as they are, so they still move.

   Fires 'nyla-look-changed' on window after every change.
   Global: window.nylaLook only. */
(function () {
  const DB = 'nylaos_look', STORE = 'images';
  const MAX = { banner: 2000, folder: 640, photo: 1400 };
  const MAX_BYTES = 30 * 1024 * 1024;
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  }));
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, mode);
      const out = fn(t.objectStore(STORE));
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  };
  const changed = () => { try { window.dispatchEvent(new Event('nyla-look-changed')); } catch (e) {} };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // Object URLs, made once per picture and reused.
  const urls = new Map();
  const urlFor = rec => {
    if (rec && rec.url) return rec.url;
    if (!rec || !rec.blob) return '';
    if (!urls.has(rec.id)) urls.set(rec.id, URL.createObjectURL(rec.blob));
    return urls.get(rec.id);
  };

  const list = async () => {
    try {
      const all = await tx('readonly', s => s.getAll());
      return (all || []).sort((a, b) => (a.added || 0) - (b.added || 0));
    } catch (e) { return []; }
  };
  const put = rec => tx('readwrite', s => s.put(rec));
  // Only on this device (sync uses it when another device deleted a picture).
  const removeLocal = async id => {
    await tx('readwrite', s => s.delete(id));
    if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
  };
  // Deletes not yet removed from her account (offline or signed out). The
  // next sync removes them there and never downloads them again.
  const DEL_KEY = 'nylaos_look_deleted';
  const deleted = () => { try { return JSON.parse(localStorage.getItem(DEL_KEY) || '[]'); } catch (e) { return []; } };
  const setDeleted = ids => { try { localStorage.setItem(DEL_KEY, JSON.stringify([...new Set(ids)].slice(-500))); } catch (e) {} };
  const forget = id => setDeleted(deleted().filter(x => x !== id));
  // She deleted it: gone here at once, then from her account, so every device drops it.
  const remove = async id => {
    setDeleted([...deleted(), id]);
    await removeLocal(id);
    changed();
    if (window.nylaLookCloud) window.nylaLookCloud.drop(id);
  };
  // For js/look-cloud.js: mark a picture as saved to her account, or save one it downloaded.
  const markSynced = async (id, uid) => {
    const rec = await tx('readonly', s => s.get(id));
    if (rec) await put({ ...rec, synced: true, syncedUid: uid });
  };
  const putSynced = (rec, uid) => put({ ...rec, synced: true, syncedUid: uid });

  const loadImage = blob => new Promise((res, rej) => {
    const u = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(u), 0); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('That picture could not be opened.')); };
    img.src = u;
  });
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const toBlob = (c, type, q) => new Promise(res => c.toBlob(b => res(b), type, q));
  const webpOk = (() => { try { return canvasOf(1, 1).toDataURL('image/webp').startsWith('data:image/webp'); } catch (e) { return false; } })();

  // GIFs, videos and animated WebP keep moving, so they are stored untouched.
  const isMoving = async f => {
    if (/^video\//.test(f.type) || f.type === 'image/gif') return true;
    if (f.type !== 'image/webp') return false;
    try { return new TextDecoder('latin1').decode(await f.slice(0, 65536).arrayBuffer()).includes('ANIM'); } catch (e) { return false; }
  };

  // One still picture, shrunk to fit max, as WebP (or JPEG where WebP can't be written).
  const shrink = async (file, max) => {
    const img = await loadImage(file);
    const { w, h } = window.nylaLookCore.fitSize(img.naturalWidth, img.naturalHeight, max);
    const c = canvasOf(w, h);
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await toBlob(c, webpOk ? 'image/webp' : 'image/jpeg', 0.88);
    return { blob, w, h, type: blob.type };
  };

  // Folder covers: clear the white around them, then cut a sheet into pieces.
  // Returns one { blob, w, h } per folder found (or the whole picture if one).
  const folderPieces = async file => {
    const L = window.nylaLookCore;
    const img = await loadImage(file);
    const big = L.fitSize(img.naturalWidth, img.naturalHeight, 1600);
    const c = canvasOf(big.w, big.h);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, big.w, big.h);
    const data = g.getImageData(0, 0, big.w, big.h);
    L.clearWhiteBackdrop(data.data, big.w, big.h);
    g.putImageData(data, 0, 0);
    // Find pieces on a small copy of the mask (fast), then cut from the big one.
    const k = Math.min(1, 320 / Math.max(big.w, big.h));
    const sw = Math.max(1, Math.round(big.w * k)), sh = Math.max(1, Math.round(big.h * k));
    const alpha = new Uint8Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const bx = Math.min(big.w - 1, Math.round(x / k)), by = Math.min(big.h - 1, Math.round(y / k));
      alpha[y * sw + x] = data.data[(by * big.w + bx) * 4 + 3] > 40 ? 1 : 0;
    }
    let boxes = L.findPieces(alpha, sw, sh, 0.012).map(b => ({ x: b.x / k, y: b.y / k, w: b.w / k, h: b.h / k }));
    if (!boxes.length) boxes = [{ x: 0, y: 0, w: big.w, h: big.h }];
    const out = [];
    for (const b of boxes.slice(0, 24)) {
      const pad = 4;
      const x = Math.max(0, Math.floor(b.x - pad)), y = Math.max(0, Math.floor(b.y - pad));
      const w = Math.min(big.w - x, Math.ceil(b.w + pad * 2)), h = Math.min(big.h - y, Math.ceil(b.h + pad * 2));
      const fit = L.fitSize(w, h, MAX.folder);
      const piece = canvasOf(fit.w, fit.h);
      piece.getContext('2d').drawImage(c, x, y, w, h, 0, 0, fit.w, fit.h);
      const blob = await toBlob(piece, webpOk ? 'image/webp' : 'image/png', 0.9);
      out.push({ blob, w: fit.w, h: fit.h, type: blob.type });
    }
    return out;
  };

  // Adds files of one kind. Returns the new records.
  const add = async (files, kind) => {
    const added = [];
    for (const f of Array.from(files || [])) {
      if (!/^(image|video)\//.test(f.type)) throw new Error(`${f.name} isn't a picture or a video.`);
      if (f.size > MAX_BYTES) throw new Error(`${f.name} is over 30 MB. Try a shorter clip or a smaller picture.`);
      // A file from her picture pack goes back to its own id, kind and place.
      const pk = window.nylaLookCore.packFor(f.name);
      const k = pk ? pk.kind : kind;
      const name = pk ? pk.name : (f.name || 'Picture').replace(/\.[^.]+$/, '').slice(0, 60);
      let parts;
      if (await isMoving(f)) parts = [{ blob: f, w: 0, h: 0, type: f.type }];
      else if (k === 'folder' && !pk) parts = await folderPieces(f);
      else parts = [await shrink(f, MAX[k] || 1400)];
      for (let i = 0; i < parts.length; i++) {
        const rec = { id: pk ? pk.id : newId(), kind: k, name: parts.length > 1 ? `${name} ${i + 1}` : name, ...parts[i], ...(pk && pk.moving ? { moving: true } : {}), added: Date.now() + i };
        await put(rec);
        added.push(rec);
      }
    }
    if (added.length) { setDeleted(deleted().filter(x => !added.some(r => r.id === x))); changed(); if (window.nylaLookCloud) window.nylaLookCloud.sync(); }
    return added;
  };

  window.nylaLook = { list, listLocal: list, add, remove, removeLocal, markSynced, putSynced, changed, deleted, forget, urlFor, isVideo: rec => !!rec && /^video\//.test(rec.type || '') };
})();
