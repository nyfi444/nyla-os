/* Quick Links (Favorites on Home), moved out of nyla-os.html on Dec 18 2026
   with no change in behavior. Loads before the main app script: the top
   level only declares names; React hooks and C are read at render time. */

/* ── Quick Links ────────────────────────────────────────────────────
   Yours to edit: add a link, remove one, nudge it left or right. Saved
   in nylaos_quick_links, so it syncs with everything else. */
const QUICK_LINKS = [
  { label:'Velaura',      url:'https://nyfi444.github.io/Veluera-dashboard/veluera-biz.html', emoji:'🌸' },
  { label:'Pinterest',    url:'https://pinterest.com',              emoji:'📌' },
  { label:'Spotify',      url:'https://spotify.com',                emoji:'🎵' },
  { label:'Claude',       url:'https://claude.ai',                  emoji:'✦'  },
  { label:'Canvas',       url:'https://canvas.instructure.com',     emoji:'🎓' },
  { label:'Google Docs',  url:'https://docs.google.com',            emoji:'📝' },
  { label:'Drive',        url:'https://drive.google.com',           emoji:'📁' },
  { label:'Sheets',       url:'https://sheets.google.com',          emoji:'📊' },
  { label:'Shopify',      url:'https://shopify.com',                emoji:'🛍️' },
];
const QL_KEY = 'nylaos_quick_links';
// Links added after launch. They're appended once to a saved list too, so
// someone who already edited their links still gets them (and can remove them).
const ADDED_QUICK_LINKS = [
  { key:'shq_biz_v1',  label:'Semester HQ OS',   url:'https://biz.semester-hq.com', emoji:'🗂️' },
  { key:'shq_site_v1', label:'Semester HQ Site', url:'https://semester-hq.com',     emoji:'🌐' },
  { key:'shq_app_v1',  label:'Semester HQ App',  url:'https://app.semester-hq.com', emoji:'🎓' },
];
const loadQuickLinks = () => {
  const saved = JSON.parse(localStorage.getItem(QL_KEY)||'null');
  let links = saved || QUICK_LINKS.map((l,i)=>({ ...l, id:i+1 }));
  const seen = JSON.parse(localStorage.getItem('nylaos_quick_links_added')||'[]');
  const fresh = ADDED_QUICK_LINKS.filter(l=>!seen.includes(l.key));
  if (fresh.length) {
    fresh.forEach((l,i)=>{ if (!links.some(x=>x.url.replace(/\/$/,'')===l.url)) links = [...links, { label:l.label, url:l.url, emoji:l.emoji, id:Date.now()+i }]; });
    localStorage.setItem(QL_KEY, JSON.stringify(links));
    localStorage.setItem('nylaos_quick_links_added', JSON.stringify([...seen, ...fresh.map(l=>l.key)]));
  }
  return links;
};
const normalizeUrl = u => { const t=u.trim(); if(!t) return ''; return /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`; };
const linkHost = u => { try { return new URL(u).hostname.replace(/^www\./,''); } catch(e) { return ''; } };

const QuickLinkIcon = ({ link, size=18 }) => {
  const [broken, setBroken] = useState(false);
  const host = linkHost(link.url);
  if (link.emoji || broken || !host) return <span style={{ fontSize:size-3, lineHeight:1 }}>{link.emoji||'🔗'}</span>;
  return <img src={`https://www.google.com/s2/favicons?domain=${host}&sz=64`} alt="" width={size} height={size} onError={()=>setBroken(true)} style={{ borderRadius:4 }}/>;
};

const QuickLinksBar = () => {
  const [links, setLinks] = useState(loadQuickLinks);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ label:'', url:'', emoji:'' });
  const save = l => { setLinks(l); localStorage.setItem(QL_KEY, JSON.stringify(l)); };
  const add = () => {
    const url = normalizeUrl(form.url);
    if (!url) { toast('Paste a link first','error'); return; }
    const label = form.label.trim() || linkHost(url) || 'Link';
    save([...links, { id:Date.now(), label, url, emoji:form.emoji.trim() }]);
    setForm({ label:'', url:'', emoji:'' });
    toast('Link added','success',1300);
  };
  const remove = id => save(links.filter(l=>l.id!==id));
  const move = (i, dir) => { const j=i+dir; if(j<0||j>=links.length) return; const n=[...links]; [n[i],n[j]]=[n[j],n[i]]; save(n); };
  const chipBase = { display:'inline-flex', alignItems:'center', gap:7, padding:'7px 14px', borderRadius:22, background:C.card,
    border:`0.5px solid ${C.border}`, color:C.text, fontSize:12.5, fontWeight:500, textDecoration:'none', transition:'all 0.15s',
    boxShadow:`0 2px 8px ${C.rose}0f` };
  // Not editing: one row of app-style icons, like Safari's Favorites; it scrolls sideways when there are many.
  if (!editing) return (
    <div style={{ marginBottom:14 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
        <div style={{ fontSize:13, color:C.textLight, fontWeight:600 }}>Favorites</div>
        <button onClick={()=>setEditing(true)} style={{ fontSize:13, color:C.rose, background:'none', border:'none', cursor:'pointer', fontFamily:'inherit', padding:'4px 2px' }}>{links.length ? 'Edit' : '+ Add a link'}</button>
      </div>
      <div className="no-scrollbar" style={{ display:'flex', gap:4, overflowX:'auto', margin:'0 -6px', padding:'2px 0 4px', WebkitOverflowScrolling:'touch' }}>
        {links.map(link => (
          <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" title={link.label} className="ql-tile"
            style={{ width:62, flexShrink:0, display:'flex', flexDirection:'column', alignItems:'center', gap:5, textDecoration:'none', padding:'4px 0' }}>
            <span className="ql-icon" style={{ width:44, height:44, borderRadius:12, display:'grid', placeItems:'center', background:C.card, border:`0.5px solid ${C.border}`, boxShadow:`0 1px 2px rgba(64,24,40,.05), 0 4px 12px ${C.rose}10` }}><QuickLinkIcon link={link} size={23}/></span>
            <span style={{ fontSize:10.5, color:C.text, maxWidth:60, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{link.label}</span>
          </a>
        ))}
      </div>
    </div>
  );
  return (
    <div style={{ marginBottom:22 }}>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' }}>
        {links.map((link,i) => editing ? (
          <span key={link.id} style={{ ...chipBase, paddingRight:6, borderStyle:'dashed' }}>
            <button onClick={()=>move(i,-1)} disabled={i===0} title="Move left" style={{ background:'none', border:'none', color:C.textMuted, cursor:'pointer', fontSize:11, padding:0, opacity:i===0?.3:1 }}>‹</button>
            <QuickLinkIcon link={link}/>{link.label}
            <button onClick={()=>move(i,1)} disabled={i===links.length-1} title="Move right" style={{ background:'none', border:'none', color:C.textMuted, cursor:'pointer', fontSize:11, padding:0, opacity:i===links.length-1?.3:1 }}>›</button>
            <button onClick={()=>remove(link.id)} title={`Remove ${link.label}`} style={{ width:20, height:20, borderRadius:'50%', border:'none', background:`${C.rose}20`, color:C.rose, cursor:'pointer', fontSize:12, lineHeight:1 }}>×</button>
          </span>
        ) : (
          <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" style={chipBase}
            onMouseEnter={e=>{e.currentTarget.style.transform='translateY(-2px)';e.currentTarget.style.borderColor=C.rose;}}
            onMouseLeave={e=>{e.currentTarget.style.transform='none';e.currentTarget.style.borderColor=C.border;}}>
            <QuickLinkIcon link={link}/>{link.label}
          </a>
        ))}
        <button onClick={()=>setEditing(e=>!e)} style={{ ...chipBase, cursor:'pointer', background: editing?C.rose:'transparent', color: editing?'#fff':C.textLight, boxShadow:'none', borderStyle: editing?'solid':'dashed' }}>
          {editing ? '✓ Done' : links.length ? '✎ Edit links' : '+ Add a link'}
        </button>
      </div>
      {editing && (
        <Card className="fade-in" style={{ marginTop:12, padding:'12px 14px', display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' }}>
          <input value={form.emoji} onChange={e=>setForm(f=>({...f,emoji:e.target.value}))} placeholder="🙂" maxLength={4} title="Emoji (optional — otherwise the site's icon)"
            style={{ width:48, textAlign:'center', padding:'8px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, fontSize:14 }}/>
          <input value={form.label} onChange={e=>setForm(f=>({...f,label:e.target.value}))} placeholder="Name"
            style={{ width:140, padding:'8px 12px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.text, fontSize:13, fontFamily:'inherit' }}/>
          <input value={form.url} onChange={e=>setForm(f=>({...f,url:e.target.value}))} onKeyDown={e=>e.key==='Enter'&&add()} placeholder="Link, e.g. notion.so"
            style={{ flex:1, minWidth:180, padding:'8px 12px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.text, fontSize:13, fontFamily:'inherit' }}/>
          <button onClick={add} style={{ padding:'8px 18px', borderRadius:10, background:C.rose, color:'#fff', border:'none', fontSize:13, cursor:'pointer' }}>Add link</button>
        </Card>
      )}
    </div>
  );
};
