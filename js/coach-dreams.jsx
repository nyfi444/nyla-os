/* ── Life Coach: Dream Vault ───────────────────────────────────────────
   A board of her big dreams. Each card: an image (her photo or an
   https link, or a soft wash in the dream's area colors), a "why it
   matters" note, a target date and a progress ring. Opening a dream shows
   its roadmap (milestones on the dream's roadmap goal) and every goal and
   task linked to it.

   "Make it real" opens the Coach, which interviews her with 3 to 5
   questions and proposes milestones as roadmap buttons. (Phase 2 turns
   that into the full Dream-to-Plan Builder.)

   Photos are shrunk on this device to a small JPEG (under ~90 KB) and kept
   inside the dream, so they sync to her phone with everything else.
   Loads before the main app script; top-level names start with coach/Coach/dream. */

// Esc closes a dream sheet, like every other sheet on a Mac.
const useDreamEscape = onClose => React.useEffect(() => {
  const fn = e => { if (e.key === 'Escape') onClose(); };
  window.addEventListener('keydown', fn); return () => window.removeEventListener('keydown', fn);
}, [onClose]);

const dreamProgressOf = (d, goals, tasks) => window.nylaCoach.dreamProgress(d, goals, tasks, typeof goalProgress === 'function' ? goalProgress : undefined);

const dreamWhen = d => {
  if (!d.targetDate) return 'No date yet';
  const n = window.nylaCoach.daysUntil(d.targetDate);
  const when = new Date(d.targetDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  if (n < 0) return `Target was ${when}`;
  if (n === 0) return 'Today';
  if (n < 60) return `${n} days · ${when}`;
  return `by ${when}`;
};

const DreamArt = ({ dream, height, radius = 0, big }) => {
  const a = window.nylaCoach.areaOf(dream.area);
  const img = dream.image && dream.image.ref;
  return (
    <div style={{ position: 'relative', height, borderRadius: radius, overflow: 'hidden',
      background: img ? `${C.secondaryBg} center/cover no-repeat url("${img.replace(/"/g, '%22')}")` : `radial-gradient(120% 90% at 20% 10%, ${a.wash[0]}${_dk ? '30' : ''}, transparent 60%), radial-gradient(100% 100% at 90% 100%, ${a.wash[1]}${_dk ? '26' : ''}, transparent 65%), ${_dk ? '#2a1e2a' : '#fbf4f6'}` }}>
      {!img && <div aria-hidden="true" style={{ position: 'absolute', right: big ? 28 : 14, bottom: big ? -18 : -14, fontFamily: coachSerif, fontSize: big ? 190 : 120, color: a.ink, opacity: _dk ? .22 : .16, lineHeight: 1 }}>{a.glyph}</div>}
      <div style={{ position: 'absolute', inset: 0, background: img ? 'linear-gradient(180deg, rgba(20,8,16,.05) 40%, rgba(20,8,16,.45))' : 'none' }}/>
    </div>
  );
};

const DreamCard = ({ dream, goals, tasks, onOpen }) => {
  const NC = window.nylaCoach;
  const a = NC.areaOf(dream.area);
  const pct = dreamProgressOf(dream, goals, tasks);
  const hasRoadmap = NC.dreamGoals(dream, goals).length > 0;
  const real = dream.status === 'real';
  return (
    <div className="coach-card" role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
      aria-label={`${dream.title}, ${pct}% there`}
      style={{ cursor: 'pointer', borderRadius: 22, overflow: 'hidden', background: C.card, display: 'flex', flexDirection: 'column',
        border: real ? '1.5px solid transparent' : `0.5px solid ${C.border}`, ...(real ? { background: `linear-gradient(${C.card},${C.card}) padding-box, ${coachHalo()} border-box` } : {}),
        boxShadow: '0 1px 2px rgba(64,24,40,.04), 0 8px 24px rgba(64,24,40,.06)' }}>
      <div style={{ position: 'relative' }}>
        <DreamArt dream={dream} height={156}/>
        <span style={{ position: 'absolute', top: 12, left: 12, padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, letterSpacing: .2,
          background: 'rgba(255,252,253,.86)', color: a.ink, backdropFilter: 'blur(6px)' }}>{a.glyph} {a.label}</span>
        {real && <span style={{ position: 'absolute', top: 12, right: 12, padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: COACH_GOLD, color: '#fff' }}>Real ✦</span>}
      </div>
      <div style={{ padding: '14px 16px 16px', display: 'flex', gap: 12, alignItems: 'flex-start', flex: 1 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: coachSerif, fontSize: 19, color: C.text, lineHeight: 1.2 }}>{dream.title}</div>
          {dream.why && <div style={{ fontSize: 12.5, color: C.textLight, lineHeight: 1.5, marginTop: 5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{dream.why}</div>}
          <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 8 }}>{dreamWhen(dream)}</div>
        </div>
        <CoachRing pct={pct} size={54}/>
      </div>
      {!hasRoadmap && !real && (
        <div style={{ padding: '0 16px 16px' }}>
          <button className="coach-press" onClick={e => { e.stopPropagation(); coachMakeItReal(dream); }} style={coachBtn('soft', { width: '100%', justifyContent: 'center' })}>✦ Make it real</button>
        </div>
      )}
    </div>
  );
};

const coachMakeItReal = dream => openCoach({
  newThread: true, mode: 'strategist', send: true,
  prompt: `Help me make this dream real: "${dream.title}" (dream id ${dream.id}). Interview me first: ask me 3 to 5 questions, one at a time, about where I am now, what it takes, and what's in the way. After my last answer, propose the milestones as roadmap buttons for this dream, with dates, and tell me this week's first step.`,
});

// Shrinks a photo to a small JPEG kept inside the dream (so it syncs).
const dreamShrinkPhoto = file => new Promise((resolve, reject) => {
  if (!file || !/^image\//.test(file.type || '')) return reject(new Error('Choose a photo.'));
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    try {
      let w = img.naturalWidth, h = img.naturalHeight;
      const scale = Math.min(1, 720 / w, 480 / h); w = Math.round(w * scale); h = Math.round(h * scale);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      let q = .78, out = cv.toDataURL('image/jpeg', q);
      while (out.length > 110000 && q > .35) { q -= .1; out = cv.toDataURL('image/jpeg', q); }
      URL.revokeObjectURL(url);
      out.length > 118000 ? reject(new Error('That photo is too detailed to keep. Try another one.')) : resolve(out);
    } catch (e) { reject(e); }
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as a photo. On iPhone, HEIC photos may need to be saved as JPEG first.')); };
  img.src = url;
});

const DreamEditor = ({ initial, onClose, onSaved }) => {
  const NC = window.nylaCoach;
  const [f, setF] = React.useState(() => ({ title: '', area: 'life', why: '', targetDate: '', image: null, ...(initial || {}) }));
  const [link, setLink] = React.useState(initial && initial.image && initial.image.kind === 'url' ? initial.image.ref : '');
  const [busy, setBusy] = React.useState(false);
  useDreamEscape(onClose);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const fileRef = React.useRef(null);
  const save = () => {
    try {
      const image = link.trim() ? { kind: 'url', ref: link.trim() } : (f.image && f.image.kind === 'data' ? f.image : null);
      if (link.trim() && !/^https:\/\//i.test(link.trim())) { toast('Image links need to start with https://', 'error'); return; }
      const d = NC.upsertDream({ ...f, image, targetDate: f.targetDate || null });
      onSaved && onSaved(d); onClose();
      toast(initial && initial.id ? 'Dream updated' : 'Dream added to your vault ✦', 'success', 1600);
    } catch (e) { toast(e.message, 'error'); }
  };
  const label = t => <div style={{ fontSize: 11, letterSpacing: .8, textTransform: 'uppercase', color: C.textMuted, fontWeight: 600, margin: '16px 0 6px' }}>{t}</div>;
  const field = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: C.card, color: C.text, fontFamily: 'inherit', fontSize: 14, outline: 'none' };
  const preview = { ...f, image: link.trim() && /^https:\/\//i.test(link.trim()) ? { kind: 'url', ref: link.trim() } : f.image };
  return (
    <Modal onClose={onClose} width={620}>
      <div style={{ borderRadius: 22, overflow: 'hidden' }}>
      <DreamArt dream={preview} height={150}/>
      <div style={{ padding: '6px 26px 26px' }}>
      <div style={{ fontFamily: coachSerif, fontSize: 24, color: C.rose, marginTop: 16 }}>{initial && initial.id ? 'Edit dream' : 'A new dream'}</div>
      {label('The dream')}
      <input autoFocus value={f.title} onChange={e => set('title', e.target.value)} placeholder="Own a home with a garden studio" style={field} onKeyDown={e => { if (e.key === 'Enter') save(); }}/>
      {label('Area of life')}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {NC.DREAM_AREAS.map(a => <CoachChip key={a.id} active={f.area === a.id} ink={a.ink} onClick={() => set('area', a.id)}>{a.glyph} {a.label}</CoachChip>)}
      </div>
      {label('Why it matters')}
      <textarea value={f.why} onChange={e => set('why', e.target.value)} rows={3} placeholder="What changes in your life when this is real?" style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}/>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.4fr)', gap: 12 }}>
        <div>{label('Target date')}<input type="date" value={f.targetDate || ''} onChange={e => set('targetDate', e.target.value)} style={field}/></div>
        <div>{label('Image')}
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={link} onChange={e => setLink(e.target.value)} placeholder="Paste an https image link" style={{ ...field, flex: 1, minWidth: 0 }}/>
            <button className="coach-press" onClick={() => fileRef.current && fileRef.current.click()} disabled={busy} style={coachBtn('soft', { height: 41 })}>{busy ? '…' : 'Photo'}</button>
            <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={async e => {
              const file = e.target.files && e.target.files[0]; e.target.value = '';
              if (!file) return; setBusy(true);
              try { const data = await dreamShrinkPhoto(file); setLink(''); set('image', { kind: 'data', ref: data }); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
            }}/>
          </div>
          {(f.image || link) && <button onClick={() => { setLink(''); set('image', null); }} style={{ marginTop: 6, background: 'none', border: 'none', color: C.textMuted, fontSize: 12, cursor: 'pointer', padding: 0 }}>Remove image</button>}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 22 }}>
        <button onClick={onClose} style={coachBtn('quiet')}>Cancel</button>
        <button className="coach-press" onClick={save} style={coachBtn('primary')}>{initial && initial.id ? 'Save' : 'Add to vault'}</button>
      </div>
      </div>
      </div>
    </Modal>
  );
};

const DreamDetail = ({ dreamId, onClose, onEdit }) => {
  const NC = window.nylaCoach;
  useCoachRev();
  useDreamEscape(onClose);
  const [ms, setMs] = React.useState('');
  const dream = NC.loadDreams().find(d => d.id === dreamId);
  if (!dream) return null;
  const goals = NC.read(NC.KEYS.goals, []);
  const tasks = NC.read(NC.KEYS.tasks, []);
  const pct = dreamProgressOf(dream, goals, tasks);
  const dGoals = NC.dreamGoals(dream, goals);
  const road = dGoals.find(g => g.layer === 'roadmap');
  const goalIds = new Set(dGoals.map(g => g.id));
  const linked = tasks.filter(t => !t.done && t.source !== 'calendar' && (t.dreamId === dream.id || goalIds.has(t.goalId)));
  const a = NC.areaOf(dream.area);

  const toggleMs = id => NC.write(NC.KEYS.goals, NC.read(NC.KEYS.goals, []).map(g => g.id === road.id ? { ...g, milestones: (g.milestones || []).map(m => m.id === id ? { ...m, done: !m.done } : m) } : g));
  const addMs = () => { if (!ms.trim()) return; NC.applyAction({ type: 'roadmap', dreamId: dream.id, text: ms.trim() }); setMs(''); };
  const setStatus = status => { NC.upsertDream({ id: dream.id, status }); if (status === 'real') coachCelebrate(`"${dream.title}" is real. Look what you did ✦`); };
  const remove = () => {
    if (!confirm(`Move "${dream.title}" to Recently Deleted? Its goals and tasks stay.`)) return;
    const gone = NC.removeDream(dream.id);
    try { if (gone && typeof addToTrash === 'function') addToTrash('dream', gone.title, gone, NC.KEYS.dreams); } catch (e) {}
    onClose(); toast('Moved to Recently Deleted', 'info', 1500);
  };
  const section = t => <div style={{ fontSize: 11, letterSpacing: .9, textTransform: 'uppercase', color: C.textMuted, fontWeight: 600, margin: '22px 0 8px' }}>{t}</div>;

  return (
    <Modal onClose={onClose} width={820}>
      <div style={{ borderRadius: 22, overflow: 'hidden' }}>
      <div style={{ position: 'relative' }}>
        <DreamArt dream={dream} height={210} big/>
        <span style={{ position: 'absolute', left: 16, top: 14, padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: 'rgba(255,252,253,.88)', color: a.ink }}>{a.glyph} {a.label}</span>
        <button onClick={onClose} aria-label="Close" style={{ position: 'absolute', right: 14, top: 12, width: 32, height: 32, borderRadius: '50%', border: 'none', cursor: 'pointer', background: 'rgba(255,252,253,.88)', color: C.text, fontSize: 14 }}>✕</button>
      </div>
      <div style={{ padding: '0 28px 28px' }}>
      <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', marginTop: 18, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ fontFamily: coachSerif, fontSize: 30, color: C.text, lineHeight: 1.12 }}>{dream.title}</div>
          <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 6 }}>{dreamWhen(dream)} · {dream.status === 'real' ? 'Real' : dream.status[0].toUpperCase() + dream.status.slice(1)}</div>
          {dream.why && <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 14, background: `${C.lavender}30`, fontSize: 13.5, color: C.text, lineHeight: 1.6, fontStyle: 'italic' }}>{dream.why}</div>}
        </div>
        <CoachRing pct={pct} size={96} stroke={6} sub="there"/>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18 }}>
        {dream.status !== 'real' && <button className="coach-press" onClick={() => { onClose(); coachMakeItReal(dream); }} style={coachBtn('primary')}>✦ Make it real</button>}
        <button className="coach-press" onClick={() => { onClose(); openCoach({ newThread: true, prompt: `About my dream "${dream.title}": ` }); }} style={coachBtn('soft')}>Ask the Coach</button>
        <button onClick={() => onEdit(dream)} style={coachBtn('quiet')}>Edit</button>
        {dream.status !== 'real'
          ? <button onClick={() => setStatus('real')} style={coachBtn('quiet', { color: COACH_GOLD, borderColor: `${COACH_GOLD}80` })}>Mark it real ✦</button>
          : <button onClick={() => setStatus('active')} style={coachBtn('quiet')}>Not real yet</button>}
        <button onClick={remove} style={coachBtn('quiet', { marginLeft: 'auto', color: C.textMuted })}>Delete</button>
      </div>

      {section('Roadmap')}
      {road && (road.milestones || []).length ? (
        <div style={{ display: 'grid', gap: 6 }}>
          {road.milestones.map(m => (
            <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: m.done ? `${COACH_GOLD}10` : C.card, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!m.done} onChange={() => toggleMs(m.id)} style={{ accentColor: C.rose, width: 16, height: 16 }}/>
              <span style={{ flex: 1, fontSize: 13.5, color: m.done ? C.textMuted : C.text, textDecoration: m.done ? 'line-through' : 'none' }}>{m.text}</span>
              {m.date && <span style={{ fontSize: 11.5, color: C.textMuted }}>{m.date}</span>}
            </label>
          ))}
        </div>
      ) : <div style={{ fontSize: 13, color: C.textLight }}>No milestones yet. "Make it real" lets the Coach build them with you, or add one here.</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input value={ms} onChange={e => setMs(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addMs(); }} placeholder="Add a milestone"
          style={{ flex: 1, padding: '9px 12px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: C.card, color: C.text, fontFamily: 'inherit', fontSize: 13, outline: 'none' }}/>
        <button onClick={addMs} style={coachBtn('soft')}>Add</button>
      </div>

      {dGoals.filter(g => g.layer !== 'roadmap').length > 0 && <>
        {section('Goals for this dream')}
        <div style={{ display: 'grid', gap: 6 }}>
          {dGoals.filter(g => g.layer !== 'roadmap').map(g => (
            <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: `0.5px solid ${C.border}` }}>
              <CoachRing pct={typeof goalProgress === 'function' ? goalProgress(g, tasks) : (g.progress || 0)} size={32} stroke={3}/>
              <span style={{ flex: 1, fontSize: 13.5, color: C.text }}>{g.title}</span>
            </div>
          ))}
        </div>
      </>}

      {section(`Open steps${linked.length ? ` · ${linked.length}` : ''}`)}
      {linked.length ? (
        <div style={{ display: 'grid', gap: 4 }}>
          {linked.slice(0, 12).map(t => <div key={t.id} style={{ fontSize: 13, color: C.text, padding: '6px 2px', borderBottom: `0.5px solid ${C.border}` }}>○ {t.text}{t.calendarDate ? <span style={{ color: C.textMuted }}> · {t.calendarDate}</span> : null}</div>)}
        </div>
      ) : <div style={{ fontSize: 13, color: C.textLight }}>No open steps linked yet.</div>}
      </div>
      </div>
    </Modal>
  );
};

const DreamVault = () => {
  const NC = window.nylaCoach;
  useCoachRev();
  const [area, setArea] = React.useState('all');
  const [editing, setEditing] = React.useState(null);
  const [openId, setOpenId] = React.useState(null);
  const isMobile = useIsMobile();
  const dreams = NC.loadDreams();
  const goals = NC.read(NC.KEYS.goals, []);
  const tasks = NC.read(NC.KEYS.tasks, []);
  const shown = dreams.filter(d => area === 'all' || d.area === area);
  const real = dreams.filter(d => d.status === 'real').length;
  const moving = dreams.filter(d => d.status !== 'real' && dreamProgressOf(d, goals, tasks) > 0).length;
  const blueprint = (NC.read('nylaos_blueprint', []) || []).filter(p => p && p.script && p.script.trim());
  const pillarArea = { Wealth: 'life', Health: 'wellness', Relationships: 'relationships', Career: 'business', Spirituality: 'life', Lifestyle: 'life', Education: 'school', Creativity: 'life' };
  const fromBlueprint = () => {
    blueprint.forEach(p => { if (!dreams.some(d => d.blueprintPillar === p.name)) NC.upsertDream({ title: `My ${p.name.toLowerCase()} life`, area: pillarArea[p.name] || 'life', why: p.script.trim().slice(0, 1200), blueprintPillar: p.name }); });
    toast('Your Blueprint is in the vault. Rename each dream to make it yours.', 'success', 2600);
  };

  return (
    <div className="fade-in" style={{ maxWidth: 1180 }}>
      <CoachStyles/>
      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 24, padding: isMobile ? '22px 20px' : '28px 32px', marginBottom: 18,
        background: `radial-gradient(90% 140% at 0% 0%, ${C.pink}55, transparent 60%), radial-gradient(80% 120% at 100% 100%, ${C.lavender}55, transparent 60%), ${C.card}`, border: `0.5px solid ${C.border}` }}>
        <div aria-hidden="true" style={{ position: 'absolute', right: -60, top: -60, width: 220, height: 220, borderRadius: '50%', padding: 1.5, background: coachHalo(), opacity: .5 }}>
          <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: 'transparent', boxShadow: `inset 0 0 0 200px ${C.card}cc` }}/>
        </div>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700 }}>Dream Vault</div>
            <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 28 : 36, color: C.text, lineHeight: 1.1, marginTop: 6 }}>The life you're building</div>
            <div style={{ fontSize: 13, color: C.textLight, marginTop: 6 }}>
              {dreams.length ? `${dreams.length} dream${dreams.length === 1 ? '' : 's'} · ${moving} in motion · ${real} real` : 'Name what you want. Your Coach will help you get there.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="coach-press" onClick={() => openCoach({ newThread: true, mode: 'strategist', send: true, prompt: 'Look at my Dream Vault. Which dream should get my energy this month, and what am I avoiding?' })} style={coachBtn('soft')}>Ask the Coach</button>
            <button className="coach-press" onClick={() => setEditing({})} style={coachBtn('primary')}>＋ New dream</button>
          </div>
        </div>
      </div>

      <div className="no-scrollbar" style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 16, paddingBottom: 2 }}>
        <CoachChip active={area === 'all'} onClick={() => setArea('all')}>All</CoachChip>
        {NC.DREAM_AREAS.map(a => <CoachChip key={a.id} ink={a.ink} active={area === a.id} onClick={() => setArea(a.id)}>{a.glyph} {a.label}</CoachChip>)}
      </div>

      {dreams.length === 0 ? (
        <EmptyState icon="✦" title="Your vault is waiting" text="Add a dream for any part of your life: business, school, wellness, love, travel. Each one gets a plan you can actually follow."
          action={<div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="coach-press" onClick={() => setEditing({})} style={coachBtn('primary')}>Add your first dream</button>
            {blueprint.length > 0 && <button className="coach-press" onClick={fromBlueprint} style={coachBtn('soft')}>Start from my Dream Life Blueprint</button>}
          </div>}/>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
          {shown.map(d => <DreamCard key={d.id} dream={d} goals={goals} tasks={tasks} onOpen={() => setOpenId(d.id)}/>)}
          <button className="coach-card coach-press" onClick={() => setEditing({ area: area === 'all' ? 'life' : area })}
            style={{ minHeight: 220, borderRadius: 22, border: `1px dashed ${C.border}`, background: 'transparent', cursor: 'pointer', color: C.textLight, fontFamily: 'inherit', display: 'grid', placeItems: 'center' }}>
            <div><div style={{ fontFamily: coachSerif, fontSize: 30, color: C.rose }}>＋</div><div style={{ fontSize: 13 }}>Add a dream</div></div>
          </button>
        </div>
      )}

      {editing && <DreamEditor initial={editing.id ? editing : { ...editing }} onClose={() => setEditing(null)}/>}
      {openId && !editing && <DreamDetail dreamId={openId} onClose={() => setOpenId(null)} onEdit={d => setEditing(d)}/>}
    </div>
  );
};
