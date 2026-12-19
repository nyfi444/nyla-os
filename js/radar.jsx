/* ── Internships (was Opportunity Radar) ───────────────────────────────
   Since Dec 19, 2026 this page is for getting an internship: every
   application as a card moving Saved > Preparing > Applied > Interviewing
   > Offer, with a checklist per application (resume, cover letter,
   referral, submitted, thank-you), a nudge to follow up when an
   application has gone quiet, and a weekly goal for how many to send.
   Apply Kit (js/internship-kit.jsx) holds the materials she reuses.
   Other kinds (grants, pitch competitions...) still work as before.

   Stage names: the saved status values did not change, only the names on
   screen (RAD_STAGE). Spotted shows as Saved, Interview as Interviewing,
   Won as Offer, Passed as Closed.

   Globals the app is wired to
     RadarPanel({ sub })       sub is 'Applications', 'Deadlines', 'Apply Kit'
                               or 'Archive' ('Radar' still means Applications)
     window.nylaHubs.radar     { context() } for the AI coach: what is due
                               in the next 14 days and the count per status

   Storage
     nylaos_opportunities  [{ id, title, type, org, link, deadline
                           ('YYYY-MM-DD' or ''), amount, status, goalIds:[],
                           venture, notes, archived, created, updated,
                           season, location, contact, interviewDate,
                           steps:{ resume, cover, referral, submitted, thanks },
                           appliedAt ('YYYY-MM-DD', set the first time it
                           moves to Applied) }]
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
const RAD_STATUSES = ['Spotted', 'Preparing', 'Applied', 'Interview', 'Won', 'Passed'];
const RAD_OPEN = ['Spotted', 'Preparing', 'Applied', 'Interview'];
// Muted inks per status (wine, plum, slate, sage, ochre), the grown-up hub language in js/hub-ui.jsx.
const RAD_STAGE = { Spotted:'Saved', Preparing:'Preparing', Applied:'Applied', Interview:'Interviewing', Won:'Offer', Passed:'Closed' };
const rad_stage = s => RAD_STAGE[s] || s;
const RAD_STEPS = [['resume', 'Resume tailored'], ['cover', 'Cover letter'], ['referral', 'Asked for a referral'], ['submitted', 'Submitted'], ['thanks', 'Thank-you sent']];
const RAD_FOLLOW_DAYS = 10;
const RAD_STATUS_COLOR = { Spotted:'#5b4a8a', Preparing:'#8e3b5c', Applied:'#4f5d73', Interview:'#9a6b2f', Won:'#4d6b5a', Passed:'#9a8a92' };

const rad_load = () => { const v = hub_read(RAD_KEY, []); return Array.isArray(v) ? v.filter(o => o && o.id != null && o.title) : []; };
// Re-reads before writing so a change from another device is kept.
const rad_update = fn => {
  const raw = hub_read(RAD_KEY, []);
  if (!Array.isArray(raw)) { try { toast('Your opportunities could not be read, so nothing was changed.', 'error', 4000); } catch (e) {} return false; }
  return hub_write(RAD_KEY, fn(raw));
};
const rad_stamp = (o, patch) => ({ ...o, ...patch, ...(patch.status === 'Applied' && !o.appliedAt ? { appliedAt: hub_today() } : {}), updated: new Date().toISOString() });
const rad_patch = (id, patch) => rad_update(list => list.map(o => o && String(o.id) === String(id) ? rad_stamp(o, patch) : o));
// An application that has sat at Applied for RAD_FOLLOW_DAYS or more: time for a polite follow-up.
const rad_needsFollowUp = (o, today) => o.status === 'Applied' && !rad_isArchivedPure(o) && !!(o.appliedAt || o.updated)
  && hub_diff(String(o.appliedAt || o.updated).slice(0, 10), today) >= RAD_FOLLOW_DAYS;
const rad_isArchivedPure = o => o.archived || o.status === 'Won' || o.status === 'Passed';
// How many were sent in the week that starts on monday (YYYY-MM-DD).
const rad_sentThisWeek = (list, monday) => list.filter(o => o.appliedAt && o.appliedAt >= monday && hub_diff(monday, o.appliedAt) < 7).length;
const rad_isArchived = o => rad_isArchivedPure(o);
const rad_daysLeft = o => o.deadline && hub_isKey(o.deadline) ? hub_diff(hub_today(), o.deadline) : null;
const rad_goals = () => { const g = hub_read('nylaos_goals', []); return Array.isArray(g) ? g.filter(x => x && x.id != null && x.title) : []; };
const rad_say = (m, t, ms) => { try { toast(m, t || 'success', ms || 2000); } catch (e) {} };

const rad_prepTask = o => {
  const today = hub_today();
  let date = today;
  if (o.deadline && hub_isKey(o.deadline)) { const d = hub_addDays(o.deadline, -3); date = d < today ? today : d; }
  if (hub_addTask(`Prep: ${o.title}${o.org ? ` (${o.org})` : ''}`, { calendarDate: date, venture: o.venture || undefined }))
    rad_say(`Prep task added for ${hub_fmt(date)}`);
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
const rad_ink = () => (typeof HUB_INK !== 'undefined' ? HUB_INK : '#4a1f33');
const RAD_WINE = '#8e3b5c', RAD_OCHRE = '#9a6b2f', RAD_SLATE = '#4f5d73';
const rad_field = () => ({ width:'100%', padding:'9px 12px', borderRadius:10, border:`1px solid ${C.border}`, background:C.card, color:C.text, fontSize:13.5, fontFamily:'inherit', boxSizing:'border-box' });
const rad_btn = primary => ({ padding:'6px 13px', borderRadius:999, border: primary ? 'none' : `1px solid ${rad_ink()}33`, background: primary ? rad_ink() : 'transparent',
  color: primary ? '#fff8f4' : rad_ink(), fontSize:12, cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap', letterSpacing:.1 });
const rad_label = () => ({ ...(typeof hub_label !== 'undefined' ? hub_label : { fontSize:10.5, letterSpacing:1.6, textTransform:'uppercase', fontWeight:600 }), fontSize:10, color:'#8a6a78' });

const RadCountdown = ({ o }) => {
  const d = rad_daysLeft(o);
  if (d == null) return <span style={{ fontSize:11.5, color:'#8a6a78' }}>No deadline</span>;
  const hot = d >= 0 && d <= 7, warm = d > 7 && d <= 30;
  const text = d < 0 ? `Closed ${hub_fmt(o.deadline)}` : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : `${d} days left`;
  const color = d < 0 ? '#9a8a92' : hot ? RAD_WINE : warm ? RAD_OCHRE : RAD_SLATE;
  return <span style={{ fontSize:11.5, padding:'3px 10px', borderRadius:999, fontWeight: hot ? 600 : 500, border:`1px solid ${color}44`,
    background: hot ? `${RAD_WINE}0d` : 'transparent', color, whiteSpace:'nowrap' }}>{text}</span>;
};

const RadGoalChips = ({ ids, goals }) => {
  const hits = (Array.isArray(ids) ? ids : []).map(id => goals.find(g => String(g.id) === String(id))).filter(Boolean);
  if (!hits.length) return null;
  return <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginTop:8 }}>
    {hits.map(g => <span key={g.id} style={{ fontSize:11, padding:'2px 9px', borderRadius:999, color:'#5b4a8a', border:'1px solid #5b4a8a33' }}>{g.title}</span>)}
  </div>;
};

const RadSteps = ({ o }) => {
  const steps = o.steps || {};
  return (
    <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginTop:10 }}>
      {RAD_STEPS.map(([k, label]) => { const on = !!steps[k]; return (
        <button key={k} onClick={() => rad_patch(o.id, { steps: { ...steps, [k]: !on } })} aria-pressed={on}
          style={{ fontSize:11, padding:'3px 9px', borderRadius:999, cursor:'pointer', fontFamily:'inherit', border:`1px solid ${on ? '#4d6b5a55' : C.border}`,
            background: on ? '#4d6b5a14' : 'transparent', color: on ? '#4d6b5a' : '#8a6a78', textDecoration:'none' }}>{on ? '✓ ' : ''}{label}</button>
      ); })}
    </div>
  );
};

const RadCard = ({ o, goals, onEdit }) => {
  const idx = RAD_STATUSES.indexOf(o.status);
  const follow = rad_needsFollowUp(o, hub_today());
  const isJob = o.type === 'Internship' || o.type === 'Fellowship';
  const next = RAD_OPEN.includes(o.status) && idx < RAD_OPEN.length - 1 ? RAD_STATUSES[idx + 1] : null;
  const col = RAD_STATUS_COLOR[o.status] || RAD_SLATE;
  const stage = RAD_OPEN.includes(o.status) ? Math.round(100 * (RAD_OPEN.indexOf(o.status) + 1) / RAD_OPEN.length) : 100;
  return (
    <div style={{ minWidth:0, background:'#fffdfb', border:`1px solid ${C.border}`, borderRadius:14, padding:'13px 14px 12px' }}>
      <div style={{ ...rad_label(), color:col, marginBottom:5 }}>{[o.type, o.season].filter(Boolean).join(' · ')}</div>
      <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:16.5, color:rad_ink(), lineHeight:1.25, overflowWrap:'anywhere' }}>{o.title}</div>
      {(o.org || o.amount || o.location) && <div style={{ fontSize:12, color:'#7a5a68', overflowWrap:'anywhere', marginTop:2 }}>{[o.org, o.location, o.amount].filter(Boolean).join(' · ')}</div>}
      {o.interviewDate && hub_isKey(o.interviewDate) && <div style={{ fontSize:12, color:RAD_OCHRE, marginTop:4 }}>Interview {hub_fmt(o.interviewDate)}</div>}
      {follow && <div style={{ fontSize:12, color:RAD_WINE, marginTop:4 }}>Applied {hub_diff(String(o.appliedAt || o.updated).slice(0, 10), hub_today())} days ago. Time to follow up.</div>}
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:10, alignItems:'center' }}>
        <RadCountdown o={o}/>
        {o.venture && <span style={{ fontSize:11.5, color:'#7a5a68' }}>{o.venture}</span>}
        {o.link && <a href={o.link} target="_blank" rel="noopener noreferrer" style={{ fontSize:11.5, color:rad_ink(), textUnderlineOffset:3 }}>Open link</a>}
      </div>
      <RadGoalChips ids={o.goalIds} goals={goals}/>
      {isJob && <RadSteps o={o}/>}
      <div title={rad_stage(o.status)} style={{ height:2, background:`${col}22`, marginTop:12 }}>
        <div style={{ width:`${stage}%`, height:'100%', background:col }}/>
      </div>
      <div style={{ display:'flex', gap:5, flexWrap:'wrap', marginTop:10 }}>
        {next && <button onClick={() => rad_patch(o.id, { status: next })} style={rad_btn(true)}>Move to {rad_stage(next)}</button>}
        {follow && <button onClick={() => { if (hub_addTask(`Follow up: ${o.title}${o.org ? ` (${o.org})` : ''}`, { calendarDate: hub_today() })) rad_say('Follow-up added to today'); }} style={rad_btn(false)}>Follow-up task</button>}
        <select value={o.status} onChange={e => rad_patch(o.id, { status: e.target.value })}
          style={{ ...rad_btn(false), maxWidth:130 }} aria-label="Status">
          {RAD_STATUSES.map(s => <option key={s} value={s}>{rad_stage(s)}</option>)}
        </select>
        <button onClick={() => rad_prepTask(o)} style={rad_btn(false)}>Prep task</button>
        <button onClick={() => onEdit(o)} style={rad_btn(false)}>Edit</button>
        <button onClick={() => { if (rad_patch(o.id, { archived: true })) rad_say('Archived', 'info'); }} style={rad_btn(false)}>Archive</button>
      </div>
    </div>
  );
};

const RAD_BLANK = { title:'', type:'Internship', org:'', link:'', deadline:'', amount:'', status:'Spotted', goalIds:[], venture:'', notes:'', season:'', location:'', contact:'', interviewDate:'' };

const RadForm = ({ initial, goals, onClose }) => {
  const editing = !!(initial && initial.id != null);
  const [f, setF] = React.useState(() => ({ ...RAD_BLANK, ...(initial || {}), goalIds: Array.isArray(initial && initial.goalIds) ? initial.goalIds : [] }));
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const ventures = (() => { try { return Array.isArray(VENTURES) ? VENTURES : []; } catch (e) { return []; } })();
  const toggleGoal = id => set('goalIds', f.goalIds.some(g => String(g) === String(id)) ? f.goalIds.filter(g => String(g) !== String(id)) : [...f.goalIds, id]);
  const save = () => {
    const title = String(f.title || '').trim();
    if (!title) { rad_say('Give it a name first', 'info'); return; }
    let link = String(f.link || '').trim();
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    const clean = { title, type: RAD_TYPES.includes(f.type) ? f.type : 'Other', org: String(f.org || '').trim(), link,
      deadline: hub_isKey(f.deadline) ? f.deadline : '', amount: String(f.amount || '').trim(), status: RAD_STATUSES.includes(f.status) ? f.status : 'Spotted',
      goalIds: f.goalIds, venture: f.venture || '', notes: String(f.notes || ''),
      season: String(f.season || '').trim(), location: String(f.location || '').trim(), contact: String(f.contact || '').trim(),
      interviewDate: hub_isKey(f.interviewDate) ? f.interviewDate : '' };
    const now = new Date().toISOString();
    const ok = editing ? rad_patch(initial.id, clean) : rad_update(list => [...list, rad_stamp({ id: hub_id(), archived:false, created: now }, clean)]);
    if (ok) { rad_say(editing ? 'Saved' : 'Added'); onClose(); }
  };
  return (
    <Modal onClose={onClose} width={580}>
      <div style={{ padding:'22px 22px 20px' }}>
        <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:22, color:rad_ink(), marginBottom:16 }}>{editing ? `Edit ${f.type === 'Internship' ? 'application' : 'opportunity'}` : f.type === 'Internship' ? 'New internship' : 'New opportunity'}</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:10 }}>
          <div style={{ gridColumn:'1 / -1' }}><FieldLabel>{f.type === 'Internship' ? 'Role' : 'What is it?'}</FieldLabel><input autoFocus value={f.title} onChange={e => set('title', e.target.value)} style={rad_field()} placeholder={f.type === 'Internship' ? 'Marketing intern, product intern…' : 'Campus pitch night, a grant…'}/></div>
          <div><FieldLabel>Type</FieldLabel>
            <select value={f.type} onChange={e => set('type', e.target.value)} style={rad_field()}>{RAD_TYPES.map(t => <option key={t}>{t}</option>)}</select></div>
          <div><FieldLabel>Status</FieldLabel>
            <select value={f.status} onChange={e => set('status', e.target.value)} style={rad_field()}>{RAD_STATUSES.map(t => <option key={t} value={t}>{rad_stage(t)}</option>)}</select></div>
          <div><FieldLabel>{f.type === 'Internship' ? 'Company' : 'Organization'}</FieldLabel><input value={f.org} onChange={e => set('org', e.target.value)} style={rad_field()}/></div>
          <div><FieldLabel>Deadline</FieldLabel><input type="date" value={f.deadline} onChange={e => set('deadline', e.target.value)} style={rad_field()}/></div>
          <div><FieldLabel>Season</FieldLabel><input value={f.season} onChange={e => set('season', e.target.value)} style={rad_field()} placeholder="Summer 2027"/></div>
          <div><FieldLabel>Location</FieldLabel><input value={f.location} onChange={e => set('location', e.target.value)} style={rad_field()} placeholder="Remote, New York…"/></div>
          <div><FieldLabel>Contact or referral</FieldLabel><input value={f.contact} onChange={e => set('contact', e.target.value)} style={rad_field()} placeholder="Recruiter, alum, friend there"/></div>
          <div><FieldLabel>Interview date</FieldLabel><input type="date" value={f.interviewDate} onChange={e => set('interviewDate', e.target.value)} style={rad_field()}/></div>
          <div><FieldLabel>Prize, pay or amount</FieldLabel><input value={f.amount} onChange={e => set('amount', e.target.value)} style={rad_field()} placeholder="$5,000, paid, unpaid…"/></div>
          <div><FieldLabel>Venture</FieldLabel>
            <select value={f.venture} onChange={e => set('venture', e.target.value)} style={rad_field()}>
              <option value="">Personal</option>{ventures.map(v => <option key={v}>{v}</option>)}</select></div>
          <div style={{ gridColumn:'1 / -1' }}><FieldLabel>Link</FieldLabel><input value={f.link} onChange={e => set('link', e.target.value)} style={rad_field()} placeholder="Application page"/></div>
        </div>
        <div style={{ marginTop:12 }}>
          <FieldLabel>Ties to these goals</FieldLabel>
          {goals.length ? <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
            {goals.map(g => <HubChip key={g.id} hub="radar" active={f.goalIds.some(x => String(x) === String(g.id))} onClick={() => toggleGoal(g.id)}>{g.title}</HubChip>)}
          </div> : <div style={{ fontSize:12, color:'#8a6a78' }}>No goals yet. Add some in Goals and they’ll show up here.</div>}
        </div>
        <div style={{ marginTop:12 }}><FieldLabel>Notes</FieldLabel><TextArea value={f.notes} onChange={e => set('notes', e.target.value)} height={70} placeholder="What they ask for, who to ask for a reference…"/></div>
        <div style={{ display:'flex', justifyContent:'space-between', gap:8, marginTop:16, flexWrap:'wrap' }}>
          <div>{editing && <button onClick={() => { if (rad_update(l => l.filter(o => !o || String(o.id) !== String(initial.id)))) { rad_say('Removed', 'info'); onClose(); } }}
            style={{ ...rad_btn(false), color:RAD_WINE, borderColor:`${RAD_WINE}44` }}>Delete</button>}</div>
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={onClose} style={rad_btn(false)}>Cancel</button>
            <button onClick={save} style={rad_btn(true)}>{editing ? 'Save' : 'Add'}</button>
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
      setTitle(''); setDeadline(''); rad_say('Added');
    }
  };
  return (
    <div style={{ padding:'12px 14px', marginBottom:16, borderRadius:16, background:'#fffdfb', border:`1px solid ${C.border}` }}>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' }}>
        {typeof HubIcon !== 'undefined' && <HubIcon hub="radar" size={18}/>}
        <input value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }}
          placeholder={type === 'Internship' ? 'Found an internship? Add the role and company' : 'Add it here'} style={{ ...rad_field(), flex:'2 1 200px', width:'auto' }}/>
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
        system: 'You are Nyla’s practical internship coach. She is a 21-year-old entrepreneurship student who runs several ventures. Be brief, specific and direct, in a grown-up tone. No emoji.',
        messages: [{ role: 'user', content: `Today is ${hub_today()}. My goals:\n${g}\n\nApplications I am tracking:\n${o}\n\nWhat should I do this week to land an internship? Give exactly 3 short moves, one line each, numbered 1-3: which applications to push first, who to follow up with, or what kind of roles and companies to add. No intro, no outro, no emoji.` }],
        maxTokens: 600,
      });
      setText(reply);
    } catch (e) { rad_say(e.message || 'Could not reach AI right now.', 'error', 4000); }
    setBusy(false);
  };
  return (
    <HubSection hub="radar" title="This week’s three moves" sub="From your goals and your applications. Nothing is added for you."
      right={<button onClick={ask} disabled={busy} style={rad_btn(true)}>{busy ? 'Thinking…' : text ? 'Ask again' : 'Ask'}</button>}>
      {text ? <div style={{ fontSize:13.5, color:C.text, lineHeight:1.75, whiteSpace:'pre-wrap' }}>{typeof hub_plain === 'function' ? hub_plain(text) : text}</div>
        : <div style={{ fontSize:12.5, color:'#8a6a78', fontStyle:'italic' }}>Ask at the start of the week, or whenever you’re not sure what to send next.</div>}
    </HubSection>
  );
};

const rad_typeStarter = t => t === 'Speaking' ? 'A speaking spot' : t === 'Press' ? 'A press feature' : t === 'Internship' ? 'An internship' : `A ${t.toLowerCase()}`;

const RadBoard = ({ list, goals, onEdit }) => {
  const [type, setType] = React.useState('All');
  const open = list.filter(o => !rad_isArchived(o) && (type === 'All' || o.type === type));
  const types = RAD_TYPES.filter(t => list.some(o => !rad_isArchived(o) && o.type === t));
  return (
    <div>
      <RadQuickAdd/>
      <RadSuggest open={list.filter(o => !rad_isArchived(o))} goals={goals}/>
      {types.length > 1 && <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14 }}>
        <HubChip hub="radar" active={type === 'All'} onClick={() => setType('All')}>All</HubChip>
        {types.map(t => <HubChip key={t} hub="radar" active={type === t} onClick={() => setType(t)}>{t}</HubChip>)}
      </div>}
      {list.filter(o => !rad_isArchived(o)).length === 0
        ? <HubEmpty hub="radar" title="No applications yet" text="Add internships as you find them. Each one gets a checklist, a deadline countdown and a nudge when it’s time to follow up."
            starters={RAD_TYPES.filter(t => t !== 'Other').map(t => ({ label: rad_typeStarter(t), type:t }))}
            onStarter={st => onEdit({ type: st.type })}/>
        : <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))', gap:14, alignItems:'start' }}>
            {RAD_OPEN.map(s => {
              const col = open.filter(o => o.status === s).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
              const sc = RAD_STATUS_COLOR[s];
              return (
                <div key={s} style={{ minWidth:0, background:'#fffdfb', borderRadius:16, padding:'12px 10px 10px', border:`1px solid ${C.border}`, borderTop:`2px solid ${sc}` }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', padding:'0 4px 10px' }}>
                    <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:17, color:rad_ink() }}>{rad_stage(s)}</span>
                    <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:15, color:sc }}>{col.length}</span>
                  </div>
                  <div style={{ display:'grid', gap:8 }}>
                    {col.length ? col.map(o => <RadCard key={o.id} o={o} goals={goals} onEdit={onEdit}/>)
                      : <div style={{ fontSize:12, color:'#8a6a78', fontStyle:'italic', padding:'12px 8px', textAlign:'center', borderTop:`1px solid ${C.border}` }}>Nothing here yet</div>}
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
  if (!open.length && !undated.length) return <HubEmpty hub="radar" title="No deadlines yet" text="Add a deadline to an opportunity and it lines up here, soonest first."
    starters={['Internship', 'Grant', 'Pitch competition', 'Fellowship'].map(t => ({ label: rad_typeStarter(t), type:t }))}
    onStarter={st => onEdit({ type: st.type })}/>;
  const Row = ({ o }) => {
    const d = hub_diff(today, o.deadline);
    const soon = d >= 0 && d <= 30, hot = d >= 0 && d <= 7;
    return (
      <div onClick={() => onEdit(o)} style={{ display:'flex', gap:16, alignItems:'center', padding:'12px 4px', cursor:'pointer', flexWrap:'wrap',
        opacity: d < 0 ? .5 : 1, borderTop:`1px solid ${C.border}` }}>
        <div style={{ width:52, textAlign:'center', flexShrink:0, paddingRight:14, borderRight:`1px solid ${hot ? RAD_WINE : soon ? rad_ink() : C.border}55` }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:26, lineHeight:1, color: hot ? RAD_WINE : rad_ink() }}>{hub_keyDate(o.deadline).getDate()}</div>
          <div style={{ ...rad_label(), fontSize:9.5, marginTop:3 }}>{hub_keyDate(o.deadline).toLocaleDateString('en-US', { month:'short' })}</div>
        </div>
        <div style={{ flex:'1 1 160px', minWidth:0 }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:16, color:rad_ink(), overflowWrap:'anywhere' }}>{o.title}</div>
          <div style={{ fontSize:12, color:'#7a5a68' }}>{[o.type, o.org, rad_stage(o.status)].filter(Boolean).join(' · ')}</div>
        </div>
        <RadCountdown o={o}/>
      </div>
    );
  };
  return (
    <HubSection hub="radar" title="Soonest first" sub="The next 30 days come first. Tap one to edit.">
      {open.map(o => <Row key={o.id} o={o}/>)}
      {undated.length > 0 && <div style={{ marginTop:12, fontSize:12, color:'#8a6a78' }}>No deadline yet: {undated.map(o => o.title).join(', ')}</div>}
    </HubSection>
  );
};

const RadArchive = ({ list }) => {
  const done = list.filter(rad_isArchived).sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  if (!done.length) return <HubEmpty hub="radar" title="Nothing archived yet" text="Offers, closed applications and anything you archive land here. Your record, building."/>;
  const won = done.filter(o => o.status === 'Won').length;
  return (
    <div>
      {won > 0 && <div style={{ marginBottom:16, padding:'14px 18px', borderRadius:14, fontFamily:"'DM Serif Display',serif", fontSize:19, color:'#4d6b5a',
        background:'#fffdfb', border:`1px solid ${C.border}`, borderLeft:'2px solid #4d6b5a' }}>{won} offer{won === 1 ? '' : 's'} so far.</div>}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))', gap:12 }}>
        {done.map(o => (
          <div key={o.id} style={{ padding:'13px 14px 12px', minWidth:0, borderRadius:14, background:'#fffdfb', border:`1px solid ${C.border}`, borderTop:`2px solid ${RAD_STATUS_COLOR[o.status] || '#9a8a92'}` }}>
            <div style={{ ...rad_label(), color: RAD_STATUS_COLOR[o.status] || '#9a8a92', marginBottom:4 }}>{o.archived && RAD_OPEN.includes(o.status) ? 'Archived' : rad_stage(o.status)}</div>
            <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:16, color:rad_ink(), overflowWrap:'anywhere' }}>{o.title}</div>
            <div style={{ fontSize:12, color:'#7a5a68', marginTop:2 }}>{[o.type, o.org].filter(Boolean).join(' · ')}</div>
            <button onClick={() => { if (rad_patch(o.id, { archived:false, status: RAD_OPEN.includes(o.status) ? o.status : 'Spotted' })) rad_say('Back in Applications'); }}
              style={{ ...rad_btn(false), marginTop:10 }}>Restore</button>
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
  const today = hub_today();
  const dueSoon = open.filter(o => { const d = rad_daysLeft(o); return d != null && d >= 0 && d <= 14; }).length;
  const page = sub === 'Deadlines' ? 'Deadlines' : sub === 'Archive' ? 'Archive' : sub === 'Apply Kit' ? 'Apply Kit' : 'Applications';
  const won = list.filter(o => o.status === 'Won').length;
  const sent = open.filter(o => ['Applied', 'Interview'].includes(o.status)).length;
  const interviewing = open.filter(o => o.status === 'Interview').length;
  const followUps = open.filter(o => rad_needsFollowUp(o, today)).length;
  const monday = hub_addDays(today, -((hub_keyDate(today).getDay() + 6) % 7));
  const target = typeof ink_weeklyTarget === 'function' ? ink_weeklyTarget() : 3;
  const thisWeek = rad_sentThisWeek(list, monday);
  const next = open.map(o => ({ o, d: rad_daysLeft(o) })).filter(x => x.d != null && x.d >= 0).sort((x, y) => x.d - y.d)[0];
  const line = next ? `Next deadline: ${next.o.title}${next.o.org ? ` at ${next.o.org}` : ''}, ${next.d === 0 ? 'today' : next.d === 1 ? 'tomorrow' : `in ${next.d} days`}.`
    : open.length ? 'No deadlines set yet. Give each application a date so nothing slips.' : 'Track every internship from saved to offer, with your materials one tap away.';
  const goTo = sb => window._navigateTo && window._navigateTo('radar', sb);
  const titles = { Applications:'Internships', Deadlines:'Deadlines', 'Apply Kit':'Apply Kit', Archive:'Archive' };
  const lines = { Deadlines:'Every date that matters, soonest first.', 'Apply Kit':'Everything you reuse when you apply, ready to copy.', Archive:'Offers, closed applications, your record so far.' };
  return (
    <div className="fade-in" style={{ maxWidth:1100 }}>
      <HubHero hub="radar" compact={page !== 'Applications'}
        eyebrow={page === 'Applications' ? `Internships · ${new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' })}` : 'Internships'}
        title={titles[page]} line={page === 'Applications' ? line : lines[page]}
        chips={[
          { text:`${thisWeek} of ${target} sent this week`, tone: thisWeek >= target ? '#4d6b5a' : undefined, onClick: page !== 'Apply Kit' ? () => goTo('Apply Kit') : undefined },
          dueSoon ? { text:`${dueSoon} due in two weeks`, tone:RAD_WINE, onClick: page !== 'Deadlines' ? () => goTo('Deadlines') : undefined } : null,
          followUps ? { text:`${followUps} to follow up`, tone:RAD_WINE, onClick: page !== 'Applications' ? () => goTo('Applications') : undefined } : null,
          won ? { text:`${won} offer${won === 1 ? '' : 's'}`, onClick: page !== 'Archive' ? () => goTo('Archive') : undefined } : null,
        ]}
        actions={page === 'Apply Kit' ? [] : [{ label:'Add internship', primary:true, onClick:() => setEditing({}) }]}/>
      {page === 'Applications' && open.length > 0 && <HubStats hub="radar" items={[
        { label:'Sent this week', value:`${thisWeek}/${target}`, pct: Math.min(100, Math.round(100 * thisWeek / Math.max(1, target))), sub: thisWeek >= target ? 'goal met' : `${target - thisWeek} to go` },
        { label:'Sent', value:sent, sub:'applied or interviewing' },
        { label:'Interviewing', value:interviewing, color: interviewing ? RAD_OCHRE : undefined, sub: interviewing ? 'prep with your kit' : 'the first is coming' },
        { label:'Follow up', value:followUps, color: followUps ? RAD_WINE : undefined, sub: followUps ? `quiet ${RAD_FOLLOW_DAYS}+ days` : 'all fresh' },
      ]}/>}
      {page === 'Applications' && <RadBoard list={list} goals={goals} onEdit={setEditing}/>}
      {page === 'Deadlines' && <RadDeadlines list={list} onEdit={setEditing}/>}
      {page === 'Archive' && <RadArchive list={list}/>}
      {page === 'Apply Kit' && (typeof InternKit === 'function' ? <InternKit list={list}/> : null)}
      {editing && <RadForm initial={editing} goals={goals} onClose={() => { setEditing(null); setRev(r => r + 1); }}/>}
    </div>
  );
};
