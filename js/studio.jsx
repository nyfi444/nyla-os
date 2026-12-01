/* ── Content Studio (Nov 30, 2026) ─────────────────────────────────────
   One place for the Love Nyla podcast, YouTube and socials: shows and
   episodes, AI repurposing (one episode → clips, posts, a newsletter), and
   the old Social tracker's pages (content calendar, pipeline, idea bank,
   accounts, analytics, brand deals), which stay in nyla-os.html as
   SocialMediaPanel and are reached through this hub.

   Exports
     StudioPanel({ sub })  'Overview' | 'Shows' | 'Repurpose' render here;
                           every other sub goes to <SocialMediaPanel sub/>.
     window.nylaHubs.studio.context()

   Storage
     nylaos_studio_shows     ['Love Nyla Podcast', 'YouTube', …] (editable)
     nylaos_studio_episodes  [{ id, show, title, status (Idea|Outline|Recorded|
                             Edited|Published), date ('YYYY-MM-DD' or ''), guest,
                             link, notes (outline or transcript),
                             repurposed:[{ kind ('clip'|'post'|'newsletter'), text }],
                             created, updated }]
     nylaos_social_content   read for the calendar; "Add to content calendar"
                             prepends items in the shape SocialContentEditor saves:
                             { id, createdAt, platform, format, title, date, time:'',
                               status:'Idea', link:'', venture:'', pillar:'', hook,
                               caption, hashtags:'', notes, checklist:[], metrics:{} }
     nylaos_social_deals     read only, for the open-deals count.

   Loads before the main script (after js/hubs-core.js): the top level only
   defines things. Every top-level name starts with std_ / STD_ / Std. */

const STD_EPISODES_KEY = 'nylaos_studio_episodes';
const STD_SHOWS_KEY = 'nylaos_studio_shows';
const STD_DEFAULT_SHOWS = ['Love Nyla Podcast', 'YouTube'];
const STD_STATUSES = [
  { id:'Idea', color:'#9080d8', emoji:'💡' },
  { id:'Outline', color:'#c48bd6', emoji:'📝' },
  { id:'Recorded', color:'#e0879e', emoji:'🎙️' },
  { id:'Edited', color:'#e8a15d', emoji:'✂️' },
  { id:'Published', color:'#4CAF77', emoji:'🌸' },
];
const STD_SUBS = ['Shows', 'Repurpose', 'Content Calendar', 'Pipeline', 'Ideas & Hashtags', 'Accounts', 'Analytics', 'Brand Deals'];
const STD_PLATFORMS = ['instagram', 'tiktok', 'youtube', 'pinterest', 'twitter', 'facebook', 'linkedin', 'threads', 'substack', 'snapchat'];

const std_list = key => { const v = hub_read(key, []); return Array.isArray(v) ? v : []; };
const std_shows = () => { const v = hub_read(STD_SHOWS_KEY, null); return Array.isArray(v) && v.length ? v.filter(s => typeof s === 'string' && s.trim()) : STD_DEFAULT_SHOWS.slice(); };
const std_episodes = () => std_list(STD_EPISODES_KEY).filter(e => e && typeof e === 'object' && e.id != null);
const std_saveEpisodes = list => hub_write(STD_EPISODES_KEY, list);
const std_inProgress = e => e.status !== 'Published';
const std_go = sub => { try { window._navigateTo('studio', sub); } catch (e) {} };
const std_copy = async (text, what) => {
  try { await navigator.clipboard.writeText(String(text || '')); toast(`${what || 'Copied'} ✓`, 'success', 1300); }
  catch (e) { toast('Couldn’t copy — select the text and copy it instead.', 'error', 3000); }
};

// Re-render when any hub, the social tracker, or another device changes data.
const std_useRefresh = () => {
  const [, setN] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setN(n => n + 1);
    window.addEventListener('nyla-hub-changed', bump);
    window.addEventListener('nyla:data-changed', bump);
    return () => { window.removeEventListener('nyla-hub-changed', bump); window.removeEventListener('nyla:data-changed', bump); };
  }, []);
};

// Pull a JSON object out of a reply that may be wrapped in a code fence or text.
const std_parseJson = text => {
  const s = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
};
const std_cleanResult = r => {
  if (!r || typeof r !== 'object') return null;
  const str = v => typeof v === 'string' ? v.trim() : '';
  const clips = (Array.isArray(r.clips) ? r.clips : []).map(c => ({ title:str(c && c.title), hook:str(c && c.hook), timestamp:str(c && c.timestamp) })).filter(c => c.title || c.hook);
  const posts = (Array.isArray(r.posts) ? r.posts : []).map(p => ({ platform:str(p && p.platform).toLowerCase(), caption:str(p && p.caption) })).filter(p => p.caption);
  const nl = r.newsletter && typeof r.newsletter === 'object' ? { subject:str(r.newsletter.subject), body:str(r.newsletter.body) } : null;
  if (!clips.length && !posts.length && !(nl && nl.body)) return null;
  return { clips, posts, newsletter: nl && (nl.subject || nl.body) ? nl : null };
};
const std_platformId = p => {
  const s = String(p || '').toLowerCase();
  if (/^x\b|twitter/.test(s)) return 'twitter';
  return STD_PLATFORMS.find(id => s.includes(id)) || 'instagram';
};
const std_contentItem = (fields, offset) => ({
  id: Date.now() + offset, createdAt: new Date().toISOString(),
  platform: 'instagram', format: 'Reel', title: '', date: hub_addDays(hub_today(), 1 + offset), time: '', status: 'Idea',
  link: '', venture: 'Love Nyla', pillar: '', hook: '', caption: '', hashtags: '', notes: '', checklist: [], metrics: {},
  ...fields,
});

// ── Coach context ──────────────────────────────────────────────────────
window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.studio = {
  context() {
    const eps = std_episodes().filter(std_inProgress);
    const today = hub_today(), week = hub_addDays(today, 7);
    const due = std_list('nylaos_social_content').filter(c => c && c.date >= today && c.date <= week && c.status !== 'Posted');
    const lines = [];
    if (eps.length) lines.push(`Content Studio: ${eps.length} episode${eps.length === 1 ? '' : 's'} in progress — ${eps.slice(0, 3).map(e => `“${String(e.title || 'Untitled').slice(0, 40)}” (${e.status})`).join(', ')}.`);
    if (due.length) lines.push(`Posts due this week: ${due.length} — ${due.slice(0, 3).map(c => `${String(c.title || '').slice(0, 30)} on ${hub_fmt(c.date)}`).join(', ')}.`);
    return lines.join('\n');
  },
};

// ── Small pieces ───────────────────────────────────────────────────────
const StdStatusChip = ({ status }) => {
  const s = STD_STATUSES.find(x => x.id === status) || STD_STATUSES[0];
  return <span style={{ fontSize:11, padding:'3px 9px', borderRadius:20, background:`${s.color}22`, color:s.color, fontWeight:600, whiteSpace:'nowrap' }}>{s.emoji} {s.id}</span>;
};
const std_btn = (primary) => ({
  padding:'8px 16px', borderRadius:14, fontSize:12.5, cursor:'pointer', fontFamily:'inherit', fontWeight: primary ? 500 : 400,
  border: primary ? 'none' : `0.5px solid ${hub_mood('studio').a}44`,
  background: primary ? `linear-gradient(135deg, ${hub_mood('studio').a}, ${hub_mood('studio').b})` : C.card, color: primary ? '#fff' : C.rose,
  boxShadow: primary ? `0 6px 16px ${hub_mood('studio').a}40` : 'none',
});
const std_field = () => ({ width:'100%', boxSizing:'border-box', padding:'9px 12px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.text, fontSize:13.5, fontFamily:'inherit' });

const StdCopyBtn = ({ text, what }) => (
  <button onClick={() => std_copy(text, what)} style={{ ...std_btn(false), padding:'4px 11px', fontSize:11.5 }}>Copy</button>
);

// Episode prompts for an empty show. They only prefill the editor; nothing is saved until she does.
const STD_STARTERS = ['Solo episode: a lesson from this week', 'Guest: a founder friend', 'Q&A from DMs', 'Behind the scenes of a launch', 'Story time: a hard season', 'Myth vs truth in my industry'];
const std_stepPct = status => { const i = Math.max(0, STD_STATUSES.findIndex(s => s.id === status)); return Math.round(((i + 1) / STD_STATUSES.length) * 100); };

// One episode as a card: status color down the side, show badge, date, and a strip from Idea to Published.
const StdEpisodeCard = ({ ep, onOpen, children }) => {
  const st = STD_STATUSES.find(x => x.id === ep.status) || STD_STATUSES[0];
  const m = hub_mood('studio');
  return (
    <div className="nyla-card" onClick={onOpen} style={{ position:'relative', overflow:'hidden', cursor: onOpen ? 'pointer' : 'default', background:C.card, borderRadius:18,
      border:`0.5px solid ${C.border}`, padding:'15px 16px 14px 20px', boxShadow:`0 1px 2px rgba(64,24,40,.04), 0 10px 26px ${st.color}18` }}>
      <div style={{ position:'absolute', left:0, top:0, bottom:0, width:5, background:`linear-gradient(180deg, ${st.color}, ${st.color}66)` }}/>
      <div style={{ position:'absolute', right:-30, top:-30, width:90, height:90, borderRadius:'50%', background:`radial-gradient(circle, ${st.color}22, transparent 70%)` }}/>
      <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:8, flexWrap:'wrap', position:'relative' }}>
        <span style={{ fontSize:10.5, padding:'3px 9px', borderRadius:20, background:`linear-gradient(135deg, ${m.a}22, ${m.b}26)`, color:C.rose, fontWeight:600, letterSpacing:.3 }}>{/youtube/i.test(ep.show) ? '▶️' : '🎧'} {ep.show}</span>
        <span style={{ marginLeft:'auto' }}><StdStatusChip status={ep.status}/></span>
      </div>
      <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:17, color:C.text, lineHeight:1.25, overflowWrap:'anywhere', position:'relative' }}>{ep.title || 'Untitled'}</div>
      <div style={{ fontSize:11.5, color:C.textMuted, margin:'5px 0 10px', position:'relative' }}>
        📅 {ep.date ? hub_fmt(ep.date) : 'No date yet'}{ep.guest ? ` · with ${ep.guest}` : ''}{(ep.repurposed || []).length ? ` · ✨ ${ep.repurposed.length} pieces` : ''}
      </div>
      <div style={{ display:'flex', gap:3, marginBottom: children ? 12 : 0, position:'relative' }} title={`${ep.status} — step ${STD_STATUSES.findIndex(x => x.id === ep.status) + 1} of ${STD_STATUSES.length}`}>
        {STD_STATUSES.map((x, i) => (
          <span key={x.id} style={{ flex:1, height:5, borderRadius:5, background: i <= STD_STATUSES.findIndex(y => y.id === ep.status) ? `linear-gradient(90deg, ${m.a}, ${m.b})` : `${m.a}1a` }}/>
        ))}
      </div>
      {children}
    </div>
  );
};

// ── Overview ───────────────────────────────────────────────────────────
const StdOverview = () => {
  std_useRefresh();
  const eps = std_episodes();
  const today = hub_today(), week = hub_addDays(today, 7), month = today.slice(0, 7);
  const content = std_list('nylaos_social_content').filter(c => c && typeof c === 'object');
  const deals = std_list('nylaos_social_deals').filter(d => d && typeof d.status === 'string');
  const upcoming = content.filter(c => c.date >= today && c.status !== 'Posted').sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 5);
  const inProg = eps.filter(std_inProgress);
  const weekPosts = content.filter(c => c.date >= today && c.date <= week && c.status !== 'Posted');
  const pubMonth = eps.filter(e => e.status === 'Published' && String(e.date || '').startsWith(month)).length;
  const openDeals = deals.filter(d => !['Paid', 'Lost'].includes(d.status)).length;
  const [editing, setEditing] = React.useState(null);
  const shows = std_shows();
  const line = inProg.length || weekPosts.length
    ? `${inProg.length} episode${inProg.length === 1 ? '' : 's'} in the works · ${weekPosts.length} post${weekPosts.length === 1 ? '' : 's'} this week`
    : 'One episode, many posts — your voice, everywhere.';
  return (
    <div>
      <HubHero hub="studio" eyebrow="Love Nyla · Podcast · YouTube · Socials" title="Content Studio" line={line}
        chips={[
          { text:`🎙️ ${inProg.length} in progress`, onClick:() => std_go('Shows') },
          { text:`📅 ${weekPosts.length} posts next 7 days`, onClick:() => std_go('Content Calendar') },
          pubMonth ? { text:`🌸 ${pubMonth} published this month` } : null,
          openDeals ? { text:`🤝 ${openDeals} open brand deal${openDeals === 1 ? '' : 's'}`, onClick:() => std_go('Brand Deals') } : null,
        ]}
        actions={[{ label:'+ New episode', primary:true, onClick:() => setEditing({ show: shows[0] }) }, { label:'✨ Repurpose', onClick:() => std_go('Repurpose') }]}/>
      <HubStats hub="studio" items={[
        { emoji:'🎙️', label:'Episodes in progress', value:inProg.length, sub: inProg[0] ? `next: ${String(inProg[0].title || 'Untitled').slice(0, 28)}` : 'none yet', onClick:() => std_go('Shows') },
        { emoji:'🌸', label:'Published this month', value:pubMonth, color:'#4CAF77' },
        { emoji:'📅', label:'Posts next 7 days', value:weekPosts.length, pct: Math.min(100, Math.round(weekPosts.length / 7 * 100)), sub:'aim for one a day', onClick:() => std_go('Content Calendar') },
        { emoji:'🤝', label:'Open brand deals', value:openDeals, onClick:() => std_go('Brand Deals') },
      ]}/>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap:14, alignItems:'start' }}>
        <HubSection hub="studio" emoji="🎙️" title="In the works" sub="From idea to published"
          right={<button onClick={() => std_go('Shows')} style={{ ...std_btn(false), padding:'5px 12px', fontSize:11.5 }}>All shows →</button>}>
          {inProg.length === 0
            ? <HubEmpty hub="studio" emoji="🎙️" title="Your next episode starts here" text="Pick a prompt to open a new episode with the title filled in." starters={STD_STARTERS.slice(0, 4)} onStarter={t => setEditing({ show: shows[0], title: t })}/>
            : <div style={{ display:'grid', gap:10 }}>{inProg.slice(0, 4).map(e => <StdEpisodeCard key={e.id} ep={e} onOpen={() => setEditing(e)}/>)}</div>}
        </HubSection>
        <HubSection hub="studio" emoji="📅" title="Coming up on the calendar" sub="The next five posts"
          right={<button onClick={() => std_go('Content Calendar')} style={{ ...std_btn(false), padding:'5px 12px', fontSize:11.5 }}>Calendar →</button>}>
          {upcoming.length === 0
            ? <HubEmpty hub="studio" emoji="📅" title="A quiet week" text="Repurpose an episode and one click fills the calendar with clips, posts and a newsletter." action={<button onClick={() => std_go('Repurpose')} style={std_btn(true)}>✨ Repurpose an episode</button>}/>
            : upcoming.map(c => (
              <div key={c.id} style={{ display:'flex', gap:12, alignItems:'center', padding:'9px 0', borderBottom:`0.5px solid ${C.border}` }}>
                <span style={{ width:46, flexShrink:0, textAlign:'center', borderRadius:12, padding:'5px 0', background:`linear-gradient(140deg, ${hub_mood('studio').a}1f, ${hub_mood('studio').b}26)` }}>
                  <div style={{ fontSize:9.5, color:C.textMuted, textTransform:'uppercase', letterSpacing:.6 }}>{hub_keyDate(c.date).toLocaleDateString('en-US', { month:'short' })}</div>
                  <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:18, color:C.rose, lineHeight:1 }}>{hub_keyDate(c.date).getDate()}</div>
                </span>
                <span style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, color:C.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{c.title || '(untitled)'}</div>
                  <div style={{ fontSize:11, color:C.textMuted }}>{c.platform}{c.format ? ` · ${c.format}` : ''}{c.time ? ` · ${c.time}` : ''}</div>
                </span>
              </div>
            ))}
        </HubSection>
      </div>
      <HubSection hub="studio" emoji="✦" title="Everything in the studio">
        <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
          {STD_SUBS.map(x => <HubChip key={x} hub="studio" onClick={() => std_go(x)}>{x}</HubChip>)}
        </div>
      </HubSection>
      {editing && <StdEpisodeEditor initial={editing} shows={shows} onClose={() => setEditing(null)}/>}
    </div>
  );
};

// ── Shows ──────────────────────────────────────────────────────────────
const StdEpisodeEditor = ({ initial, shows, onClose }) => {
  const [form, setForm] = React.useState(() => ({ show: shows[0], title:'', status:'Idea', date:'', guest:'', link:'', notes:'', repurposed:[], ...initial }));
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const save = () => {
    if (!String(form.title || '').trim()) { toast('Give the episode a title first', 'error'); return; }
    const list = std_episodes(), now = new Date().toISOString();
    const next = form.id != null
      ? list.map(e => e.id === form.id ? { ...e, ...form, updated: now } : e)
      : [{ ...form, id: hub_id(), created: now, updated: now }, ...list];
    if (std_saveEpisodes(next)) { toast('Saved ✨', 'success', 1200); onClose(); }
  };
  const remove = () => {
    if (!confirm(`Delete “${form.title || 'this episode'}”?`)) return;
    try { if (typeof addToTrash === 'function') addToTrash('studio_episode', form.title, form, STD_EPISODES_KEY); } catch (e) {}
    if (std_saveEpisodes(std_episodes().filter(e => e.id !== form.id))) { toast('Moved to Recently Deleted', 'info', 1500); onClose(); }
  };
  const fld = std_field();
  return (
    <Modal onClose={onClose} width={620}>
      <div style={{ padding:22 }}>
        <SectionHeading style={{ fontSize:19 }}>{form.id != null ? 'Edit episode' : 'New episode'} 🎙️</SectionHeading>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(170px, 100%), 1fr))', gap:12, marginBottom:12 }}>
          <div style={{ gridColumn:'1 / -1' }}><FieldLabel>Title</FieldLabel><input value={form.title} onChange={e => set('title', e.target.value)} placeholder="What's this one about?" style={fld} autoFocus/></div>
          <div><FieldLabel>Show</FieldLabel><select value={form.show} onChange={e => set('show', e.target.value)} style={fld}>{[...new Set([...shows, form.show])].filter(Boolean).map(s => <option key={s}>{s}</option>)}</select></div>
          <div><FieldLabel>Status</FieldLabel><select value={form.status} onChange={e => set('status', e.target.value)} style={fld}>{STD_STATUSES.map(s => <option key={s.id}>{s.id}</option>)}</select></div>
          <div><FieldLabel>Date</FieldLabel><input type="date" value={form.date || ''} onChange={e => set('date', e.target.value)} style={fld}/></div>
          <div><FieldLabel>Guest</FieldLabel><input value={form.guest || ''} onChange={e => set('guest', e.target.value)} placeholder="Optional" style={fld}/></div>
          <div style={{ gridColumn:'1 / -1' }}><FieldLabel>Link</FieldLabel><input value={form.link || ''} onChange={e => set('link', e.target.value)} placeholder="Spotify, YouTube, Drive…" style={fld}/></div>
          <div style={{ gridColumn:'1 / -1' }}><FieldLabel>Outline or transcript</FieldLabel><TextArea value={form.notes || ''} onChange={e => set('notes', e.target.value)} placeholder="Talking points, or paste the transcript — Repurpose reads this." height={150}/></div>
        </div>
        {(form.repurposed || []).length > 0 && <div style={{ fontSize:12, color:C.textLight, marginBottom:12 }}>✨ {form.repurposed.length} repurposed piece{form.repurposed.length === 1 ? '' : 's'} saved with this episode.</div>}
        <div style={{ display:'flex', gap:8, flexWrap:'wrap', justifyContent:'flex-end' }}>
          {form.id != null && <button onClick={remove} style={{ ...std_btn(false), marginRight:'auto' }}>Delete</button>}
          <button onClick={onClose} style={std_btn(false)}>Cancel</button>
          <button onClick={save} style={std_btn(true)}>Save</button>
        </div>
      </div>
    </Modal>
  );
};

const StdShows = () => {
  std_useRefresh();
  const shows = std_shows();
  const [tab, setTab] = React.useState(shows[0]);
  const [editing, setEditing] = React.useState(null);
  const [newShow, setNewShow] = React.useState('');
  const active = shows.includes(tab) ? tab : shows[0];
  const eps = std_episodes().filter(e => e.show === active).sort((a, b) => String(b.date || b.created || '').localeCompare(String(a.date || a.created || '')));
  const move = (ep, dir) => {
    const i = STD_STATUSES.findIndex(s => s.id === ep.status);
    const next = STD_STATUSES[Math.max(0, Math.min(STD_STATUSES.length - 1, i + dir))].id;
    if (next === ep.status) return;
    std_saveEpisodes(std_episodes().map(e => e.id === ep.id ? { ...e, status: next, updated: new Date().toISOString(), ...(next === 'Published' && !e.date ? { date: hub_today() } : {}) } : e));
    if (next === 'Published') toast('Published! 🌸', 'success', 1400);
  };
  const addShow = () => {
    const name = newShow.trim();
    if (!name || shows.includes(name)) return;
    hub_write(STD_SHOWS_KEY, [...shows, name]); setNewShow(''); setTab(name);
  };
  const removeShow = name => {
    if (std_episodes().some(e => e.show === name)) { toast('Move or delete its episodes first.', 'info', 2500); return; }
    if (shows.length <= 1) return;
    hub_write(STD_SHOWS_KEY, shows.filter(s => s !== name));
  };
  return (
    <div>
      <HubHero hub="studio" compact eyebrow="Content Studio" title="Shows" line="Every episode, from idea to published."
        chips={shows.map(x => { const n = std_episodes().filter(e => e.show === x).length; return { text:`${/youtube/i.test(x) ? '▶️' : '🎧'} ${x} · ${n}`, onClick:() => setTab(x) }; })}
        actions={[{ label:'+ New episode', primary:true, onClick:() => setEditing({ show: active }) }]}/>
      <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:14, alignItems:'center' }}>
        {shows.map(s => <HubChip key={s} hub="studio" active={s === active} onClick={() => setTab(s)}>{s}</HubChip>)}
        <span style={{ display:'flex', gap:6, alignItems:'center', flexWrap:'wrap' }}>
          <InlineInput value={newShow} onChange={e => setNewShow(e.target.value)} onKeyDown={e => e.key === 'Enter' && addShow()} placeholder="Add a show…" style={{ width:150, padding:'6px 11px', fontSize:12.5 }}/>
          {newShow.trim() && <button onClick={addShow} style={{ ...std_btn(false), padding:'5px 12px' }}>Add</button>}
        </span>
      </div>
      {eps.length === 0
        ? <HubEmpty hub="studio" emoji={/youtube/i.test(active) ? '▶️' : '🎙️'} title={`No ${active} episodes yet`} text="Pick a prompt to start one with the title filled in, or start from scratch." starters={STD_STARTERS} onStarter={t => setEditing({ show: active, title: t })} action={<span style={{ display:'flex', gap:8, justifyContent:'center', flexWrap:'wrap' }}><button onClick={() => setEditing({ show: active })} style={std_btn(true)}>+ New episode</button>{!STD_DEFAULT_SHOWS.includes(active) && <button onClick={() => removeShow(active)} style={std_btn(false)}>Remove this show</button>}</span>}/>
        : <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(min(250px, 100%), 1fr))', gap:12 }}>
            {eps.map(ep => (
              <StdEpisodeCard key={ep.id} ep={ep} onOpen={() => setEditing(ep)}>
                <div style={{ display:'flex', gap:6, flexWrap:'wrap' }} onClick={e => e.stopPropagation()}>
                  <button onClick={() => move(ep, -1)} disabled={ep.status === 'Idea'} style={{ ...std_btn(false), padding:'4px 10px', fontSize:11.5, opacity: ep.status === 'Idea' ? .4 : 1 }}>← Back</button>
                  <button onClick={() => move(ep, 1)} disabled={ep.status === 'Published'} style={{ ...std_btn(false), padding:'4px 10px', fontSize:11.5, opacity: ep.status === 'Published' ? .4 : 1 }}>Next →</button>
                  <button onClick={() => { try { window._studioRepurpose = ep.id; } catch (e) {} std_go('Repurpose'); }} style={{ ...std_btn(false), padding:'4px 10px', fontSize:11.5 }}>✨ Repurpose</button>
                </div>
              </StdEpisodeCard>
            ))}
          </div>}
      {editing && <StdEpisodeEditor initial={editing} shows={shows} onClose={() => setEditing(null)}/>}
    </div>
  );
};

// ── Repurpose ──────────────────────────────────────────────────────────
const STD_REPURPOSE_SYSTEM = `You help Nyla repurpose one podcast or YouTube episode into content for her brand "Love Nyla". Write in her warm, encouraging, real voice — no hype, no hashtags walls.
Reply with ONLY one JSON object, no markdown fences:
{"clips":[{"title":string,"hook":string,"timestamp":string}],"posts":[{"platform":"instagram"|"tiktok"|"youtube"|"pinterest"|"threads"|"linkedin"|"substack"|"twitter","caption":string}],"newsletter":{"subject":string,"body":string}}
Give 3-5 short-form clip ideas (timestamp only if the transcript shows one, else ""), 4-6 posts across platforms, and one newsletter (body 150-300 words, plain text with line breaks). Only use what the episode actually says.`;

const StdRepurpose = () => {
  std_useRefresh();
  const eps = std_episodes();
  const [epId, setEpId] = React.useState(() => { const w = window._studioRepurpose; try { window._studioRepurpose = null; } catch (e) {} return w != null ? w : (eps[0] && eps[0].id) || ''; });
  const ep = eps.find(e => String(e.id) === String(epId)) || null;
  const [text, setText] = React.useState(ep ? ep.notes || '' : '');
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState(null);
  React.useEffect(() => { setText(ep ? ep.notes || '' : ''); setResult(null); }, [epId]);

  const run = async () => {
    if (text.trim().length < 40) { toast('Paste the outline or transcript first (a few sentences at least).', 'info', 2600); return; }
    setBusy(true); setResult(null);
    try {
      const reply = await callClaude({ system: STD_REPURPOSE_SYSTEM, maxTokens: 4000, messages: [{ role:'user', content: `Episode: ${ep ? `${ep.title} (${ep.show})${ep.guest ? `, guest ${ep.guest}` : ''}` : 'untitled'}\n\nOutline / transcript:\n${text.slice(0, 60000)}` }] });
      const r = std_cleanResult(std_parseJson(reply));
      if (!r) throw new Error('The reply didn’t come back in a shape I could read. Try again.');
      setResult(r);
    } catch (e) { toast(e.message || 'Repurposing failed', 'error', 4000); }
    setBusy(false);
  };
  const pieces = () => {
    if (!result) return [];
    return [
      ...result.clips.map(c => ({ kind:'clip', text: `${c.title}${c.timestamp ? ` [${c.timestamp}]` : ''}\nHook: ${c.hook}` })),
      ...result.posts.map(p => ({ kind:'post', text: `${p.platform}: ${p.caption}` })),
      ...(result.newsletter ? [{ kind:'newsletter', text: `Subject: ${result.newsletter.subject}\n\n${result.newsletter.body}` }] : []),
    ];
  };
  const saveToEpisode = () => {
    if (!ep) { toast('Pick an episode to save to.', 'info'); return; }
    const now = new Date().toISOString();
    if (std_saveEpisodes(std_episodes().map(e => e.id === ep.id ? { ...e, notes: text, repurposed: [...(Array.isArray(e.repurposed) ? e.repurposed : []), ...pieces()], updated: now } : e)))
      toast('Saved to the episode ✨', 'success', 1400);
  };
  const addToCalendar = () => {
    if (!result) return;
    const raw = hub_read('nylaos_social_content', []);
    if (!Array.isArray(raw)) { toast('Could not read your content calendar, so nothing was changed.', 'error', 4000); return; }
    const title = ep ? ep.title : 'Episode';
    const items = [
      ...result.clips.map((c, i) => std_contentItem({ platform: ep && /youtube/i.test(ep.show) ? 'youtube' : 'tiktok', format:'Short video', title:`Clip: ${c.title}`.slice(0, 120), hook:c.hook, notes:`From “${title}”${c.timestamp ? ` at ${c.timestamp}` : ''}` }, i)),
      ...result.posts.map((p, i) => std_contentItem({ platform: std_platformId(p.platform), format: std_platformId(p.platform) === 'substack' ? 'Blog / newsletter' : 'Carousel', title:`${title} — post`.slice(0, 120), caption:p.caption, notes:`From “${title}”` }, result.clips.length + i)),
      ...(result.newsletter ? [std_contentItem({ platform:'substack', format:'Blog / newsletter', title:result.newsletter.subject || `${title} newsletter`, caption:result.newsletter.body, notes:`From “${title}”` }, result.clips.length + result.posts.length)] : []),
    ];
    if (hub_write('nylaos_social_content', [...items, ...raw])) {
      try { window.dispatchEvent(new CustomEvent('nyla:data-changed', { detail:{ keys:['nylaos_social_content'], source:'studio' } })); } catch (e) {}
      toast(`Added ${items.length} ideas to the content calendar 📅`, 'success', 2200);
    }
  };
  const fld = std_field();
  return (
    <div>
      <HubHero hub="studio" compact art="✨" eyebrow="Content Studio" title="Repurpose" line="One episode → clips, posts and a newsletter, in your voice."
        chips={[ep ? { text:`🎙️ ${String(ep.title || 'Untitled').slice(0, 40)}` } : { text:'📝 Paste any transcript' }, { text:'🎬 3-5 clips' }, { text:'📱 4-6 posts' }, { text:'✉️ 1 newsletter' }]}/>
      <HubSection hub="studio" emoji="🎙️" title="What to repurpose" sub="Pick an episode, or paste text">
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap:12, marginBottom:12 }}>
          <div>
            <FieldLabel>Episode</FieldLabel>
            <select value={epId} onChange={e => setEpId(e.target.value)} style={fld}>
              <option value="">— Just paste text —</option>
              {eps.map(e => <option key={e.id} value={e.id}>{e.title || 'Untitled'} · {e.show}</option>)}
            </select>
          </div>
        </div>
        <FieldLabel>Outline or transcript</FieldLabel>
        <TextArea value={text} onChange={e => setText(e.target.value)} placeholder="Paste the transcript or your talking points here…" height={180}/>
        <div style={{ display:'flex', gap:8, marginTop:12, flexWrap:'wrap', alignItems:'center' }}>
          <button onClick={run} disabled={busy} style={{ ...std_btn(true), opacity: busy ? .6 : 1 }}>{busy ? 'Repurposing…' : '✨ Repurpose with AI'}</button>
          <span style={{ fontSize:11.5, color:C.textMuted }}>{text.trim() ? `${text.trim().split(/\s+/).length.toLocaleString()} words` : ''}</span>
        </div>
      </HubSection>
      {result && (
        <div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:12 }}>
            <button onClick={saveToEpisode} disabled={!ep} style={{ ...std_btn(false), opacity: ep ? 1 : .5 }}>💾 Save to episode</button>
            <button onClick={addToCalendar} style={std_btn(true)}>📅 Add to content calendar</button>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap:14, alignItems:'start' }}>
            {result.clips.length > 0 && <HubSection hub="studio" emoji="🎬" title="Clips" sub={`${result.clips.length} short-form ideas`} style={{ marginBottom:0 }}>
              {result.clips.map((c, i) => (
                <div key={i} style={{ padding:'9px 0', borderBottom:`0.5px solid ${C.border}` }}>
                  <div style={{ display:'flex', justifyContent:'space-between', gap:8 }}>
                    <div style={{ fontSize:13, color:C.text, fontWeight:600, minWidth:0, overflowWrap:'anywhere' }}>{c.title}{c.timestamp && <span style={{ color:C.textMuted, fontWeight:400 }}> · {c.timestamp}</span>}</div>
                    <StdCopyBtn text={`${c.title}\n${c.hook}`} what="Clip copied"/>
                  </div>
                  <div style={{ fontSize:12.5, color:C.textLight, marginTop:3 }}>{c.hook}</div>
                </div>
              ))}
            </HubSection>}
            {result.posts.length > 0 && <HubSection hub="studio" emoji="📱" title="Posts" sub={`${result.posts.length} captions`} style={{ marginBottom:0 }}>
              {result.posts.map((p, i) => (
                <div key={i} style={{ padding:'9px 0', borderBottom:`0.5px solid ${C.border}` }}>
                  <div style={{ display:'flex', justifyContent:'space-between', gap:8, alignItems:'center' }}>
                    <span style={{ fontSize:11, color:C.accent, textTransform:'uppercase', letterSpacing:.6, fontWeight:600 }}>{p.platform || 'post'}</span>
                    <StdCopyBtn text={p.caption} what="Caption copied"/>
                  </div>
                  <div style={{ fontSize:12.5, color:C.text, marginTop:4, whiteSpace:'pre-wrap', overflowWrap:'anywhere' }}>{p.caption}</div>
                </div>
              ))}
            </HubSection>}
            {result.newsletter && <HubSection hub="studio" emoji="✉️" title="Newsletter" style={{ marginBottom:0 }} right={<StdCopyBtn text={`${result.newsletter.subject}\n\n${result.newsletter.body}`} what="Newsletter copied"/>}>
              <div style={{ fontSize:13, fontWeight:600, color:C.text, marginBottom:6 }}>{result.newsletter.subject}</div>
              <div style={{ fontSize:12.5, color:C.text, whiteSpace:'pre-wrap', lineHeight:1.65, overflowWrap:'anywhere' }}>{result.newsletter.body}</div>
            </HubSection>}
          </div>
        </div>
      )}
      {!result && ep && (ep.repurposed || []).length > 0 && (
        <HubSection hub="studio" emoji="✨" title="Saved from earlier">
          {ep.repurposed.map((r, i) => (
            <div key={i} style={{ display:'flex', gap:8, padding:'8px 0', borderBottom:`0.5px solid ${C.border}`, alignItems:'flex-start' }}>
              <span style={{ fontSize:10.5, color:C.accent, textTransform:'uppercase', letterSpacing:.6, fontWeight:600, width:76, flexShrink:0 }}>{r.kind}</span>
              <span style={{ flex:1, minWidth:0, fontSize:12.5, color:C.text, whiteSpace:'pre-wrap', overflowWrap:'anywhere' }}>{String(r.text || '').slice(0, 600)}</span>
              <StdCopyBtn text={r.text} what="Copied"/>
            </div>
          ))}
        </HubSection>
      )}
    </div>
  );
};

// ── Router ─────────────────────────────────────────────────────────────
const StudioPanel = ({ sub }) => {
  if (!sub || sub === 'Overview') return <StdOverview/>;
  if (sub === 'Shows') return <StdShows/>;
  if (sub === 'Repurpose') return <StdRepurpose/>;
  if (sub === 'Recently Deleted') return <TrashPanel type={['social_account', 'social_content', 'studio_episode']}/>;
  return <SocialMediaPanel sub={sub}/>;
};
