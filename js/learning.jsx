/* ── Learning Library (Nov 30, 2026) ───────────────────────────────────
   Books, courses, podcasts, videos and saved lessons in one place, and the
   takeaways from them, each one a tap away from becoming a task.

   Globals the app is wired to
     LearningPanel({ sub })   sub: 'Overview' | 'Books' | 'Courses & More' | 'Takeaways'
     window.nylaHubs.learning.context()   what she's learning now + takeaways
                                          still waiting to become actions

   Storage
     nylaos_books                 the existing Books records (js/books.jsx), read
                                  only here; Books keeps writing them
     nylaos_learning              [{ id, kind: Course|Podcast|Video|Article|Lesson|Workshop,
                                  title, by, link, status: Saved|In progress|Done,
                                  progress 0-100, takeaways:[{ id, text, actionTaskId|null }],
                                  doneDate, created, updated }]
     nylaos_learning_book_notes   { [bookId]: [{ id, text, actionTaskId|null }] }
                                  Book takeaways live here so the Books
                                  records are never rewritten by this page.
   "Turn into action" adds a task (hub_addTask) and stores its id on the
   takeaway. The AI button reads the takeaways not yet acted on and suggests up
   to 5 tasks; only the ones she ticks are added.

   Loads BEFORE the main script: the top level only defines things and
   registers with window.nylaHubs. Hooks are React.useX. Names are lrn_/Lrn. */

const LRN_KEY = 'nylaos_learning';
const LRN_BOOK_NOTES_KEY = 'nylaos_learning_book_notes';
const LRN_KINDS = ['Course', 'Podcast', 'Video', 'Article', 'Lesson', 'Workshop'];
const LRN_STATUSES = ['Saved', 'In progress', 'Done'];

const lrn_items = () => {
  const v = hub_read(LRN_KEY, []);
  return (Array.isArray(v) ? v : []).filter(x => x && x.id != null && typeof x.title === 'string' && x.title.trim()).map(x => ({
    ...x,
    kind: LRN_KINDS.includes(x.kind) ? x.kind : 'Lesson',
    status: LRN_STATUSES.includes(x.status) ? x.status : 'Saved',
    progress: Math.max(0, Math.min(100, Number(x.progress) || 0)),
    takeaways: (Array.isArray(x.takeaways) ? x.takeaways : []).filter(t => t && typeof t.text === 'string' && t.text.trim()),
  }));
};
const lrn_rawOk = () => { const v = hub_read(LRN_KEY, []); return Array.isArray(v); };
// Writes keep records this page couldn't read exactly as they were.
const lrn_saveItems = fn => {
  if (!lrn_rawOk()) { try { toast('Could not read your Learning Library, so nothing was changed.', 'error', 4000); } catch (e) {} return false; }
  const raw = hub_read(LRN_KEY, []);
  const shown = lrn_items();
  const next = fn(shown);
  const nextIds = new Set(next.map(x => String(x.id)));
  const shownIds = new Set(shown.map(x => String(x.id)));
  const untouched = raw.filter(x => !(x && shownIds.has(String(x.id))) && !(x && nextIds.has(String(x.id))));
  return hub_write(LRN_KEY, [...next, ...untouched]);
};
const lrn_books = () => { const v = hub_read('nylaos_books', []); return (Array.isArray(v) ? v : []).filter(b => b && b.id != null && b.title); };
const lrn_bookNotes = () => { const v = hub_read(LRN_BOOK_NOTES_KEY, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };

// Every takeaway in one list: { key, text, actionTaskId, from, fromKind, src:'item'|'book', ownerId, id }
const lrn_allTakeaways = () => {
  const out = [];
  lrn_items().forEach(it => it.takeaways.forEach(t => out.push({ key: `i${it.id}_${t.id}`, id: t.id, text: t.text, actionTaskId: t.actionTaskId || null, from: it.title, fromKind: it.kind, src: 'item', ownerId: it.id })));
  const notes = lrn_bookNotes();
  const books = lrn_books();
  Object.keys(notes).forEach(bid => {
    const b = books.find(x => String(x.id) === bid);
    (Array.isArray(notes[bid]) ? notes[bid] : []).filter(t => t && typeof t.text === 'string' && t.text.trim())
      .forEach(t => out.push({ key: `b${bid}_${t.id}`, id: t.id, text: t.text, actionTaskId: t.actionTaskId || null, from: b ? b.title : 'A book', fromKind: 'Book', src: 'book', ownerId: bid }));
  });
  return out;
};

// Adds a task and returns its id (re-reads Tasks for the newest match).
const lrn_addTask = text => {
  if (!hub_addTask(text)) return null;
  const tasks = hub_read('nylaos_tasks', []);
  const t = String(text).trim();
  const hit = Array.isArray(tasks) ? [...tasks].reverse().find(x => x && x.text === t) : null;
  return hit ? hit.id : null;
};

// Updates one takeaway wherever it lives.
const lrn_patchTakeaway = (tk, fields) => {
  if (tk.src === 'item') {
    return lrn_saveItems(list => list.map(it => String(it.id) !== String(tk.ownerId) ? it
      : { ...it, updated: new Date().toISOString(), takeaways: it.takeaways.map(t => String(t.id) === String(tk.id) ? { ...t, ...fields } : t) }));
  }
  const notes = lrn_bookNotes();
  const list = Array.isArray(notes[tk.ownerId]) ? notes[tk.ownerId] : [];
  return hub_write(LRN_BOOK_NOTES_KEY, { ...notes, [tk.ownerId]: list.map(t => String(t.id) === String(tk.id) ? { ...t, ...fields } : t) });
};
const lrn_removeTakeaway = tk => {
  if (tk.src === 'item') return lrn_saveItems(list => list.map(it => String(it.id) !== String(tk.ownerId) ? it : { ...it, takeaways: it.takeaways.filter(t => String(t.id) !== String(tk.id)) }));
  const notes = lrn_bookNotes();
  return hub_write(LRN_BOOK_NOTES_KEY, { ...notes, [tk.ownerId]: (notes[tk.ownerId] || []).filter(t => String(t.id) !== String(tk.id)) });
};

/* ── Coach ────────────────────────────────────────────────────────── */
window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.learning = {
  context() {
    const now = [
      ...lrn_books().filter(b => b.status === 'reading').map(b => `reading “${b.title}”`),
      ...lrn_items().filter(x => x.status === 'In progress').map(x => `${x.kind.toLowerCase()} “${x.title}” (${x.progress}%)`),
    ].slice(0, 4);
    const waiting = lrn_allTakeaways().filter(t => !t.actionTaskId).length;
    const lines = [];
    if (now.length) lines.push(`Learning now: ${now.join('; ')}`);
    if (waiting) lines.push(`${waiting} learning takeaway${waiting === 1 ? '' : 's'} not yet turned into actions (Learning Library › Takeaways)`);
    return lines.join('\n').slice(0, 400);
  },
};

/* ── Small pieces ─────────────────────────────────────────────────── */
// Look: the shared hub kit in js/hub-ui.jsx — editorial, hairlines, ink buttons,
// no emoji (Nov 30 round 3). Kinds are small-caps text tags; progress is a thin ink line.
const lrn_useRefresh = () => {
  const [, setN] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setN(n => n + 1);
    window.addEventListener('nyla-hub-changed', bump);
    window.addEventListener('nyla:data-changed', bump);
    window.addEventListener('nyla-tasks-changed', bump);
    return () => { ['nyla-hub-changed', 'nyla:data-changed', 'nyla-tasks-changed'].forEach(n => window.removeEventListener(n, bump)); };
  }, []);
  return () => setN(n => n + 1);
};
const lrn_ink = () => (hub_isDark() ? '#f0dce6' : (typeof HUB_INK !== 'undefined' ? HUB_INK : '#4a1f33'));
const lrn_line = () => (hub_isDark() ? 'rgba(255,255,255,.08)' : C.border);
const lrn_muted = () => (hub_isDark() ? C.textLight : '#8a6a78');
const LRN_DONE = '#3f6b58';
const lrn_btn = primary => ({
  padding: '8px 18px', borderRadius: 999, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', fontWeight: 500, letterSpacing: .2,
  border: primary ? 'none' : `1px solid ${lrn_ink()}33`, background: primary ? lrn_ink() : 'transparent',
  color: primary ? (hub_isDark() ? '#2a1620' : '#fff8f4') : lrn_ink(),
});
const lrn_pill = () => ({ padding: '5px 13px', borderRadius: 999, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  border: `1px solid ${lrn_ink()}40`, background: 'transparent', color: lrn_ink() });
const lrn_field = () => ({ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 10, border: `1px solid ${lrn_line()}`, background: hub_isDark() ? 'rgba(255,255,255,.03)' : '#fffdfb', color: C.text, fontSize: 13.5, fontFamily: 'inherit' });
const lrn_go = sub => window._navigateTo && window._navigateTo('learning', sub);
// The hero's "Turn takeaways into actions" opens Takeaways and starts the AI there.
const lrn_goSuggest = () => { window.__lrnAutoSuggest = true; lrn_go('Takeaways'); };

// Starter chips prefill the editor; nothing is saved until she taps Save.
const LRN_STARTERS = [
  { label: 'A course I’m taking', kind: 'Course', status: 'In progress' },
  { label: 'A podcast episode', kind: 'Podcast', status: 'Saved' },
  { label: 'A YouTube lesson', kind: 'Video', status: 'Saved' },
  { label: 'A workshop', kind: 'Workshop', status: 'Saved' },
];
const lrn_starterInit = s => ({ kind: s.kind, status: s.status, progress: 0 });

// A small-caps text tag for a kind or a state.
const LrnTag = ({ children, color }) => (
  <span style={{ ...hub_label, fontSize: 9, letterSpacing: 1.3, padding: '2px 7px', borderRadius: 3, flexShrink: 0, whiteSpace: 'nowrap',
    color: color || hub_mood('learning').a, border: `1px solid ${(color || hub_mood('learning').a)}55` }}>{children}</span>
);

const LrnBar = ({ pct, h = 2 }) => (
  <div style={{ height: h, background: hub_isDark() ? 'rgba(255,255,255,.08)' : '#efe6df' }}>
    <div style={{ width: `${pct}%`, height: '100%', background: lrn_ink(), transition: 'width .4s ease' }} />
  </div>
);

// A takeaway as a serif italic quote with a hairline rule, the task action beside it.
const LrnQuote = ({ t, onAct, onRemove, compact, first }) => (
  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap', padding: compact ? '12px 0' : '14px 0', minWidth: 0, borderTop: first ? 'none' : `1px solid ${lrn_line()}` }}>
    <div style={{ flex: '1 1 220px', minWidth: 0, paddingLeft: 14, borderLeft: `1px solid ${lrn_ink()}55` }}>
      <div style={{ fontFamily: "'DM Serif Display',serif", fontStyle: 'italic', fontSize: compact ? 15 : 16.5, color: lrn_ink(), lineHeight: 1.5, overflowWrap: 'anywhere' }}>{t.text}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, minWidth: 0 }}>
        <LrnTag color={lrn_muted()}>{t.fromKind}</LrnTag>
        <span style={{ fontSize: 12, color: lrn_muted(), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.from}</span>
      </div>
    </div>
    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      {t.actionTaskId ? <LrnTag color={LRN_DONE}>In Tasks</LrnTag>
        : onAct ? <button onClick={() => onAct(t)} style={lrn_pill()}>Make it a task</button> : null}
      {onRemove && <button onClick={() => onRemove(t)} style={{ background: 'none', border: 'none', color: lrn_muted(), cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}>Remove</button>}
    </div>
  </div>
);

// Adds the task and remembers it on the takeaway.
const lrn_act = (tk, refresh) => {
  const id = lrn_addTask(tk.text);
  if (id == null) return;
  lrn_patchTakeaway(tk, { actionTaskId: id });
  toast('Added to Tasks', 'success', 1400);
  if (refresh) refresh();
};

/* ── Add / edit modal ─────────────────────────────────────────────── */
const LrnEditor = ({ initial, onClose }) => {
  const [f, setF] = React.useState(() => ({ kind: 'Course', title: '', by: '', link: '', status: 'Saved', progress: 0, takeaways: [], ...initial }));
  const [newTk, setNewTk] = React.useState('');
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const addTk = () => { const t = newTk.trim(); if (!t) return; set('takeaways', [...f.takeaways, { id: hub_id(), text: t, actionTaskId: null }]); setNewTk(''); };
  const save = () => {
    if (!f.title.trim()) { toast('Give it a title', 'error'); return; }
    const now = new Date().toISOString();
    const status = Number(f.progress) >= 100 ? 'Done' : f.status;
    const rec = { ...f, title: f.title.trim(), status, progress: status === 'Done' ? 100 : Math.max(0, Math.min(100, Number(f.progress) || 0)), updated: now,
      ...(status === 'Done' && !f.doneDate ? { doneDate: hub_today() } : {}) };
    const ok = lrn_saveItems(list => rec.id != null && list.some(x => String(x.id) === String(rec.id))
      ? list.map(x => String(x.id) === String(rec.id) ? rec : x)
      : [{ ...rec, id: hub_id(), created: now }, ...list]);
    if (ok) { toast(initial && initial.id ? 'Saved' : 'Added to your library', 'success', 1400); onClose(); }
  };
  const remove = () => {
    if (!window.confirm(`Remove “${f.title}” and its takeaways?`)) return;
    if (lrn_saveItems(list => list.filter(x => String(x.id) !== String(f.id)))) { toast('Removed', 'info', 1400); onClose(); }
  };
  return (
    <Modal onClose={onClose} width={560}>
      <div style={{ padding: '22px 24px' }}>
        <div style={{ ...hub_label, fontSize: 10, color: typeof HUB_CHAMPAGNE !== 'undefined' ? HUB_CHAMPAGNE : '#c9a77c', marginBottom: 6 }}>{f.id != null ? 'Edit' : 'Add to your library'}</div>
        <input autoFocus value={f.title} onChange={e => set('title', e.target.value)} placeholder={f.kind === 'Podcast' ? 'Episode title' : f.kind === 'Video' ? 'Video title' : 'Title'}
          style={{ width: '100%', boxSizing: 'border-box', border: 'none', borderBottom: `1px solid ${lrn_line()}`, background: 'transparent', fontFamily: "'DM Serif Display',serif", fontSize: 24, color: lrn_ink(), outline: 'none', padding: '4px 0 8px', marginBottom: 14 }} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {LRN_KINDS.map(k => <HubChip key={k} hub="learning" active={f.kind === k} onClick={() => set('kind', k)}>{k}</HubChip>)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12, marginBottom: 14 }}>
          <div><FieldLabel>By</FieldLabel><input value={f.by || ''} onChange={e => set('by', e.target.value)} placeholder="Teacher, host or author" style={lrn_field()} /></div>
          <div><FieldLabel>Link</FieldLabel><input value={f.link || ''} onChange={e => set('link', e.target.value)} placeholder="https://" style={lrn_field()} /></div>
          <div><FieldLabel>Status</FieldLabel>
            <select value={f.status} onChange={e => set('status', e.target.value)} style={lrn_field()}>{LRN_STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
          <div><FieldLabel>Progress · {f.progress}%</FieldLabel>
            <input type="range" min="0" max="100" step="5" value={f.progress} onChange={e => set('progress', Number(e.target.value))} style={{ width: '100%', accentColor: lrn_ink() }} /></div>
        </div>
        <FieldLabel>Takeaways</FieldLabel>
        {f.takeaways.map((t, i) => (
          <div key={t.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5, color: lrn_ink(), padding: '8px 0', borderTop: i ? `1px solid ${lrn_line()}` : 'none' }}>
            <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontFamily: "'DM Serif Display',serif", fontStyle: 'italic', paddingLeft: 12, borderLeft: `1px solid ${lrn_ink()}55` }}>{t.text}</span>
            {t.actionTaskId && <LrnTag color={LRN_DONE}>Task</LrnTag>}
            <button onClick={() => set('takeaways', f.takeaways.filter(x => x.id !== t.id))} style={{ background: 'none', border: 'none', color: lrn_muted(), cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}>Remove</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, marginTop: 8, marginBottom: 18 }}>
          <input value={newTk} onChange={e => setNewTk(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTk()} placeholder="Something worth remembering" style={{ ...lrn_field(), flex: 1, minWidth: 0 }} />
          <button onClick={addTk} style={lrn_btn(false)}>Add</button>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {f.id != null && <button onClick={remove} style={{ fontSize: 12.5, color: '#9a3b3b', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}>Remove</button>}
          <div style={{ flex: 1 }} />
          <button onClick={onClose} style={lrn_btn(false)}>Cancel</button>
          <button onClick={save} style={lrn_btn(true)}>Save</button>
        </div>
      </div>
    </Modal>
  );
};

/* ── Courses & More ───────────────────────────────────────────────── */
const LrnCard = ({ x, onOpen }) => {
  const tone = x.status === 'Done' ? LRN_DONE : x.status === 'In progress' ? lrn_ink() : lrn_muted();
  return (
    <div onClick={onOpen} style={{ cursor: 'pointer', minWidth: 0, borderRadius: 16, padding: '16px 18px 15px',
      background: hub_isDark() ? C.card : '#fffdfb', border: `1px solid ${lrn_line()}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <LrnTag>{x.kind}</LrnTag>
        <span style={{ fontSize: 11.5, color: tone }}>{x.status}</span>
        <span style={{ flex: 1 }} />
        {x.link && /^https?:\/\//i.test(x.link) && <a href={x.link} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} style={{ fontSize: 12, color: lrn_ink(), textUnderlineOffset: 3 }}>Open</a>}
      </div>
      <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 19, color: lrn_ink(), lineHeight: 1.25, overflowWrap: 'anywhere', letterSpacing: -.2 }}>{x.title}</div>
      {x.by && <div style={{ fontSize: 12, color: lrn_muted(), marginTop: 3 }}>{x.by}</div>}
      <div style={{ margin: '14px 0 7px' }}><LrnBar pct={x.progress} /></div>
      <div style={{ display: 'flex', fontSize: 11.5, color: lrn_muted(), gap: 8, fontVariantNumeric: 'tabular-nums' }}>
        <span>{x.progress}%</span><span style={{ flex: 1 }} /><span>{x.takeaways.length} takeaway{x.takeaways.length === 1 ? '' : 's'}</span>
      </div>
      {x.takeaways[0] && (
        <div style={{ marginTop: 12, paddingLeft: 12, borderLeft: `1px solid ${lrn_ink()}55`, fontFamily: "'DM Serif Display',serif", fontSize: 14, fontStyle: 'italic', color: lrn_ink(),
          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' }}>{x.takeaways[0].text}</div>
      )}
    </div>
  );
};

const LrnCourses = () => {
  lrn_useRefresh();
  const [kind, setKind] = React.useState('All');
  const [edit, setEdit] = React.useState(null);
  const items = lrn_items();
  const order = { 'In progress': 0, Saved: 1, Done: 2 };
  const shown = items.filter(x => kind === 'All' || x.kind === kind).sort((a, b) => order[a.status] - order[b.status]);
  const going = items.filter(x => x.status === 'In progress').length;
  return (
    <div className="fade-in" style={{ maxWidth: 1000 }}>
      <HubHero hub="learning" compact eyebrow="Learning Library" title="Courses & More"
        line={items.length ? `${going} in progress · ${items.length} saved` : 'Courses, podcasts, videos and lessons, and what you take from them.'}
        actions={[{ label: 'Add', primary: true, onClick: () => setEdit({}) }]} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {['All', ...LRN_KINDS].map(k => <HubChip key={k} hub="learning" active={kind === k} onClick={() => setKind(k)}>{k === 'All' ? `All (${items.length})` : k}</HubChip>)}
      </div>
      {shown.length === 0 && <HubEmpty hub="learning" title={kind === 'All' ? 'Nothing saved yet' : `No ${kind.toLowerCase()}s yet`}
        text="Save a course, podcast episode, video or lesson, and keep the takeaways that matter."
        starters={kind === 'All' ? LRN_STARTERS : LRN_STARTERS.filter(s => s.kind === kind).concat(LRN_STARTERS.some(s => s.kind === kind) ? [] : [{ label: `A ${kind.toLowerCase()}`, kind, status: 'Saved' }])}
        onStarter={s => setEdit(lrn_starterInit(s))} />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,260px),1fr))', gap: 14 }}>
        {shown.map(x => <LrnCard key={x.id} x={x} onOpen={() => setEdit(x)} />)}
      </div>
      {edit && <LrnEditor initial={edit} onClose={() => setEdit(null)} />}
    </div>
  );
};

/* ── Takeaways ────────────────────────────────────────────────────── */
const LrnTakeaways = () => {
  const refresh = lrn_useRefresh();
  const [filter, setFilter] = React.useState('waiting');
  const [bookId, setBookId] = React.useState('');
  const [newTk, setNewTk] = React.useState('');
  const [ai, setAi] = React.useState(null); // null | 'busy' | [{ text, from, pick }]
  const all = lrn_allTakeaways();
  const books = lrn_books();
  const shown = all.filter(t => filter === 'all' || (filter === 'waiting' ? !t.actionTaskId : !!t.actionTaskId));
  const waitingN = all.filter(t => !t.actionTaskId).length;

  const addBookTk = () => {
    const t = newTk.trim(); if (!t || !bookId) return;
    const notes = lrn_bookNotes();
    if (hub_write(LRN_BOOK_NOTES_KEY, { ...notes, [bookId]: [...(Array.isArray(notes[bookId]) ? notes[bookId] : []), { id: hub_id(), text: t, actionTaskId: null }] })) { setNewTk(''); refresh(); }
  };
  const suggest = async () => {
    const waiting = all.filter(t => !t.actionTaskId).slice(0, 40);
    if (!waiting.length) { toast('Every takeaway is already an action', 'info'); return; }
    setAi('busy');
    try {
      const text = await callClaude({
        system: 'You turn learning takeaways into concrete, doable tasks for Nyla, a student and founder. Reply with ONLY a JSON array of up to 5 objects: [{"task": "short imperative task under 90 characters", "from": "the source title it came from"}]. Each task must be specific and doable within a week. No markdown.',
        messages: [{ role: 'user', content: waiting.map(t => `- From “${t.from}”: ${t.text}`).join('\n') }],
        maxTokens: 1200,
      });
      const m = String(text).match(/\[[\s\S]*\]/);
      const list = m ? JSON.parse(m[0]) : [];
      const picks = (Array.isArray(list) ? list : []).filter(x => x && typeof x.task === 'string' && x.task.trim()).slice(0, 5).map(x => ({ text: x.task.trim().slice(0, 200), from: String(x.from || ''), pick: true }));
      if (!picks.length) { toast('No suggestions came back. Try again in a moment.', 'info'); setAi(null); return; }
      setAi(picks);
    } catch (e) { toast(e.message || 'AI is unavailable right now.', 'error', 4000); setAi(null); }
  };
  // Arrived from the hero's "Turn takeaways into actions".
  React.useEffect(() => { if (window.__lrnAutoSuggest) { window.__lrnAutoSuggest = false; suggest(); } }, []);
  const addPicked = () => {
    const chosen = (Array.isArray(ai) ? ai : []).filter(x => x.pick);
    let n = 0;
    chosen.forEach(x => { if (hub_addTask(x.text)) n++; });
    if (n) toast(`Added ${n} task${n === 1 ? '' : 's'}`, 'success', 1600);
    setAi(null);
  };

  return (
    <div className="fade-in" style={{ maxWidth: 840 }}>
      <HubHero hub="learning" compact eyebrow="Learning Library" title="Takeaways"
        line={`${waitingN} waiting for an action · ${all.length - waitingN} already tasks`}
        actions={[{ label: ai === 'busy' ? 'Thinking…' : 'Turn my takeaways into actions', primary: true, onClick: () => ai !== 'busy' && suggest() }]} />
      {Array.isArray(ai) && (
        <HubSection hub="learning" title="Suggested actions" sub="Tick the ones you want. Only those are added.">
          {ai.map((x, i) => (
            <label key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', cursor: 'pointer', borderTop: i ? `1px solid ${lrn_line()}` : 'none' }}>
              <input type="checkbox" checked={x.pick} onChange={() => setAi(ai.map((y, j) => j === i ? { ...y, pick: !y.pick } : y))} style={{ marginTop: 3, accentColor: lrn_ink() }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: 13.5, color: C.text }}>{x.text}</span>
                {x.from && <span style={{ display: 'block', fontSize: 11.5, color: lrn_muted(), marginTop: 2 }}>From {x.from}</span>}
              </span>
            </label>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button onClick={addPicked} style={lrn_btn(true)}>Add {ai.filter(x => x.pick).length} to Tasks</button>
            <button onClick={() => setAi(null)} style={lrn_btn(false)}>Not now</button>
          </div>
        </HubSection>
      )}
      <HubSection hub="learning" title="Add a takeaway from a book" sub="Takeaways from courses and podcasts live on the item, under Courses & More.">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select value={bookId} onChange={e => setBookId(e.target.value)} style={{ ...lrn_field(), width: 'auto', maxWidth: '100%', flex: '1 1 160px' }}>
            <option value="">Choose a book</option>
            {books.map(b => <option key={b.id} value={String(b.id)}>{b.title}</option>)}
          </select>
          <input value={newTk} onChange={e => setNewTk(e.target.value)} onKeyDown={e => e.key === 'Enter' && addBookTk()} placeholder="What stayed with you?" style={{ ...lrn_field(), flex: '2 1 200px', minWidth: 0 }} />
          <button onClick={addBookTk} disabled={!bookId || !newTk.trim()} style={lrn_btn(false)}>Add</button>
        </div>
      </HubSection>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {[['waiting', `Waiting (${waitingN})`], ['done', 'Already tasks'], ['all', 'All']].map(([k, l]) => <HubChip key={k} hub="learning" active={filter === k} onClick={() => setFilter(k)}>{l}</HubChip>)}
      </div>
      {shown.length === 0 && <HubEmpty hub="learning" title={filter === 'waiting' && all.length ? 'Nothing waiting' : 'No takeaways here yet'}
        text="Takeaways you save from books, courses and podcasts show up here, ready to become actions."
        starters={LRN_STARTERS.map(s => ({ ...s, label: `Save ${s.label.charAt(0).toLowerCase()}${s.label.slice(1)}` }))}
        onStarter={() => lrn_go('Courses & More')} />}
      {shown.length > 0 && (
        <HubSection hub="learning" title={filter === 'waiting' ? 'Waiting for an action' : filter === 'done' ? 'Already tasks' : 'Every takeaway'}>
          {shown.map((t, i) => <LrnQuote key={t.key} t={t} first={i === 0} onAct={tk => lrn_act(tk, refresh)} onRemove={tk => { if (lrn_removeTakeaway(tk)) refresh(); }} />)}
        </HubSection>
      )}
    </div>
  );
};

/* ── Overview ─────────────────────────────────────────────────────── */
const LrnOverview = () => {
  const refresh = lrn_useRefresh();
  const [edit, setEdit] = React.useState(null);
  const year = String(new Date().getFullYear());
  const books = lrn_books(), items = lrn_items(), tks = lrn_allTakeaways();
  const reading = books.filter(b => b.status === 'reading');
  const inProgress = items.filter(x => x.status === 'In progress');
  const waiting = tks.filter(t => !t.actionTaskId);
  const booksDone = books.filter(b => (b.finishedDate || (b.status === 'finished' && b.updated) || '').slice(0, 4) === year).length;
  const itemsDone = items.filter(x => x.status === 'Done' && String(x.doneDate || x.updated || '').slice(0, 4) === year).length;
  const now = reading.length + inProgress.length;
  const line = now || waiting.length
    ? [now ? `${now} thing${now === 1 ? '' : 's'} in progress` : '', waiting.length ? `${waiting.length} takeaway${waiting.length === 1 ? '' : 's'} waiting to become action` : ''].filter(Boolean).join(' · ')
    : 'What you’re learning, and what you’re doing with it.';
  return (
    <div className="fade-in" style={{ maxWidth: 1000 }}>
      <HubHero hub="learning" eyebrow={`Your ${year} library`} title="Learning Library" line={line}
        chips={[
          { text: `${books.length} book${books.length === 1 ? '' : 's'}`, onClick: () => lrn_go('Books') },
          reading[0] ? { text: `Reading “${String(reading[0].title).slice(0, 28)}”`, onClick: () => lrn_go('Books') } : null,
          inProgress.length ? { text: `${inProgress.length} in progress`, onClick: () => lrn_go('Courses & More') } : null,
          { text: `${booksDone + itemsDone} finished this year` },
        ]}
        actions={[
          { label: 'Add a course or podcast', primary: true, onClick: () => setEdit({}) },
          { label: 'Turn takeaways into actions', onClick: lrn_goSuggest },
        ]} />
      <HubStats hub="learning" items={[
        { label: 'Reading now', value: reading.length, sub: `${books.length} books in your library`, onClick: () => lrn_go('Books') },
        { label: 'In progress', value: inProgress.length, sub: 'Courses, podcasts and more', onClick: () => lrn_go('Courses & More'),
          pct: inProgress.length ? Math.round(inProgress.reduce((s, x) => s + x.progress, 0) / inProgress.length) : undefined },
        { label: 'Takeaways waiting', value: waiting.length, sub: 'Ready to become actions', onClick: () => lrn_go('Takeaways'),
          pct: tks.length ? Math.round((tks.length - waiting.length) / tks.length * 100) : undefined },
        { label: `Done in ${year}`, value: booksDone + itemsDone, sub: `${booksDone} books · ${itemsDone} other` },
      ]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: 16, alignItems: 'start' }}>
        <HubSection hub="learning" title="Learning right now" sub={now ? 'Pick up where you left off.' : ''}>
          {!now && <HubEmpty hub="learning" title="Nothing in progress" text="Choose a book or start a course. What will you learn next?"
            starters={LRN_STARTERS} onStarter={s => setEdit(lrn_starterInit(s))} />}
          {reading.map((b, i) => {
            const pct = b.pages ? Math.min(100, Math.round((Number(b.currentPage) || 0) / Number(b.pages) * 100)) : null;
            return (
              <div key={`b${b.id}`} onClick={() => lrn_go('Books')} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '11px 0', borderTop: i ? `1px solid ${lrn_line()}` : 'none', cursor: 'pointer', minWidth: 0 }}>
                <LrnTag>Book</LrnTag>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.title}</div>
                  {pct != null ? <div style={{ marginTop: 7 }}><LrnBar pct={pct} /></div> : <div style={{ fontSize: 11.5, color: lrn_muted() }}>{b.author || 'Book'}</div>}
                </div>
              </div>
            );
          })}
          {inProgress.map((x, i) => (
            <div key={`i${x.id}`} onClick={() => setEdit(x)} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '11px 0', borderTop: (i || reading.length) ? `1px solid ${lrn_line()}` : 'none', cursor: 'pointer', minWidth: 0 }}>
              <LrnTag>{x.kind}</LrnTag>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title}</div>
                <div style={{ marginTop: 7, display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ flex: 1 }}><LrnBar pct={x.progress} /></div><span style={{ fontSize: 11, color: lrn_muted(), fontVariantNumeric: 'tabular-nums' }}>{x.progress}%</span></div>
              </div>
            </div>
          ))}
        </HubSection>
        <HubSection hub="learning" title="Waiting for an action" sub={waiting.length ? 'Ideas are worth what you do with them.' : ''}
          right={waiting.length > 0 ? <button onClick={lrn_goSuggest} style={{ ...lrn_pill(), fontSize: 11.5 }}>Ask AI</button> : null}>
          {!waiting.length && <div style={{ fontSize: 13, color: lrn_muted(), padding: '4px 2px' }}>{tks.length ? 'Every takeaway is already a task.' : 'Save takeaways from what you read and watch. They’ll wait here for you.'}</div>}
          {waiting.slice(0, 4).map((t, i) => <LrnQuote key={t.key} t={t} compact first={i === 0} onAct={tk => lrn_act(tk, refresh)} />)}
          {waiting.length > 4 && <button onClick={() => lrn_go('Takeaways')} style={{ ...lrn_btn(false), marginTop: 6, fontSize: 12 }}>All {waiting.length} takeaways</button>}
        </HubSection>
      </div>
      {edit && <LrnEditor initial={edit} onClose={() => setEdit(null)} />}
    </div>
  );
};

// Books is the existing Books page; a small switch shows its overview
// (reading goal) without leaving the Learning Library.
const LrnBooks = () => {
  const [view, setView] = React.useState('My Library');
  const books = lrn_books();
  const reading = books.filter(b => b.status === 'reading');
  return (
    <div className="fade-in">
      <HubHero hub="learning" compact eyebrow="Learning Library" title="Books"
        line={reading[0] ? `Reading “${reading[0].title}”` : 'Your shelf, your reading goal and every note.'}
        chips={[{ text: `${books.length} on your shelf` }, { text: `${books.filter(b => b.status === 'finished').length} finished` }]} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
        {['My Library', 'Overview'].map(v => <HubChip key={v} hub="learning" active={view === v} onClick={() => setView(v)}>{v === 'Overview' ? 'Reading goal & overview' : 'My library'}</HubChip>)}
      </div>
      <BooksPanel key={view} sub={view} />
    </div>
  );
};

const LearningPanel = ({ sub }) => {
  if (sub === 'Books') return <LrnBooks />;
  if (sub === 'Courses & More') return <LrnCourses />;
  if (sub === 'Takeaways') return <LrnTakeaways />;
  return <LrnOverview />;
};
