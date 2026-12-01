/* ── Goals + Dream Life Blueprint (Goals section) ─────────────────────
   Moved out of nyla-os.html on Nov 30, 2026, unchanged, so the main file
   shrinks (AGENTS.md: leave it smaller). The Life Coach builds on these:
   dreams link to goals by dreamId, and goals keep milestones and linked tasks.
   Storage: nylaos_goals, nylaos_tasks (goalId), nylaos_blueprint.
   Loads before the main app script: top level only defines names; the
   bodies use app globals (C, toast, Card...) after the app has loaded. */
/* ── Goals ──────────────────────────────────────────────────────── */
const GOAL_CATEGORIES = ['Personal','Business','Health','Financial','Creative','Spiritual','Education'];
const GOAL_CAT_COLORS = {
  Personal:'#F2C4CE', Business:'#E8E0F5', Health:'#C8E6C9',
  Financial:'#FFF9C4', Creative:'#FFE0B2', Spiritual:'#E1BEE7', Education:'#B3E5FC',
};
const GOAL_CAT_INK = { Personal:'#c4607a', Business:'#7b5ea7', Health:'#4f9d8a', Financial:'#b08a2e', Creative:'#d0843e', Spiritual:'#9a5bb0', Education:'#4a8ec4' };
const GOAL_CAT_EMOJI = { Personal:'✦', Business:'💼', Health:'🌿', Financial:'💰', Creative:'🎨', Spiritual:'🔮', Education:'📚' };

// Progress comes from milestones if there are any. Otherwise a percentage you
// set by hand wins (older goals with a saved % count as hand-set); failing that,
// linked tasks fill it in.
const goalIsManual = g => !(g.milestones||[]).length && (g.manualProgress===true || (g.manualProgress===undefined && (g.progress||0)>0));
const goalProgress = (g, tasks) => {
  const ms = g.milestones||[];
  if (ms.length) return Math.round(ms.filter(m=>m.done).length/ms.length*100);
  if (goalIsManual(g)) return Math.max(0, Math.min(100, g.progress||0));
  const linked = tasks.filter(t=>t.goalId===g.id);
  if (linked.length) return Math.round(linked.filter(t=>t.done).length/linked.length*100);
  return Math.max(0, Math.min(100, g.progress||0));
};
const goalPeriodLabel = g => {
  const pt = g.periodType||'yearly', v = g.periodValue||'';
  if (pt==='monthly') { const [yy,mm] = v.split('-'); return `${MONTHS[parseInt(mm)-1]||''} ${yy||''}`.trim(); }
  if (pt==='quarterly') { const [yy,q] = v.split('-'); return `${q} ${yy}`; }
  return v || String(new Date().getFullYear());
};

const ProgressRing = ({ pct, size=54, stroke=5, color }) => {
  const r = (size-stroke)/2, c = 2*Math.PI*r;
  return (
    <svg width={size} height={size} style={{ flexShrink:0 }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={`${C.pink}90`} strokeWidth={stroke}/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={pct>=100?'#4f9d8a':(color||C.rose)} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c*(1-pct/100)} transform={`rotate(-90 ${size/2} ${size/2})`} style={{ transition:'stroke-dashoffset .5s' }}/>
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size*0.25} fontWeight="600" fill={C.text}>{pct>=100?'✓':`${pct}%`}</text>
    </svg>
  );
};

const GoalEditor = ({ initial, onSave, onClose, onDelete }) => {
  const now = new Date();
  const [form, setForm] = useState(()=>({ title:'', description:'', targetDate:'', category:'', progress:0, periodType:'yearly', periodValue:String(now.getFullYear()), milestones:[], venture:'', ...initial }));
  const [ms, setMs] = useState('');
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const ventures = [...VENTURES, ...JSON.parse(localStorage.getItem('nylaos_extra_ventures')||'[]')];
  const setType = pt => {
    const y = now.getFullYear();
    set('periodType', pt);
    set('periodValue', pt==='yearly' ? String(y) : pt==='quarterly' ? `${y}-Q${Math.floor(now.getMonth()/3)+1}` : `${y}-${String(now.getMonth()+1).padStart(2,'0')}`);
  };
  const addMs = () => { if(!ms.trim()) return; set('milestones', [...(form.milestones||[]), { id:Date.now(), text:ms.trim(), done:false }]); setMs(''); };
  return (
    <Modal onClose={onClose} width={600}>
      <div style={{ padding:'20px 24px 8px', display:'flex', gap:10, alignItems:'center' }}>
        <span style={{ fontSize:22 }}>{GOAL_CAT_EMOJI[form.category]||'🎯'}</span>
        <input autoFocus={!initial?.id} value={form.title} onChange={e=>set('title',e.target.value)} placeholder="What do you want to achieve?"
          style={{ flex:1, border:'none', background:'transparent', fontFamily:"'DM Serif Display',serif", fontSize:23, color:C.rose }}/>
        <button onClick={onClose} style={{ background:'none', border:'none', fontSize:20, color:C.textMuted, cursor:'pointer' }}>✕</button>
      </div>
      <div style={{ padding:'8px 24px', display:'flex', flexDirection:'column', gap:14 }}>
        <div><FieldLabel>Why it matters</FieldLabel><textarea value={form.description||''} onChange={e=>set('description',e.target.value)} rows={2} placeholder="The feeling or result you're after…" style={{ ...socialField, resize:'vertical' }}/></div>
        <div>
          <FieldLabel>Life area</FieldLabel>
          <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
            {GOAL_CATEGORIES.map(c=>{ const on = form.category===c; return <button key={c} onClick={()=>set('category', on?'':c)} style={{ padding:'5px 12px', borderRadius:20, fontSize:12, cursor:'pointer', border:`0.5px solid ${on?GOAL_CAT_INK[c]:C.border}`, background:on?`${GOAL_CAT_INK[c]}1c`:'transparent', color:on?GOAL_CAT_INK[c]:C.textLight }}>{GOAL_CAT_EMOJI[c]} {c}</button>; })}
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:10 }}>
          <div><FieldLabel>Timeframe</FieldLabel>
            <select value={form.periodType} onChange={e=>setType(e.target.value)} style={socialField}><option value="yearly">This year</option><option value="quarterly">A quarter</option><option value="monthly">A month</option></select></div>
          <div><FieldLabel>{form.periodType==='yearly'?'Year':form.periodType==='quarterly'?'Quarter':'Month'}</FieldLabel>
            {form.periodType==='yearly' ? <input inputMode="numeric" value={form.periodValue} onChange={e=>set('periodValue',e.target.value.replace(/[^0-9]/g,'').slice(0,4))} style={socialField}/>
              : form.periodType==='monthly' ? <input type="month" value={form.periodValue} onChange={e=>set('periodValue',e.target.value)} style={socialField}/>
              : <select value={form.periodValue} onChange={e=>set('periodValue',e.target.value)} style={socialField}>{[now.getFullYear(), now.getFullYear()+1].flatMap(y=>[1,2,3,4].map(q=>`${y}-Q${q}`)).map(v=><option key={v}>{v}</option>)}</select>}
          </div>
          <div><FieldLabel>Target date</FieldLabel><input type="date" value={form.targetDate||''} onChange={e=>set('targetDate',e.target.value)} style={socialField}/></div>
          <div><FieldLabel>Business (optional)</FieldLabel><select value={form.venture||''} onChange={e=>set('venture',e.target.value)} style={socialField}><option value="">—</option>{ventures.map(v=><option key={v}>{v}</option>)}</select></div>
        </div>
        <div>
          <FieldLabel>Milestones</FieldLabel>
          {(form.milestones||[]).map(m=>(
            <div key={m.id} style={{ display:'flex', alignItems:'center', gap:9, padding:'4px 0' }}>
              <Checkbox size={17} checked={m.done} onChange={()=>set('milestones', form.milestones.map(x=>x.id===m.id?{...x,done:!x.done}:x))}/>
              <span style={{ flex:1, fontSize:13, color:m.done?C.textMuted:C.text, textDecoration:m.done?'line-through':'none' }}>{m.text}</span>
              <button onClick={()=>set('milestones', form.milestones.filter(x=>x.id!==m.id))} style={{ background:'none', border:'none', color:C.textMuted, cursor:'pointer' }}>×</button>
            </div>
          ))}
          <input value={ms} onChange={e=>setMs(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addMs()} placeholder="Add a milestone — press Enter" style={{ ...socialField, marginTop:4 }}/>
        </div>
        {!(form.milestones||[]).length && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <FieldLabel>Progress · {goalIsManual(form) ? `${form.progress||0}% (set by you)` : 'automatic from linked tasks'}</FieldLabel>
              {goalIsManual(form) && <button onClick={()=>setForm(f=>({...f, manualProgress:false, progress:0}))} style={{ fontSize:11, color:C.rose, background:'none', border:'none', cursor:'pointer' }}>Use linked tasks instead</button>}
            </div>
            <input type="range" min={0} max={100} value={form.progress||0} onChange={e=>setForm(f=>({...f, progress:parseInt(e.target.value), manualProgress:true}))} style={{ width:'100%', accentColor:C.rose }}/>
            <div style={{ fontSize:11, color:C.textMuted }}>Add milestones and progress fills in on its own.</div></div>
        )}
      </div>
      <div style={{ padding:'14px 24px 20px', display:'flex', gap:8, alignItems:'center' }}>
        {onDelete && <button onClick={onDelete} style={{ fontSize:12.5, color:'#d05a5a', background:'none', border:'none', cursor:'pointer' }}>Delete goal</button>}
        <div style={{ flex:1 }}/>
        <button onClick={onClose} style={{ padding:'9px 18px', borderRadius:20, background:'transparent', color:C.textMuted, border:`0.5px solid ${C.border}`, fontSize:13, cursor:'pointer' }}>Cancel</button>
        <button onClick={()=>{ if(!form.title.trim()){ toast('Name your goal','error'); return; } onSave({ ...form, title:form.title.trim() }); }} style={{ padding:'9px 22px', borderRadius:20, background:C.rose, color:'#fff', border:'none', fontSize:13, cursor:'pointer' }}>{initial?.id?'Save':'Create goal'}</button>
      </div>
    </Modal>
  );
};

const GoalsPanel = ({ sub }) => {
  const KEY = 'nylaos_goals';
  const now = new Date();
  const isMobile = useIsMobile();
  const [goals, setGoalsState] = useState(()=>JSON.parse(localStorage.getItem(KEY)||'[]'));
  const [tasks, setTasksState] = useState(()=>JSON.parse(localStorage.getItem('nylaos_tasks')||'[]'));
  const [editing, setEditing] = useState(null);
  const [selYear, setSelYear] = useState(now.getFullYear());
  const [selQ, setSelQ] = useState(Math.floor(now.getMonth()/3)+1);
  const [selMonth, setSelMonth] = useState(now.getMonth());
  const [stepFor, setStepFor] = useState(null);
  const [stepText, setStepText] = useState('');
  const [msFor, setMsFor] = useState(null);
  const [msText, setMsText] = useState('');
  const [showDone, setShowDone] = useState(false);

  const sync = (list, t) => list.map(x=>({ ...x, manualProgress: goalIsManual(x), progress: goalProgress(x, t) }));
  const saveGoals = g => { const synced = sync(g, tasks); setGoalsState(synced); localStorage.setItem(KEY, JSON.stringify(synced)); };
  const saveTasks = t => { setTasksState(t); localStorage.setItem('nylaos_tasks', JSON.stringify(t));
    const synced = sync(goals, t); setGoalsState(synced); localStorage.setItem(KEY, JSON.stringify(synced)); };
  // Bring stored progress up to date with tasks checked off elsewhere.
  useEffect(()=>{ if (goals.some(g=>goalProgress(g,tasks)!==(g.progress||0) || g.manualProgress===undefined)) saveGoals(goals); },[]);

  if (sub==='Recently Deleted') return <TrashPanel type="goal" />;
  if (sub==='Dream Life') return <DreamLifeBlueprint />;

  const upsert = data => {
    if (data.id) saveGoals(goals.map(g=>g.id===data.id?{...g,...data}:g));
    else saveGoals([...goals, { ...data, id:Date.now(), created:new Date().toISOString() }]);
    setEditing(null); toast(data.id?'Goal updated':'Goal created 🎯','success',1300);
  };
  const remove = g => { addToTrash('goal', g.title, g, KEY); saveGoals(goals.filter(x=>x.id!==g.id)); setEditing(null); toast('Moved to Recently Deleted','info',1400); };
  const toggleMs = (g, id) => saveGoals(goals.map(x=>x.id===g.id?{ ...x, milestones:x.milestones.map(m=>m.id===id?{...m,done:!m.done}:m) }:x));
  const addMs = g => { if(!msText.trim()) return; saveGoals(goals.map(x=>x.id===g.id?{ ...x, milestones:[...(x.milestones||[]), { id:Date.now(), text:msText.trim(), done:false }] }:x)); setMsText(''); };
  const addStep = (g, today) => { if(!stepText.trim()) return; saveTasks([...tasks, { id:Date.now(), text:stepText.trim(), done:false, goalId:g.id, calendarDate: today?toDateKey():null, created:new Date().toISOString() }]); setStepText(''); toast(today?'Next step added to today ☀':'Next step added to Tasks','success',1400); };

  // Called as a function (not <GoalCard/>) so its inputs keep focus while typing.
  const goalCard = (g) => {
    const pct = goalProgress(g, tasks);
    const ink = GOAL_CAT_INK[g.category] || C.rose;
    const linked = tasks.filter(t=>t.goalId===g.id);
    const openSteps = linked.filter(t=>!t.done);
    const days = g.targetDate ? dayDiff(toDateKey(), g.targetDate) : null;
    return (
      <Card key={g.id} style={{ padding:0, overflow:'hidden', display:'flex', flexDirection:'column' }}>
        <div style={{ height:4, background:`linear-gradient(90deg, ${ink}, ${ink}55)` }}/>
        <div style={{ padding:'16px 18px 12px', display:'flex', gap:14, alignItems:'flex-start' }}>
          <ProgressRing pct={pct} color={ink}/>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:4 }}>
              {g.category && <span style={{ fontSize:10.5, padding:'2px 8px', borderRadius:10, background:`${ink}18`, color:ink, fontWeight:600 }}>{GOAL_CAT_EMOJI[g.category]} {g.category}</span>}
              <span style={{ fontSize:10.5, padding:'2px 8px', borderRadius:10, background:`${C.lavender}70`, color:C.textLight }}>{goalPeriodLabel(g)}</span>
              {g.venture && <span style={{ fontSize:10.5, padding:'2px 8px', borderRadius:10, background:`${C.accent}18`, color:C.textLight }}>💼 {g.venture}</span>}
            </div>
            <div style={{ fontSize:15.5, fontWeight:600, color:C.text, lineHeight:1.35 }}>{g.title}</div>
            {g.description && <div style={{ fontSize:12.5, color:C.textLight, lineHeight:1.55, marginTop:3 }}>{g.description}</div>}
            {days!==null && pct<100 && <div style={{ fontSize:11.5, marginTop:5, color: days<0?'#d05a5a':days<=14?'#c4904a':C.textMuted }}>{days<0?`${Math.abs(days)} days past target`:days===0?'Due today':`${days} days left`}</div>}
          </div>
          <button onClick={()=>setEditing(g)} title="Edit goal" style={{ width:30, height:30, borderRadius:10, border:`0.5px solid ${C.border}`, background:'transparent', color:C.textMuted, cursor:'pointer', flexShrink:0 }}>✎</button>
        </div>
        {(g.milestones||[]).length>0 && (
          <div style={{ padding:'0 18px 8px' }}>
            <div style={{ fontSize:10.5, color:C.textMuted, fontWeight:600, letterSpacing:.7, textTransform:'uppercase', marginBottom:4 }}>Milestones · {g.milestones.filter(m=>m.done).length}/{g.milestones.length}</div>
            {g.milestones.map(m=>(
              <div key={m.id} style={{ display:'flex', alignItems:'center', gap:9, padding:'3px 0' }}>
                <Checkbox size={16} checked={m.done} onChange={()=>toggleMs(g, m.id)}/>
                <span style={{ fontSize:13, color:m.done?C.textMuted:C.text, textDecoration:m.done?'line-through':'none' }}>{m.text}</span>
              </div>
            ))}
          </div>
        )}
        {msFor===g.id && (
          <div style={{ padding:'0 18px 8px', display:'flex', gap:6 }}>
            <input autoFocus value={msText} onChange={e=>setMsText(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') addMs(g); if(e.key==='Escape') setMsFor(null); }} placeholder="New milestone" style={{ ...socialField, flex:1, padding:'7px 10px' }}/>
            <button onClick={()=>addMs(g)} style={{ padding:'0 12px', borderRadius:10, background:C.rose, color:'#fff', border:'none', cursor:'pointer' }}>Add</button>
          </div>
        )}
        <div style={{ margin:'auto 0 0', padding:'10px 18px 14px', borderTop:`0.5px solid ${C.border}`, background:`${C.pinkLight}80` }}>
          {openSteps.length>0 ? (
            <div style={{ marginBottom:6 }}>
              {openSteps.slice(0,3).map(t=>(
                <div key={t.id} style={{ display:'flex', alignItems:'center', gap:9, padding:'3px 0' }}>
                  <Checkbox size={16} checked={t.done} onChange={()=>saveTasks(toggleTaskIn(tasks, t.id).list)}/>
                  <span style={{ flex:1, fontSize:12.5, color:C.text }}>{t.text}</span>
                  {t.calendarDate && <span style={{ fontSize:10.5, color:C.textMuted }}>{prettyDue(t.calendarDate)?.label}</span>}
                </div>
              ))}
              {openSteps.length>3 && <div style={{ fontSize:11, color:C.textMuted }}>+{openSteps.length-3} more steps</div>}
            </div>
          ) : pct<100 && <div style={{ fontSize:12, color:C.textMuted, marginBottom:6 }}>No next step yet — what's one small move?</div>}
          {stepFor===g.id ? (
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              <input autoFocus value={stepText} onChange={e=>setStepText(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') addStep(g,false); if(e.key==='Escape') setStepFor(null); }} placeholder="Next step…" style={{ ...socialField, flex:1, minWidth:140, padding:'7px 10px' }}/>
              <button onClick={()=>addStep(g,true)} style={{ padding:'0 10px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.card, color:C.rose, fontSize:12, cursor:'pointer' }}>☀ Today</button>
              <button onClick={()=>addStep(g,false)} style={{ padding:'0 12px', borderRadius:10, background:C.rose, color:'#fff', border:'none', fontSize:12, cursor:'pointer' }}>Add</button>
            </div>
          ) : (
            <div style={{ display:'flex', gap:12 }}>
              <button onClick={()=>{ setStepFor(g.id); setStepText(''); }} style={{ fontSize:12, color:C.rose, background:'none', border:'none', cursor:'pointer', padding:0 }}>+ Next step</button>
              <button onClick={()=>{ setMsFor(msFor===g.id?null:g.id); setMsText(''); }} style={{ fontSize:12, color:C.textLight, background:'none', border:'none', cursor:'pointer', padding:0 }}>+ Milestone</button>
            </div>
          )}
        </div>
      </Card>
    );
  };
  const grid = list => <div style={{ display:'grid', gridTemplateColumns: isMobile?'1fr':'repeat(auto-fill,minmax(330px,1fr))', gap:14 }}>{list.map(goalCard)}</div>;
  const newBtn = (defaults={}) => <button onClick={()=>setEditing({ ...defaults })} style={{ padding:'9px 18px', borderRadius:20, background:C.rose, color:'#fff', border:'none', fontSize:13, cursor:'pointer' }}>+ New goal</button>;
  const editor = editing && <GoalEditor initial={editing} onSave={upsert} onClose={()=>setEditing(null)} onDelete={editing.id?()=>remove(editing):null}/>;

  /* Overview */
  if (sub==='Overview') {
    const active = goals.filter(g=>goalProgress(g,tasks)<100);
    const done = goals.filter(g=>goalProgress(g,tasks)>=100);
    const avg = active.length ? Math.round(active.reduce((s,g)=>s+goalProgress(g,tasks),0)/active.length) : 0;
    const soon = active.filter(g=>g.targetDate && g.targetDate<=addDaysKey(30)).sort((a,b)=>a.targetDate.localeCompare(b.targetDate));
    const stuck = active.filter(g=>!tasks.some(t=>t.goalId===g.id && !t.done) && !(g.milestones||[]).some(m=>!m.done));
    const areas = GOAL_CATEGORIES.map(c=>{ const list = goals.filter(g=>g.category===c); return { c, list, pct: list.length ? Math.round(list.reduce((s,g)=>s+goalProgress(g,tasks),0)/list.length) : null }; });
    return (
      <div className="fade-in" style={{ maxWidth:1100 }}>
        <PageTitle subtitle="Every goal in one place — personal and business" right={newBtn()}>Goals</PageTitle>
        {goals.length===0 ? <EmptyState icon="🎯" title="No goals yet" text="Start with one thing you'd love to be true by the end of the year." action={newBtn()}/> : <>
          <div style={{ display:'grid', gridTemplateColumns: isMobile?'1fr 1fr':'repeat(4,1fr)', gap:12, marginBottom:16 }}>
            <StatTile icon="🎯" label="Active" value={active.length}/>
            <StatTile icon="✓" label="Achieved" value={done.length} color="#4f9d8a"/>
            <StatTile icon="◔" label="Avg progress" value={`${avg}%`} color={C.accent}/>
            <StatTile icon="⏳" label="Due in 30 days" value={soon.length} color="#c4904a"/>
          </div>
          <Card style={{ marginBottom:16 }}>
            <SectionHeading>Life areas</SectionHeading>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))', gap:10 }}>
              {areas.map(a=>(
                <div key={a.c} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px', borderRadius:14, background:`${GOAL_CAT_INK[a.c]}0f`, opacity: a.list.length?1:.55 }}>
                  <ProgressRing pct={a.pct??0} size={42} stroke={4} color={GOAL_CAT_INK[a.c]}/>
                  <div><div style={{ fontSize:12.5, color:C.text, fontWeight:500 }}>{GOAL_CAT_EMOJI[a.c]} {a.c}</div><div style={{ fontSize:11, color:C.textMuted }}>{a.list.length} goal{a.list.length===1?'':'s'}</div></div>
                </div>
              ))}
            </div>
          </Card>
          {stuck.length>0 && (
            <Card style={{ marginBottom:16, background:`linear-gradient(135deg, ${C.lavender}60, ${C.pink}40)`, border:'none' }}>
              <SectionHeading style={{ marginBottom:6 }}>Needs a next step</SectionHeading>
              <div style={{ fontSize:12.5, color:C.textLight, marginBottom:10 }}>These goals have nothing to do next. Give each one small step.</div>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>{stuck.map(g=><button key={g.id} onClick={()=>{ setStepFor(g.id); setStepText(''); document.getElementById('goal-grid')?.scrollIntoView({behavior:'smooth'}); }} style={{ padding:'6px 12px', borderRadius:20, border:`0.5px solid ${C.border}`, background:C.card, color:C.text, fontSize:12.5, cursor:'pointer' }}>{g.title} →</button>)}</div>
            </Card>
          )}
          <div id="goal-grid"/>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:10 }}>
            <SectionHeading style={{ marginBottom:0, flex:1 }}>In motion</SectionHeading>
            {done.length>0 && <Pill active={showDone} onClick={()=>setShowDone(v=>!v)}>{showDone?'Hide':'Show'} achieved ({done.length})</Pill>}
          </div>
          {grid([...active].sort((a,b)=>(a.targetDate||'9999').localeCompare(b.targetDate||'9999')))}
          {showDone && <div style={{ marginTop:14 }}>{grid(done)}</div>}
        </>}
        {editor}
      </div>
    );
  }

  /* Yearly / Quarterly / Monthly */
  const pt = sub==='Quarterly'?'quarterly':sub==='Monthly'?'monthly':'yearly';
  const periodVal = pt==='yearly' ? String(selYear) : pt==='quarterly' ? `${selYear}-Q${selQ}` : `${selYear}-${String(selMonth+1).padStart(2,'0')}`;
  const inPeriod = g => {
    const gpt = g.periodType||'yearly', v = g.periodValue||String(now.getFullYear());
    if (pt==='yearly') return v.startsWith(String(selYear));
    if (pt==='quarterly') return (gpt==='quarterly' && v===periodVal) || (gpt==='monthly' && v.startsWith(`${selYear}-`) && Math.ceil(parseInt(v.split('-')[1])/3)===selQ);
    return gpt==='monthly' && v===periodVal;
  };
  const list = goals.filter(inPeriod).sort((a,b)=>((a.periodType||'yearly')!==pt)-((b.periodType||'yearly')!==pt) || (a.periodValue||'').localeCompare(b.periodValue||''));
  const reflKey = pt==='yearly' ? `nylaos_reflection_year_${selYear}` : `nylaos_reflection_${periodVal}`;
  const chip = (label, on, onClick) => <button key={label} onClick={onClick} style={{ padding:'6px 13px', borderRadius:20, fontSize:12.5, cursor:'pointer', border:`0.5px solid ${on?C.rose:C.border}`, background:on?C.rose:C.card, color:on?'#fff':C.text }}>{label}</button>;
  const pctAll = list.length ? Math.round(list.reduce((s,g)=>s+goalProgress(g,tasks),0)/list.length) : 0;
  return (
    <div className="fade-in" style={{ maxWidth:1100 }}>
      <PageTitle subtitle={`${list.length} goal${list.length===1?'':'s'} · ${pctAll}% overall`} right={newBtn({ periodType:pt, periodValue:periodVal })}>{sub} Goals</PageTitle>
      <div style={{ display:'flex', gap:6, alignItems:'center', flexWrap:'wrap', marginBottom:16 }}>
        <button onClick={()=>setSelYear(y=>y-1)} style={{ width:32, height:32, borderRadius:'50%', border:`0.5px solid ${C.border}`, background:C.card, color:C.rose, cursor:'pointer' }}>‹</button>
        <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:18, color:C.rose, minWidth:52, textAlign:'center' }}>{selYear}</span>
        <button onClick={()=>setSelYear(y=>y+1)} style={{ width:32, height:32, borderRadius:'50%', border:`0.5px solid ${C.border}`, background:C.card, color:C.rose, cursor:'pointer' }}>›</button>
        <span style={{ width:10 }}/>
        {pt==='quarterly' && [1,2,3,4].map(q=>chip(`Q${q}`, selQ===q, ()=>setSelQ(q)))}
        {pt==='monthly' && MONTHS3.map((mn,i)=>chip(mn, selMonth===i, ()=>setSelMonth(i)))}
      </div>
      {list.length ? grid(list) : <EmptyState icon="🎯" title={`No goals for ${pt==='yearly'?selYear:pt==='quarterly'?`Q${selQ} ${selYear}`:`${MONTHS[selMonth]} ${selYear}`}`} text="Set one — it will show up on Home and in your Overview." action={newBtn({ periodType:pt, periodValue:periodVal })}/>}
      <Card style={{ marginTop:18 }}>
        <SectionHeading>{pt==='yearly'?`${selYear} theme & reflection`:'Reflection & review'}</SectionHeading>
        <ReflectionArea key={reflKey} storageKey={reflKey} placeholder={pt==='yearly'?`What's your word or theme for ${selYear}? What do you want to create, become, or achieve?`:pt==='quarterly'?`Q${selQ} ${selYear} — what did you accomplish? What will you do differently?`:`${MONTHS[selMonth]} ${selYear} — how did this month go? What are you proud of?`} height={110}/>
      </Card>
      {editor}
    </div>
  );
};

/* ── Dream Life Blueprint ──────────────────────────────────────── */
const DreamLifeBlueprint = () => {
  const BK='nylaos_blueprint';
  const PILLARS=[
    {name:'Wealth',emoji:'💰',prompt:'Script your financial freedom — income, savings, investments, the lifestyle it funds...'},
    {name:'Health',emoji:'🌿',prompt:'Script your healthiest self — body, energy, nutrition, movement, how you feel every day...'},
    {name:'Relationships',emoji:'💕',prompt:'Script your ideal relationships — romantic, family, friendships, community...'},
    {name:'Career',emoji:'🚀',prompt:'Script your dream career or business empire — impact, income, freedom, legacy...'},
    {name:'Spirituality',emoji:'✨',prompt:'Script your spiritual life — rituals, beliefs, inner peace, connection to self & universe...'},
    {name:'Lifestyle',emoji:'🏡',prompt:'Script your dream daily life — where you live, what you wear, how you spend your time...'},
    {name:'Education',emoji:'📚',prompt:'Script what you\'re learning and mastering — skills, knowledge, personal growth...'},
    {name:'Creativity',emoji:'🎨',prompt:'Script how creativity flows through your life — art, expression, innovation...'},
  ];
  const [data, setData] = useState(()=>{
    const saved=JSON.parse(localStorage.getItem(BK)||'null');
    return saved||PILLARS.map(p=>({name:p.name,emoji:p.emoji,prompt:p.prompt,script:''}));
  });
  const [activePillar, setActivePillar] = useState(0);
  const save = d => { setData(d); localStorage.setItem(BK,JSON.stringify(d)); };
  const update = (i, field, val) => { const d=[...data]; d[i]={...d[i],[field]:val}; save(d); };
  const p = data[activePillar];

  return (
    <div className="fade-in" style={{maxWidth:760}}>
      <PageTitle>Dream Life Blueprint</PageTitle>
      <div style={{fontSize:13,color:C.textMuted,marginBottom:20,fontStyle:'italic'}}>Script your future into existence. Write in present tense — as if it's already real.</div>

      <div style={{display:'flex',gap:20,flexWrap:'wrap'}}>
        {/* Left: pillar nav */}
        <div style={{width:200,flexShrink:0}}>
          <div style={{display:'flex',flexDirection:'column',gap:4}}>
            {data.map((d,i)=>{
              const hasContent = (d.script||d.journalDream||'').trim().length > 0;
              return (
                <button key={d.name} onClick={()=>setActivePillar(i)} style={{
                  display:'flex',alignItems:'center',gap:8,padding:'8px 12px',borderRadius:10,textAlign:'left',
                  background:activePillar===i?`${C.pink}80`:'transparent',border:`0.5px solid ${activePillar===i?C.border:'transparent'}`,
                  color:C.text,fontSize:12.5,cursor:'pointer',transition:'all 0.15s',
                }}
                onMouseEnter={e=>{if(activePillar!==i)e.currentTarget.style.background=`${C.pink}40`;}}
                onMouseLeave={e=>{if(activePillar!==i)e.currentTarget.style.background='transparent';}}>
                  <span style={{fontSize:15}}>{d.emoji}</span>
                  <span style={{flex:1}}>{d.name}</span>
                  {hasContent && <span style={{fontSize:8,color:C.rose}}>●</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: scripting area */}
        <div style={{flex:1,minWidth:300}}>
          <Card style={{padding:'24px 28px'}}>
            <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:4}}>
              <span style={{fontSize:24}}>{p.emoji}</span>
              <div style={{fontFamily:"'DM Serif Display',serif",fontSize:20,color:C.rose}}>{p.name}</div>
            </div>
            <div style={{fontSize:11.5,color:C.textMuted,marginBottom:16,fontStyle:'italic'}}>{p.prompt}</div>

            <textarea value={p.script||p.journalDream||''} onChange={e=>update(activePillar,'script',e.target.value)}
              placeholder="Write as if it's already real. Present tense. Feel it as you write it...&#10;&#10;I wake up every morning in...&#10;My days look like...&#10;I am so grateful for..."
              style={{width:'100%',height:280,padding:'16px 18px',borderRadius:12,border:`0.5px solid ${C.accent}40`,background:`${C.lavLight}80`,color:C.text,fontSize:13.5,lineHeight:1.8,fontFamily:'inherit',resize:'vertical',fontStyle:'italic'}}/>
          </Card>
        </div>
      </div>
    </div>
  );
};

