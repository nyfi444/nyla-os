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
const LRN_KIND_EMOJI = { Course: '🎓', Podcast: '🎧', Video: '🎬', Article: '📰', Lesson: '💡', Workshop: '🛠️' };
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
const lrn_btn = primary => ({
  padding: '8px 16px', borderRadius: 20, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  border: primary ? 'none' : `0.5px solid ${C.border}`, background: primary ? C.rose : C.card, color: primary ? '#fff' : C.rose,
});
const lrn_field = () => ({ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 10, border: `0.5px solid ${C.border}`, background: C.pinkLight, color: C.text, fontSize: 13.5, fontFamily: 'inherit' });
const lrn_go = sub => window._navigateTo && window._navigateTo('learning', sub);

const LrnBar = ({ pct }) => (
  <div style={{ height: 6, borderRadius: 4, background: `${C.rose}18`, overflow: 'hidden' }}>
    <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: `linear-gradient(90deg, ${C.rose}, ${C.accent})`, transition: 'width .3s' }} />
  </div>
);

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
    if (ok) { toast(initial && initial.id ? 'Saved' : 'Added to your library 📚', 'success', 1400); onClose(); }
  };
  const remove = () => {
    if (!window.confirm(`Remove “${f.title}” and its takeaways?`)) return;
    if (lrn_saveItems(list => list.filter(x => String(x.id) !== String(f.id)))) { toast('Removed', 'info', 1400); onClose(); }
  };
  return (
    <Modal onClose={onClose} width={560}>
      <div style={{ padding: '20px 22px' }}>
        <input autoFocus value={f.title} onChange={e => set('title', e.target.value)} placeholder="Title"
          style={{ width: '100%', border: 'none', background: 'transparent', fontFamily: "'DM Serif Display',serif", fontSize: 22, color: C.rose, marginBottom: 12, outline: 'none' }} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {LRN_KINDS.map(k => <Pill key={k} active={f.kind === k} onClick={() => set('kind', k)}>{LRN_KIND_EMOJI[k]} {k}</Pill>)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10, marginBottom: 12 }}>
          <div><FieldLabel>By</FieldLabel><input value={f.by || ''} onChange={e => set('by', e.target.value)} placeholder="Teacher, host or author" style={lrn_field()} /></div>
          <div><FieldLabel>Link</FieldLabel><input value={f.link || ''} onChange={e => set('link', e.target.value)} placeholder="https://…" style={lrn_field()} /></div>
          <div><FieldLabel>Status</FieldLabel>
            <select value={f.status} onChange={e => set('status', e.target.value)} style={lrn_field()}>{LRN_STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
          <div><FieldLabel>Progress · {f.progress}%</FieldLabel>
            <input type="range" min="0" max="100" step="5" value={f.progress} onChange={e => set('progress', Number(e.target.value))} style={{ width: '100%', accentColor: C.rose }} /></div>
        </div>
        <FieldLabel>Takeaways</FieldLabel>
        {f.takeaways.map(t => (
          <div key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: C.text, padding: '5px 0' }}>
            <span style={{ color: C.accent }}>✦</span><span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{t.text}</span>
            {t.actionTaskId && <span title="Already a task" style={{ fontSize: 11 }}>✅</span>}
            <button onClick={() => set('takeaways', f.takeaways.filter(x => x.id !== t.id))} style={{ background: 'none', border: 'none', color: C.textMuted, cursor: 'pointer' }}>×</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, marginTop: 6, marginBottom: 16 }}>
          <input value={newTk} onChange={e => setNewTk(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTk()} placeholder="Something worth remembering…" style={{ ...lrn_field(), flex: 1, minWidth: 0 }} />
          <button onClick={addTk} style={lrn_btn(false)}>Add</button>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {f.id != null && <button onClick={remove} style={{ fontSize: 12.5, color: '#d05a5a', background: 'none', border: 'none', cursor: 'pointer' }}>Remove</button>}
          <div style={{ flex: 1 }} />
          <button onClick={onClose} style={lrn_btn(false)}>Cancel</button>
          <button onClick={save} style={lrn_btn(true)}>Save</button>
        </div>
      </div>
    </Modal>
  );
};

/* ── Courses & More ───────────────────────────────────────────────── */
const LrnCourses = () => {
  lrn_useRefresh();
  const [kind, setKind] = React.useState('All');
  const [edit, setEdit] = React.useState(null);
  const items = lrn_items();
  const shown = items.filter(x => kind === 'All' || x.kind === kind)
    .sort((a, b) => LRN_STATUSES.indexOf(a.status === 'In progress' ? 'Saved' : a.status) - LRN_STATUSES.indexOf(b.status === 'In progress' ? 'Saved' : b.status) || (a.status === 'In progress' ? -1 : 0));
  return (
    <div className="fade-in" style={{ maxWidth: 1000 }}>
      <PageTitle subtitle={`${items.length} saved · ${items.filter(x => x.status === 'In progress').length} in progress`}
        right={<button onClick={() => setEdit({})} style={lrn_btn(true)}>+ Add</button>}>Courses & More</PageTitle>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {['All', ...LRN_KINDS].map(k => <Pill key={k} active={kind === k} onClick={() => setKind(k)}>{k === 'All' ? `All (${items.length})` : `${LRN_KIND_EMOJI[k]} ${k}`}</Pill>)}
      </div>
      {shown.length === 0 && <EmptyState icon="🎧" title={kind === 'All' ? 'Nothing saved yet' : `No ${kind.toLowerCase()}s yet`}
        text="Save a course, podcast episode, video or lesson, and keep the takeaways that matter." action={<button onClick={() => setEdit({ kind: kind === 'All' ? 'Course' : kind })} style={lrn_btn(true)}>Add one</button>} />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,260px),1fr))', gap: 12 }}>
        {shown.map(x => (
          <Card key={x.id} onClick={() => setEdit(x)} className="card-hover" style={{ cursor: 'pointer', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 18 }}>{LRN_KIND_EMOJI[x.kind]}</span>
              <span style={{ fontSize: 10.5, color: C.textMuted, textTransform: 'uppercase', letterSpacing: .6, fontWeight: 600 }}>{x.kind}</span>
              <span style={{ flex: 1 }} />
              <span style={{ fontSize: 11, color: x.status === 'Done' ? '#4CAF77' : x.status === 'In progress' ? C.accent : C.textMuted }}>{x.status}</span>
            </div>
            <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, color: C.text, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{x.title}</div>
            {x.by && <div style={{ fontSize: 12, color: C.textLight, marginTop: 2 }}>{x.by}</div>}
            <div style={{ margin: '10px 0 6px' }}><LrnBar pct={x.progress} /></div>
            <div style={{ display: 'flex', fontSize: 11.5, color: C.textMuted, gap: 8 }}>
              <span>{x.progress}%</span><span>· {x.takeaways.length} takeaway{x.takeaways.length === 1 ? '' : 's'}</span>
              <span style={{ flex: 1 }} />
              {x.link && /^https?:\/\//i.test(x.link) && <a href={x.link} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} style={{ color: C.accent }}>Open ↗</a>}
            </div>
          </Card>
        ))}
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

  const act = tk => {
    const id = lrn_addTask(tk.text);
    if (id == null) return;
    lrn_patchTakeaway(tk, { actionTaskId: id });
    toast('Added to Tasks ✓', 'success', 1400); refresh();
  };
  const addBookTk = () => {
    const t = newTk.trim(); if (!t || !bookId) return;
    const notes = lrn_bookNotes();
    if (hub_write(LRN_BOOK_NOTES_KEY, { ...notes, [bookId]: [...(Array.isArray(notes[bookId]) ? notes[bookId] : []), { id: hub_id(), text: t, actionTaskId: null }] })) { setNewTk(''); refresh(); }
  };
  const suggest = async () => {
    const waiting = all.filter(t => !t.actionTaskId).slice(0, 40);
    if (!waiting.length) { toast('Every takeaway is already an action ✨', 'info'); return; }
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
  const addPicked = () => {
    const chosen = (Array.isArray(ai) ? ai : []).filter(x => x.pick);
    let n = 0;
    chosen.forEach(x => { if (hub_addTask(x.text)) n++; });
    if (n) toast(`Added ${n} task${n === 1 ? '' : 's'} ✓`, 'success', 1600);
    setAi(null);
  };

  return (
    <div className="fade-in" style={{ maxWidth: 820 }}>
      <PageTitle subtitle={`${all.filter(t => !t.actionTaskId).length} waiting for an action · ${all.filter(t => t.actionTaskId).length} already tasks`}
        right={<button onClick={suggest} disabled={ai === 'busy'} style={lrn_btn(true)}>{ai === 'busy' ? 'Thinking…' : '✦ Turn my takeaways into actions'}</button>}>Takeaways</PageTitle>
      {Array.isArray(ai) && (
        <Card style={{ marginBottom: 14, border: `1px solid ${C.accent}55` }}>
          <SectionHeading>Suggested actions</SectionHeading>
          {ai.map((x, i) => (
            <label key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 0', cursor: 'pointer' }}>
              <input type="checkbox" checked={x.pick} onChange={() => setAi(ai.map((y, j) => j === i ? { ...y, pick: !y.pick } : y))} style={{ marginTop: 3, accentColor: C.rose }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: 13.5, color: C.text }}>{x.text}</span>
                {x.from && <span style={{ display: 'block', fontSize: 11.5, color: C.textMuted }}>from {x.from}</span>}
              </span>
            </label>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={addPicked} style={lrn_btn(true)}>Add {ai.filter(x => x.pick).length} to Tasks</button>
            <button onClick={() => setAi(null)} style={lrn_btn(false)}>Not now</button>
          </div>
        </Card>
      )}
      <Card style={{ marginBottom: 14, padding: '12px 14px' }}>
        <div style={{ fontSize: 12, color: C.textLight, marginBottom: 8 }}>Add a takeaway from a book</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select value={bookId} onChange={e => setBookId(e.target.value)} style={{ ...lrn_field(), width: 'auto', maxWidth: '100%', flex: '1 1 160px' }}>
            <option value="">Choose a book…</option>
            {books.map(b => <option key={b.id} value={String(b.id)}>{b.title}</option>)}
          </select>
          <input value={newTk} onChange={e => setNewTk(e.target.value)} onKeyDown={e => e.key === 'Enter' && addBookTk()} placeholder="What stuck with you?" style={{ ...lrn_field(), flex: '2 1 200px', minWidth: 0 }} />
          <button onClick={addBookTk} disabled={!bookId || !newTk.trim()} style={lrn_btn(false)}>Add</button>
        </div>
        <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 8 }}>Takeaways from courses and podcasts are added on the item itself, under Courses & More.</div>
      </Card>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {[['waiting', 'Waiting'], ['done', 'Already tasks'], ['all', 'All']].map(([k, l]) => <Pill key={k} active={filter === k} onClick={() => setFilter(k)}>{l}</Pill>)}
      </div>
      {shown.length === 0 && <EmptyState icon="💡" title={filter === 'waiting' ? 'Nothing waiting' : 'No takeaways here yet'} text="Takeaways you save from books, courses and podcasts show up here, ready to become actions." />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {shown.map(t => (
          <Card key={t.key} style={{ padding: '12px 14px', minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <div style={{ fontSize: 13.5, color: C.text, lineHeight: 1.55, overflowWrap: 'anywhere' }}>{t.text}</div>
                <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 3 }}>{t.fromKind === 'Book' ? '📖' : LRN_KIND_EMOJI[t.fromKind] || '✦'} {t.from}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {t.actionTaskId ? <span style={{ fontSize: 12, color: '#4CAF77' }}>✅ In Tasks</span>
                  : <button onClick={() => act(t)} style={{ ...lrn_btn(false), padding: '6px 12px', fontSize: 12 }}>Turn into action</button>}
                <button onClick={() => { if (lrn_removeTakeaway(t)) refresh(); }} title="Remove" style={{ background: 'none', border: 'none', color: C.textMuted, cursor: 'pointer', fontSize: 16 }}>×</button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

/* ── Overview ─────────────────────────────────────────────────────── */
const LrnOverview = () => {
  lrn_useRefresh();
  const year = String(new Date().getFullYear());
  const books = lrn_books(), items = lrn_items(), tks = lrn_allTakeaways();
  const reading = books.filter(b => b.status === 'reading');
  const inProgress = items.filter(x => x.status === 'In progress');
  const waiting = tks.filter(t => !t.actionTaskId);
  const booksDone = books.filter(b => (b.finishedDate || (b.status === 'finished' && b.updated) || '').slice(0, 4) === year).length;
  const itemsDone = items.filter(x => x.status === 'Done' && String(x.doneDate || x.updated || '').slice(0, 4) === year).length;
  return (
    <div className="fade-in" style={{ maxWidth: 1000 }}>
      <PageTitle subtitle="What you’re learning, and what you’re doing with it"
        right={<button onClick={() => lrn_go('Courses & More')} style={lrn_btn(true)}>+ Save something</button>}>Learning Library</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 16 }}>
        <StatTile icon="📖" label="Reading now" value={reading.length} sub={`${books.length} books in your library`} />
        <StatTile icon="🎧" label="In progress" value={inProgress.length} sub="courses, podcasts & more" color={C.accent} />
        <StatTile icon="💡" label="Takeaways waiting" value={waiting.length} sub="ready to become actions" color="#9080d8" />
        <StatTile icon="✦" label={`Done in ${year}`} value={booksDone + itemsDone} sub={`${booksDone} books · ${itemsDone} other`} color="#4f9d8a" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 14 }}>
        <Card>
          <SectionHeading>Learning right now</SectionHeading>
          {!reading.length && !inProgress.length && <div style={{ fontSize: 13, color: C.textLight }}>Nothing in progress. Pick a book or a course to start ✨</div>}
          {reading.map(b => (
            <div key={`b${b.id}`} onClick={() => lrn_go('Books')} style={{ padding: '8px 0', borderBottom: `0.5px solid ${C.border}`, cursor: 'pointer' }}>
              <div style={{ fontSize: 13.5, color: C.text }}>📖 {b.title}</div>
              {b.pages ? <div style={{ marginTop: 6 }}><LrnBar pct={Math.min(100, Math.round((Number(b.currentPage) || 0) / Number(b.pages) * 100))} /></div> : null}
            </div>
          ))}
          {inProgress.map(x => (
            <div key={`i${x.id}`} onClick={() => lrn_go('Courses & More')} style={{ padding: '8px 0', borderBottom: `0.5px solid ${C.border}`, cursor: 'pointer' }}>
              <div style={{ fontSize: 13.5, color: C.text }}>{LRN_KIND_EMOJI[x.kind]} {x.title}</div>
              <div style={{ marginTop: 6 }}><LrnBar pct={x.progress} /></div>
            </div>
          ))}
        </Card>
        <Card>
          <SectionHeading>Waiting for an action</SectionHeading>
          {!waiting.length && <div style={{ fontSize: 13, color: C.textLight }}>Every takeaway is already a task 🌸</div>}
          {waiting.slice(0, 5).map(t => (
            <div key={t.key} style={{ padding: '7px 0', borderBottom: `0.5px solid ${C.border}`, fontSize: 13, color: C.text, overflowWrap: 'anywhere' }}>
              ✦ {t.text}<div style={{ fontSize: 11.5, color: C.textMuted }}>{t.from}</div>
            </div>
          ))}
          {waiting.length > 0 && <button onClick={() => lrn_go('Takeaways')} style={{ ...lrn_btn(false), marginTop: 12, fontSize: 12 }}>Turn them into actions →</button>}
        </Card>
      </div>
    </div>
  );
};

// Books is the existing Books page; a small switch shows its overview
// (reading goal) without leaving the Learning Library.
const LrnBooks = () => {
  const [view, setView] = React.useState('My Library');
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginBottom: 8 }}>
        {['My Library', 'Overview'].map(v => <Pill key={v} active={view === v} onClick={() => setView(v)}>{v === 'Overview' ? 'Reading goal & overview' : 'My library'}</Pill>)}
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
