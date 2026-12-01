/* ── Opportunity Radar ─────────────────────────────────────────────────
   Internships, pitch competitions, grants, speaking spots and press, each
   tied to her goals, a venture and a deadline.

   Globals the app is wired to
     RadarPanel({ sub })       sub is 'Radar', 'Deadlines' or 'Archive'
     window.nylaHubs.radar     { context() } for the AI coach: what is due
                               in the next 14 days and the count per status

   Storage
     nylaos_opportunities  [{ id, title, type, org, link, deadline
                           ('YYYY-MM-DD' or ''), amount, status, goalIds:[],
                           venture, notes, archived, created, updated }]
                           type is one of RAD_TYPES, status one of RAD_STATUSES.
                           Won / Passed (or archived:true) show under Archive.
     nylaos_goals          read only, for goal chips

   "Add prep task" puts a task in Tasks dated 3 days before the deadline
   (today when that day has passed). The AI suggestions are shown only;
   nothing is added on its own.

   Loads before the main app script: the top level must not touch app
   globals. Every top-level name here is prefixed rad_ / RAD_ / Rad. */

const RAD_KEY = 'nylaos_opportunities';
const RAD_TYPES = ['Internship', 'Pitch competition', 'Grant', 'Speaking', 'Press', 'Fellowship', 'Other'];
const RAD_TYPE_EMOJI = { Internship:'💼', 'Pitch competition':'🎤', Grant:'💸', Speaking:'🎙️', Press:'📰', Fellowship:'🌟', Other:'✦' };
const RAD_STATUSES = ['Spotted', 'Preparing', 'Applied', 'Interview', 'Won', 'Passed'];
const RAD_OPEN = ['Spotted', 'Preparing', 'Applied', 'Interview'];
const RAD_STATUS_EMOJI = { Spotted:'👀', Preparing:'✍️', Applied:'📨', Interview:'💬', Won:'🏆', Passed:'🍃' };
const RAD_STATUS_COLOR = { Spotted:'#9b8cf0', Preparing:'#e88aa6', Applied:'#7fb4ec', Interview:'#d99a4e', Won:'#5fa58a', Passed:'#b5a8b8' };

const rad_load = () => { const v = hub_read(RAD_KEY, []); return Array.isArray(v) ? v.filter(o => o && o.id != null && o.title) : []; };
// Re-reads before writing so a change from another device is kept.
const rad_update = fn => {
  const raw = hub_read(RAD_KEY, []);
  if (!Array.isArray(raw)) { try { toast('Your opportunities could not be read, so nothing was changed.', 'error', 4000); } catch (e) {} return false; }
  return hub_write(RAD_KEY, fn(raw));
};
const rad_patch = (id, patch) => rad_update(list => list.map(o => o && String(o.id) === String(id) ? { ...o, ...patch, updated: new Date().toISOString() } : o));
const rad_isArchived = o => o.archived || o.status === 'Won' || o.status === 'Passed';
const rad_daysLeft = o => o.deadline && hub_isKey(o.deadline) ? hub_diff(hub_today(), o.deadline) : null;
const rad_goals = () => { const g = hub_read('nylaos_goals', []); return Array.isArray(g) ? g.filter(x => x && x.id != null && x.title) : []; };
const rad_say = (m, t, ms) => { try { toast(m, t || 'success', ms || 2000); } catch (e) {} };

const rad_prepTask = o => {
  const today = hub_today();
  let date = today;
  if (o.deadline && hub_isKey(o.deadline)) { const d = hub_addDays(o.deadline, -3); date = d < today ? today : d; }
  if (hub_addTask(`Prep: ${o.title}${o.org ? ` (${o.org})` : ''}`, { calendarDate: date, venture: o.venture || undefined }))
    rad_say(`Prep task added for ${hub_fmt(date)} ☀`);
};

/* ── Coach context ─────────────────────────────────────────────────── */
window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.radar = {
  context() {
    const list = rad_load();
    const open = list.filter(o => !rad_isArchived(o));
    if (!open.length) return '';
    const soon = open.map(o => ({ o, d: rad_daysLeft(o) })).filter(x => x.d != null && x.d >= 0 && x.d <= 14)
      .sort((a, b) => a.d - b.d).slice(0, 5).map(x => `${x.o.title} (${x.o.type}, ${x.d === 0 ? 'today' : `${x.d}d`})`);
    const counts = RAD_OPEN.map(s => [s, open.filter(o => o.status === s).length]).filter(x => x[1]).map(x => `${x[1]} ${x[0].toLowerCase()}`);
    const lines = [`Opportunities: ${counts.join(', ')}.`];
    if (soon.length) lines.push(`Deadlines in 14 days: ${soon.join('; ')}.`);
    return lines.join('\n');
  },
};

/* ── Small pieces ──────────────────────────────────────────────────── */
const rad_field = () => ({ width:'100%', padding:'9px 12px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.text, fontSize:13.5, fontFamily:'inherit', boxSizing:'border-box' });
const rad_btn = primary => ({ padding:'6px 12px', borderRadius:20, border:`0.5px solid ${primary ? C.rose : C.border}`, background: primary ? C.rose : C.card,
  color: primary ? '#fff' : C.rose, fontSize:12, cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap' });

const RadCountdown = ({ o }) => {
  const d = rad_daysLeft(o);
  if (d == null) return <span style={{ fontSize:11, color:C.textMuted }}>No deadline</span>;
  const hot = d >= 0 && d <= 7, warm = d > 7 && d <= 30;
  const text = d < 0 ? `Closed ${hub_fmt(o.deadline)}` : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : `${d} days left`;
  const bg = d < 0 ? C.secondaryBg : hot ? 'linear-gradient(135deg, #fbdde3, #fde8e0)' : warm ? 'linear-gradient(135deg, #fdf0e2, #fdeee4)' : 'linear-gradient(135deg, #efeafd, #e7f0fc)';
  const color = d < 0 ? C.textMuted : hot ? '#b8344f' : warm ? '#b8703f' : '#7a6ad8';
  return <span style={{ fontSize:11, padding:'4px 10px', borderRadius:20, fontWeight:600, background:bg, color, whiteSpace:'nowrap',
    boxShadow: hot ? '0 4px 10px #d9506e26' : 'none' }}>{hot ? '🔥' : '⏳'} {text}</span>;
};

const RadGoalChips = ({ ids, goals }) => {
  const hits = (Array.isArray(ids) ? ids : []).map(id => goals.find(g => String(g.id) === String(id))).filter(Boolean);
  if (!hits.length) return null;
  return <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginTop:6 }}>
    {hits.map(g => <span key={g.id} style={{ fontSize:10.5, padding:'3px 9px', borderRadius:20, background:'linear-gradient(135deg, #fde9ee, #efeafd)', color:C.rose, border:'0.5px solid #e88aa633' }}>🎯 {g.title}</span>)}
  </div>;
};

const RadCard = ({ o, goals, onEdit }) => {
  const idx = RAD_STATUSES.indexOf(o.status);
  const next = RAD_OPEN.includes(o.status) && idx < RAD_OPEN.length - 1 ? RAD_STATUSES[idx + 1] : null;
  const col = RAD_STATUS_COLOR[o.status] || '#9b8cf0';
  const stage = RAD_OPEN.includes(o.status) ? Math.round(100 * (RAD_OPEN.indexOf(o.status) + 1) / RAD_OPEN.length) : 100;
  return (
    <div className="nyla-card" style={{ position:'relative', overflow:'hidden', minWidth:0, background:C.card, border:`0.5px solid ${C.border}`, borderRadius:18,
      padding:'13px 13px 12px 17px', boxShadow:`0 1px 2px rgba(64,24,40,.04), 0 8px 22px ${col}1f` }}>
      <div style={{ position:'absolute', left:0, top:0, bottom:0, width:4, background:`linear-gradient(180deg, ${col}, ${col}55)` }}/>
      <div style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
        <HubBadge hub="radar" emoji={RAD_TYPE_EMOJI[o.type] || '✦'} size={36}/>
        <div style={{ minWidth:0, flex:1 }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:15.5, color:C.text, lineHeight:1.25, overflowWrap:'anywhere' }}>{o.title}</div>
          <div style={{ fontSize:11.5, color:C.textLight, overflowWrap:'anywhere' }}>{[o.type, o.org].filter(Boolean).join(' · ')}{o.amount ? ` · ${o.amount}` : ''}</div>
        </div>
      </div>
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:8, alignItems:'center' }}>
        <RadCountdown o={o}/>
        {o.venture && <span style={{ fontSize:10.5, padding:'3px 9px', borderRadius:20, background:C.secondaryBg, color:C.textLight }}>💼 {o.venture}</span>}
        {o.link && <a href={o.link} target="_blank" rel="noopener noreferrer" style={{ fontSize:11, color:C.accent }}>Open link ↗</a>}
      </div>
      <RadGoalChips ids={o.goalIds} goals={goals}/>
      <div title={`${o.status}`} style={{ height:4, borderRadius:4, background:`${col}1f`, marginTop:10, overflow:'hidden' }}>
        <div style={{ width:`${stage}%`, height:'100%', borderRadius:4, background:`linear-gradient(90deg, #9b8cf0, ${col})` }}/>
      </div>
      <div style={{ display:'flex', gap:5, flexWrap:'wrap', marginTop:10 }}>
        {next && <button onClick={() => rad_patch(o.id, { status: next })} style={rad_btn(true)}>{RAD_STATUS_EMOJI[next]} {next}</button>}
        <select value={o.status} onChange={e => rad_patch(o.id, { status: e.target.value })}
          style={{ ...rad_btn(false), maxWidth:130, appearance:'auto' }} aria-label="Status">
          {RAD_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <button onClick={() => rad_prepTask(o)} style={rad_btn(false)}>☑ Prep task</button>
        <button onClick={() => onEdit(o)} style={rad_btn(false)} title="Edit">✎</button>
        <button onClick={() => { if (rad_patch(o.id, { archived: true })) rad_say('Archived 🍃', 'info'); }} style={rad_btn(false)} title="Archive">🗄</button>
      </div>
    </div>
  );
};

const RAD_BLANK = { title:'', type:'Internship', org:'', link:'', deadline:'', amount:'', status:'Spotted', goalIds:[], venture:'', notes:'' };

const RadForm = ({ initial, goals, onClose }) => {
  const editing = !!(initial && initial.id != null);
  const [f, setF] = React.useState(() => ({ ...RAD_BLANK, ...(initial || {}), goalIds: Array.isArray(initial && initial.goalIds) ? initial.goalIds : [] }));
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const ventures = (() => { try { return Array.isArray(VENTURES) ? VENTURES : []; } catch (e) { return []; } })();
  const toggleGoal = id => set('goalIds', f.goalIds.some(g => String(g) === String(id)) ? f.goalIds.filter(g => String(g) !== String(id)) : [...f.goalIds, id]);
  const save = () => {
    const title = String(f.title || '').trim();
    if (!title) { rad_say('Give it a name first ✦', 'info'); return; }
    let link = String(f.link || '').trim();
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    const clean = { title, type: RAD_TYPES.includes(f.type) ? f.type : 'Other', org: String(f.org || '').trim(), link,
      deadline: hub_isKey(f.deadline) ? f.deadline : '', amount: String(f.amount || '').trim(), status: RAD_STATUSES.includes(f.status) ? f.status : 'Spotted',
      goalIds: f.goalIds, venture: f.venture || '', notes: String(f.notes || '') };
    const now = new Date().toISOString();
    const ok = editing ? rad_patch(initial.id, clean) : rad_update(list => [...list, { id: hub_id(), ...clean, archived:false, created: now, updated: now }]);
    if (ok) { rad_say(editing ? 'Saved ✦' : 'On your radar 📡'); onClose(); }
  };
  return (
    <Modal onClose={onClose} width={580}>
      <div style={{ padding:'20px 20px 18px' }}>
        <SectionHeading>{editing ? 'Edit opportunity' : '📡 New opportunity'}</SectionHeading>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:10 }}>
          <div style={{ gridColumn:'1 / -1' }}><FieldLabel>What is it?</FieldLabel><input autoFocus value={f.title} onChange={e => set('title', e.target.value)} style={rad_field()} placeholder="Summer product internship, campus pitch night…"/></div>
          <div><FieldLabel>Type</FieldLabel>
            <select value={f.type} onChange={e => set('type', e.target.value)} style={rad_field()}>{RAD_TYPES.map(t => <option key={t}>{t}</option>)}</select></div>
          <div><FieldLabel>Status</FieldLabel>
            <select value={f.status} onChange={e => set('status', e.target.value)} style={rad_field()}>{RAD_STATUSES.map(t => <option key={t}>{t}</option>)}</select></div>
          <div><FieldLabel>Organization</FieldLabel><input value={f.org} onChange={e => set('org', e.target.value)} style={rad_field()}/></div>
          <div><FieldLabel>Deadline</FieldLabel><input type="date" value={f.deadline} onChange={e => set('deadline', e.target.value)} style={rad_field()}/></div>
          <div><FieldLabel>Prize, pay or amount</FieldLabel><input value={f.amount} onChange={e => set('amount', e.target.value)} style={rad_field()} placeholder="$5,000, paid, unpaid…"/></div>
          <div><FieldLabel>Venture</FieldLabel>
            <select value={f.venture} onChange={e => set('venture', e.target.value)} style={rad_field()}>
              <option value="">— Personal —</option>{ventures.map(v => <option key={v}>{v}</option>)}</select></div>
          <div style={{ gridColumn:'1 / -1' }}><FieldLabel>Link</FieldLabel><input value={f.link} onChange={e => set('link', e.target.value)} style={rad_field()} placeholder="Application page"/></div>
        </div>
        <div style={{ marginTop:12 }}>
          <FieldLabel>Ties to these goals</FieldLabel>
          {goals.length ? <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
            {goals.map(g => <Pill key={g.id} active={f.goalIds.some(x => String(x) === String(g.id))} onClick={() => toggleGoal(g.id)}>🎯 {g.title}</Pill>)}
          </div> : <div style={{ fontSize:12, color:C.textMuted }}>No goals yet — add some in Goals and they’ll show up here.</div>}
        </div>
        <div style={{ marginTop:12 }}><FieldLabel>Notes</FieldLabel><TextArea value={f.notes} onChange={e => set('notes', e.target.value)} height={70} placeholder="What they ask for, who to ask for a reference…"/></div>
        <div style={{ display:'flex', justifyContent:'space-between', gap:8, marginTop:14, flexWrap:'wrap' }}>
          <div>{editing && <button onClick={() => { if (rad_update(l => l.filter(o => !o || String(o.id) !== String(initial.id)))) { rad_say('Removed', 'info'); onClose(); } }}
            style={{ ...rad_btn(false), color:'#b8344f' }}>Delete</button>}</div>
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={onClose} style={rad_btn(false)}>Cancel</button>
            <button onClick={save} style={rad_btn(true)}>{editing ? 'Save' : 'Add to radar'}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

const RadQuickAdd = () => {
  const [title, setTitle] = React.useState('');
  const [type, setType] = React.useState('Internship');
  const [deadline, setDeadline] = React.useState('');
  const add = () => {
    const t = title.trim(); if (!t) return;
    const now = new Date().toISOString();
    if (rad_update(list => [...list, { id: hub_id(), ...RAD_BLANK, title: t, type, deadline: hub_isKey(deadline) ? deadline : '', archived:false, created: now, updated: now }])) {
      setTitle(''); setDeadline(''); rad_say('On your radar 📡');
    }
  };
  return (
    <div style={{ padding:12, marginBottom:14, borderRadius:18, background:'linear-gradient(135deg, #efeafd99, #e7f0fc99)', border:'0.5px solid #9b8cf033' }}>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' }}>
        <span style={{ fontSize:18 }}>📡</span>
        <input value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }}
          placeholder="Spotted something? Add it to your radar…" style={{ ...rad_field(), flex:'2 1 200px', width:'auto' }}/>
        <select value={type} onChange={e => setType(e.target.value)} style={{ ...rad_field(), flex:'1 1 130px', width:'auto' }}>{RAD_TYPES.map(t => <option key={t}>{t}</option>)}</select>
        <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} style={{ ...rad_field(), flex:'1 1 130px', width:'auto' }} aria-label="Deadline"/>
        <button onClick={add} style={rad_btn(true)}>Add</button>
      </div>
    </div>
  );
};

const RadSuggest = ({ open, goals }) => {
  const [busy, setBusy] = React.useState(false);
  const [text, setText] = React.useState('');
  const ask = async () => {
    setBusy(true); setText('');
    try {
      const g = goals.slice(0, 8).map(x => `- ${x.title}`).join('\n') || '- (no goals saved)';
      const o = open.slice(0, 15).map(x => `- ${x.title} (${x.type}, ${x.status}${x.deadline ? `, due ${x.deadline}` : ''})`).join('\n') || '- (none yet)';
      const reply = await callClaude({
        system: 'You are Nyla’s warm, practical career and venture coach. Be brief and specific.',
        messages: [{ role: 'user', content: `Today is ${hub_today()}. My goals:\n${g}\n\nOpportunities I am tracking:\n${o}\n\nWhat should I go for? Give exactly 3 short suggestions (one line each, start each with an emoji). They can be ones on my list to prioritise or kinds of opportunities I should look for. No intro, no outro.` }],
        maxTokens: 600,
      });
      setText(reply);
    } catch (e) { rad_say(e.message || 'Could not reach AI right now.', 'error', 4000); }
    setBusy(false);
  };
  return (
    <HubSection hub="radar" emoji="✨" title="What should I go for?" sub="Three picks from your goals and what’s on your radar. Nothing is added for you."
      right={<button onClick={ask} disabled={busy} style={rad_btn(true)}>{busy ? 'Thinking…' : text ? 'Ask again' : 'Ask'}</button>}
      style={{ background:'linear-gradient(135deg, #efeafd, #fdf2f6 60%, #e7f0fc)' }}>
      {text ? <div style={{ fontSize:13.5, color:C.text, lineHeight:1.75, whiteSpace:'pre-wrap' }}>{text}</div>
        : <div style={{ fontSize:12, color:C.textMuted }}>Ask whenever you’re deciding where to put your energy this week.</div>}
    </HubSection>
  );
};

const RadBoard = ({ list, goals, onEdit }) => {
  const [type, setType] = React.useState('All');
  const open = list.filter(o => !rad_isArchived(o) && (type === 'All' || o.type === type));
  const types = RAD_TYPES.filter(t => list.some(o => !rad_isArchived(o) && o.type === t));
  return (
    <div>
      <RadQuickAdd/>
      <RadSuggest open={list.filter(o => !rad_isArchived(o))} goals={goals}/>
      {types.length > 1 && <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:12 }}>
        <HubChip hub="radar" active={type === 'All'} onClick={() => setType('All')}>All</HubChip>
        {types.map(t => <HubChip key={t} hub="radar" active={type === t} onClick={() => setType(t)}>{RAD_TYPE_EMOJI[t]} {t}</HubChip>)}
      </div>}
      {list.filter(o => !rad_isArchived(o)).length === 0
        ? <HubEmpty hub="radar" emoji="📡" title="Nothing on your radar yet" text="Internships, pitch competitions, grants, speaking spots and press — add them as you spot them, tie them to a goal, and never miss a deadline."
            starters={RAD_TYPES.filter(t => t !== 'Other').map(t => ({ label:`${RAD_TYPE_EMOJI[t]} ${t === 'Speaking' ? 'A speaking spot' : t === 'Press' ? 'A press feature' : `A ${t.toLowerCase()}`}`, type:t }))}
            onStarter={st => onEdit({ type: st.type })}/>
        : <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))', gap:12, alignItems:'start' }}>
            {RAD_OPEN.map(s => {
              const col = open.filter(o => o.status === s).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
              const sc = RAD_STATUS_COLOR[s];
              return (
                <div key={s} style={{ minWidth:0, background:`linear-gradient(180deg, ${sc}14, ${sc}05)`, borderRadius:20, padding:10, border:`0.5px solid ${sc}33` }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'2px 4px 10px' }}>
                    <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:16, color:C.rose }}>{RAD_STATUS_EMOJI[s]} {s}</span>
                    <span style={{ fontSize:11, fontWeight:600, color:'#fff', background:`linear-gradient(135deg, ${sc}, ${sc}bb)`, borderRadius:20, padding:'2px 9px', minWidth:22, textAlign:'center' }}>{col.length}</span>
                  </div>
                  <div style={{ display:'grid', gap:8 }}>
                    {col.length ? col.map(o => <RadCard key={o.id} o={o} goals={goals} onEdit={onEdit}/>)
                      : <div style={{ fontSize:11.5, color:C.textMuted, padding:'14px 8px', textAlign:'center', border:`1px dashed ${sc}44`, borderRadius:14 }}>Nothing here yet</div>}
                  </div>
                </div>
              );
            })}
          </div>}
    </div>
  );
};

const RadDeadlines = ({ list, onEdit }) => {
  const today = hub_today();
  const open = list.filter(o => !rad_isArchived(o) && o.deadline && hub_isKey(o.deadline)).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const undated = list.filter(o => !rad_isArchived(o) && !(o.deadline && hub_isKey(o.deadline)));
  if (!open.length && !undated.length) return <HubEmpty hub="radar" emoji="⏳" title="No deadlines yet" text="Add a deadline to an opportunity and it lines up here, soonest first."
    starters={['💼 An internship', '💸 A grant', '🎤 A pitch competition', '🌟 A fellowship'].map((label, i) => ({ label, type:['Internship', 'Grant', 'Pitch competition', 'Fellowship'][i] }))}
    onStarter={st => onEdit({ type: st.type })}/>;
  const Row = ({ o }) => {
    const d = hub_diff(today, o.deadline);
    const soon = d >= 0 && d <= 30;
    return (
      <div onClick={() => onEdit(o)} style={{ display:'flex', gap:14, alignItems:'center', padding:'11px 12px', borderRadius:16, cursor:'pointer', flexWrap:'wrap',
        background: soon ? 'linear-gradient(135deg, #efeafd, #fdf2f6)' : 'transparent', opacity: d < 0 ? .55 : 1, marginBottom:6,
        borderLeft:`4px solid ${d >= 0 && d <= 7 ? '#d9506e' : soon ? '#9b8cf0' : 'transparent'}` }}>
        <div style={{ width:54, height:54, textAlign:'center', flexShrink:0, borderRadius:16, display:'flex', flexDirection:'column', justifyContent:'center',
          background: d >= 0 && d <= 7 ? 'linear-gradient(140deg, #e88aa6, #f3bd8f)' : 'linear-gradient(140deg, #9b8cf0, #7fb4ec)', color:'#fff',
          boxShadow:`0 6px 14px ${d >= 0 && d <= 7 ? '#e88aa6' : '#9b8cf0'}44` }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:21, lineHeight:1 }}>{hub_keyDate(o.deadline).getDate()}</div>
          <div style={{ fontSize:9.5, textTransform:'uppercase', letterSpacing:.6, opacity:.9 }}>{hub_keyDate(o.deadline).toLocaleDateString('en-US', { month:'short' })}</div>
        </div>
        <div style={{ flex:'1 1 160px', minWidth:0 }}>
          <div style={{ fontSize:13.5, color:C.text, fontWeight:500, overflowWrap:'anywhere' }}>{RAD_TYPE_EMOJI[o.type]} {o.title}</div>
          <div style={{ fontSize:11.5, color:C.textLight }}>{[o.org, o.status].filter(Boolean).join(' · ')}</div>
        </div>
        <RadCountdown o={o}/>
      </div>
    );
  };
  return (
    <HubSection hub="radar" emoji="⏳" title="Soonest first" sub="The next 30 days are highlighted. Tap one to edit.">
      {open.map(o => <Row key={o.id} o={o}/>)}
      {undated.length > 0 && <div style={{ marginTop:12, fontSize:12, color:C.textMuted }}>No deadline yet: {undated.map(o => o.title).join(', ')}</div>}
    </HubSection>
  );
};

const RadArchive = ({ list }) => {
  const done = list.filter(rad_isArchived).sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  if (!done.length) return <HubEmpty hub="radar" emoji="🏆" title="Nothing archived yet" text="Wins, passes and anything you archive land here — your trophy shelf in the making."/>;
  const won = done.filter(o => o.status === 'Won').length;
  return (
    <div>
      {won > 0 && <div style={{ marginBottom:14, padding:'12px 16px', borderRadius:16, fontFamily:"'DM Serif Display',serif", fontSize:17, color:'#3f7a62',
        background:'linear-gradient(135deg, #e9f5ee, #fbf3e0)', border:'0.5px solid #5fa58a33' }}>🏆 {won} win{won === 1 ? '' : 's'} so far — look at you.</div>}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))', gap:12 }}>
        {done.map(o => (
          <div key={o.id} className="nyla-card" style={{ position:'relative', overflow:'hidden', padding:'13px 13px 12px 17px', minWidth:0, borderRadius:18, background:C.card, border:`0.5px solid ${C.border}` }}>
            <div style={{ position:'absolute', left:0, top:0, bottom:0, width:4, background: RAD_STATUS_COLOR[o.status] || '#b5a8b8' }}/>
            <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:15, color:C.text, overflowWrap:'anywhere' }}>{RAD_STATUS_EMOJI[o.status] || '🗄'} {o.title}</div>
            <div style={{ fontSize:11.5, color:C.textLight, marginTop:2 }}>{[o.type, o.org, o.status].filter(Boolean).join(' · ')}</div>
            <button onClick={() => { if (rad_patch(o.id, { archived:false, status: RAD_OPEN.includes(o.status) ? o.status : 'Spotted' })) rad_say('Back on your radar 📡'); }}
              style={{ ...rad_btn(false), marginTop:10 }}>↺ Restore</button>
          </div>
        ))}
      </div>
    </div>
  );
};

const RadarPanel = ({ sub }) => {
  const [rev, setRev] = React.useState(0);
  const [editing, setEditing] = React.useState(null);
  React.useEffect(() => {
    const bump = () => setRev(r => r + 1);
    ['nyla-hub-changed', 'nyla:data-changed', 'storage'].forEach(ev => window.addEventListener(ev, bump));
    return () => ['nyla-hub-changed', 'nyla:data-changed', 'storage'].forEach(ev => window.removeEventListener(ev, bump));
  }, []);
  const list = React.useMemo(() => rad_load(), [rev]);
  const goals = React.useMemo(() => rad_goals(), [rev]);
  const open = list.filter(o => !rad_isArchived(o));
  const dueSoon = open.filter(o => { const d = rad_daysLeft(o); return d != null && d >= 0 && d <= 14; }).length;
  const page = sub === 'Deadlines' ? 'Deadlines' : sub === 'Archive' ? 'Archive' : 'Radar';
  const won = list.filter(o => o.status === 'Won').length;
  const applied = open.filter(o => ['Applied', 'Interview'].includes(o.status)).length;
  const next = open.map(o => ({ o, d: rad_daysLeft(o) })).filter(x => x.d != null && x.d >= 0).sort((x, y) => x.d - y.d)[0];
  const line = next ? `Next up: ${next.o.title} — ${next.d === 0 ? 'due today' : next.d === 1 ? 'due tomorrow' : `${next.d} days to go`}.`
    : open.length ? 'No deadlines set yet — give your favorites a date so nothing slips.' : 'Internships, pitch competitions, grants, speaking spots and press — all tied to your goals.';
  const goTo = sb => window._navigateTo && window._navigateTo('radar', sb);
  const titles = { Radar:'Opportunity Radar', Deadlines:'Deadlines', Archive:'Archive' };
  return (
    <div className="fade-in" style={{ maxWidth:1100 }}>
      <HubHero hub="radar" compact={page !== 'Radar'}
        eyebrow={page === 'Radar' ? `Opportunity Radar · ${new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' })}` : 'Opportunity Radar'}
        title={titles[page]} line={page === 'Radar' ? line : page === 'Deadlines' ? 'Every date that matters, soonest first.' : 'Your wins, your passes, your story so far.'}
        art={page === 'Archive' ? '🏆' : page === 'Deadlines' ? '⏳' : undefined}
        chips={[
          { text:`📡 ${open.length} open`, onClick: page !== 'Radar' ? () => goTo('Radar') : undefined },
          dueSoon ? { text:`🔥 ${dueSoon} due in 2 weeks`, tone:'#b8344f', onClick: page !== 'Deadlines' ? () => goTo('Deadlines') : undefined } : null,
          applied ? { text:`📨 ${applied} applied or interviewing` } : null,
          won ? { text:`🏆 ${won} won`, onClick: page !== 'Archive' ? () => goTo('Archive') : undefined } : null,
        ]}
        actions={[{ label:'+ Add opportunity', primary:true, onClick:() => setEditing({}) }]}/>
      {page === 'Radar' && open.length > 0 && <HubStats hub="radar" items={[
        { label:'On your radar', value:open.length, emoji:'📡', sub:`${open.filter(o => o.status === 'Spotted').length} just spotted` },
        { label:'In motion', value:applied, emoji:'📨', pct: open.length ? Math.round(100 * applied / open.length) : 0, sub:'applied or interviewing' },
        { label:'Due in 2 weeks', value:dueSoon, emoji:'🔥', color: dueSoon ? '#b8344f' : undefined, sub: dueSoon ? 'prep time' : 'nothing urgent' },
        { label:'Wins', value:won, emoji:'🏆', sub: won ? 'look at you ✦' : 'your first is coming' },
      ]}/>}
      {page === 'Radar' && <RadBoard list={list} goals={goals} onEdit={setEditing}/>}
      {page === 'Deadlines' && <RadDeadlines list={list} onEdit={setEditing}/>}
      {page === 'Archive' && <RadArchive list={list}/>}
      {editing && <RadForm initial={editing} goals={goals} onClose={() => { setEditing(null); setRev(r => r + 1); }}/>}
    </div>
  );
};
