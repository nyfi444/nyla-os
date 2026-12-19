/* ── Settings → Look & Photos ───────────────────────────────────────────
   Where she changes the Home banner, the folders (name, where each opens,
   its cover) and her photos (where each one shows). Uses the pieces in
   js/look.jsx. Loads before the main app script: the top level only
   declares names, all starting with Look / look_. */

// Where her pictures are kept, in one line under the page title.
const LookCloudLine = () => {
  const [st, setSt] = useState(() => (window.nylaLookCloud ? window.nylaLookCloud.status() : { state: 'off' }));
  useEffect(() => {
    const f = () => setSt(window.nylaLookCloud.status());
    window.addEventListener('nyla-look-cloud', f);
    return () => window.removeEventListener('nyla-look-cloud', f);
  }, []);
  const big = st.tooBig ? ` ${st.tooBig} large ${st.tooBig === 1 ? 'video stays' : 'videos stay'} on this device only.` : '';
  if (st.state === 'on') return <>Your pictures are saved privately to your account and show on every device you sign in on.{big}</>;
  if (st.state === 'syncing') return <>Saving your pictures to your account…</>;
  if (st.state === 'error') return <>Pictures couldn't sync just now, so they're safe on this device. They'll try again next time you open the app.</>;
  return <>Your pictures stay on this device. Sign in to keep them on every device.</>;
};

const look_PAGE_CHOICES = () => [
  ['home', 'Home mood board'],
  ...NAV.filter(n => !['home', 'settings'].includes(n.id) && navShown(n.id)).map(n => [n.id, n.label + ' mood board']),
  ...NAV.filter(n => !['home', 'settings'].includes(n.id) && navShown(n.id)).map(n => ['top:' + n.id, n.label + ' header (moving)']),
  ['hidden', 'Hidden'],
];

const LookUploadButton = ({ kind, label, onAdded }) => {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async files => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const added = await window.nylaLook.add(files, kind);
      if (kind === 'folder' && added.length > files.length) toast(`Found ${added.length} folders and added each one`, 'success', 2200);
      else toast(added.length > 1 ? `${added.length} added` : 'Added', 'success', 1300);
      if (onAdded) onAdded(added);
    } catch (e) { toast(e.message || 'Could not add that', 'error'); }
    setBusy(false);
  };
  return (
    <>
      <button className="look-btn" disabled={busy} onClick={() => ref.current && ref.current.click()}>{busy ? 'Adding…' : label}</button>
      <input ref={ref} type="file" accept="image/*,video/*" multiple hidden onChange={e => { pick(e.target.files); e.target.value = ''; }} />
    </>
  );
};

const look_field = { padding: '8px 11px', borderRadius: 10, border: `0.5px solid ${'#e8d3df'}`, fontSize: 13, fontFamily: 'inherit' };

const LookFolderRow = ({ f, i, look, update, move, remove, count }) => {
  const [choosing, setChoosing] = useState(false);
  const covers = look.images.filter(r => r.kind === 'folder').map(r => 'u:' + r.id);
  const field = { ...look_field, background: C.pinkLight, color: C.text, borderColor: C.border };
  const dest = f.url ? 'link' : f.nav;
  return (
    <div style={{ padding: '12px 0', borderBottom: `0.5px solid ${C.border}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button onClick={() => setChoosing(c => !c)} title="Change cover" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <LookFolderArt coverRef={window.nylaLookCore.resolveCover(f.cover, look.ids('folder'))} look={look} size={56} />
        </button>
        <input value={f.label} onChange={e => update({ label: e.target.value })} placeholder="Name" style={{ ...field, width: 150 }} />
        <select value={dest} onChange={e => update(e.target.value === 'link' ? { nav: '', url: f.url || 'https://' } : { nav: e.target.value, url: '' })} style={{ ...field, width: 170 }}>
          {NAV.filter(n => n.id !== 'home' && navShown(n.id)).map(n => <option key={n.id} value={n.id}>Opens {n.label}</option>)}
          <option value="link">Opens a link</option>
        </select>
        {dest === 'link' && <input value={f.url} onChange={e => update({ url: e.target.value })} placeholder="https://…" style={{ ...field, flex: 1, minWidth: 160 }} />}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
          <button className="look-icon-btn" disabled={i === 0} onClick={() => move(-1)} title="Move up">↑</button>
          <button className="look-icon-btn" disabled={i === count - 1} onClick={() => move(1)} title="Move down">↓</button>
          <button className="look-icon-btn" onClick={remove} title={`Remove ${f.label}`}>×</button>
        </div>
      </div>
      {choosing && (
        <div className="fade-in" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, padding: 12, borderRadius: 14, background: C.pinkLight }}>
          {covers.map(c => (
            <button key={c} onClick={() => { update({ cover: c }); setChoosing(false); }} title={(look.byId(c.slice(2)) || {}).name || 'Cover'}
              style={{ background: f.cover === c ? C.card : 'none', border: f.cover === c ? `1.5px solid ${C.rose}` : '1.5px solid transparent', borderRadius: 12, padding: 6, cursor: 'pointer' }}>
              <LookFolderArt coverRef={c} look={look} size={52} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const LookSettings = () => {
  const look = useLook();
  const { prefs, save } = look;
  const setFolders = folders => save({ ...look_read(), folders });
  const folders = prefs.folders;
  const photos = look.images.filter(r => r.kind === 'photo');
  const removable = r => !r.pack;
  const myFolders = look.images.filter(r => r.kind === 'folder' && !r.pack);
  const sub = { fontSize: 12.5, color: C.textLight, margin: '-4px 0 14px', lineHeight: 1.5 };
  const field = { ...look_field, background: C.pinkLight, color: C.text, borderColor: C.border };
  return (
    <div className="fade-in" style={{ maxWidth: 880 }}>
      <PageTitle>Look & Photos</PageTitle>
      <div style={{ ...sub, margin: '-6px 0 18px' }}><LookCloudLine /></div>

      <Card style={{ marginBottom: 16 }}>
        <SectionHeading>Home banner</SectionHeading>
        <div style={sub}>The cover across the top of Home. Pictures, GIFs and short videos all work.</div>
        <LookBannerPicker look={look} />
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <SectionHeading>Folders</SectionHeading>
        <div style={sub}>Shortcuts on Home. Tap a folder's picture to change its cover. Upload a single folder picture, or a whole sheet of them: each folder on it becomes its own cover.</div>
        {folders.map((f, i) => (
          <LookFolderRow key={f.id} f={f} i={i} look={look} count={folders.length}
            update={patch => setFolders(folders.map(x => x.id === f.id ? { ...x, ...patch } : x))}
            move={dir => { const n = [...folders]; const j = i + dir; [n[i], n[j]] = [n[j], n[i]]; setFolders(n); }}
            remove={() => setFolders(folders.filter(x => x.id !== f.id))} />
        ))}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          <button className="look-btn" onClick={() => setFolders([...folders, { id: 'f-' + Date.now().toString(36), label: 'New folder', nav: 'notebook', sub: '', url: '', cover: window.nylaLookCore.FALLBACK_COVER }])}>+ Add folder</button>
          <LookUploadButton kind="folder" label="Upload folder covers" />
          {folders.length === 0 && <button className="look-btn" onClick={() => setFolders(window.nylaLookCore.DEFAULT_FOLDERS)}>Bring back the starter folders</button>}
        </div>
        {myFolders.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 8 }}>Your covers</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {myFolders.map(r => (
                <div key={r.id} style={{ position: 'relative' }}>
                  <LookFolderArt coverRef={'u:' + r.id} look={look} size={64} />
                  <button className="look-x" title="Remove this cover" onClick={() => window.nylaLook.remove(r.id)}>×</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <SectionHeading>Photos & widgets</SectionHeading>
        <div style={sub}>New photos go on the Home mood board. Pick a page to give it its own mood board, or make a photo that page's moving header.</div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 14 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.text }}>
            <input type="checkbox" checked={prefs.clock} onChange={e => save({ ...prefs, clock: e.target.checked })} /> Flip clock
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.text }}>
            <input type="checkbox" checked={prefs.affirm} onChange={e => save({ ...prefs, affirm: e.target.checked })} /> Affirmation card
          </label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
          {photos.map(r => (
            <div key={r.id}>
              <div style={{ position: 'relative', height: 120, borderRadius: 14, overflow: 'hidden', background: C.pinkLight }}>
                <LookMedia rec={r} />
                {removable(r) && <button className="look-x" title="Remove this photo" onClick={async () => {
                  await window.nylaLook.remove(r.id);
                  const p = look_read(); const places = { ...p.places }; delete places[r.id]; save({ ...p, places });
                }}>×</button>}
              </div>
              <select value={prefs.places[r.id] || 'home'} onChange={e => save({ ...prefs, places: { ...prefs.places, [r.id]: e.target.value } })}
                style={{ ...field, width: '100%', marginTop: 6, padding: '6px 8px', fontSize: 12 }}>
                {look_PAGE_CHOICES().map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 14 }}><LookUploadButton kind="photo" label="+ Upload photos, GIFs or videos" /></div>
      </Card>
    </div>
  );
};
