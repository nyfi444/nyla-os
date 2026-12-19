/* ── Shell: sync button, search, top bar and sidebar ─────────────────
   Moved out of nyla-os.html on Dec 19, 2026 (no behavior change) so the
   app's frame can be redesigned in its own file.

   Exports (top-level names, shared with the main script)
     SyncButton, searchIndex, GlobalSearch, TopBar, NAV_GROUPS, navBadge,
     useRailLabels, LeftSidebar

   Loads before the main app script: the top level only declares names.
   Everything they use (C, NAV, Ico, icons, toast...) is read when they
   render, after the main script has run. */
/* ── Top Bar ────────────────────────────────────────────────────── */
const SyncButton = () => {
  const sync = useSyncStatus();
  const online = useOnlineStatus();
  const [open, setOpen] = useState(false);
  const effStatus = sync.user && !online ? 'offline' : sync.status;
  const dotColor = effStatus==='conflict'?'#F4A261'
    :effStatus==='synced'?'#68c97a'
    :effStatus==='syncing'?C.accent
    :effStatus==='error'?'#e57373'
    :effStatus==='offline'?C.textMuted:C.border;
  const label = effStatus==='conflict'?'Conflict'
    :effStatus==='syncing'?'Saving…'
    :effStatus==='synced'?'Saved'
    :effStatus==='offline'?'Offline'
    :effStatus==='error'?'Sync Failed':'Sync';
  return (
    <div style={{position:'relative'}}>
      <button onClick={()=>setOpen(o=>!o)}
        title={sync.user?`Signed in as ${sync.user.email}`:'Enable cross-device sync'}
        style={{display:'flex',alignItems:'center',gap:6,height:34,padding:'0 10px',borderRadius:10,fontFamily:'inherit',
          background:effStatus==='conflict'?'#F4A26125':'transparent',border:'none',cursor:'pointer',fontSize:12.5,color:C.textLight}}>
        <span style={{width:7,height:7,borderRadius:'50%',background:dotColor,flexShrink:0,
          boxShadow:effStatus==='syncing'?`0 0 5px ${C.accent}`:undefined}}/>
        {label}
      </button>
      {open && (
        <div onClick={e=>e.stopPropagation()}
          style={{position:'absolute',right:0,top:44,background:C.cream,border:`0.5px solid ${C.border}`,
            borderRadius:14,padding:'18px 20px',boxShadow:'0 6px 28px rgba(0,0,0,0.13)',width:260,zIndex:300}}>
          {sync.user && effStatus==='conflict' ? (
            <>
              <div style={{fontFamily:"'DM Serif Display',serif",fontSize:15,color:'#F4A261',marginBottom:8}}>Sync conflict</div>
              <div style={{fontSize:12.5,color:C.textMuted,marginBottom:16,lineHeight:1.6}}>
                Another device saved changes while this one had unsaved edits. Choose which version to keep — whichever you don't pick will be overwritten.
              </div>
              <button onClick={()=>{resolveConflictKeepLocal();setOpen(false);}}
                style={{width:'100%',padding:'9px',borderRadius:9,background:C.rose,color:'#fff',
                  border:'none',cursor:'pointer',fontSize:13,marginBottom:6}}>Keep this device's changes</button>
              <button onClick={()=>{if(window.confirm('Discard this device\'s unsaved changes and load the other device\'s version?')){resolveConflictUseCloud();setOpen(false);}}}
                style={{width:'100%',padding:'9px',borderRadius:9,background:C.pinkLight,color:C.rose,
                  border:`0.5px solid ${C.border}`,cursor:'pointer',fontSize:13}}>Use the other device's version</button>
            </>
          ) : sync.user ? (
            <>
              <div style={{fontSize:11.5,color:C.textMuted,marginBottom:3}}>Signed in as</div>
              <div style={{fontSize:13,color:C.text,fontWeight:500,marginBottom:16,wordBreak:'break-all'}}>{sync.user.email}</div>
              {!online && <div style={{fontSize:11.5,color:C.textMuted,marginBottom:12,lineHeight:1.5}}>You're offline — changes are saved on this device and will sync once you're back online.</div>}
              <div style={{fontSize:11,color:C.textMuted,marginBottom:12,lineHeight:1.5}}>Moodboard & Brand mood images stay on this device only — they don't sync (cloud storage has a size limit). Everything else does.</div>
              {_canMerge() ? (
                <>
                  <div style={{fontSize:11,color:C.textMuted,marginBottom:12,lineHeight:1.5}}>Your devices are merged, not overwritten. If two of them change the very same thing, the newer one wins and the other is kept in Settings, Backup & Restore.</div>
                  <button onClick={()=>{_lastSyncFailReason=null;_cloudLoad(true);setOpen(false);}}
                    style={{width:'100%',padding:'9px',borderRadius:9,background:C.rose,color:'#fff',
                      border:'none',cursor:'pointer',fontSize:13,marginBottom:6}}>⟳ Sync now</button>
                </>
              ) : (
                <>
                  <button onClick={()=>{_lastSyncFailReason=null;cloudSave();setOpen(false);}}
                    style={{width:'100%',padding:'9px',borderRadius:9,background:C.rose,color:'#fff',
                      border:'none',cursor:'pointer',fontSize:13,marginBottom:6}}>↑ Push — save to cloud</button>
                  <button onClick={()=>{_cloudLoad(true);setOpen(false);}}
                    style={{width:'100%',padding:'9px',borderRadius:9,background:C.pinkLight,color:C.rose,
                      border:`0.5px solid ${C.border}`,cursor:'pointer',fontSize:13,marginBottom:6}}>↓ Pull — load from cloud</button>
                </>
              )}
              <button onClick={()=>{fbSignOut();setOpen(false);}}
                style={{width:'100%',padding:'9px',borderRadius:9,background:`${C.pink}80`,
                  color:C.rose,border:'none',cursor:'pointer',fontSize:13}}>Sign out</button>
            </>
          ) : (
            <>
              <div style={{fontFamily:"'DM Serif Display',serif",fontSize:15,color:C.rose,marginBottom:8}}>Cross-device sync</div>
              <div style={{fontSize:12.5,color:C.textMuted,marginBottom:16,lineHeight:1.6}}>
                Sign in with Google to keep your tasks, calendar, notebook and everything else in sync across your laptop and phone.
              </div>
              <button onClick={()=>{signInWithGoogle();setOpen(false);}}
                style={{width:'100%',padding:'10px',borderRadius:9,background:C.rose,color:'#fff',
                  border:'none',cursor:'pointer',fontSize:13,fontWeight:500}}>Sign in with Google</button>
              {!FB_CONFIG.apiKey&&<div style={{fontSize:11,color:'#e57373',marginTop:10,lineHeight:1.5}}>
                Firebase config not filled in yet.
              </div>}
            </>
          )}
        </div>
      )}
    </div>
  );
};

/* ── Search everything (⌘K / Ctrl+K) ─────────────────────────────── */
const searchIndex = () => {
  const L = k => { try { return JSON.parse(localStorage.getItem(k)||'[]'); } catch(e) { return []; } };
  const out = [];
  NAV.filter(n => navShown(n.id)).forEach(n => { out.push({ kind:'Section', icon:'↗', title:n.label, go:()=>window._navigateTo(n.id) });
    n.sub.filter(x=>x!=='Recently Deleted').forEach(sub => out.push({ kind:'Section', icon:'↗', title:`${n.label} › ${sub}`, go:()=>window._navigateTo(n.id, sub) })); });
  L('nylaos_tasks').filter(t=>t.source!=='calendar').forEach(t => out.push({ kind:'Task', icon:t.done?'✓':'○', title:t.text, sub:[t.calendarDate&&prettyDue(t.calendarDate)?.label, t.done&&'done', t.notes].filter(Boolean).join(' · '), body:t.notes, go:()=>window._navigateTo('tasks', t.done?'Completed':t.calendarDate&&t.calendarDate<=toDateKey()?'Today':t.calendarDate?'Upcoming':'All Tasks') }));
  L('nylaos_events').forEach(e => out.push({ kind:'Event', icon:'', title:e.text, sub:[e.date, e.time&&fmtTime(e.time), e.location].filter(Boolean).join(' · '), go:()=>{ window._calendarFocus = e.date; window._navigateTo('calendar','Monthly'); } }));
  L('nylaos_tasks').filter(t=>t.source==='calendar').forEach(e => out.push({ kind:'Event', icon:'', title:e.text, sub:e.calendarDate, go:()=>{ window._calendarFocus = e.calendarDate; window._navigateTo('calendar','Monthly'); } }));
  L('nylaos_goals').forEach(g => out.push({ kind:'Goal', icon:'', title:g.title, sub:`${g.progress||0}%${g.venture?` · ${g.venture}`:''}`, body:g.description, go:()=>window._navigateTo('goals', g.periodType==='quarterly'?'Quarterly':g.periodType==='monthly'?'Monthly':'Yearly') }));
  L('nylaos_ideas').forEach(i => out.push({ kind:'Idea', icon:'', title:i.title||i.text||'Idea', body:_htmlToText(i.content||i.description||''), go:()=>{ localStorage.setItem('nylaos_idea_open_request', String(i.id)); window._navigateTo('ideas'); } }));
  L('nylaos_nb_pages').forEach(pg => out.push({ kind:'Note', icon:'', title:pg.name||'Untitled page', body:_htmlToText(pg.content||''), go:()=>{ localStorage.setItem('nylaos_nb_open_request', String(pg.id)); window._navigateTo('notebook'); } }));
  L('nylaos_shopping_list').forEach(i => out.push({ kind:'Shopping', icon:'', title:i.text, go:()=>window._navigateTo('lists','Shopping List') }));
  return out;
};

const GlobalSearch = ({ onClose }) => {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const index = React.useMemo(searchIndex, []);
  const needle = q.trim().toLowerCase();
  const results = React.useMemo(() => {
    if (!needle) return index.filter(r=>r.kind==='Task' && r.icon==='○').slice(0,6).concat(index.filter(r=>r.kind==='Section' && !r.title.includes('›')).slice(0,8));
    const words = needle.split(/\s+/);
    return index.map(r => {
      const t = (r.title||'').toLowerCase(), b = `${r.sub||''} ${r.body||''}`.toLowerCase();
      if (!words.every(w => t.includes(w) || b.includes(w))) return null;
      const score = (t.startsWith(needle)?0:t.includes(needle)?1:2) + (r.kind==='Section'?0.5:0);
      let snippet = '';
      if (!t.includes(words[0]) && b.includes(words[0])) { const at = b.indexOf(words[0]); snippet = '…'+`${r.sub||''} ${r.body||''}`.slice(Math.max(0,at-40), at+80).trim()+'…'; }
      return { ...r, score, snippet };
    }).filter(Boolean).sort((a,b)=>a.score-b.score).slice(0,40);
  }, [needle, index]);
  useEffect(()=>setIdx(0),[needle]);
  const pick = r => { if (!r) return; onClose(); setTimeout(r.go, 0); };
  return (
    <div onClick={onClose} style={{ position:'fixed', inset:0, zIndex:9995, background:'rgba(30,12,24,.35)', backdropFilter:'blur(4px)', display:'flex', justifyContent:'center', alignItems:'flex-start', padding:'10vh 14px' }}>
      <div onClick={e=>e.stopPropagation()} className="fade-in" style={{ width:'100%', maxWidth:620, background:C.cream, borderRadius:20, border:`0.5px solid ${C.border}`, boxShadow:'0 30px 70px rgba(0,0,0,.28)', overflow:'hidden' }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, padding:'14px 18px', borderBottom:`0.5px solid ${C.border}` }}>
          <Ico d={icons.search} size={18} active/>
          <input autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="Search tasks, notes, ideas, goals, posts…"
            onKeyDown={e=>{ if(e.key==='ArrowDown'){ e.preventDefault(); setIdx(i=>Math.min(results.length-1,i+1)); } if(e.key==='ArrowUp'){ e.preventDefault(); setIdx(i=>Math.max(0,i-1)); } if(e.key==='Enter') pick(results[idx]); if(e.key==='Escape') onClose(); }}
            style={{ flex:1, border:'none', background:'transparent', fontSize:16, color:C.text, fontFamily:'inherit' }}/>
          <span style={{ fontSize:10.5, color:C.textMuted, border:`0.5px solid ${C.border}`, borderRadius:6, padding:'2px 6px' }}>esc</span>
        </div>
        <div style={{ maxHeight:'55vh', overflowY:'auto', padding:6 }}>
          {!needle && <div style={{ fontSize:10.5, color:C.textMuted, textTransform:'uppercase', letterSpacing:.8, padding:'8px 12px 4px' }}>Open tasks & sections</div>}
          {needle && results.length===0 && <div style={{ padding:'28px', textAlign:'center', fontSize:13, color:C.textMuted }}>Nothing matches “{q}”.</div>}
          {results.map((r,i)=>(
            <div key={i} onMouseEnter={()=>setIdx(i)} onClick={()=>pick(r)} style={{ display:'flex', alignItems:'center', gap:12, padding:'9px 12px', borderRadius:12, cursor:'pointer', background: i===idx?`${C.pink}90`:'transparent' }}>
              <span style={{ width:28, textAlign:'center', fontSize:15 }}>{r.icon}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:13.5, color:C.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.title}</div>
                {(r.snippet || r.sub) && <div style={{ fontSize:11.5, color:C.textMuted, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.snippet || r.sub}</div>}
              </div>
              <span style={{ fontSize:10.5, color:C.textMuted }}>{r.kind}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const TopBar = ({ activeNav, activeSub, scrolled }) => {
  const isMobile = useIsMobile();
  const [showSearch, setShowSearch] = useState(false);
  useEffect(()=>{
    const fn = e => { if ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='k') { e.preventDefault(); setShowSearch(v=>!v); } };
    window.addEventListener('keydown', fn); return ()=>window.removeEventListener('keydown', fn);
  },[]);
  const item = NAV.find(n=>n.id===activeNav);
  // Toolbar buttons are plain icons, like a Mac or iPhone toolbar: no box until you point at them.
  const iconBtn = { width:36, height:36, borderRadius:10, background:'transparent', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', fontSize:16, color:C.textLight, flexShrink:0, transition:'background .12s' };
  const hov = { onMouseEnter:e=>e.currentTarget.style.background=_dk?'rgba(255,255,255,.07)':`${C.rose}12`, onMouseLeave:e=>e.currentTarget.style.background='transparent' };
  const darkToggle = (
    <button {...hov} onClick={()=>{
      const ap=JSON.parse(localStorage.getItem('nylaos_appearance')||'{}');
      ap.darkMode=!ap.darkMode;
      localStorage.setItem('nylaos_appearance',JSON.stringify(ap));
      toast(ap.darkMode?'Dark mode on ☾':'Light mode on ☼','info',1800);
      setTimeout(()=>location.reload(),400);
    }} title={_dk?'Light mode':'Dark mode'} aria-label={_dk?'Light mode':'Dark mode'} style={iconBtn}>{_dk?'☼':'☾'}</button>
  );
  const bar = {
    flexShrink:0, zIndex:20, transition:'background .2s, border-color .2s',
    background: scrolled ? (_dk?'rgba(28,21,32,.82)':'rgba(253,250,247,.82)') : C.cream,
    backdropFilter: scrolled ? 'saturate(1.6) blur(16px)' : 'none', WebkitBackdropFilter: scrolled ? 'saturate(1.6) blur(16px)' : 'none',
    borderBottom:`0.5px solid ${scrolled ? C.border : 'transparent'}`,
  };
  if (isMobile) return (
    <div style={{ ...bar, height:52, display:'grid', gridTemplateColumns:'1fr auto 1fr', alignItems:'center', padding:'0 8px' }}>
      <div style={{ display:'flex', justifyContent:'flex-start', minWidth:0 }}><SyncButton /></div>
      <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:18, color:C.rose, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:'52vw', textAlign:'center' }}>{item?.label}</div>
      <div style={{ display:'flex', justifyContent:'flex-end', gap:2 }}>
        {showSearch && <GlobalSearch onClose={()=>setShowSearch(false)}/>}
        <CoachTopButton compact/>
        <button onClick={()=>setShowSearch(s=>!s)} aria-label="Search everything" style={iconBtn}><Ico d={icons.search} size={19} active={showSearch} /></button>
        {darkToggle}
      </div>
    </div>
  );
  return (
    <div style={{ ...bar, height:52, display:'flex', alignItems:'center', gap:8, padding:'0 20px 0 28px' }}>
      <div style={{ minWidth:0, marginRight:'auto', display:'flex', alignItems:'baseline', gap:9, whiteSpace:'nowrap', overflow:'hidden' }}>
        <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:19, color:C.rose }}>{item?.label}</span>
      </div>
      {showSearch && <GlobalSearch onClose={()=>setShowSearch(false)}/>}
      <button onClick={()=>setShowSearch(s=>!s)} title="Search everything (⌘K)"
        style={{ height:34, width:230, borderRadius:10, border:'none', cursor:'pointer', display:'flex', alignItems:'center', gap:8, padding:'0 10px', fontFamily:'inherit', fontSize:13, color:C.textMuted, flexShrink:1, minWidth:120,
          background: _dk ? 'rgba(255,255,255,.06)' : `${C.rose}0d` }}>
        <Ico d={icons.search} size={15} active={showSearch} />
        <span style={{ flex:1, textAlign:'left' }}>Search</span>
        <span style={{ fontSize:11, color:C.textMuted }}>{/Mac|iPhone|iPad/.test(navigator.platform)?'⌘K':'Ctrl K'}</span>
      </button>
      <CoachTopButton/>
      <QuickAdd variant="bar"/>
      <SyncButton />
      {darkToggle}
    </div>
  );
};

/* ── Sidebars ───────────────────────────────────────────────────── */
// University was removed from the nav (Sept 2026, at Nyla's request). Its data keys
// (nylaos_courses, nylaos_assignments…) are kept untouched, and the University
// components are still in this file but nothing can open them.
// People, Social Media and Reflect (Close the Day, Weekly Review, Patterns) were removed from the nav
// on Oct 13, 2026, at Nyla's request, the same way University was: their data keys stay untouched.
// Reflect is still unrouted from the nav. People, Social Media (inside Content Studio) and University
// (inside School, js/university.jsx) are back as of Nov 30, 2026.
// Nov 30, 2026: Coach leads the sidebar (js/coach-*.jsx). People came back as People & Network, and
// Social Media came back inside Content Studio, alongside six new hubs (see js/hubs-core.js).
// Dec 19, 2026: Nyla hid Brand Vault, Content Studio, People & Network, School and
// Learning Library ("items im not really using"). Their data and components stay;
// take an id out of NAV_HIDDEN to bring a page back.
const NAV_HIDDEN = ['brand','studio','people','school','learning'];
const navShown = id => !NAV_HIDDEN.includes(id);
const NAV_GROUPS = [['coach'], ['home','plan','calendar','tasks','lists'], ['notebook','vault','ideas','goals'], ['people','radar','studio','money','brand'], ['school','learning'], ['wellness','period','cosmic'], ['agents','dev']]
  .map(g => g.filter(navShown)).filter(g => g.length);

// Little counts beside sub-pages, so you can see what's waiting without clicking.
const navBadge = (navId, sub) => {
  try {
    const today = toDateKey();
    if (navId==='tasks') {
      const open = JSON.parse(localStorage.getItem('nylaos_tasks')||'[]').filter(t=>t.source!=='calendar' && !t.done);
      if (sub==='Today') { const n = open.filter(t=>t.calendarDate && t.calendarDate<=today).length; return n ? { n, hot: open.some(t=>t.calendarDate && t.calendarDate<today) } : null; }
      if (sub==='Upcoming') { const n = open.filter(t=>t.calendarDate && t.calendarDate>today).length; return n ? { n } : null; }
      if (sub==='All Tasks') return open.length ? { n:open.length } : null;
      if (sub==='To Do List') { const n = open.filter(t=>t.status==='progress').length; return n ? { n, label:'doing' } : null; }
    }
    if (navId==='calendar' && sub==='Agenda') {
      const n = JSON.parse(localStorage.getItem('nylaos_events')||'[]').filter(e=>e.date===today).length;
      return n ? { n, label:'today' } : null;
    }
    if (navId==='lists') {
      if (sub==='Shopping List') { const n = JSON.parse(localStorage.getItem('nylaos_shopping_list')||'[]').filter(i=>!i.done).length; return n ? { n } : null; }
      if (sub==='Habits') { const hs = JSON.parse(localStorage.getItem('nylaos_habits')||'null') || DEFAULT_HABITS.map((h,i)=>({id:i+1})); const log = JSON.parse(localStorage.getItem('nylaos_habit_log')||'{}'); const left = hs.filter(h=>!log[`${h.id}_${today}`]).length; return left ? { n:left, label:'left' } : null; }
    }
    if ((navId==='social'||navId==='studio') && sub==='Pipeline') { const n = JSON.parse(localStorage.getItem('nylaos_social_content')||'[]').filter(c=>c.status!=='Posted' && c.status!=='Idea').length; return n ? { n } : null; }
  } catch(e) {}
  return null;
};

// One sidebar, like Mail or Notes: every section on the left, and the open
// section shows its pages right underneath it (this replaced the icon rail +
// second menu column, Oct 2026). Settings is the last group. The toggle at the
// bottom folds it to icons only, kept per device (nyla_ prefix, so it doesn't
// sync); then the pages show as tabs at the top of the page instead.
const useRailLabels = () => {
  const [labels, setLabels] = useState(()=>{
    try { const v = localStorage.getItem('nyla_rail_labels'); return v ? v==='1' : window.innerWidth>=1100; } catch(e) { return true; }
  });
  const toggle = () => setLabels(v=>{ const next = !v; try { localStorage.setItem('nyla_rail_labels', next?'1':'0'); } catch(e) {} return next; });
  return [labels, toggle];
};

const LeftSidebar = ({ activeNav, onNavSelect, activeSub, onSubSelect, labels, onToggleLabels }) => {
  const [, tick] = useState(0);
  useEffect(()=>{ const t = setInterval(()=>tick(x=>x+1), 4000); return ()=>clearInterval(t); },[]);
  // Icon-only buttons keep their hover tooltip; labelled rows don't need one.
  const tip = text => labels ? {} : { className:'rail-btn', 'data-tip':text };
  const selBg = _dk ? `${C.rose}2b` : `${C.rose}17`;
  const hoverBg = _dk ? `${C.rose}18` : `${C.rose}0b`;
  const hover = active => ({
    onMouseEnter: e=>{ if(!active) e.currentTarget.style.background=hoverBg; },
    onMouseLeave: e=>{ if(!active) e.currentTarget.style.background='transparent'; },
  });
  const SubRow = ({ item, sub }) => {
    const active = activeSub===sub; const trash = sub==='Recently Deleted';
    const badge = !trash && navBadge(item.id, sub);
    return (
      <button onClick={()=>onSubSelect(sub)} {...hover(active)}
        style={{ width:'100%', height:28, display:'flex', alignItems:'center', gap:8, padding:'0 10px 0 41px', borderRadius:9, border:'none', cursor:'pointer', textAlign:'left', flexShrink:0,
          background: active ? selBg : 'transparent', color: active ? C.rose : trash ? C.textMuted : C.textLight, fontSize:13, fontWeight: active?600:400, fontFamily:'inherit', transition:'background .12s' }}>
        <span style={{ flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{sub}</span>
        {badge && <span style={{ fontSize:11, fontVariantNumeric:'tabular-nums', flexShrink:0, color: badge.hot ? '#c65454' : C.textMuted, fontWeight: badge.hot?600:400 }}>{badge.n}</span>}
      </button>
    );
  };
  const NavBtn = ({ item }) => {
    const active = activeNav === item.id;
    const open = labels && active && item.sub.length > 1;
    return (
      <>
        <button onClick={()=>onNavSelect(item.id)} aria-label={item.label} aria-current={active?'page':undefined} {...tip(item.label)} {...hover(active)}
          style={{ width: labels?'100%':44, height: labels?32:44, borderRadius: labels?10:13, flexShrink:0, display:'flex', alignItems:'center', justifyContent: labels?'flex-start':'center', gap:11, padding: labels?'0 10px':0, cursor:'pointer', border:'none', fontFamily:'inherit',
            background: active && !open ? selBg : 'transparent', transition:'background .12s' }}>
          <Ico d={icons[item.id]} size={19} active={active} />
          {labels && <span style={{ flex:1, textAlign:'left', fontSize:13.5, fontWeight: active?600:500, color: active?C.rose:C.text, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{item.label}</span>}
        </button>
        {open && <div style={{ display:'flex', flexDirection:'column', gap:1, margin:'1px 0 6px' }}>{item.sub.map(s=><SubRow key={s} item={item} sub={s}/>)}</div>}
      </>
    );
  };
  const groups = [...NAV_GROUPS, ['settings']];
  const col = { display:'flex', flexDirection:'column', alignItems: labels?'stretch':'center', gap:2 };
  return (
    <div style={{ ...col, width: labels?236:68, transition:'width .2s ease', background:C.sidebarBg, borderRight:`0.5px solid ${C.border}`, padding: labels?'16px 10px 10px':'16px 0 10px', flexShrink:0, overflow:'hidden' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent: labels?'flex-start':'center', gap:10, margin:'0 0 14px', paddingLeft: labels?6:0, flexShrink:0 }}>
        <button onClick={()=>onNavSelect('home')} aria-label="Home" style={{ width:34, height:34, borderRadius:11, border:'none', cursor:'pointer', position:'relative', flexShrink:0,
          background:`${C.rose}`, color:'#fff', fontFamily:"'DM Serif Display',serif", fontSize:16, boxShadow:`0 4px 12px ${C.rose}40` }}>
          N<span style={{ position:'absolute', top:3, right:5, fontSize:7 }}>✦</span>
        </button>
        {labels && <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:19, color:C.rose, whiteSpace:'nowrap', flex:1 }}>Nyla OS</span>}
      </div>
      {/* Negative margin + matching padding so focus rings aren't clipped by the scroll box. */}
      <div className="no-scrollbar" style={{ ...col, flex:1, minHeight:0, overflowY:'auto', overflowX:'hidden', margin: labels?'0 -10px':0, padding: labels?'0 10px 8px':'0 0 8px', alignSelf:'stretch' }}>
        {groups.map((g,gi)=>(
          <React.Fragment key={gi}>
            {gi>0 && <div style={{ height: labels?12:10, flexShrink:0 }}/>}
            {g.map(id=>{ const item = NAV.find(n=>n.id===id); return item ? <NavBtn key={id} item={item}/> : null; })}
          </React.Fragment>
        ))}
      </div>
      <button onClick={onToggleLabels} aria-label={labels?'Show icons only':'Show the full menu'} {...tip('Show the full menu')} {...hover(false)}
        style={{ marginTop:6, flexShrink:0, height:32, width: labels?'100%':44, borderRadius:10, border:'none', background:'transparent', color:C.textMuted, cursor:'pointer', fontSize:12.5, display:'flex', alignItems:'center', justifyContent: labels?'flex-start':'center', gap:10, padding: labels?'0 10px':0, fontFamily:'inherit' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>
        {labels && 'Icons only'}
      </button>
    </div>
  );
};
