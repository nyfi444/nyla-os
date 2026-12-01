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

// A dream's picture: her photo, or a quiet solid tone with the dream's initial
// set large in the serif (no emoji or multicolor washes: Nyla, Dec 1 2026).
const DreamArt = ({ dream, height, radius = 0, big, shade = true }) => {
  const a = window.nylaCoach.areaOf(dream.area);
  const img = dream.image && dream.image.ref;
  const tone = a.tone || '#3b3446';
  return (
    <div style={{ position: 'relative', height, borderRadius: radius, overflow: 'hidden', background: tone }}>
      <div className="coach-art" style={{ position: 'absolute', inset: 0,
        background: img ? `center/cover no-repeat url("${img.replace(/"/g, '%22')}")` : `linear-gradient(160deg, ${tone} 0%, ${tone} 55%, rgba(0,0,0,.28) 140%), ${tone}` }}/>
      {!img && <div aria-hidden="true" style={{ position: 'absolute', right: big ? 34 : 18, top: big ? -8 : -6, fontFamily: coachSerif, fontStyle: 'italic', fontSize: big ? 230 : 170, lineHeight: 1, color: 'rgba(255,250,247,.10)' }}>{(dream.title || '·').trim().charAt(0)}</div>}
      {shade && <div style={{ position: 'absolute', inset: 0, background: img ? 'linear-gradient(180deg, rgba(20,10,14,0) 35%, rgba(20,10,14,.62) 100%)' : 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,.18) 100%)' }}/>}
    </div>
  );
};

const dreamGlass = { background: 'rgba(255,255,255,.14)', border: '0.5px solid rgba(255,255,255,.3)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', color: COACH_INK_ON_DARK };

// Vision-board card: the art fills it, the words sit on the art.
const DreamCard = ({ dream, goals, tasks, onOpen, star }) => {
  const NC = window.nylaCoach;
  const a = NC.areaOf(dream.area);
  const pct = dreamProgressOf(dream, goals, tasks);
  const hasRoadmap = NC.dreamGoals(dream, goals).length > 0;
  const real = dream.status === 'real';
  const isMobile = useIsMobile();
  const dGoals = NC.dreamGoals(dream, goals);
  const road = dGoals.find(g => g.layer === 'roadmap');
  const nextMs = road && (road.milestones || []).find(m => !m.done);
  const gIds = new Set(dGoals.map(g => g.id));
  const openSteps = tasks.filter(t => !t.done && (t.dreamId === dream.id || gIds.has(t.goalId))).length;
  const h = star ? (isMobile ? 380 : 360) : (isMobile ? 340 : 360);
  return (
    <div className="coach-card" role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
      aria-label={`${dream.title}, ${pct}% there`}
      style={{ position: 'relative', cursor: 'pointer', borderRadius: 26, overflow: 'hidden', height: h, gridColumn: star && !isMobile ? 'span 2' : undefined,
        boxShadow: real ? `0 0 0 1px ${C.text}, 0 10px 28px rgba(40,20,30,.14)` : '0 10px 28px rgba(40,20,30,.12)' }}>
      <DreamArt dream={dream} height={h} big={star}/>
      <div style={{ position: 'absolute', top: 16, left: 16, right: 16, display: 'flex', gap: 6, alignItems: 'center' }}>
        <span style={{ ...dreamGlass, padding: '5px 11px', borderRadius: 14, fontSize: 11.5, fontWeight: 600 }}>{a.label}</span>
        {star && <span style={{ padding: '5px 11px', borderRadius: 14, fontSize: 10.5, fontWeight: 600, letterSpacing: 1.6, textTransform: 'uppercase', color: COACH_PLUM, background: '#fffaf7' }}>North Star</span>}
        {real && <span style={{ marginLeft: 'auto', padding: '5px 11px', borderRadius: 14, fontSize: 11, fontWeight: 700, color: COACH_PLUM, background: '#fffaf7', letterSpacing: .4 }}>Made real</span>}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: star ? '0 26px 24px' : '0 20px 20px', color: COACH_INK_ON_DARK }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: coachSerif, fontSize: star ? (isMobile ? 22 : 28) : 18, lineHeight: 1.06, letterSpacing: -.3, textShadow: '0 2px 18px rgba(0,0,0,.25)' }}>{dream.title}</div>
            {dream.why && <div style={{ fontSize: 12.5, lineHeight: 1.5, marginTop: 8, color: 'rgba(255,250,247,.82)', fontStyle: 'italic', display: '-webkit-box', WebkitLineClamp: star ? 3 : 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', maxWidth: 520 }}>“{dream.why}”</div>}
            <div style={{ fontSize: 11.5, marginTop: 10, color: 'rgba(255,250,247,.75)', letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 600 }}>{dreamWhen(dream)}</div>
            {(nextMs || openSteps > 0) && <div style={{ fontSize: 11.5, marginTop: 6, color: 'rgba(255,250,247,.82)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {nextMs ? `Next: ${nextMs.text}` : ''}{nextMs && openSteps ? ' · ' : ''}{openSteps ? `${openSteps} open step${openSteps === 1 ? '' : 's'}` : ''}
            </div>}
          </div>
          <div style={{ ...dreamGlass, borderRadius: '50%', padding: 5 }}><CoachRing pct={pct} size={star ? 74 : 58} stroke={star ? 5 : 4} dark/></div>
        </div>
        {!hasRoadmap && !real && (
          <button className="coach-press" onClick={e => { e.stopPropagation(); openPlanBuilder(dream.id); }} style={coachBtn('glass', { marginTop: 16, background: '#fffaf7', color: COACH_PLUM, border: 'none', width: star ? 'auto' : '100%', justifyContent: 'center' })}>Make it real</button>
        )}
      </div>
    </div>
  );
};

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
      toast(initial && initial.id ? 'Dream updated' : 'Dream added to your vault ', 'success', 1600);
    } catch (e) { toast(e.message, 'error'); }
  };
  const label = t => <div style={{ fontSize: 11, letterSpacing: .8, textTransform: 'uppercase', color: C.textMuted, fontWeight: 600, margin: '16px 0 6px' }}>{t}</div>;
  const field = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: C.card, color: C.text, fontFamily: 'inherit', fontSize: 13, outline: 'none' };
  const preview = { ...f, image: link.trim() && /^https:\/\//i.test(link.trim()) ? { kind: 'url', ref: link.trim() } : f.image };
  return (
    <Modal onClose={onClose} width={620}>
      <div style={{ borderRadius: 22, overflow: 'hidden' }}>
      <DreamArt dream={preview} height={150}/>
      <div style={{ padding: '6px 26px 26px' }}>
      <div style={{ fontFamily: coachSerif, fontSize: 18, color: C.rose, marginTop: 16 }}>{initial && initial.id ? 'Edit dream' : 'A new dream'}</div>
      {label('The dream')}
      <input autoFocus value={f.title} onChange={e => set('title', e.target.value)} placeholder="Own a home with a garden studio" style={field} onKeyDown={e => { if (e.key === 'Enter') save(); }}/>
      {label('Area of life')}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {NC.DREAM_AREAS.map(a => <CoachChip key={a.id} active={f.area === a.id} ink={a.ink} onClick={() => set('area', a.id)}>{a.label}</CoachChip>)}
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
  const setStatus = status => { NC.upsertDream({ id: dream.id, status }); if (status === 'real') coachCelebrate(`"${dream.title}" is real. Look what you did `); };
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
        <DreamArt dream={dream} height={280} big/>
        <span style={{ ...dreamGlass, position: 'absolute', left: 22, top: 18, padding: '5px 11px', borderRadius: 14, fontSize: 11.5, fontWeight: 600 }}>{a.label}</span>
        <button onClick={onClose} aria-label="Close" style={{ ...dreamGlass, position: 'absolute', right: 16, top: 14, width: 34, height: 34, borderRadius: '50%', cursor: 'pointer', fontSize: 13 }}>✕</button>
        <div style={{ position: 'absolute', left: 28, right: 28, bottom: 22, display: 'flex', alignItems: 'flex-end', gap: 18, color: COACH_INK_ON_DARK }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: coachSerif, fontSize: 28, lineHeight: 1.04, letterSpacing: -.4 }}>{dream.title}</div>
            <div style={{ fontSize: 11.5, marginTop: 10, color: 'rgba(255,250,247,.75)', letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 600 }}>{dreamWhen(dream)} · {dream.status === 'real' ? 'Made real' : dream.status}</div>
          </div>
          <div style={{ ...dreamGlass, borderRadius: '50%', padding: 6 }}><CoachRing pct={pct} size={92} stroke={6} sub="there" dark/></div>
        </div>
      </div>
      <div style={{ padding: '0 28px 28px' }}>
      {dream.why && <div style={{ marginTop: 22, paddingLeft: 16, borderLeft: `2px solid ${COACH_GOLD}`, fontFamily: coachSerif, fontSize: 13, color: C.text, lineHeight: 1.5, fontStyle: 'italic' }}>“{dream.why}”</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18 }}>
        {dream.status !== 'real' && <button className="coach-press" onClick={() => { onClose(); openPlanBuilder(dream.id); }} style={coachBtn('primary')}>Make it real</button>}
        <button className="coach-press" onClick={() => { onClose(); openCoach({ newThread: true, prompt: `About my dream "${dream.title}": ` }); }} style={coachBtn('soft')}>Ask the Coach</button>
        <button onClick={() => onEdit(dream)} style={coachBtn('quiet')}>Edit</button>
        {dream.status !== 'real'
          ? <button onClick={() => setStatus('real')} style={coachBtn('quiet', { color: COACH_GOLD, borderColor: `${COACH_GOLD}80` })}>Mark it real </button>
          : <button onClick={() => setStatus('active')} style={coachBtn('quiet')}>Not real yet</button>}
        <button onClick={remove} style={coachBtn('quiet', { marginLeft: 'auto', color: C.textMuted })}>Delete</button>
      </div>

      {section('Roadmap')}
      {road && (road.milestones || []).length ? (
        <div style={{ display: 'grid', gap: 6 }}>
          {road.milestones.map(m => (
            <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: m.done ? `${COACH_GOLD}10` : C.card, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!m.done} onChange={() => toggleMs(m.id)} style={{ accentColor: C.rose, width: 16, height: 16 }}/>
              <span style={{ flex: 1, fontSize: 12.5, color: m.done ? C.textMuted : C.text, textDecoration: m.done ? 'line-through' : 'none' }}>{m.text}</span>
              {m.date && <span style={{ fontSize: 11.5, color: C.textMuted }}>{m.date}</span>}
            </label>
          ))}
        </div>
      ) : <div style={{ fontSize: 12.5, color: C.textLight }}>No milestones yet. "Make it real" lets the Coach build them with you, or add one here.</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input value={ms} onChange={e => setMs(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addMs(); }} placeholder="Add a milestone"
          style={{ flex: 1, padding: '9px 12px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: C.card, color: C.text, fontFamily: 'inherit', fontSize: 12.5, outline: 'none' }}/>
        <button onClick={addMs} style={coachBtn('soft')}>Add</button>
      </div>

      {dGoals.filter(g => g.layer !== 'roadmap').length > 0 && <>
        {section('Goals for this dream')}
        <div style={{ display: 'grid', gap: 6 }}>
          {dGoals.filter(g => g.layer !== 'roadmap').map(g => (
            <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: `0.5px solid ${C.border}` }}>
              <CoachRing pct={typeof goalProgress === 'function' ? goalProgress(g, tasks) : (g.progress || 0)} size={32} stroke={3}/>
              <span style={{ flex: 1, fontSize: 12.5, color: C.text }}>{g.title}</span>
            </div>
          ))}
        </div>
      </>}

      {section(`Open steps${linked.length ? ` · ${linked.length}` : ''}`)}
      {linked.length ? (
        <div style={{ display: 'grid', gap: 4 }}>
          {linked.slice(0, 12).map(t => <div key={t.id} style={{ fontSize: 12.5, color: C.text, padding: '6px 2px', borderBottom: `0.5px solid ${C.border}` }}>○ {t.text}{t.calendarDate ? <span style={{ color: C.textMuted }}> · {t.calendarDate}</span> : null}</div>)}
        </div>
      ) : <div style={{ fontSize: 12.5, color: C.textLight }}>No open steps linked yet.</div>}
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
  const pctOf = d => dreamProgressOf(d, goals, tasks);
  const shown = dreams.filter(d => area === 'all' || d.area === area);
  const real = dreams.filter(d => d.status === 'real').length;
  const moving = dreams.filter(d => d.status !== 'real' && pctOf(d) > 0).length;
  // The North Star: the dream with the most life in it right now (active and moving, then soonest).
  const star = area === 'all' && shown.length > 1 ? [...shown].filter(d => d.status !== 'real')
    .sort((a, b) => (b.status === 'active') - (a.status === 'active') || pctOf(b) - pctOf(a) || (a.targetDate || '9').localeCompare(b.targetDate || '9'))[0] : null;
  const rest = shown.filter(d => !star || d.id !== star.id);
  const blueprint = (NC.read('nylaos_blueprint', []) || []).filter(p => p && p.script && p.script.trim());
  const pillarArea = { Wealth: 'life', Health: 'wellness', Relationships: 'relationships', Career: 'business', Spirituality: 'life', Lifestyle: 'life', Education: 'school', Creativity: 'life' };
  const fromBlueprint = () => {
    blueprint.forEach(p => { if (!dreams.some(d => d.blueprintPillar === p.name)) NC.upsertDream({ title: `My ${p.name.toLowerCase()} life`, area: pillarArea[p.name] || 'life', why: p.script.trim().slice(0, 1200), blueprintPillar: p.name }); });
    toast('Your Blueprint is in the vault. Rename each dream to make it yours.', 'success', 2600);
  };

  return (
    <div className="fade-in" style={{ maxWidth: 1240 }}>
      <CoachStyles/>
      <CoachHero eyebrow="Dream Vault" title="The life you're" accent="building"
        sub="Every dream here gets a real plan. Tap one to see its roadmap, or let your Coach make it real."
        right={<>
          <button className="coach-press" onClick={() => openCoach({ newThread: true, mode: 'strategist', send: true, prompt: 'Look at my Dream Vault. Which dream should get my energy this month, and what am I avoiding?' })} style={coachBtn('glass')}>Ask the Coach</button>
          <button className="coach-press" onClick={() => setEditing({})} style={coachBtn('gold')}>＋ New dream</button>
        </>}>
        {dreams.length > 0 && <CoachStats items={[{ value: dreams.length, label: dreams.length === 1 ? 'Dream' : 'Dreams' }, { value: moving, label: 'In motion' }, { value: real, label: 'Made real' }]}/>}
      </CoachHero>

      <div className="no-scrollbar" style={{ display: 'flex', gap: 7, overflowX: 'auto', marginBottom: 18, paddingBottom: 2 }}>
        <CoachChip active={area === 'all'} onClick={() => setArea('all')}>All</CoachChip>
        {NC.DREAM_AREAS.map(a => <CoachChip key={a.id} ink={a.ink} active={area === a.id} onClick={() => setArea(a.id)}>{a.label}</CoachChip>)}
      </div>

      {dreams.length === 0 ? (
        <div style={{ padding: isMobile ? '40px 6px' : '64px 20px', textAlign: 'center', borderTop: `0.5px solid ${C.border}` }}>
          <CoachLabel>The vault is empty</CoachLabel>
          <div style={{ fontFamily: coachSerif, fontSize: 22, marginTop: 12, color: C.text }}>Name what you are building.</div>
          <div style={{ fontSize: 13, color: C.textLight, maxWidth: 440, margin: '10px auto 0', lineHeight: 1.6 }}>A dream for any part of your life: a business, school, your health, love, travel. Each one gets a plan you can actually follow.</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 22 }}>
            <button className="coach-press" onClick={() => setEditing({})} style={coachBtn('gold')}>Add your first dream</button>
            {blueprint.length > 0 && <button className="coach-press" onClick={fromBlueprint} style={coachBtn('glass')}>Start from my Dream Life Blueprint</button>}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(auto-fill, minmax(280px, 1fr))', gap: 18 }}>
          {star && <DreamCard key={star.id} dream={star} goals={goals} tasks={tasks} star onOpen={() => setOpenId(star.id)}/>}
          {rest.map(d => <DreamCard key={d.id} dream={d} goals={goals} tasks={tasks} onOpen={() => setOpenId(d.id)}/>)}
          <button className="coach-card coach-press" onClick={() => setEditing({ area: area === 'all' ? 'life' : area })}
            style={{ minHeight: isMobile ? 160 : 380, borderRadius: 22, border: `0.5px solid ${C.border}`, background: 'transparent', cursor: 'pointer', color: C.textLight, fontFamily: 'inherit', display: 'grid', placeItems: 'center' }}>
            <div>
              <div style={{ width: 52, height: 52, margin: '0 auto', borderRadius: '50%', display: 'grid', placeItems: 'center', fontFamily: coachSerif, fontSize: 18, color: C.text, border: `0.5px solid ${C.text}` }}>+</div>
              <div style={{ fontFamily: coachSerif, fontSize: 14, color: C.text, marginTop: 12 }}>Add a dream</div>
              <div style={{ fontSize: 12.5, marginTop: 3 }}>Business, school, health, love, travel</div>
            </div>
          </button>
        </div>
      )}

      {editing && <DreamEditor initial={editing.id ? editing : { ...editing }} onClose={() => setEditing(null)}/>}
      {openId && !editing && <DreamDetail dreamId={openId} onClose={() => setOpenId(null)} onEdit={d => setEditing(d)}/>}
    </div>
  );
};
