/* ── Developer (Dec 15, 2026) ─────────────────────────────────────────
   Nyla: "I kinda want a developer section for me that helps me see what is
   still working, unfinished etc." One place that says where every project
   stands, which task copies are still open, and which Claude skills are
   installed. It only shows. Nothing here changes a project.

   Exports
     DeveloperPanel({ sub })    sub: 'Overview' | 'Projects' | 'Skills' | 'Before & After'

   Where the picture comes from
     tools/dev-snapshot.mjs looks at her folders on the Mac and writes
     dev-data/snapshot.json (git-ignored: this repo is public). When Nyla OS
     is open on the Mac this page reads that file and, when it is newer,
     copies it into nylaos_dev_snapshot. The tool also leaves a copy in her
     Obsidian vault (.nyla-os/dev-snapshot.json), which the published site
     reads through the vault link in Chrome. The key syncs, so her phone
     shows the last picture taken. It cannot take one.

   Storage
     nylaos_dev_snapshot   the snapshot, shape in js/developer-core.js

   Its own look, not the hub hero (Dec 9: each page looks like itself). The
   signature is the ledger rail: one thin bar, a segment per project, colored
   by where it stands.

   Loads after js/developer-core.js and js/hub-ui.jsx, before the main script:
   the top level only defines things. Every top-level name is dev_ / DEV_ / Dev. */

const DEV_KEY = 'nylaos_dev_snapshot';
const DEV_FILE = 'dev-data/snapshot.json';
const DEV_VAULT_FILE = '.nyla-os/dev-snapshot.json';
const DEV_INK = '#3a2233';
// [light, dark] for each state. Solid colors, no glow.
const DEV_TONES = {
  unsaved: ['#9c2f4b', '#e58aa2'], unsent: ['#b06a2c', '#e0a66f'], loose: ['#a8894f', '#d2b98a'], side: ['#5b4a8a', '#b3a4dd'], clean: ['#3f6b58', '#8fc0aa'],
  old: ['#9c2f4b', '#e58aa2'], ready: ['#3f6b58', '#8fc0aa'], open: ['#5b4a8a', '#b3a4dd'],
};
const DEV_STATE_ORDER = ['unsaved', 'unsent', 'loose', 'side', 'clean'];
const DEV_STATE_WORDS = { unsaved: 'Unsaved work', unsent: 'Not on GitHub', loose: 'New files', side: 'Side branch', clean: 'Up to date' };
const DEV_MONO = "ui-monospace, 'SF Mono', Menlo, monospace";

const dev_tone = key => (DEV_TONES[key] || DEV_TONES.clean)[hub_isDark() ? 1 : 0];
const dev_ink = () => hub_isDark() ? '#f6e8ee' : DEV_INK;
const dev_soft = () => hub_isDark() ? C.textLight : '#8a6a78';
const dev_line = () => hub_isDark() ? 'rgba(255,255,255,.08)' : C.border;
const dev_stored = () => nylaDevCore.clean(hub_read(DEV_KEY, null));
const dev_go = sub => window._navigateTo && window._navigateTo('dev', sub);

// The snapshot to show. It also looks for a newer one in the two places the
// Mac check leaves it: dev-data/ (Nyla OS opened from the Mac's own folder)
// and a hidden folder in her Obsidian vault (the published site, in Chrome on
// the Mac, where the vault is linked). Her phone has neither and shows the
// synced copy.
const dev_take = raw => {
  const fresh = nylaDevCore.clean(raw);
  if (!fresh || !nylaDevCore.newer(fresh, dev_stored())) return null;
  hub_write(DEV_KEY, fresh);
  return fresh;
};
const dev_fromVault = async () => {
  if (typeof Vault === 'undefined' || !Vault.linked() || !(await Vault.ready(false))) return null;
  return JSON.parse(await Vault.read(DEV_VAULT_FILE));
};
const dev_useSnapshot = () => {
  const [snap, setSnap] = React.useState(dev_stored);
  React.useEffect(() => {
    let live = true;
    const reread = () => { if (live) setSnap(dev_stored()); };
    const take = raw => { const fresh = dev_take(raw); if (fresh && live) setSnap(fresh); };
    // A missing file is expected in both places, so failures are quiet.
    fetch(DEV_FILE, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(take).catch(() => {});
    dev_fromVault().then(take).catch(() => {});
    window.addEventListener('nyla:data-changed', reread);
    return () => { live = false; window.removeEventListener('nyla:data-changed', reread); };
  }, []);
  return snap;
};

const DevDot = ({ tone, size = 8 }) => <span aria-hidden="true" style={{ width:size, height:size, borderRadius:'50%', background:dev_tone(tone), flexShrink:0, display:'inline-block' }}/>;

const DevTag = ({ tone, children }) => (
  <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:11.5, fontWeight:500, color:dev_tone(tone), whiteSpace:'nowrap' }}>
    <DevDot tone={tone} size={7}/>{children}
  </span>
);

const DevCard = ({ title, note, right, children }) => (
  <section style={{ background: hub_isDark() ? C.card : '#fffdfb', border:`1px solid ${dev_line()}`, borderRadius:16, padding:'18px 20px', marginBottom:16 }}>
    {(title || right) && (
      <div style={{ display:'flex', alignItems:'baseline', gap:12, marginBottom:12, flexWrap:'wrap' }}>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:19, color:dev_ink(), letterSpacing:-.2 }}>{title}</div>
          {note && <div style={{ fontSize:12, color:dev_soft(), marginTop:3, lineHeight:1.5 }}>{note}</div>}
        </div>
        {right}
      </div>
    )}
    {children}
  </section>
);

const DevLink = ({ onClick, children }) => (
  <button onClick={onClick} style={{ background:'none', border:'none', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:12.5, color:dev_ink(),
    textDecoration:'underline', textDecorationColor:`${HUB_CHAMPAGNE}`, textUnderlineOffset:3 }}>{children}</button>
);

// The top of every Developer page: what it is, and how old the picture is.
const DevHead = ({ title, line, snap }) => {
  const now = Date.now();
  const when = snap ? nylaDevCore.ago(snap.at, now) : '';
  const old = snap && nylaDevCore.stale(snap, now);
  return (
    <header style={{ margin:'4px 0 20px', paddingBottom:16, borderBottom:`1px solid ${dev_line()}` }}>
      <div style={{ ...hub_label, color:HUB_CHAMPAGNE, marginBottom:10 }}>Developer</div>
      <h1 style={{ fontFamily:"'DM Serif Display',serif", fontWeight:400, fontSize: hub_isPhone() ? 28 : 38, lineHeight:1.08, letterSpacing:-.5, color:dev_ink(), margin:0 }}>{title}</h1>
      {line && <p style={{ fontSize:14, color:dev_soft(), margin:'10px 0 0', lineHeight:1.55, maxWidth:620 }}>{line}</p>}
      {snap && (
        <p style={{ fontSize:12, color: old ? dev_tone('unsent') : dev_soft(), margin:'12px 0 0' }}>
          Checked {when || 'at an unknown time'}.{old ? ' This picture is more than a day old. Ask Claude to refresh the Developer page.' : ''}
        </p>
      )}
    </header>
  );
};

const DevNothing = () => (
  <div>
    <DevHead title="No picture yet" line="This page shows where every project stands. The picture is taken on your Mac, then it syncs here."/>
    <DevCard title="How to get the first one" note="Ask Claude to refresh the Developer page. It runs one check of your project folders and this page fills in.">
      <code style={{ fontFamily:DEV_MONO, fontSize:12.5, color:dev_ink() }}>node tools/dev-snapshot.mjs</code>
    </DevCard>
  </div>
);

/* ── The ledger rail: one segment per project ─────────────────────── */
const DevRail = ({ projects }) => {
  const sorted = projects.map(p => ({ p, k: nylaDevCore.projectState(p).key })).sort((a, b) => DEV_STATE_ORDER.indexOf(a.k) - DEV_STATE_ORDER.indexOf(b.k));
  const counts = {};
  sorted.forEach(x => { counts[x.k] = (counts[x.k] || 0) + 1; });
  return (
    <div style={{ marginBottom:22 }}>
      <div role="img" aria-label={DEV_STATE_ORDER.filter(k => counts[k]).map(k => `${counts[k]} ${DEV_STATE_WORDS[k]}`).join(', ')}
        style={{ display:'flex', gap:3, height:10 }}>
        {sorted.map(x => <span key={x.p.folder} title={`${x.p.name}: ${DEV_STATE_WORDS[x.k]}`} style={{ flex:1, background:dev_tone(x.k), borderRadius:2 }}/>)}
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'8px 22px', marginTop:12 }}>
        {DEV_STATE_ORDER.filter(k => counts[k]).map(k => (
          <span key={k} style={{ display:'inline-flex', alignItems:'baseline', gap:7, fontSize:12.5, color:dev_soft() }}>
            <DevDot tone={k}/>
            <b style={{ fontFamily:"'DM Serif Display',serif", fontWeight:400, fontSize:18, color:dev_ink() }}>{counts[k]}</b>{DEV_STATE_WORDS[k]}
          </span>
        ))}
      </div>
    </div>
  );
};

const dev_headline = s => {
  if (!s.projects) return 'No projects found';
  if (s.unsaved) return `${s.unsaved} ${s.unsaved === 1 ? 'project has' : 'projects have'} unsaved work`;
  if (s.unsent) return `${s.unsent} ${s.unsent === 1 ? 'project is' : 'projects are'} not on GitHub yet`;
  if (s.copiesOld) return `${s.copiesOld} task ${s.copiesOld === 1 ? 'copy has' : 'copies have'} been open too long`;
  if (s.unfinished) return 'Nothing at risk. A few loose ends';
  return 'Everything is saved and up to date';
};

const DevOverview = ({ snap }) => {
  const now = Date.now();
  const s = nylaDevCore.summary(snap, now);
  const list = nylaDevCore.attention(snap, now);
  const shown = list.slice(0, 8);
  return (
    <div>
      <DevHead snap={snap} title={dev_headline(s)}
        line={`${s.projects} projects, ${s.copies} task copies open, ${s.skills} skills installed.`}/>
      <DevRail projects={snap.projects}/>
      <DevCard title="Needs you" note={list.length ? 'Worst first. Unsaved work can be lost. The rest is tidying.' : null}
        right={list.length > shown.length ? <DevLink onClick={() => dev_go('Projects')}>See all {list.length}</DevLink> : null}>
        {shown.length === 0 && <div style={{ fontSize:13.5, color:dev_soft() }}>Nothing is waiting on you.</div>}
        {shown.map((x, i) => (
          <div key={i} style={{ display:'flex', alignItems:'baseline', gap:12, padding:'10px 0', borderTop: i ? `1px solid ${dev_line()}` : 'none', flexWrap:'wrap' }}>
            <div style={{ flex:'1 1 220px', minWidth:0 }}>
              <div style={{ fontSize:14, color:dev_ink(), fontWeight:500, overflowWrap:'anywhere' }}>{x.title}</div>
              <div style={{ fontSize:12.5, color:dev_soft(), marginTop:2 }}>{x.detail}</div>
            </div>
            <DevTag tone={x.kind}>{x.kind === 'old' ? 'Open too long' : x.kind === 'ready' ? 'Ready to put away' : DEV_STATE_WORDS[x.kind]}</DevTag>
          </div>
        ))}
      </DevCard>
      <DevCard title="Task copies" note="A task copy is a separate working copy made for one job. It should be merged or put away within 14 days."
        right={<DevLink onClick={() => dev_go('Projects')}>Open projects</DevLink>}>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'10px 28px' }}>
          {[[s.copies, 'open', 'open'], [s.copiesOld, 'open too long', 'old'], [s.copiesReady, 'ready to put away', 'ready']].map(([n, word, tone]) => (
            <span key={word} style={{ display:'inline-flex', alignItems:'baseline', gap:7, fontSize:12.5, color:dev_soft() }}>
              <DevDot tone={tone}/><b style={{ fontFamily:"'DM Serif Display',serif", fontWeight:400, fontSize:22, color:dev_ink() }}>{n}</b>{word}
            </span>
          ))}
        </div>
        {s.sessionCopies > 0 && <div style={{ fontSize:12, color:dev_soft(), marginTop:12 }}>Plus {s.sessionCopies} that Claude sessions made for themselves. Those clean up on their own.</div>}
      </DevCard>
      <DevCard title="Skills" note={`${s.skills} skills are installed on your Mac for Claude to use.`} right={<DevLink onClick={() => dev_go('Skills')}>See the list</DevLink>}/>
    </div>
  );
};

/* ── Projects ─────────────────────────────────────────────────────── */
const DevCopyRow = ({ c, now }) => {
  const st = nylaDevCore.copyState(c, now);
  return (
    <div style={{ display:'flex', alignItems:'baseline', gap:12, padding:'8px 0', borderTop:`1px solid ${dev_line()}`, flexWrap:'wrap' }}>
      <div style={{ flex:'1 1 220px', minWidth:0 }}>
        <div style={{ fontFamily:DEV_MONO, fontSize:12, color:dev_ink(), overflowWrap:'anywhere' }}>{c.folder}</div>
        <div style={{ fontSize:12, color:dev_soft(), marginTop:2 }}>{st.detail}{c.at ? `. Last save ${nylaDevCore.ago(c.at, now)}` : ''}</div>
      </div>
      <DevTag tone={st.key}>{st.label}</DevTag>
    </div>
  );
};

const DevProject = ({ p, copies, now, first }) => {
  const st = nylaDevCore.projectState(p);
  const [open, setOpen] = React.useState(false);
  const quiet = nylaDevCore.isQuiet(p, now);
  return (
    <div style={{ padding:'14px 0', borderTop: first ? 'none' : `1px solid ${dev_line()}` }}>
      <div style={{ display:'flex', alignItems:'baseline', gap:12, flexWrap:'wrap' }}>
        <div style={{ flex:'1 1 240px', minWidth:0 }}>
          <div style={{ fontSize:15, color:dev_ink(), fontWeight:500 }}>{p.name}</div>
          <div style={{ fontSize:12.5, color:dev_soft(), marginTop:3, lineHeight:1.5 }}>
            {st.detail}{p.files.length > 0 && st.key !== 'clean' ? <span>: <span style={{ fontFamily:DEV_MONO, fontSize:11.5, overflowWrap:'anywhere' }}>{p.files.join(', ')}</span></span> : ''}
          </div>
          <div style={{ fontSize:12, color:dev_soft(), marginTop:3, overflowWrap:'anywhere' }}>
            {p.last ? `Last save ${nylaDevCore.ago(p.last.at, now)}: ${p.last.subject}` : 'No saves yet'}{quiet ? ' (quiet for over a month)' : ''}
          </div>
        </div>
        <DevTag tone={st.key}>{st.label}</DevTag>
      </div>
      {copies.length > 0 && (
        <div style={{ marginTop:8 }}>
          <button onClick={() => setOpen(o => !o)} aria-expanded={open} style={{ background:'none', border:'none', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:12.5, color:dev_ink(),
            textDecoration:'underline', textDecorationColor:HUB_CHAMPAGNE, textUnderlineOffset:3 }}>
            {open ? 'Hide' : 'Show'} {copies.length} task {copies.length === 1 ? 'copy' : 'copies'}
          </button>
          {open && <div style={{ marginTop:8, paddingLeft:14, borderLeft:`2px solid ${HUB_CHAMPAGNE}66` }}>{copies.map(c => <DevCopyRow key={c.folder} c={c} now={now}/>)}</div>}
        </div>
      )}
    </div>
  );
};

const DevProjects = ({ snap }) => {
  const now = Date.now();
  const [only, setOnly] = React.useState(false);
  const s = nylaDevCore.summary(snap, now);
  const copiesOf = p => snap.copies.filter(c => c.where === 'open' && c.repo === p.name);
  const groups = nylaDevCore.byBusiness(snap.projects)
    .map(g => ({ ...g, projects: g.projects.filter(p => !only || nylaDevCore.projectState(p).key !== 'clean') }))
    .filter(g => g.projects.length);
  return (
    <div>
      <DevHead snap={snap} title="Projects" line={`${s.unfinished} of ${s.projects} have something unfinished. Grouped by business, unfinished first.`}/>
      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        <HubChip active={!only} onClick={() => setOnly(false)}>All</HubChip>
        <HubChip active={only} onClick={() => setOnly(true)}>Unfinished only</HubChip>
      </div>
      {groups.length === 0 && <DevCard><div style={{ fontSize:13.5, color:dev_soft() }}>Nothing unfinished. Everything is saved and on GitHub.</div></DevCard>}
      {groups.map(g => (
        <DevCard key={g.business} title={g.business}>
          {g.projects.map((p, i) => <DevProject key={p.folder} p={p} copies={copiesOf(p)} now={now} first={i === 0}/>)}
        </DevCard>
      ))}
    </div>
  );
};

/* ── Skills ───────────────────────────────────────────────────────── */
const DevSkills = ({ snap }) => {
  const [q, setQ] = React.useState('');
  const groups = nylaDevCore.groupSkills(snap.skills, q);
  const found = groups.reduce((n, g) => n + g.skills.length, 0);
  return (
    <div>
      <DevHead snap={snap} title="Skills" line="A skill is a set of saved instructions Claude follows for one kind of job. These are the ones installed on your Mac. The ones built into Claude are not listed."/>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search skills" aria-label="Search skills"
        style={{ width:'100%', maxWidth:360, boxSizing:'border-box', padding:'10px 14px', borderRadius:999, border:`1px solid ${dev_line()}`, background: hub_isDark() ? C.card : '#fffdfb',
          color:dev_ink(), fontFamily:'inherit', fontSize:13.5, marginBottom:16, outlineColor:HUB_CHAMPAGNE }}/>
      {found === 0 && <DevCard><div style={{ fontSize:13.5, color:dev_soft() }}>{snap.skills.length ? `No skill matches "${q}".` : 'No skills found on this Mac.'}</div></DevCard>}
      {groups.map(g => (
        <DevCard key={g.group} title={g.group} right={<span style={{ fontSize:12, color:dev_soft() }}>{g.skills.length}</span>}>
          {g.skills.map((sk, i) => (
            <div key={sk.name} style={{ padding:'9px 0', borderTop: i ? `1px solid ${dev_line()}` : 'none' }}>
              <div style={{ fontFamily:DEV_MONO, fontSize:12.5, color:dev_ink(), overflowWrap:'anywhere' }}>{sk.name}</div>
              {sk.about && <div style={{ fontSize:12.5, color:dev_soft(), marginTop:3, lineHeight:1.5 }}>{sk.about}</div>}
            </div>
          ))}
        </DevCard>
      ))}
    </div>
  );
};

const DeveloperPanel = ({ sub }) => {
  const snap = dev_useSnapshot();
  // Before & After reads its own files (js/dev-redesigns.jsx), no snapshot needed.
  if (sub === 'Before & After') return <DevRedesigns/>;
  if (!snap) return <DevNothing/>;
  if (sub === 'Projects') return <DevProjects snap={snap}/>;
  if (sub === 'Skills') return <DevSkills snap={snap}/>;
  return <DevOverview snap={snap}/>;
};
