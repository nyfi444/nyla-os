/* ── Look: banner, folders and photo widgets ────────────────────────────
   What shows on the pages: the Home banner (a Notion-style cover the
   greeting card sits on), the Folders shelf, the Mood board (flip clock,
   her photos, today's affirmation), and a photo strip at the top of any
   page she puts photos on. Tiles on both kinds of board can be dragged
   into a new order (js/look-drag.jsx). Settings → Look & Photos (js/look-settings.jsx)
   is where she changes them. Rules: js/look-core.js. Pictures:
   js/look-store.js.

   Loads before the main app script: the top level only declares names.
   Every top-level name here starts with Look / look_. */

const look_KEY = 'nylaos_look';
const look_read = () => { try { return window.nylaLookCore.normalize(JSON.parse(localStorage.getItem(look_KEY) || 'null')); } catch (e) { return window.nylaLookCore.normalize(null); } };
const look_save = p => {
  localStorage.setItem(look_KEY, JSON.stringify(p));
  try { window.dispatchEvent(new Event('nyla-look-changed')); } catch (e) {}
};
const look_today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const look_go = (nav, sub) => window._navigateTo && window._navigateTo(nav, sub);

// Prefs and pictures as React state, refreshed whenever anything changes them.
const useLook = () => {
  const [prefs, setPrefs] = useState(look_read);
  const [images, setImages] = useState([]);
  useEffect(() => {
    let live = true;
    const refresh = () => { setPrefs(look_read()); window.nylaLook.list().then(l => { if (live) setImages(l); }); };
    refresh();
    window.addEventListener('nyla-look-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => { live = false; window.removeEventListener('nyla-look-changed', refresh); window.removeEventListener('storage', refresh); };
  }, []);
  const save = p => { setPrefs(p); look_save(p); };
  const byId = id => images.find(r => r.id === id);
  const ids = kind => images.filter(r => r.kind === kind).map(r => r.id);
  return { prefs, save, images, byId, ids };
};

// One picture or clip, filling its box.
const LookMedia = ({ rec, fit = 'cover', pos = '50% 50%', style = {} }) => {
  const src = window.nylaLook.urlFor(rec);
  if (!src) return null;
  const s = { width: '100%', height: '100%', objectFit: fit, objectPosition: pos, display: 'block', ...style };
  const cls = rec.moving ? 'look-moving' : undefined;
  return window.nylaLook.isVideo(rec)
    ? <video src={src} autoPlay muted loop playsInline style={s} />
    : <img src={src} alt="" draggable={false} style={s} className={cls} />;
};

// A banner reference drawn into a box: a built-in gradient or her picture.
const LookBannerFill = ({ refId, look, y = 50 }) => {
  if (!refId || refId === 'b:none') return null;
  if (refId.startsWith('u:')) return <LookMedia rec={look.byId(refId.slice(2))} pos={`50% ${y}%`} />;
  const b = window.nylaLookCore.BANNERS.find(x => 'b:' + x.id === refId) || window.nylaLookCore.BANNERS[0];
  return <div style={{ width: '100%', height: '100%', background: b.css }} />;
};

/* ── Home banner ─────────────────────────────────────────────────────── */
const useLookBannerOn = () => {
  const [on, setOn] = useState(() => look_read().banner !== 'b:none' || look_read().bannerDaily);
  useEffect(() => {
    const f = () => { const p = look_read(); setOn(p.banner !== 'b:none' || p.bannerDaily); };
    window.addEventListener('nyla-look-changed', f);
    return () => window.removeEventListener('nyla-look-changed', f);
  }, []);
  return on;
};

const LookBanner = () => {
  const look = useLook();
  const isMobile = useIsMobile();
  const [picking, setPicking] = useState(false);
  const { prefs } = look;
  const refId = window.nylaLookCore.resolveBanner(prefs, look.ids('banner'), look_today());
  if (refId === 'b:none') return null;
  return (
    <div className="look-banner" style={{ position: 'relative', height: isMobile ? 115 : 150, borderRadius: isMobile ? 16 : 18, overflow: 'hidden', background: C.pinkLight }}>
      <LookBannerFill refId={refId} look={look} y={prefs.bannerY} />
      {/* A soft fade at the bottom so the greeting card sits on it, not on a hard edge */}
      <div style={{ position: 'absolute', inset: 'auto 0 0 0', height: '45%', background: `linear-gradient(to bottom, transparent, ${C.cream}55)`, pointerEvents: 'none' }} />
      <div className="look-banner-tools" style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6 }}>
        <button onClick={() => setPicking(p => !p)} className="look-pill">{picking ? 'Done' : 'Change cover'}</button>
      </div>
      {picking && (
        <div className="fade-in" style={{ position: 'absolute', top: 50, right: 12, zIndex: 5, width: isMobile ? 'calc(100% - 24px)' : 380, maxHeight: 'calc(100% - 62px)', overflowY: 'auto',
          background: C.card, borderRadius: 16, border: `0.5px solid ${C.border}`, boxShadow: '0 18px 50px rgba(64,24,40,.18)', padding: 12 }}>
          <LookBannerPicker look={look} compact />
        </div>
      )}
    </div>
  );
};

// The banner chooser, used on the banner itself and in Settings.
const LookBannerPicker = ({ look, compact }) => {
  const { prefs, save } = look;
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const mine = look.images.filter(r => r.kind === 'banner');
  const upload = async files => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const added = await window.nylaLook.add(files, 'banner');
      if (added.length) save({ ...look_read(), banner: 'u:' + added[added.length - 1].id, bannerDaily: false });
      toast(added.length > 1 ? `${added.length} banners added` : 'Banner added', 'success', 1400);
    } catch (e) { toast(e.message || 'Could not add that', 'error'); }
    setBusy(false);
  };
  const tile = (refId, label, fill, onRemove) => {
    const on = !prefs.bannerDaily && prefs.banner === refId;
    return (
      <div key={refId} style={{ position: 'relative' }}>
        <button onClick={() => save({ ...prefs, banner: refId, bannerDaily: false })} title={label}
          style={{ width: '100%', aspectRatio: '16 / 7', borderRadius: 10, overflow: 'hidden', padding: 0, cursor: 'pointer', display: 'block',
            border: on ? `2px solid ${C.rose}` : `0.5px solid ${C.border}`, background: C.pinkLight, boxShadow: on ? `0 0 0 3px ${C.rose}22` : 'none' }}>
          {fill}
        </button>
        {onRemove && <button onClick={onRemove} title={`Remove ${label}`} className="look-x">×</button>}
        {!compact && <div style={{ fontSize: 11, color: C.textLight, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</div>}
      </div>
    );
  };
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${compact ? 104 : 150}px, 1fr))`, gap: 8 }}>
        {mine.map(r => tile('u:' + r.id, r.name, <LookMedia rec={r} />, r.pack ? null : async () => {
          await window.nylaLook.remove(r.id);
          const p = look_read(); if (p.banner === 'u:' + r.id) save({ ...p, banner: window.nylaLookCore.DEFAULTS.banner });
        }))}
        {window.nylaLookCore.BANNERS.map(b => tile('b:' + b.id, b.label, <div style={{ width: '100%', height: '100%', background: b.css }} />))}
        {tile('b:none', 'No banner', <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontSize: 11, color: C.textMuted }}>None</div>)}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
        <button onClick={() => fileRef.current && fileRef.current.click()} disabled={busy} className="look-btn">{busy ? 'Adding…' : '+ Upload banner'}</button>
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={e => { upload(e.target.files); e.target.value = ''; }} />
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: C.textLight, cursor: 'pointer' }}>
          <input type="checkbox" checked={prefs.bannerDaily} onChange={e => save({ ...prefs, bannerDaily: e.target.checked })} />
          A different one each day
        </label>
      </div>
      {prefs.banner.startsWith('u:') && !prefs.bannerDaily && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, color: C.textLight, marginTop: 10 }}>
          Position
          <input type="range" min="0" max="100" value={prefs.bannerY} onChange={e => save({ ...prefs, bannerY: +e.target.value })} style={{ flex: 1, accentColor: C.rose }} />
        </label>
      )}
    </div>
  );
};

/* ── Folders ─────────────────────────────────────────────────────────── */
// A folder cover: always one of her pictures, never a drawing.
// 'b:folder' is a drawn folder for a device without her folder pictures.
const LookFolderArt = ({ coverRef, look, size = 100 }) => (
  <div className="look-folder-img" style={{ width: size + 12, height: Math.round(size * 0.82), position: 'relative' }}>
    {coverRef.startsWith('u:')
      ? <LookMedia rec={look.byId(coverRef.slice(2))} fit="contain" style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 6px 10px rgba(64,24,40,.18))' }} />
      : <svg viewBox="0 0 112 84" width="100%" height="100%" aria-hidden="true" style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 6px 10px rgba(64,24,40,.14))' }}>
          <path d="M8 14a6 6 0 016-6h26l8 8h50a6 6 0 016 6v48a6 6 0 01-6 6H14a6 6 0 01-6-6z" fill="#e9c4d1"/>
          <path d="M8 26a6 6 0 016-6h84a6 6 0 016 6v44a6 6 0 01-6 6H14a6 6 0 01-6-6z" fill="#f4dbe4"/>
        </svg>}
  </div>
);

const LookFolders = () => {
  const look = useLook();
  const isMobile = useIsMobile();
  const folders = look.prefs.folders.filter(f => !f.nav || navShown(f.nav));
  const folderIds = look.ids('folder');
  if (!folders.length) return null;
  const open = f => { if (f.url) window.open(f.url, '_blank', 'noopener'); else if (f.nav) look_go(f.nav, f.sub || undefined); };
  return (
    <Card style={{ marginBottom: 16, padding: isMobile ? '14px 12px' : '18px 22px' }}>
      <HomeLabel action={<LinkBtn onClick={() => look_go('settings', 'Look & Photos')}>Edit</LinkBtn>}>Folders</HomeLabel>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isMobile ? 84 : 112}px, 1fr))`, gap: isMobile ? '14px 6px' : '18px 10px' }}>
        {folders.map(f => (
          <button key={f.id} onClick={() => open(f)} className="look-folder-btn" title={f.label}
            style={{ background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, fontFamily: 'inherit' }}>
            <LookFolderArt coverRef={window.nylaLookCore.resolveCover(f.cover, folderIds)} look={look} size={isMobile ? 70 : 92} />
            <span style={{ fontSize: isMobile ? 11.5 : 12.5, color: C.text, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.label}</span>
          </button>
        ))}
      </div>
    </Card>
  );
};

/* ── Mood board: flip clock, photos, affirmation ─────────────────────── */
const LookClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);
  const p = window.nylaLookCore.clockParts(now);
  const leaf = (text, foot) => (
    <div style={{ flex: 1, position: 'relative', borderRadius: 14, background: 'linear-gradient(180deg, #f6bfd4 0%, #f3b1c9 50%, #eea6c0 50%, #f2b4cb 100%)', display: 'grid', placeItems: 'center',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.6), 0 6px 16px rgba(196,96,122,.18)' }}>
      <span style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 500, fontSize: 'clamp(32px, 3.8vw, 44px)', color: '#fff', letterSpacing: -1, fontVariantNumeric: 'tabular-nums', textShadow: '0 2px 8px rgba(196,96,122,.25)' }}>{text}</span>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: 'rgba(180,80,115,.25)' }} />
      <span style={{ position: 'absolute', bottom: 8, left: 10, fontSize: 9, letterSpacing: 1.2, color: '#fff', opacity: .9, fontWeight: 600 }}>{foot}</span>
    </div>
  );
  return (
    <div style={{ display: 'flex', gap: 6, height: '100%' }}>
      {leaf(p.h, p.ampm)}
      {leaf(p.m, now.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase())}
    </div>
  );
};

const LookAffirmation = ({ offset = 3 }) => {
  let list = null;
  try { list = JSON.parse(localStorage.getItem('nylaos_affirmations') || 'null'); } catch (e) {}
  const all = (list && list.length ? list : (typeof DEFAULT_AFFIRMATIONS !== 'undefined' ? DEFAULT_AFFIRMATIONS : ['My potential is endless.']));
  // A different line than the greeting shows, so the two never repeat each other.
  const text = all[(new Date().getDate() + offset) % all.length];
  return (
    <div style={{ height: '100%', borderRadius: 18, display: 'grid', placeItems: 'center', padding: 18, textAlign: 'center',
      background: _dk ? 'radial-gradient(60% 60% at 50% 50%, #a84a6c 0%, #3a2232 100%)' : 'radial-gradient(55% 55% at 50% 50%, #d9668e 0%, #ec9ab6 45%, #f7e6ea 85%, #fbf3ef 100%)' }}>
      <span style={{ fontFamily: "'DM Serif Display',serif", fontStyle: 'italic', fontSize: 17, lineHeight: 1.35, color: '#fff', textShadow: '0 1px 10px rgba(150,40,80,.35)', maxWidth: 220 }}>{text.toLowerCase()}</span>
    </div>
  );
};

const LookMoodBoard = () => {
  const look = useLook();
  const isMobile = useIsMobile();
  const { prefs } = look;
  const photos = window.nylaLookCore.photosFor('home', look.ids('photo'), prefs.places).slice(0, 6).map(look.byId);
  if (!prefs.clock && !prefs.affirm && !photos.length) return null;
  const tileH = isMobile ? 115 : 140;
  // Natural order: clock, first photo, affirmation, then the rest. She can drag them.
  const items = [];
  if (prefs.clock) items.push({ key: 'clock', label: 'Clock', node: <LookClock /> });
  if (photos[0]) items.push({ key: photos[0].id, label: photos[0].name || 'Photo', node: <LookMedia rec={photos[0]} /> });
  if (prefs.affirm) items.push({ key: 'affirm', label: 'Affirmation', node: <LookAffirmation /> });
  photos.slice(1).filter(Boolean).forEach(r => items.push({ key: r.id, label: r.name || 'Photo', node: <LookMedia rec={r} /> }));
  const add = !photos.length && (
    <div style={{ gridColumn: `span ${isMobile ? 1 : 2}`, height: tileH }}>
      <button onClick={() => look_go('settings', 'Look & Photos')} style={{ width: '100%', height: '100%', borderRadius: 18, border: `1px dashed ${C.rose}66`, background: C.pinkLight, color: C.rose, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>
        + Add your photos
      </button>
    </div>
  );
  return (
    <div style={{ marginBottom: 16 }}>
      <HomeLabel action={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 11.5, color: C.textMuted }}>{isMobile ? 'Hold a tile to move it' : 'Drag tiles to rearrange'}</span>
        <LinkBtn onClick={() => look_go('settings', 'Look & Photos')}>Edit</LinkBtn></span>}>Mood board</HomeLabel>
      <LookDragGrid place="home" items={items} tileH={tileH} columns={isMobile ? '1fr 1fr' : 'repeat(4, 1fr)'} fixed={add} />
    </div>
  );
};

/* ── Page header and mood board, on any page she put photos on ──────── */
// A moving header: her picture drifting slowly, with a soft glow and a few
// twinkles on top. A GIF or video she uploads plays as it is.
const LookPageHeader = ({ rec }) => {
  const isMobile = useIsMobile();
  return (
    <div className="look-header" style={{ position: 'relative', height: isMobile ? 104 : 136, borderRadius: 16, overflow: 'hidden', marginBottom: 14, background: '#14060f', boxShadow: '0 10px 30px rgba(64,24,40,.14)' }}>
      <LookMedia rec={rec} />
      {rec.moving && <div className="look-glow" aria-hidden="true" />}
      {rec.moving && <div className="look-twinkle" aria-hidden="true" />}
    </div>
  );
};

// Each page's line differs from Home's and from the next page's.
const look_pageOffset = page => [...String(page)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 7 + 5;

const LookPageStrip = ({ page }) => {
  const look = useLook();
  const isMobile = useIsMobile();
  const { prefs } = look;
  const header = look.byId(window.nylaLookCore.headerFor(page, look.ids('photo'), prefs.places));
  const photos = window.nylaLookCore.photosFor(page, look.ids('photo'), prefs.places).slice(0, 3).map(look.byId).filter(Boolean);
  if (!header && !photos.length) return null;
  const tileH = isMobile ? 96 : 112;
  const items = photos.map(r => ({ key: r.id, label: r.name || 'Photo', node: <LookMedia rec={r} /> }));
  if (photos.length && prefs.affirm) items.splice(1, 0, { key: 'affirm', label: 'Affirmation', node: <LookAffirmation offset={look_pageOffset(page)} /> });
  return (
    <div style={{ marginBottom: 18 }}>
      {header && <LookPageHeader rec={header} />}
      {items.length > 0 && (
        <LookDragGrid place={page} items={items} tileH={tileH} columns={isMobile ? '1fr 1fr' : `repeat(${items.length}, 1fr)`} />
      )}
    </div>
  );
};
