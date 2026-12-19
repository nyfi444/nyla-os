/* ── Look: the rules behind banners, folders and photo widgets ──────────
   Plain script, no React and no DOM, so tests/look-core.test.mjs can run it
   in node. js/look-store.js keeps the pictures; js/look.jsx draws them.

   Two kinds of storage, on purpose:
     nylaos_look (localStorage, syncs with everything else)
       { banner, bannerY, bannerDaily, folders:[{id,label,nav,sub,url,cover}],
         places:{ [imageId]: 'home' | <nav id> | 'hidden' }, clock, affirm,
         boards:{ [place]: [tile key, ...] } the order she dragged each board into }
     IndexedDB 'nylaos_look' (this device only)
       the pictures themselves. Images are too big for the synced blob, so a
       choice that points at a picture this device doesn't have falls back to
       a built-in look instead of showing a hole.

   A cover reference is 'b:<built-in id>' or 'u:<image id>'.

   Global: window.nylaLookCore only. */
(function (root) {
  // Her picture pack, by name only. The files are NOT in this public repo
  // (Dec 18 2026: most are other people's pictures from Pinterest). She uploads
  // them on each device in Settings > Look & Photos; a file named like
  // 'folder-pink-bow.webp' takes this id, so it lands in its old place.
  // moving: drawn with a slow drift and glow, so a still reads as a moving header.
  const P = (kind, slug, ext, name, moving) => ({ id: 'p-' + kind + '-' + slug, kind, name, ...(moving ? { moving: true } : {}) });
  const PACK = [
    P('banner', 'pink-gold-sun', 'jpg', 'Pink and gold'), P('banner', 'leopard-lilies', 'jpg', 'Leopard lilies'), P('banner', 'glitter-leopard', 'jpg', 'Glitter leopard'),
    P('banner', 'world-is-yours', 'jpg', 'The world is yours'), P('banner', 'divine-feminine', 'jpg', 'Divine feminine'),
    P('banner', 'pink-moon', 'webp', 'Pink moon', true),
    ...['pearl-satin', 'pink-sparkle', 'bordeaux-croc', 'champagne-sequin', 'pink-bow', 'wine-lace', 'gold-fan', 'lilac-croc', 'zebra', 'rose-download',
      'gold-mosaic', 'silver-tile', 'city-lights', 'caviar', 'gold-swirl', 'tan-croc'].map(s => P('folder', s, 'webp', s.replace(/-/g, ' '))),
    P('photo', 'cherries', 'jpg', 'Cherries'), P('photo', 'believe', 'jpg', 'I believe in myself'),
    P('photo', 'potential', 'jpg', 'My potential'), P('photo', 'heart-sun', 'jpg', 'Heart sun'), P('photo', 'trust', 'jpg', 'Keep trusting'),
    P('photo', 'miracles', 'jpg', 'Miracles'), P('photo', 'succeed', 'jpg', 'I will succeed'), P('photo', 'pink-moon', 'webp', 'Pink moon', true),
    P('photo', 'lotus', 'webp', 'Lotus'), P('photo', 'pink-glow', 'jpg', 'Pink glow'),
  ];
  // Where her shipped photos start out. She can move or hide any of them.
  // A page name gives that page a mood board; 'top:<page>' makes the photo
  // that page's moving header. Unplaced photos stay on the Home mood board.
  const DEFAULT_PLACES = {
    'p-photo-pink-moon': 'top:cosmic',
    'p-photo-miracles': 'goals', 'p-photo-succeed': 'goals', 'p-photo-potential': 'goals',
    'p-photo-lotus': 'wellness', 'p-photo-trust': 'wellness', 'p-photo-pink-glow': 'wellness',
  };

  // Plain color banners, for days she wants no picture.
  const BANNERS = [
    { id: 'blush-glow', label: 'Blush glow', css: 'radial-gradient(55% 140% at 32% 70%, #e3487f 0%, #f17aa8 38%, #fca2c6 70%, #ffc2d8 100%)' },
    { id: 'pearl-haze', label: 'Pearl haze', css: 'radial-gradient(40% 120% at 20% 30%, #ffd9e6 0%, transparent 70%), radial-gradient(45% 130% at 70% 60%, #e5d8ff 0%, transparent 70%), linear-gradient(120deg, #fbeef3, #f3ecfb)' },
    { id: 'bordeaux', label: 'Bordeaux', css: 'linear-gradient(135deg, #4a0f1d, #7a1c33 55%, #3a0a16)' },
  ];

  const DEFAULT_FOLDERS = [
    { id: 'f-coach', label: 'Coach', nav: 'coach', cover: 'u:p-folder-pearl-satin' },
    { id: 'f-notebook', label: 'Notebook', nav: 'notebook', cover: 'u:p-folder-pink-sparkle' },
    { id: 'f-goals', label: 'Goals', nav: 'goals', cover: 'u:p-folder-bordeaux-croc' },
    { id: 'f-money', label: 'Money', nav: 'money', cover: 'u:p-folder-champagne-sequin' },
    { id: 'f-school', label: 'School', nav: 'school', cover: 'u:p-folder-pink-bow' },
    { id: 'f-studio', label: 'Content', nav: 'studio', cover: 'u:p-folder-wine-lace' },
    { id: 'f-vault', label: 'Second Brain', nav: 'vault', cover: 'u:p-folder-gold-fan' },
    { id: 'f-wellness', label: 'Wellness', nav: 'wellness', cover: 'u:p-folder-lilac-croc' },
  ];
  const FALLBACK_COVER = 'u:p-folder-pearl-satin';

  const DEFAULTS = { banner: 'u:p-banner-pink-gold-sun', bannerY: 50, bannerDaily: false, folders: DEFAULT_FOLDERS, places: {}, clock: true, affirm: true, boards: {} };

  const isRef = v => typeof v === 'string' && /^[bu]:[\w-]+$/.test(v);

  // Board orders: { place: [tile key] }, keys are photo ids or 'clock' / 'affirm'.
  const isKey = v => typeof v === 'string' && /^[\w-]{1,80}$/.test(v);
  const cleanBoards = raw => {
    const out = {};
    if (raw && typeof raw === 'object') Object.keys(raw).slice(0, 60).forEach(k => {
      if (isKey(k) && Array.isArray(raw[k])) out[k] = raw[k].filter(isKey).slice(0, 60);
    });
    return out;
  };

  // Whatever was saved (or nothing, or junk), return a complete, safe prefs object.
  const normalize = raw => {
    const r = raw && typeof raw === 'object' ? raw : {};
    const y = Number(r.bannerY);
    const folders = Array.isArray(r.folders)
      ? r.folders.filter(f => f && typeof f === 'object' && typeof f.label === 'string').slice(0, 24).map((f, i) => ({
          id: typeof f.id === 'string' ? f.id : 'f-' + i,
          label: f.label.slice(0, 40),
          nav: typeof f.nav === 'string' ? f.nav : '',
          sub: typeof f.sub === 'string' ? f.sub : '',
          url: typeof f.url === 'string' && /^https?:\/\//i.test(f.url) ? f.url : '',
          cover: isRef(f.cover) ? f.cover : FALLBACK_COVER,
        }))
      : DEFAULT_FOLDERS.map(f => ({ ...f, sub: '', url: '' }));
    const places = { ...DEFAULT_PLACES };
    if (r.places && typeof r.places === 'object') Object.keys(r.places).forEach(k => { if (typeof r.places[k] === 'string') places[k] = r.places[k]; });
    return {
      banner: isRef(r.banner) ? r.banner : DEFAULTS.banner,
      bannerY: Number.isFinite(y) ? Math.max(0, Math.min(100, y)) : 50,
      bannerDaily: r.bannerDaily === true,
      folders,
      places,
      clock: r.clock !== false,
      affirm: r.affirm !== false,
      boards: cleanBoards(r.boards),
    };
  };

  // Stable pick for a day: the same date always gives the same item.
  const pickForDay = (list, dateKey) => {
    if (!list || !list.length) return null;
    let h = 0;
    const s = String(dateKey || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return list[h % list.length];
  };

  // Which banner shows. Daily mode cycles through her own banners (or the
  // built-ins if she has none); otherwise her pick, if this device has it.
  const resolveBanner = (prefs, imageIds, dateKey) => {
    const mine = (imageIds || []).map(id => 'u:' + id);
    if (prefs.bannerDaily) return pickForDay(mine.length ? mine : BANNERS.map(b => 'b:' + b.id), dateKey);
    if (prefs.banner.startsWith('u:') && !mine.includes(prefs.banner)) return mine.includes(DEFAULTS.banner) ? DEFAULTS.banner : 'b:' + BANNERS[0].id;
    return prefs.banner;
  };

  // A cover that points at a picture this device doesn't have falls back to one of hers.
  // With none of her folder pictures here, 'b:folder' (a drawn folder).
  const resolveCover = (ref, imageIds) => {
    const ids = imageIds || [];
    if (typeof ref === 'string' && ref.startsWith('u:') && ids.includes(ref.slice(2))) return ref;
    return ids.includes(FALLBACK_COVER.slice(2)) ? FALLBACK_COVER : 'b:folder';
  };

  // The pack entry an uploaded file belongs to, by its file name, or null.
  // 'folder-pink-bow.webp' and 'folder-pink-bow (1).webp' both match.
  const packFor = fileName => {
    const base = String(fileName || '').replace(/\.[^.]+$/, '').replace(/\s*\(\d+\)$/, '').toLowerCase();
    return PACK.find(p => p.id === 'p-' + base) || null;
  };

  // Photos for one place: 'home' or a page's nav id. Photos with no place yet
  // go to Home, so a fresh upload shows up somewhere right away.
  const photosFor = (place, photoIds, places) => (photoIds || []).filter(id => (places[id] || 'home') === place);
  // The photo she made a page's header ('top:<page>'), or null.
  const headerFor = (page, photoIds, places) => (photoIds || []).find(id => places[id] === 'top:' + page) || null;

  // A board's tiles in the order she dragged them into. Saved keys that are
  // gone are skipped; tiles she never moved keep their natural order at the end.
  const orderBoard = (place, keys, boards) => {
    const saved = (boards && boards[place]) || [];
    const first = saved.filter(k => keys.includes(k));
    return [...first, ...keys.filter(k => !first.includes(k))];
  };
  // Move one tile (positions in the ordered board) and return new boards.
  const moveTile = (boards, place, keys, from, to) => {
    const list = orderBoard(place, keys, boards);
    if (from < 0 || from >= list.length) return { ...boards };
    const [k] = list.splice(from, 1);
    list.splice(Math.max(0, Math.min(list.length, to)), 0, k);
    return { ...boards, [place]: list };
  };

  /* ── Image helpers (pure: they work on RGBA arrays, so node can test them) ── */

  // Clears the white backdrop around a picture: a flood fill from the edges
  // through near-white pixels, so white inside the subject (satin highlights)
  // stays. Pixels next to the cleared area fade by how white they are, which
  // keeps the edge soft. Changes data in place; returns how many it cleared.
  const clearWhiteBackdrop = (data, w, h, threshold) => {
    const thr = threshold == null ? 236 : threshold;
    const white = i => data[i * 4 + 3] > 0 && data[i * 4] >= thr && data[i * 4 + 1] >= thr && data[i * 4 + 2] >= thr;
    const seen = new Uint8Array(w * h);
    const stack = [];
    const push = i => { if (!seen[i] && white(i)) { seen[i] = 1; stack.push(i); } };
    for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    let cleared = 0;
    while (stack.length) {
      const i = stack.pop();
      data[i * 4 + 3] = 0; cleared++;
      const x = i % w, y = (i - x) / w;
      if (x > 0) push(i - 1);
      if (x < w - 1) push(i + 1);
      if (y > 0) push(i - w);
      if (y < h - 1) push(i + w);
    }
    // Soft edge: kept pixels touching a cleared one fade by their whiteness.
    for (let i = 0; i < w * h; i++) {
      if (seen[i] || data[i * 4 + 3] === 0) continue;
      const x = i % w, y = (i - x) / w;
      const edge = (x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || (y > 0 && seen[i - w]) || (y < h - 1 && seen[i + w]);
      if (!edge) continue;
      const m = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      data[i * 4 + 3] = Math.max(60, Math.min(255, (255 - m) * 6));
    }
    return cleared;
  };

  // Finds the separate things on a sheet (for example six folders on one
  // picture): groups of solid pixels that touch, as boxes. Boxes smaller than
  // minFrac of the picture (titles, watermarks) are dropped. Sorted in reading
  // order: top row first, left to right.
  const findPieces = (alpha, w, h, minFrac) => {
    const min = (minFrac == null ? 0.015 : minFrac) * w * h;
    const label = new Int32Array(w * h);
    const boxes = [];
    let next = 0;
    for (let s = 0; s < w * h; s++) {
      if (!alpha[s] || label[s]) continue;
      next++;
      let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
      const stack = [s];
      label[s] = next;
      while (stack.length) {
        const i = stack.pop();
        const x = i % w, y = (i - x) / w;
        n++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
        for (const j of nb) if (j >= 0 && alpha[j] && !label[j]) { label[j] = next; stack.push(j); }
      }
      if ((x1 - x0 + 1) * (y1 - y0 + 1) >= min && n >= min * 0.3) boxes.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    }
    const rowH = boxes.length ? Math.min(...boxes.map(b => b.h)) / 2 : 1;
    return boxes.sort((a, b) => (Math.abs(a.y - b.y) < rowH ? a.x - b.x : a.y - b.y));
  };

  // Fits a picture inside max x max, keeping its shape.
  const fitSize = (w, h, max) => {
    if (w <= max && h <= max) return { w, h };
    const k = max / Math.max(w, h);
    return { w: Math.round(w * k), h: Math.round(h * k) };
  };

  // 12-hour clock parts for the flip-clock widget.
  const clockParts = d => {
    const hr = d.getHours();
    return { h: String(hr % 12 || 12).padStart(2, '0'), m: String(d.getMinutes()).padStart(2, '0'), ampm: hr >= 12 ? 'PM' : 'AM' };
  };

  root.nylaLookCore = { PACK, packFor, DEFAULT_PLACES, BANNERS, DEFAULT_FOLDERS, FALLBACK_COVER, DEFAULTS, normalize, pickForDay, resolveBanner, resolveCover, photosFor, headerFor, orderBoard, moveTile, clearWhiteBackdrop, findPieces, fitSize, clockParts };
})(typeof window !== 'undefined' ? window : globalThis);
