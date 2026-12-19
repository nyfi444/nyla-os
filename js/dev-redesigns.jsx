/* ── Developer › Before & After (Dec 19, 2026) ────────────────────────
   Nyla: "make sure to store before and afters somewhere (would prob make
   the most sense in developer)". Every redesign of Nyla OS keeps its
   screenshots here, one pair per page, so she can see what changed and when.

   Where the pictures live
     design-history/index.json             the list of redesigns (newest first)
     design-history/<id>/before/<key>.jpg  how a page looked before
     design-history/<id>/after/<key>.jpg   how it looked after

   The shots are taken with made-up sample data, never her own (this repo is
   public). They ship with the site, so her phone shows them too.

   Exports
     DevRedesigns()   the page; DeveloperPanel routes 'Before & After' here

   Loads before the main app script: the top level only declares names.
   Every top-level name starts with devrd_ / DevRd. */

const devrd_BASE = 'design-history/';

const devrd_useIndex = () => {
  const [state, setState] = React.useState({ loading: true, list: [] });
  React.useEffect(() => {
    let live = true;
    fetch(devrd_BASE + 'index.json', { cache: 'no-store' })
      .then(r => r.ok ? r.json() : { redesigns: [] })
      .then(j => { if (live) setState({ loading: false, list: Array.isArray(j.redesigns) ? j.redesigns : [] }); })
      .catch(() => { if (live) setState({ loading: false, list: [] }); });
    return () => { live = false; };
  }, []);
  return state;
};

const devrd_src = (id, side, key) => `${devrd_BASE}${id}/${side}/${key}.jpg`;

// One page, before and after. On a computer they sit side by side; "Slide"
// lays one over the other with a handle to drag between them.
const DevRdCompare = ({ id, page }) => {
  const [mode, setMode] = React.useState('side');
  const [split, setSplit] = React.useState(50);
  const boxRef = React.useRef(null);
  const phone = hub_isPhone();
  const hasBefore = page.before !== false;
  const label = (t) => <div style={{ ...hub_label, color: dev_soft(), margin: '0 0 6px' }}>{t}</div>;
  const img = (side) => <img src={devrd_src(id, side, page.key)} alt={`${page.label}, ${side}`} loading="lazy"
    style={{ width: '100%', display: 'block', borderRadius: 10, border: `1px solid ${dev_line()}` }}/>;
  const drag = (e) => {
    const box = boxRef.current; if (!box) return;
    const r = box.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    setSplit(Math.max(0, Math.min(100, (x / r.width) * 100)));
  };
  const startDrag = (e) => {
    drag(e);
    const move = ev => drag(ev);
    const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop);
  };
  const toggle = hasBefore && (
    <div style={{ display: 'flex', gap: 6 }}>
      {[['side', 'Side by side'], ['slide', 'Slide']].map(([k, t]) => <Pill key={k} active={mode === k} onClick={() => setMode(k)}>{t}</Pill>)}
    </div>
  );
  return (
    <DevCard title={page.label} note={page.note} right={toggle}>
      {!hasBefore ? <div>{label('New page')}{img('after')}</div>
        : mode === 'slide' ? (
          <div ref={boxRef} onPointerDown={startDrag} style={{ position: 'relative', cursor: 'ew-resize', touchAction: 'none', userSelect: 'none' }}>
            {img('after')}
            <div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${100 - split}% 0 0)` }}>{img('before')}</div>
            <div aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: `${split}%`, width: 2, marginLeft: -1, background: '#fff', boxShadow: '0 0 0 1px rgba(36,22,29,.25)' }}/>
            <span style={{ position: 'absolute', top: 10, left: 10, fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'rgba(36,22,29,.7)', color: '#fff' }}>Before</span>
            <span style={{ position: 'absolute', top: 10, right: 10, fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'rgba(36,22,29,.7)', color: '#fff' }}>After</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: phone ? '1fr' : 'minmax(0,1fr) minmax(0,1fr)', gap: 14 }}>
            <div>{label('Before')}{img('before')}</div>
            <div>{label('After')}{img('after')}</div>
          </div>
        )}
    </DevCard>
  );
};

const DevRedesigns = () => {
  const { loading, list } = devrd_useIndex();
  const [pick, setPick] = React.useState(null);
  const chosen = list.find(r => r.id === pick) || list[0];
  if (loading) return <div style={{ padding: 20, fontSize: 13, color: dev_soft() }}>Loading…</div>;
  return (
    <div className="fade-in" style={{ maxWidth: 1180 }}>
      <header style={{ margin: '4px 0 20px', paddingBottom: 16, borderBottom: `1px solid ${dev_line()}` }}>
        <div style={{ ...hub_label, color: HUB_CHAMPAGNE, marginBottom: 10 }}>Developer</div>
        <h1 style={{ fontFamily: "'DM Serif Display',serif", fontWeight: 400, fontSize: hub_isPhone() ? 28 : 38, lineHeight: 1.08, letterSpacing: -.5, color: dev_ink(), margin: 0 }}>Before &amp; after</h1>
        <p style={{ fontSize: 14, color: dev_soft(), margin: '10px 0 0', lineHeight: 1.55, maxWidth: 620 }}>
          Every redesign of Nyla OS, page by page. The screenshots use made-up sample data.
        </p>
      </header>
      {!list.length && <DevCard title="Nothing saved yet" note="Redesigns show up here once their screenshots are saved."/>}
      {list.length > 1 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
          {list.map(r => <Pill key={r.id} active={chosen && chosen.id === r.id} onClick={() => setPick(r.id)}>{r.title} · {r.dateLabel || r.date}</Pill>)}
        </div>
      )}
      {chosen && (
        <>
          <DevCard title={chosen.title} note={`${chosen.dateLabel || chosen.date}${chosen.status ? ' · ' + chosen.status : ''}`}>
            {chosen.summary && <p style={{ fontSize: 13.5, color: dev_ink(), lineHeight: 1.6, margin: 0, maxWidth: 760 }}>{chosen.summary}</p>}
            {Array.isArray(chosen.changes) && chosen.changes.length > 0 && (
              <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13, color: dev_soft(), lineHeight: 1.7 }}>
                {chosen.changes.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            )}
          </DevCard>
          {(chosen.pages || []).map(p => <DevRdCompare key={chosen.id + p.key} id={chosen.id} page={p}/>)}
        </>
      )}
    </div>
  );
};
