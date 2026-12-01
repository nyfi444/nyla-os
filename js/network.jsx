/* ── Network (People & Network › Network) ─────────────────────────────
   The mentors, speakers and contacts she meets: who they are, what you
   talked about, when to follow up, and which goal each person ties to.
   Same records as People (js/people.jsx); this page only adds optional
   fields and a view of the people who count as her network.

   Globals the app is wired to
     NetworkPage()               the "Network" sub-page
     window.nylaHubs.network     { context() } for the AI coach: overdue
                                 follow-ups and the coldest contacts

   Storage
     nylaos_people   the People list. Extra optional fields on a person:
                     role, org, howMet, goalIds:[goal id], followUp
                     ('YYYY-MM-DD' or null), network:true.
                     A person is in the Network when network === true or
                     their circle is Mentors or Work. All writes go through
                     people.jsx (ppl_add / ppl_patch / ppl_addLog), which
                     re-read before writing and keep unknown fields.
     nylaos_goals    read only, for goal chips ([{ id, title, ... }])

   "Going cold": last contact (or added date, when nothing is logged) 45+
   days ago, or a follow-up date that has passed. Snoozed people are left
   out until their snooze ends.

   Loads before the main app script: the top level must not touch app
   globals. Every top-level name here is prefixed net_ / NET_ / Net. */

const NET_COLD_DAYS = 45;
const NET_CIRCLES = ['Mentors', 'Work'];

const net_people = () => { try { return typeof ppl_load === 'function' ? ppl_load() : []; } catch (e) { return []; } };
const net_goals = () => { const g = hub_read('nylaos_goals', []); return Array.isArray(g) ? g.filter(x => x && x.id != null && x.title) : []; };
const net_inNetwork = p => !!p && (p.network === true || NET_CIRCLES.includes(p.circle));
const net_lastTouch = p => p.lastContact || (p.created ? String(p.created).slice(0, 10) : null);
const net_daysSince = (p, today) => { const k = net_lastTouch(p); return k && hub_isKey(k) ? hub_diff(k, today) : null; };
const net_goalIds = p => Array.isArray(p.goalIds) ? p.goalIds : [];
const net_lastTalk = p => {
  const log = Array.isArray(p.log) ? [...p.log].sort((a, b) => String(b.date).localeCompare(String(a.date))) : [];
  return log.find(l => l.text && l.text.trim()) || log[0] || null;
};
// { cold, overdue, days } for one person today.
const net_state = (p, today) => {
  const days = net_daysSince(p, today);
  const snoozed = p.snoozeUntil && hub_isKey(p.snoozeUntil) && p.snoozeUntil > today;
  const overdue = !!(p.followUp && hub_isKey(p.followUp) && p.followUp < today);
  const cold = !snoozed && (overdue || (days != null && days >= NET_COLD_DAYS));
  return { cold, overdue, days, snoozed };
};
const net_coldList = (list, today) => list
  .filter(net_inNetwork)
  .map(p => ({ p, s: net_state(p, today) }))
  .filter(x => x.s.cold)
  .sort((a, b) => (b.s.overdue - a.s.overdue) || ((b.s.days || 0) - (a.s.days || 0)));

const net_say = (msg, type, ms) => { try { toast(msg, type || 'success', ms || 2000); } catch (e) {} };

const net_talkedToday = p => {
  const today = hub_today();
  if (typeof ppl_addLog !== 'function') return;
  const id = ppl_addLog(p.id, { date: today, kind: 'in person', text: 'Caught up' });
  if (id == null) return;
  ppl_patch(p.id, { followUp: null });
  net_say(`Logged a catch-up with ${String(p.name).split(' ')[0]}`);
};
const net_snooze = p => {
  if (typeof ppl_patch !== 'function') return;
  if (ppl_patch(p.id, { snoozeUntil: hub_addDays(hub_today(), 14) })) net_say('Snoozed for two weeks', 'info');
};
const net_followTask = p => {
  const first = String(p.name).split(' ')[0];
  if (hub_addTask(`Follow up with ${p.name}${p.org ? ` (${p.org})` : ''}`, { calendarDate: hub_today() })) net_say(`Task added: follow up with ${first}`);
};

/* ── Coach context ─────────────────────────────────────────────────── */
window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.network = {
  context() {
    const today = hub_today();
    const list = net_people().filter(net_inNetwork);
    if (!list.length) return '';
    const cold = net_coldList(list, today);
    const overdue = cold.filter(x => x.s.overdue).map(x => x.p.name).slice(0, 5);
    const coldest = cold.filter(x => !x.s.overdue).slice(0, 3).map(x => `${x.p.name} (${x.s.days}d)`);
    const lines = [`Network: ${list.length} contact${list.length === 1 ? "" : "s"}.`];
    if (overdue.length) lines.push(`Overdue follow-ups: ${overdue.join(', ')}.`);
    if (coldest.length) lines.push(`Going cold: ${coldest.join(', ')}.`);
    return lines.join('\n');
  },
};

/* ── Small pieces ──────────────────────────────────────────────────── */
// Muted status inks, in the grown-up hub language (js/hub-ui.jsx).
const NET_INK = { wine:'#8e3b5c', plum:'#5b4a8a', slate:'#4f5d73', sage:'#4d6b5a', ochre:'#9a6b2f' };
const net_ink = () => (typeof HUB_INK !== 'undefined' ? HUB_INK : '#4a1f33');
const net_field = () => ({ width:'100%', padding:'9px 12px', borderRadius:10, border:`1px solid ${C.border}`, background:C.card, color:C.text, fontSize:13.5, fontFamily:'inherit', boxSizing:'border-box' });
const net_btn = (primary) => ({ padding:'7px 14px', borderRadius:999, border: primary ? 'none' : `1px solid ${net_ink()}33`, background: primary ? net_ink() : 'transparent',
  color: primary ? '#fff8f4' : net_ink(), fontSize:12.5, cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap', letterSpacing:.1 });
const net_label = () => ({ ...(typeof hub_label !== 'undefined' ? hub_label : { fontSize:10.5, letterSpacing:1.6, textTransform:'uppercase', fontWeight:600 }), fontSize:10, color:'#8a6a78' });

const NetGoalChips = ({ ids, goals }) => {
  const hits = ids.map(id => goals.find(g => String(g.id) === String(id))).filter(Boolean);
  if (!hits.length) return null;
  return (
    <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginTop:10 }}>
      {hits.map(g => <span key={g.id} style={{ fontSize:11.5, padding:'3px 10px', borderRadius:999, color:NET_INK.plum, border:`1px solid ${NET_INK.plum}33` }}>{g.title}</span>)}
    </div>
  );
};

// A fine ring with a serif initial.
const NetAvatar = ({ name, size = 44 }) => {
  const c = Array.from(String(name || '').trim())[0];
  return <div style={{ width:size, height:size, borderRadius:'50%', flexShrink:0, display:'grid', placeItems:'center', border:`1px solid ${net_ink()}38`,
    background:'#fffdfb', color:net_ink(), fontFamily:"'DM Serif Display',serif", fontSize:size * 0.42 }}>{c ? c.toUpperCase() : '·'}</div>;
};
// The thin top rule on a card: overdue wine, cold slate, recent sage, else ink.
const net_accent = s => s.overdue ? NET_INK.wine : s.cold ? NET_INK.slate : (s.days != null && s.days <= 14) ? NET_INK.sage : `${net_ink()}55`;
const NetPill = ({ color, children }) => <span style={{ fontSize:11.5, padding:'3px 10px', borderRadius:999, border:`1px solid ${color}40`, color, whiteSpace:'nowrap' }}>{children}</span>;

const NetPersonCard = ({ p, goals, today, onEdit }) => {
  const s = net_state(p, today);
  const last = net_lastTalk(p);
  const accent = net_accent(s);
  return (
    <div style={{ position:'relative', minWidth:0, background:'#fffdfb', border:`1px solid ${C.border}`, borderTop:`2px solid ${accent}`, borderRadius:16, padding:'16px 16px 14px' }}>
      <div style={{ display:'flex', gap:12, alignItems:'flex-start' }}>
        <NetAvatar name={p.name}/>
        <div style={{ minWidth:0, flex:1 }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:17, color:net_ink(), overflow:'hidden', textOverflow:'ellipsis' }}>{p.name}</div>
          <div style={{ fontSize:12, color:'#7a5a68', overflowWrap:'anywhere' }}>
            {[p.role, p.org].filter(Boolean).join(' · ') || (p.circle === 'Mentors' ? 'Mentor' : 'Contact')}
          </div>
          {p.howMet && <div style={{ fontSize:11.5, color:'#8a6a78', marginTop:2 }}>Met: {p.howMet}</div>}
        </div>
        <button onClick={() => onEdit(p)} title="Edit" style={{ ...net_btn(false), padding:'4px 12px' }}>Edit</button>
      </div>
      <div style={{ marginTop:12, fontSize:12.5, color:C.text, lineHeight:1.6, borderLeft:`2px solid ${net_ink()}22`, padding:'2px 0 2px 12px' }}>
        <div style={{ ...net_label(), marginBottom:3 }}>Last conversation{last ? ` · ${hub_fmt(last.date)}` : ''}</div>
        {last ? (last.text ? last.text.slice(0, 180) : `${last.kind}`) : <span style={{ color:'#8a6a78', fontStyle:'italic' }}>Nothing logged yet. Note what you talked about.</span>}
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginTop:10 }}>
        {p.followUp && <NetPill color={s.overdue ? NET_INK.wine : NET_INK.ochre}>Follow up {s.overdue ? `was ${hub_fmt(p.followUp)}` : hub_fmt(p.followUp)}</NetPill>}
        {s.days != null && <NetPill color={s.overdue ? NET_INK.wine : s.cold ? NET_INK.slate : NET_INK.sage}>
          {s.days <= 0 ? 'Talked today' : s.cold ? `${s.days} days quiet` : `${s.days} days since last touch`}
        </NetPill>}
      </div>
      <NetGoalChips ids={net_goalIds(p)} goals={goals}/>
    </div>
  );
};

const NET_BLANK = { name:'', role:'', org:'', howMet:'', circle:'Mentors', goalIds:[], followUp:'', note:'' };

const NetForm = ({ initial, goals, onClose }) => {
  const editing = !!(initial && initial.id != null);
  const [f, setF] = React.useState(() => editing
    ? { name:initial.name, role:initial.role || '', org:initial.org || '', howMet:initial.howMet || '', circle: NET_CIRCLES.includes(initial.circle) ? initial.circle : initial.circle || 'Mentors',
        goalIds: net_goalIds(initial), followUp: initial.followUp || '', note:'' }
    : { ...NET_BLANK, ...(initial || {}), goalIds: [] });
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const toggleGoal = id => set('goalIds', f.goalIds.some(g => String(g) === String(id)) ? f.goalIds.filter(g => String(g) !== String(id)) : [...f.goalIds, id]);
  const save = () => {
    const name = f.name.trim();
    if (!name) { net_say('Add a name first', 'info'); return; }
    if (typeof ppl_add !== 'function') { net_say('People isn’t loaded yet. Try again in a moment.', 'error'); return; }
    const extra = { name, role:f.role.trim(), org:f.org.trim(), howMet:f.howMet.trim(), goalIds:f.goalIds, followUp: hub_isKey(f.followUp) ? f.followUp : null, network:true };
    let id = editing ? initial.id : null;
    if (editing) {
      if (!ppl_patch(id, { ...extra, circle: f.circle })) return;
    } else {
      const made = ppl_add({ name, circle: f.circle });
      if (!made) return;
      id = made.id;
      if (!ppl_patch(id, extra)) return;
    }
    if (f.note.trim()) ppl_addLog(id, { date: hub_today(), kind: 'note', text: f.note });
    net_say(editing ? 'Saved' : `${name.split(' ')[0]} is in your network`);
    onClose();
  };
  return (
    <Modal onClose={onClose} width={560}>
      <div style={{ padding:'22px 22px 20px' }}>
        <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:22, color:net_ink(), marginBottom:16 }}>{editing ? `Edit ${initial.name}` : 'Add a contact'}</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:10 }}>
          <div><FieldLabel>Name</FieldLabel><input autoFocus value={f.name} onChange={e => set('name', e.target.value)} style={net_field()} placeholder="Who did you meet?"/></div>
          <div><FieldLabel>Role</FieldLabel><input value={f.role} onChange={e => set('role', e.target.value)} style={net_field()} placeholder="Founder, speaker, professor…"/></div>
          <div><FieldLabel>Organization</FieldLabel><input value={f.org} onChange={e => set('org', e.target.value)} style={net_field()}/></div>
          <div><FieldLabel>How you met</FieldLabel><input value={f.howMet} onChange={e => set('howMet', e.target.value)} style={net_field()} placeholder="Pitch night, LinkedIn, class…"/></div>
          <div><FieldLabel>Circle</FieldLabel>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {NET_CIRCLES.map(c => <HubChip key={c} hub="network" active={f.circle === c} onClick={() => set('circle', c)}>{c === 'Mentors' ? 'Mentor' : 'Work'}</HubChip>)}
            </div>
          </div>
          <div><FieldLabel>Follow up on</FieldLabel><input type="date" value={f.followUp} onChange={e => set('followUp', e.target.value)} style={net_field()}/></div>
        </div>
        <div style={{ marginTop:12 }}>
          <FieldLabel>Ties to these goals</FieldLabel>
          {goals.length ? <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
            {goals.map(g => <HubChip key={g.id} hub="network" active={f.goalIds.some(x => String(x) === String(g.id))} onClick={() => toggleGoal(g.id)}>{g.title}</HubChip>)}
          </div> : <div style={{ fontSize:12, color:'#8a6a78' }}>No goals yet. Add some in Goals and they’ll show up here.</div>}
        </div>
        <div style={{ marginTop:12 }}>
          <FieldLabel>{editing ? 'Add a note about your last talk' : 'What you talked about'}</FieldLabel>
          <TextArea value={f.note} onChange={e => set('note', e.target.value)} height={80} placeholder="Advice they gave, what they’re working on, what you promised…"/>
        </div>
        <div style={{ display:'flex', justifyContent:'flex-end', gap:8, marginTop:16 }}>
          <button onClick={onClose} style={net_btn(false)}>Cancel</button>
          <button onClick={save} style={net_btn(true)}>{editing ? 'Save' : 'Add to network'}</button>
        </div>
      </div>
    </Modal>
  );
};

const NetColdRow = ({ p, s }) => (
  <div style={{ display:'flex', alignItems:'center', gap:12, flexWrap:'wrap', padding:'12px 0', borderTop:`1px solid ${C.border}` }}>
    <NetAvatar name={p.name} size={38}/>
    <div style={{ flex:'1 1 160px', minWidth:0 }}>
      <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:15.5, color:net_ink() }}>{p.name}</div>
      <div style={{ fontSize:12, color: s.overdue ? NET_INK.wine : '#7a5a68' }}>
        {s.overdue ? `Follow-up was due ${hub_fmt(p.followUp)}` : `${s.days} days since you last talked`}
      </div>
    </div>
    <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
      <button onClick={() => net_talkedToday(p)} style={net_btn(true)}>Talked today</button>
      <button onClick={() => net_snooze(p)} style={net_btn(false)}>Snooze two weeks</button>
      <button onClick={() => net_followTask(p)} style={net_btn(false)}>Follow-up task</button>
    </div>
  </div>
);

const NetworkPage = () => {
  const [rev, setRev] = React.useState(0);
  const [goalFilter, setGoalFilter] = React.useState('all');
  const [editing, setEditing] = React.useState(null); // null | {} (new) | person
  React.useEffect(() => {
    const bump = () => setRev(r => r + 1);
    ['nyla-hub-changed', 'nyla:data-changed', 'nyla-people-changed', 'storage'].forEach(ev => window.addEventListener(ev, bump));
    return () => ['nyla-hub-changed', 'nyla:data-changed', 'nyla-people-changed', 'storage'].forEach(ev => window.removeEventListener(ev, bump));
  }, []);
  const today = hub_today();
  const all = React.useMemo(() => net_people(), [rev]);
  const goals = React.useMemo(() => net_goals(), [rev]);
  const network = all.filter(net_inNetwork);
  const usedGoals = goals.filter(g => network.some(p => net_goalIds(p).some(id => String(id) === String(g.id))));
  const shown = network
    .filter(p => goalFilter === 'all' || net_goalIds(p).some(id => String(id) === String(goalFilter)))
    .sort((a, b) => String(net_lastTouch(b) || '').localeCompare(String(net_lastTouch(a) || '')));
  const cold = net_coldList(network, today);
  const mentors = network.filter(p => p.circle === 'Mentors').length;
  const followUps = network.filter(p => p.followUp && hub_isKey(p.followUp) && p.followUp >= today).length;

  const coolest = cold[0];
  const line = cold.length
    ? `${cold.length} ${cold.length === 1 ? 'person is' : 'people are'} waiting to hear from you${coolest ? `. Start with ${String(coolest.p.name).split(' ')[0]}` : ''}.`
    : network.length ? 'Everyone’s warm. Keep showing up for the people who show up for you.' : 'The mentors, speakers and founders you meet, and the goals they help with.';
  const warmPct = network.length ? Math.round(100 * (network.length - cold.length) / network.length) : 0;
  const STARTERS = [
    { label:'A mentor', pre:{ circle:'Mentors', role:'Mentor' } },
    { label:'A speaker I met', pre:{ circle:'Work', role:'Speaker' } },
    { label:'A founder', pre:{ circle:'Work', role:'Founder' } },
    { label:'A professor', pre:{ circle:'Mentors', role:'Professor' } },
    { label:'An investor', pre:{ circle:'Work', role:'Investor' } },
  ];

  return (
    <div className="fade-in" style={{ maxWidth:1100 }}>
      <HubHero hub="network" eyebrow={`Your network · ${new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' })}`}
        title="People & Network" line={line}
        chips={[
          { text:`${network.length} in your network` },
          { text:`${mentors} mentor${mentors === 1 ? '' : 's'}` },
          followUps ? { text:`${followUps} follow-up${followUps === 1 ? '' : 's'} coming` } : null,
          cold.length ? { text:`${cold.length} going cold`, tone:NET_INK.wine, onClick:() => { try { document.getElementById('net-cold').scrollIntoView({ behavior:'smooth', block:'start' }); } catch (e) {} } } : null,
        ]}
        actions={[
          { label:'Add contact', primary:true, onClick:() => setEditing({}) },
          { label:'Everyone', onClick:() => window._navigateTo && window._navigateTo('people', 'Everyone') },
        ]}/>

      {network.length > 0 && <HubStats hub="network" items={[
        { label:'In your network', value:network.length, sub:`${mentors} mentor${mentors === 1 ? '' : 's'} · ${network.length - mentors} contact${network.length - mentors === 1 ? '' : 's'}` },
        { label:'Warm right now', value:`${warmPct}%`, pct:warmPct, sub:`${network.length - cold.length} of ${network.length} in touch` },
        { label:'Follow-ups coming', value:followUps, sub: followUps ? 'on your calendar' : 'none set' },
        { label:'Going cold', value:cold.length, color: cold.length ? NET_INK.wine : undefined, sub: cold.length ? 'a quick hello helps' : 'all warm' },
      ]}/>}

      {cold.length > 0 && (
        <div id="net-cold">
          <HubSection hub="network" title="Going cold" sub={`A quick hello keeps the door open. ${NET_COLD_DAYS}+ days quiet, or a follow-up date that passed.`}>
            {cold.slice(0, 8).map(({ p, s }) => <NetColdRow key={p.id} p={p} s={s}/>)}
          </HubSection>
        </div>
      )}

      {network.length === 0
        ? <HubEmpty hub="network" title="Your network starts here"
            text="Add the mentors, speakers and contacts you meet. Tie each one to a goal, note what you talked about, and set a follow-up date. The coach will nudge you before anyone goes cold."
            starters={STARTERS} onStarter={st => setEditing({ ...st.pre })}
            action={<button onClick={() => setEditing({})} style={net_btn(true)}>Add your first contact</button>}/>
        : <HubSection hub="network" title="Your people" sub="Most recent first"
            right={usedGoals.length > 0 ? null : <button onClick={() => setEditing({})} style={net_btn(false)}>Add</button>}>
            {usedGoals.length > 0 && (
              <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14 }}>
                <HubChip hub="network" active={goalFilter === 'all'} onClick={() => setGoalFilter('all')}>Everyone</HubChip>
                {usedGoals.map(g => <HubChip key={g.id} hub="network" active={String(goalFilter) === String(g.id)} onClick={() => setGoalFilter(g.id)}>{g.title}</HubChip>)}
              </div>
            )}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))', gap:14 }}>
              {shown.map(p => <NetPersonCard key={p.id} p={p} goals={goals} today={today} onEdit={setEditing}/>)}
            </div>
          </HubSection>}

      {editing && <NetForm initial={editing} goals={goals} onClose={() => { setEditing(null); setRev(r => r + 1); }}/>}
    </div>
  );
};
