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
  const hot = d <= 7;
  const text = d < 0 ? `Closed ${hub_fmt(o.deadline)}` : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : `${d} days left`;
  return <span style={{ fontSize:11, padding:'3px 9px', borderRadius:20, fontWeight:500,
    background: hot ? '#f8d7dc' : C.lavLight, color: hot ? '#b8344f' : C.accent }}>⏳ {text}</span>;
};

const RadGoalChips = ({ ids, goals }) => {
  const hits = (Array.isArray(ids) ? ids : []).map(id => goals.find(g => String(g.id) === String(id))).filter(Boolean);
  if (!hits.length) return null;
  return <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginTop:6 }}>
    {hits.map(g => <span key={g.id} style={{ fontSize:10.5, padding:'2px 8px', borderRadius:20, background:C.pinkLight, color:C.rose }}>🎯 {g.title}</span>)}
  </div>;
};

const RadCard = ({ o, goals, onEdit }) => {
  const idx = RAD_STATUSES.indexOf(o.status);
  const next = RAD_OPEN.includes(o.status) && idx < RAD_OPEN.length - 1 ? RAD_STATUSES[idx + 1] : null;
  return (
    <Card style={{ padding:12, minWidth:0 }}>
      <div style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
        <span style={{ fontSize:18 }}>{RAD_TYPE_EMOJI[o.type] || '✦'}</span>
        <div style={{ minWidth:0, flex:1 }}>
          <div style={{ fontSize:14, color:C.text, fontWeight:500, overflowWrap:'anywhere' }}>{o.title}</div>
          <div style={{ fontSize:11.5, color:C.textLight, overflowWrap:'anywhere' }}>{[o.type, o.org].filter(Boolean).join(' · ')}{o.amount ? ` · ${o.amount}` : ''}</div>
        </div>
      </div>
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:8, alignItems:'center' }}>
        <RadCountdown o={o}/>
        {o.venture && <span style={{ fontSize:10.5, padding:'2px 8px', borderRadius:20, background:C.secondaryBg, color:C.textLight }}>💼 {o.venture}</span>}
        {o.link && <a href={o.link} target="_blank" rel="noopener noreferrer" style={{ fontSize:11, color:C.accent }}>Open link ↗</a>}
      </div>
      <RadGoalChips ids={o.goalIds} goals={goals}/>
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
    </Card>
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
    <Card style={{ padding:12, marginBottom:14 }}>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        <input value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }}
          placeholder="Spotted something? Add it to your radar…" style={{ ...rad_field(), flex:'2 1 200px', width:'auto' }}/>
        <select value={type} onChange={e => setType(e.target.value)} style={{ ...rad_field(), flex:'1 1 130px', width:'auto' }}>{RAD_TYPES.map(t => <option key={t}>{t}</option>)}</select>
        <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} style={{ ...rad_field(), flex:'1 1 130px', width:'auto' }} aria-label="Deadline"/>
        <button onClick={add} style={rad_btn(true)}>Add</button>
      </div>
    </Card>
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
    <Card style={{ marginBottom:14, background:C.gradA }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, flexWrap:'wrap' }}>
        <div>
          <SectionHeading style={{ marginBottom:2 }}>✦ What should I go for?</SectionHeading>
          <div style={{ fontSize:12, color:C.textLight }}>Three picks from your goals and what’s on your radar. Nothing is added for you.</div>
        </div>
        <button onClick={ask} disabled={busy} style={rad_btn(true)}>{busy ? 'Thinking…' : text ? 'Ask again' : 'Ask'}</button>
      </div>
      {text && <div style={{ marginTop:10, fontSize:13, color:C.text, lineHeight:1.7, whiteSpace:'pre-wrap' }}>{text}</div>}
    </Card>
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
        <Pill active={type === 'All'} onClick={() => setType('All')}>All</Pill>
        {types.map(t => <Pill key={t} active={type === t} onClick={() => setType(t)}>{RAD_TYPE_EMOJI[t]} {t}</Pill>)}
      </div>}
      {list.filter(o => !rad_isArchived(o)).length === 0
        ? <EmptyState icon="📡" title="Nothing on your radar yet" text="Internships, pitch competitions, grants, speaking spots and press — add them as you spot them, tie them to a goal, and never miss a deadline."/>
        : <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))', gap:12, alignItems:'start' }}>
            {RAD_OPEN.map(s => {
              const col = open.filter(o => o.status === s).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
              return (
                <div key={s} style={{ minWidth:0, background:`${C.pinkLight}80`, borderRadius:18, padding:10, border:`0.5px solid ${C.border}` }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'2px 4px 8px' }}>
                    <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:15, color:C.rose }}>{RAD_STATUS_EMOJI[s]} {s}</span>
                    <span style={{ fontSize:11, color:C.textMuted }}>{col.length}</span>
                  </div>
                  <div style={{ display:'grid', gap:8 }}>
                    {col.length ? col.map(o => <RadCard key={o.id} o={o} goals={goals} onEdit={onEdit}/>)
                      : <div style={{ fontSize:11.5, color:C.textMuted, padding:'6px 4px' }}>Nothing here yet</div>}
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
  if (!open.length && !undated.length) return <EmptyState icon="⏳" title="No deadlines yet" text="Add a deadline to an opportunity and it lines up here, soonest first."/>;
  const Row = ({ o }) => {
    const d = hub_diff(today, o.deadline);
    const soon = d >= 0 && d <= 30;
    return (
      <div onClick={() => onEdit(o)} style={{ display:'flex', gap:12, alignItems:'center', padding:'10px 12px', borderRadius:14, cursor:'pointer', flexWrap:'wrap',
        background: soon ? C.pinkLight : 'transparent', opacity: d < 0 ? .6 : 1, marginBottom:4 }}>
        <div style={{ width:52, textAlign:'center', flexShrink:0 }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:19, color: d <= 7 && d >= 0 ? '#b8344f' : C.rose, lineHeight:1 }}>{hub_keyDate(o.deadline).getDate()}</div>
          <div style={{ fontSize:10, color:C.textMuted, textTransform:'uppercase' }}>{hub_keyDate(o.deadline).toLocaleDateString('en-US', { month:'short' })}</div>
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
    <Card>
      <SectionHeading>⏳ Deadlines</SectionHeading>
      <div style={{ fontSize:12, color:C.textLight, marginBottom:8 }}>The next 30 days are highlighted. Tap one to edit.</div>
      {open.map(o => <Row key={o.id} o={o}/>)}
      {undated.length > 0 && <div style={{ marginTop:12, fontSize:12, color:C.textMuted }}>No deadline yet: {undated.map(o => o.title).join(', ')}</div>}
    </Card>
  );
};

const RadArchive = ({ list }) => {
  const done = list.filter(rad_isArchived).sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  if (!done.length) return <EmptyState icon="🏆" title="Nothing archived yet" text="Wins, passes and anything you archive land here."/>;
  const won = done.filter(o => o.status === 'Won').length;
  return (
    <div>
      {won > 0 && <div style={{ marginBottom:12, fontSize:13, color:C.rose }}>🏆 {won} win{won === 1 ? '' : 's'} so far — look at you.</div>}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))', gap:12 }}>
        {done.map(o => (
          <Card key={o.id} style={{ padding:12, minWidth:0 }}>
            <div style={{ fontSize:14, color:C.text, fontWeight:500, overflowWrap:'anywhere' }}>{RAD_STATUS_EMOJI[o.status] || '🗄'} {o.title}</div>
            <div style={{ fontSize:11.5, color:C.textLight, marginTop:2 }}>{[o.type, o.org, o.status].filter(Boolean).join(' · ')}</div>
            <button onClick={() => { if (rad_patch(o.id, { archived:false, status: RAD_OPEN.includes(o.status) ? o.status : 'Spotted' })) rad_say('Back on your radar 📡'); }}
              style={{ ...rad_btn(false), marginTop:10 }}>↺ Restore</button>
          </Card>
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
  return (
    <div>
      <PageTitle subtitle={`${open.length} open${dueSoon ? ` · ${dueSoon} due in the next two weeks` : ''}`}
        right={<button onClick={() => setEditing({})} style={rad_btn(true)}>+ Add opportunity</button>}>
        {page === 'Radar' ? 'Opportunity Radar' : page}
      </PageTitle>
      {page === 'Radar' && <RadBoard list={list} goals={goals} onEdit={setEditing}/>}
      {page === 'Deadlines' && <RadDeadlines list={list} onEdit={setEditing}/>}
      {page === 'Archive' && <RadArchive list={list}/>}
      {editing && <RadForm initial={editing.id != null ? editing : null} goals={goals} onClose={() => { setEditing(null); setRev(r => r + 1); }}/>}
    </div>
  );
};
