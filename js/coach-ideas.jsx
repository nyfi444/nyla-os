/* ── Life Coach: Idea Studio + Idea Vault ──────────────────────────────
   Brain dump (typed or spoken) → the Coach clusters it into themes, expands
   the strongest ideas, scores each against her goals, time and energy, and
   says Do now / Park / Drop with a next step. "Spark me" proposes new ideas
   from her goals, notes and ventures. Saved ideas join her real Ideas list
   (nylaos_ideas); the Idea Vault below shows every idea with its status and
   next step, so nothing gets lost. Data rules: js/coach-studio-core.js.
   Loads before the main app script; top-level names start with idea/Idea. */

const IDEA_VERDICT_LABEL = { now: 'Do now', park: 'Park', drop: 'Drop' };

const IdeaMeter = ({ label, value }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.textMuted, marginRight: 12 }}>
    {label}
    <span style={{ display: 'inline-flex', gap: 2 }}>{[1, 2, 3, 4, 5].map(n => <span key={n} style={{ width: 6, height: 6, borderRadius: 1, background: value && n <= value ? C.rose : C.border }}/>)}</span>
  </span>
);

const IdeaVerdict = ({ v }) => (
  <span style={{ fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 600, padding: '3px 8px', borderRadius: 6,
    color: v === 'now' ? '#fff' : v === 'drop' ? C.textMuted : C.text, background: v === 'now' ? C.text : 'transparent', border: `0.5px solid ${v === 'now' ? C.text : C.border}` }}>{IDEA_VERDICT_LABEL[v] || v}</span>
);

// One proposed idea, with save and task buttons.
const IdeaProposal = ({ idea, theme, saved, onSaved }) => {
  const NC = window.nylaCoach, S = window.nylaCoachStudio;
  const save = () => { try { const r = S.saveIdea({ ...idea, theme }); onSaved(idea.title); toast(r.added ? 'Saved to your Idea Vault' : 'Already in your vault', 'success', 1400); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div style={{ padding: '12px 0', borderTop: `0.5px solid ${C.border}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: C.text, flex: 1, minWidth: 180 }}>{idea.title}{idea.venture && <span style={{ fontWeight: 400, color: C.textMuted }}> · {idea.venture}</span>}</div>
        {idea.verdict && <IdeaVerdict v={idea.verdict}/>}
      </div>
      {idea.note && <div style={{ fontSize: 12.5, color: C.textLight, lineHeight: 1.55, marginTop: 4 }}>{idea.note}</div>}
      {idea.score && <div style={{ marginTop: 6 }}><IdeaMeter label="Goals" value={idea.score.goals}/><IdeaMeter label="Time" value={idea.score.time}/><IdeaMeter label="Energy" value={idea.score.energy}/></div>}
      {idea.why && <div style={{ fontSize: 12, color: C.textMuted, fontStyle: 'italic', marginTop: 5 }}>{idea.why}</div>}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
        {idea.nextStep && <span style={{ fontSize: 12, color: C.text, flex: 1, minWidth: 160 }}><span style={{ color: COACH_GOLD, fontWeight: 600 }}>Next step </span>{idea.nextStep}</span>}
        <button className="coach-press" onClick={save} disabled={saved} style={coachBtn(saved ? 'quiet' : 'glass', { height: 30, padding: '0 12px', fontSize: 12 })}>{saved ? 'Saved' : 'Save to vault'}</button>
        {idea.nextStep && <button className="coach-press" onClick={() => { NC.applyAction({ type: 'task', text: idea.nextStep, date: NC.dateKey() }); toast('On today', 'success', 1200); }} style={coachBtn('quiet', { height: 30, padding: '0 12px', fontSize: 12 })}>Make it a task</button>}
      </div>
    </div>
  );
};

const CoachIdeas = () => {
  const NC = window.nylaCoach, S = window.nylaCoachStudio, AI = window.nylaCoachAI;
  useCoachRev();
  const isMobile = useIsMobile();
  const [text, setText] = React.useState('');
  const [focus, setFocus] = React.useState('');
  const [busy, setBusy] = React.useState('');
  const [result, setResult] = React.useState(null);
  const [sparks, setSparks] = React.useState(null);
  const [saved, setSaved] = React.useState({});
  const [filter, setFilter] = React.useState('all');
  const [q, setQ] = React.useState('');
  const markSaved = t => setSaved(x => ({ ...x, [t.toLowerCase()]: true }));
  const isSaved = t => saved[t.toLowerCase()] || S.loadIdeas().some(i => S.ideaTitle(i).toLowerCase() === t.toLowerCase());

  const sort = async () => {
    if (!text.trim()) return;
    if (NC.holdsSecret(text)) { toast('That looks like a password or key. Keep it out of the Coach.', 'error'); return; }
    setBusy('sort'); setSparks(null);
    try { const r = await AI.clusterDump(text); setResult(r); S.saveDump(text, r); } catch (e) { toast(e.message, 'error', 4000); }
    setBusy('');
  };
  const spark = async () => { setBusy('spark'); setResult(null); try { setSparks(await AI.spark(focus.trim())); } catch (e) { toast(e.message, 'error', 4000); } setBusy(''); };

  const ideas = S.loadIdeas();
  const count = st => ideas.filter(i => S.ideaStatus(i) === st).length;
  const shown = ideas.filter(i => (filter === 'all' || S.ideaStatus(i) === filter) && (!q.trim() || (S.ideaTitle(i) + ' ' + (i.theme || '') + ' ' + (i.venture || '')).toLowerCase().includes(q.trim().toLowerCase())));
  const openInIdeas = i => { try { localStorage.setItem('nylaos_idea_open_request', String(i.id)); window._navigateTo && window._navigateTo('ideas'); } catch (e) {} };
  const field = { width: '100%', boxSizing: 'border-box', padding: '11px 13px', borderRadius: 10, border: `0.5px solid ${C.border}`, background: C.cream, color: C.text, fontFamily: 'inherit', fontSize: 13, outline: 'none', lineHeight: 1.55 };

  return (
    <div className="fade-in" style={{ maxWidth: 1180 }}>
      <CoachStyles/>
      <CoachHero eyebrow="Idea Studio" title="Every idea," accent="sorted" sub="Dump everything on your mind. The Coach groups it, finds the strongest ideas, scores them against your goals, time and energy, and tells you what to do now, park or drop.">
        <CoachStats items={[{ value: ideas.length, label: 'In your vault' }, { value: count('now'), label: 'Do now' }, { value: count('active'), label: 'In progress' }, { value: count('park'), label: 'Parked' }]}/>
      </CoachHero>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'minmax(0,1.4fr) minmax(0,1fr)', gap: 14 }}>
        <CoachNight radius={14} style={{ padding: 16 }}>
          <CoachLabel>Brain dump</CoachLabel>
          <div style={{ position: 'relative', marginTop: 10 }}>
            <textarea rows={7} value={text} onChange={e => setText(e.target.value)} placeholder="Everything: half ideas, worries, things you keep meaning to start…" aria-label="Brain dump" style={{ ...field, resize: 'vertical' }}/>
            {typeof VoiceButton === 'function' && <div style={{ position: 'absolute', right: 8, bottom: 10 }}><VoiceButton size={30} onText={t => setText(v => (v ? v + ' ' : '') + t)} title="Speak your brain dump"/></div>}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button className="coach-press" onClick={sort} disabled={!text.trim() || !!busy} style={coachBtn('gold', { opacity: text.trim() ? 1 : .5 })}>{busy === 'sort' ? 'Sorting…' : 'Sort my ideas'}</button>
            {text && <button onClick={() => setText('')} style={coachBtn('quiet')}>Clear</button>}
          </div>
        </CoachNight>
        <CoachNight radius={14} style={{ padding: 16 }}>
          <CoachLabel>Spark me</CoachLabel>
          <div style={{ fontSize: 12.5, color: C.textLight, lineHeight: 1.55, marginTop: 8 }}>New ideas built from your goals, dreams, ventures and recent notes. Leave it open, or point it somewhere.</div>
          <input value={focus} onChange={e => setFocus(e.target.value)} placeholder="Optional: e.g. more Semester HQ subscribers" aria-label="Spark ideas about" style={{ ...field, marginTop: 10 }}/>
          <button className="coach-press" onClick={spark} disabled={!!busy} style={coachBtn('glass', { marginTop: 10 })}>{busy === 'spark' ? 'Thinking…' : 'Spark ideas'}</button>
        </CoachNight>
      </div>

      {busy && <div className="coach-rise" style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, fontSize: 12.5, color: C.textLight }}><CoachOrb size={26} busy/>{busy === 'sort' ? 'Reading your dump, grouping and scoring…' : 'Looking across your goals and ventures…'}</div>}

      {result && (
        <CoachSection eyebrow="Sorted" title={`${result.themes.length} theme${result.themes.length === 1 ? '' : 's'}`}>
          {result.strongest && <div style={{ padding: '10px 14px', borderLeft: `2px solid ${C.rose}`, background: C.card, fontSize: 13, color: C.text, lineHeight: 1.55, marginBottom: 14 }}><b>Strongest: </b>{result.strongest}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(2, minmax(0,1fr))', gap: 14 }}>
            {result.themes.map(t => (
              <CoachNight key={t.name} radius={14} style={{ padding: '14px 16px' }}>
                <div style={{ fontFamily: coachSerif, fontSize: 17, color: C.text }}>{t.name}</div>
                {t.summary && <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2, marginBottom: 4 }}>{t.summary}</div>}
                {t.ideas.map(i => <IdeaProposal key={i.title} idea={i} theme={t.name} saved={isSaved(i.title)} onSaved={markSaved}/>)}
              </CoachNight>
            ))}
          </div>
        </CoachSection>
      )}

      {sparks && (
        <CoachSection eyebrow="Sparks" title="Ideas for you">
          <CoachNight radius={14} style={{ padding: '4px 16px' }}>
            {sparks.map(i => <IdeaProposal key={i.title} idea={i} saved={isSaved(i.title)} onSaved={markSaved}/>)}
          </CoachNight>
        </CoachSection>
      )}

      <CoachSection eyebrow="Idea Vault" title="Every idea you've had" right={<input value={q} onChange={e => setQ(e.target.value)} placeholder="Search ideas" aria-label="Search ideas" style={{ ...field, width: isMobile ? 140 : 220, padding: '7px 11px' }}/>}>
        <div className="no-scrollbar" style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 10 }}>
          <CoachChip active={filter === 'all'} onClick={() => setFilter('all')}>All · {ideas.length}</CoachChip>
          {S.IDEA_STATUS.map(st => <CoachChip key={st} active={filter === st} onClick={() => setFilter(st)}>{S.STATUS_LABEL[st]} · {count(st)}</CoachChip>)}
        </div>
        {shown.length === 0 ? <div style={{ fontSize: 12.5, color: C.textMuted, padding: '10px 0' }}>Nothing here yet.</div> : (
          <div style={{ borderTop: `0.5px solid ${C.border}` }}>
            {shown.slice(0, 80).map(i => (
              <div key={i.id} style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr) auto' : 'minmax(0,1.3fr) minmax(0,1.4fr) 130px auto', gap: 10, alignItems: 'center', padding: '9px 0', borderBottom: `0.5px solid ${C.border}` }}>
                <div style={{ minWidth: 0 }}>
                  <button onClick={() => openInIdeas(i)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, color: C.text, fontWeight: 600, textAlign: 'left' }}>{S.ideaTitle(i)}</button>
                  <div style={{ fontSize: 11, color: C.textMuted }}>{[i.theme, i.venture, i.created && new Date(i.created).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })].filter(Boolean).join(' · ')}</div>
                </div>
                {!isMobile && <input defaultValue={i.nextStep || ''} placeholder="Next step" aria-label={`Next step for ${S.ideaTitle(i)}`} onBlur={e => { if ((e.target.value || '') !== (i.nextStep || '')) S.updateIdea(i.id, { nextStep: e.target.value }); }}
                  style={{ ...field, padding: '6px 10px', fontSize: 12 }}/>}
                <select value={S.ideaStatus(i)} onChange={e => S.updateIdea(i.id, { coachStatus: e.target.value })} aria-label={`Status of ${S.ideaTitle(i)}`}
                  style={{ ...field, padding: '6px 8px', fontSize: 12, width: isMobile ? 110 : '100%' }}>
                  {S.IDEA_STATUS.map(st => <option key={st} value={st}>{S.STATUS_LABEL[st]}</option>)}
                </select>
                {!isMobile && <button className="coach-press" disabled={!i.nextStep} onClick={() => { NC.applyAction({ type: 'task', text: i.nextStep, date: NC.dateKey() }); toast('Next step is on today', 'success', 1300); }} style={coachBtn('quiet', { height: 30, padding: '0 10px', fontSize: 12, opacity: i.nextStep ? 1 : .4 })}>Task</button>}
              </div>
            ))}
          </div>
        )}
      </CoachSection>
    </div>
  );
};
