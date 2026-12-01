/* ── Life Coach: Dream-to-Plan Builder + Plans page ────────────────────
   "Make it real" on any dream opens the builder (openPlanBuilder(id)):
     1. Interview   3 to 5 questions from the Coach, one at a time (type or speak)
     2. Building    Opus drafts the roadmap from her answers and her real data
     3. Review      milestones on a timeline, a goal per quarter, this week's
                    steps, what it takes (money, skills, people, tools), risks.
                    Anything can be unticked.
     4. Send        one tap puts it in Nyla OS (goals, milestones, dated tasks),
                    with Undo (nylaCoachPlan.applyPlan)
   Coach > Plans lists every dream's plan and what it still needs.
   CoachPlanHost is mounted once by CoachPanel and listens for 'nyla-coach-plan'.
   Loads before the main app script; top-level names start with coach/Coach/plan. */

const PLAN_NEED_EMOJI = { money: '💰', skills: '🧠', people: '🤝', tools: '🛠️' };
const PLAN_BUILD_LINES = ['Reading your calendar and classes…', 'Weighing it against everything on your plate…', 'Drafting the milestones…', 'Shaping each quarter…', "Finding this week's first steps…", 'Counting what it will take…'];
const planDay = k => new Date(k + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const planMonth = k => new Date(k + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

const PlanTick = ({ on, onClick, label }) => (
  <button className="coach-press" onClick={onClick} role="checkbox" aria-checked={on} aria-label={label}
    style={{ width: 22, height: 22, borderRadius: 7, flexShrink: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 800,
      border: on ? 'none' : '1px solid rgba(255,255,255,.4)', background: on ? `linear-gradient(135deg, #f4dcae, ${COACH_GOLD_LIT})` : 'transparent', color: COACH_PLUM }}>{on ? '✓' : ''}</button>
);

const planGlassCard = { background: 'rgba(255,255,255,.07)', border: '0.5px solid rgba(255,255,255,.16)', borderRadius: 20, padding: '16px 18px' };
const planLabel = t => <div style={{ fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 700, margin: '30px 0 12px' }}>{t}</div>;

const PlanBuilder = ({ dreamId, onClose }) => {
  const NC = window.nylaCoach, NP = window.nylaCoachPlan, AI = window.nylaCoachAI;
  const isMobile = useIsMobile();
  const dream = NC.loadDreams().find(d => d.id === dreamId);
  const [stage, setStage] = React.useState('asking');   // asking | ask | building | review | done | error
  const [qs, setQs] = React.useState([]);
  const [answers, setAnswers] = React.useState([]);
  const [i, setI] = React.useState(0);
  const [roadmap, setRoadmap] = React.useState(null);
  const [sel, setSel] = React.useState(null);
  const [err, setErr] = React.useState('');
  const [line, setLine] = React.useState(0);
  const [result, setResult] = React.useState(null);
  const inputRef = React.useRef(null);

  const loadQuestions = async () => {
    setStage('asking'); setErr('');
    try { const q = await AI.interview(dream); setQs(q); setAnswers(q.map(() => '')); setI(0); setStage('ask'); }
    catch (e) { setErr(e.message); setStage('error'); }
  };
  React.useEffect(() => { if (dream) loadQuestions(); }, []);
  React.useEffect(() => { if (stage !== 'building' && stage !== 'asking') return; const t = setInterval(() => setLine(n => n + 1), 1800); return () => clearInterval(t); }, [stage]);
  React.useEffect(() => { if (stage === 'ask') setTimeout(() => inputRef.current && inputRef.current.focus(), 120); }, [stage, i]);
  React.useEffect(() => { const fn = e => { if (e.key === 'Escape' && stage !== 'building') onClose(); }; window.addEventListener('keydown', fn); return () => window.removeEventListener('keydown', fn); }, [stage]);

  const build = async () => {
    setStage('building'); setErr('');
    try {
      const r = await AI.roadmap(dream, qs.map((q, n) => ({ q, a: answers[n] })));
      setRoadmap(r); setSel(NP.fullSelection(r)); setStage('review');
    } catch (e) { setErr(e.message); setStage('error'); }
  };
  const next = () => { if (i < qs.length - 1) setI(i + 1); else build(); };
  const toggle = (group, n) => setSel(s => ({ ...s, [group]: s[group].map((v, k) => (k === n ? !v : v)) }));
  const chosen = sel ? sel.milestones.filter(Boolean).length + sel.quarters.filter(Boolean).length + sel.week.filter(Boolean).length : 0;
  const send = () => {
    try {
      const r = NP.applyPlan({ dreamId, roadmap, selection: sel, interview: qs.map((q, n) => ({ q, a: answers[n] })) });
      setResult(r); setStage('done');
      coachCelebrate(`"${dream.title}" has a plan ✦`);
    } catch (e) { toast(e.message, 'error'); }
  };

  if (!dream) return null;
  const glassInput = { width: '100%', boxSizing: 'border-box', padding: '16px 18px', borderRadius: 18, border: '0.5px solid rgba(255,255,255,.28)', background: 'rgba(255,255,255,.08)', color: COACH_INK_ON_DARK, fontFamily: 'inherit', fontSize: 16, lineHeight: 1.55, outline: 'none', resize: 'none' };
  const a = NC.areaOf(dream.area);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Make it real: ${dream.title}`} style={{ position: 'fixed', inset: 0, zIndex: 9800 }}>
      <CoachNight sky="evening" radius={0} style={{ position: 'absolute', inset: 0, overflowY: 'auto' }} className="coach-scroll">
        <div style={{ maxWidth: 780, margin: '0 auto', padding: isMobile ? '22px 18px 120px' : '34px 28px 130px', minHeight: '100vh', boxSizing: 'border-box' }}>
          {/* Top line */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CoachOrb size={40} dark busy={stage === 'asking' || stage === 'building'}/>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 700 }}>Make it real</div>
              <div style={{ fontFamily: coachSerif, fontSize: 19, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.emoji} {dream.title}</div>
            </div>
            <button onClick={onClose} aria-label="Close" className="coach-press" style={coachBtn('glass', { width: 38, padding: 0, justifyContent: 'center' })}>✕</button>
          </div>

          {(stage === 'asking' || stage === 'building') && (
            <div className="coach-rise" style={{ textAlign: 'center', paddingTop: isMobile ? 120 : 160 }}>
              <div style={{ display: 'inline-block' }}><CoachOrb size={96} dark busy/></div>
              <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 28 : 36, marginTop: 28 }}>{stage === 'asking' ? 'Getting to know this dream…' : <>Drafting your <span style={{ fontStyle: 'italic', color: COACH_GOLD_LIT }}>roadmap</span></>}</div>
              <div key={line} className="coach-rise" style={{ fontSize: 14, color: '#f3dbe6bb', marginTop: 12 }}>{PLAN_BUILD_LINES[line % PLAN_BUILD_LINES.length]}</div>
            </div>
          )}

          {stage === 'error' && (
            <div className="coach-rise" style={{ textAlign: 'center', paddingTop: 140 }}>
              <div style={{ fontSize: 40 }}>🌙</div>
              <div style={{ fontFamily: coachSerif, fontSize: 28, marginTop: 10 }}>That didn't come through</div>
              <div style={{ fontSize: 14, color: '#f3dbe6cc', marginTop: 8, maxWidth: 420, marginInline: 'auto', lineHeight: 1.55 }}>{err}</div>
              <button className="coach-press" onClick={() => (qs.length ? build() : loadQuestions())} style={coachBtn('gold', { marginTop: 20 })}>Try again</button>
            </div>
          )}

          {stage === 'ask' && (
            <div key={i} className="coach-rise" style={{ paddingTop: isMobile ? 56 : 90 }}>
              <div style={{ display: 'flex', gap: 6, marginBottom: 22 }}>
                {qs.map((_, n) => <div key={n} style={{ height: 3, flex: 1, borderRadius: 2, background: n <= i ? `linear-gradient(90deg, #f4dcae, ${COACH_GOLD_LIT})` : 'rgba(255,255,255,.18)', transition: 'background .4s' }}/>)}
              </div>
              <div style={{ fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 700 }}>Question {i + 1} of {qs.length}</div>
              <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 30 : 42, lineHeight: 1.12, letterSpacing: -.4, marginTop: 12 }}>{qs[i]}</div>
              <div style={{ position: 'relative', marginTop: 26 }}>
                <textarea ref={inputRef} rows={4} value={answers[i]} placeholder="Say it how it is…" aria-label={qs[i]}
                  onChange={e => setAnswers(x => x.map((v, n) => (n === i ? e.target.value : v)))}
                  onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); next(); } }} style={glassInput}/>
                {typeof VoiceButton === 'function' && <div style={{ position: 'absolute', right: 10, bottom: 12 }}><VoiceButton size={36} onText={t => setAnswers(x => x.map((v, n) => (n === i ? (v ? v + ' ' : '') + t : v)))} title="Answer out loud"/></div>}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 18, alignItems: 'center' }}>
                {i > 0 && <button className="coach-press" onClick={() => setI(i - 1)} style={coachBtn('glass')}>← Back</button>}
                <button className="coach-press" onClick={next} style={coachBtn('glass', { opacity: .8 })}>Skip</button>
                <span style={{ flex: 1 }}/>
                <span style={{ fontSize: 11.5, color: '#f3dbe699', display: isMobile ? 'none' : 'inline' }}>⌘↵</span>
                <button className="coach-press" onClick={next} disabled={!answers[i].trim() && i === qs.length - 1 && answers.every(x => !x.trim())} style={coachBtn('gold')}>{i < qs.length - 1 ? 'Next →' : '✦ Build my plan'}</button>
              </div>
            </div>
          )}

          {stage === 'review' && roadmap && (
            <div className="coach-rise" style={{ paddingTop: 34 }}>
              <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 32 : 44, lineHeight: 1.06, letterSpacing: -.4 }}>Here's your <span style={{ fontStyle: 'italic', color: COACH_GOLD_LIT }}>path.</span></div>
              {roadmap.summary && <div style={{ marginTop: 16, fontSize: 15.5, lineHeight: 1.65, color: '#f6e4ece6' }}>{roadmap.summary}</div>}

              {roadmap.firstStep && (
                <div style={{ marginTop: 22, padding: 1.5, borderRadius: 20, background: coachHalo(150) }}>
                  <div style={{ borderRadius: 18.5, background: COACH_PLUM, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <div style={{ fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 700 }}>☀️ Today's move</div>
                      <div style={{ fontSize: 15.5, marginTop: 4 }}>{roadmap.firstStep}</div>
                    </div>
                    <button className="coach-press" onClick={() => { NC.applyAction({ type: 'task', text: roadmap.firstStep, date: NC.dateKey(), dreamId }); toast('On today ☀️', 'success', 1400); }} style={coachBtn('glass')}>Make it a task</button>
                  </div>
                </div>
              )}

              {roadmap.milestones.length > 0 && <>{planLabel('✦ The milestones')}
                <div style={{ position: 'relative', paddingLeft: 30 }}>
                  <div style={{ position: 'absolute', left: 10, top: 8, bottom: 8, width: 1.5, background: `linear-gradient(${COACH_GOLD_LIT}, ${C.rose}88, transparent)` }}/>
                  {roadmap.milestones.map((m, n) => (
                    <div key={n} style={{ position: 'relative', display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', opacity: sel.milestones[n] ? 1 : .45 }}>
                      <div style={{ position: 'absolute', left: -25, top: 15, width: 11, height: 11, borderRadius: '50%', background: n === roadmap.milestones.length - 1 ? COACH_GOLD_LIT : '#f39ab0', boxShadow: `0 0 12px ${COACH_GOLD_LIT}aa` }}/>
                      <div style={{ flex: 1 }}>
                        {m.date && <div style={{ fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 600 }}>{planMonth(m.date)}</div>}
                        <div style={{ fontFamily: coachSerif, fontSize: 19, lineHeight: 1.3, marginTop: 2 }}>{m.text}</div>
                      </div>
                      <PlanTick on={sel.milestones[n]} onClick={() => toggle('milestones', n)} label={`Include ${m.text}`}/>
                    </div>
                  ))}
                </div>
              </>}

              {roadmap.quarters.length > 0 && <>{planLabel('◆ A goal for each quarter')}
                <div className="no-scrollbar" style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 4 }}>
                  {roadmap.quarters.map((q, n) => (
                    <div key={n} style={{ ...planGlassCard, minWidth: 230, maxWidth: 260, flexShrink: 0, opacity: sel.quarters[n] ? 1 : .45 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontFamily: coachSerif, fontSize: 22, color: COACH_GOLD_LIT }}>{q.period.replace('-', ' · ')}</span>
                        <PlanTick on={sel.quarters[n]} onClick={() => toggle('quarters', n)} label={`Include ${q.title}`}/>
                      </div>
                      <div style={{ fontSize: 15, lineHeight: 1.4, marginTop: 8, fontWeight: 600 }}>{q.title}</div>
                      {q.milestones.map((t, k) => <div key={k} style={{ fontSize: 12.5, color: '#f3dbe6cc', marginTop: 6, lineHeight: 1.4 }}>· {t}</div>)}
                    </div>
                  ))}
                </div>
              </>}

              {roadmap.week.length > 0 && <>{planLabel('☀️ This week')}
                <div style={{ display: 'grid', gap: 8 }}>
                  {roadmap.week.map((w, n) => (
                    <div key={n} style={{ ...planGlassCard, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 14, opacity: sel.week[n] ? 1 : .45 }}>
                      <div style={{ width: 54, flexShrink: 0, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 700, lineHeight: 1.3 }}>{planDay(w.date).replace(',', '\n')}</div>
                      <div style={{ flex: 1, fontSize: 14.5, lineHeight: 1.45 }}>{w.text}</div>
                      <PlanTick on={sel.week[n]} onClick={() => toggle('week', n)} label={`Include ${w.text}`}/>
                    </div>
                  ))}
                </div>
              </>}

              {NP.NEEDS.some(k => roadmap.needs[k].length) && <>{planLabel('◇ What it will take')}
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(2, minmax(0,1fr))', gap: 10 }}>
                  {NP.NEEDS.filter(k => roadmap.needs[k].length).map(k => (
                    <div key={k} style={planGlassCard}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}><span style={{ fontSize: 20, marginRight: 6 }}>{PLAN_NEED_EMOJI[k]}</span>{NP.NEED_LABEL[k]}</div>
                      {roadmap.needs[k].map((x, n) => <div key={n} style={{ fontSize: 13, marginTop: 8, lineHeight: 1.45 }}>{x.text}{x.note && <span style={{ color: '#f3dbe6aa' }}> · {x.note}</span>}</div>)}
                    </div>
                  ))}
                </div>
              </>}

              {roadmap.risks.length > 0 && <>{planLabel('⚠︎ Watch for')}
                {roadmap.risks.map((r, n) => <div key={n} style={{ fontSize: 14, color: '#f6e4ecdd', lineHeight: 1.55, marginBottom: 6 }}>— {r}</div>)}
              </>}
            </div>
          )}

          {stage === 'done' && result && (
            <div className="coach-rise" style={{ textAlign: 'center', paddingTop: isMobile ? 90 : 130 }}>
              <div style={{ display: 'inline-block' }}><CoachRing pct={100} size={120} stroke={6} label="✦" dark/></div>
              <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 32 : 44, marginTop: 22, lineHeight: 1.08 }}>It's in motion.</div>
              <div style={{ fontSize: 15, color: '#f3dbe6cc', marginTop: 12 }}>
                {[result.counts.milestones && `${result.counts.milestones} milestone${result.counts.milestones === 1 ? '' : 's'}`, result.counts.goals && `${result.counts.goals} quarterly goal${result.counts.goals === 1 ? '' : 's'}`, result.counts.tasks && `${result.counts.tasks} step${result.counts.tasks === 1 ? '' : 's'} on your to-do list`].filter(Boolean).join(' · ')}
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 26, flexWrap: 'wrap' }}>
                <button className="coach-press" onClick={onClose} style={coachBtn('gold')}>Done</button>
                <button className="coach-press" onClick={() => { try { result.undo(); toast('Plan taken back', 'info', 1600); onClose(); } catch (e) { toast(e.message, 'error'); } }} style={coachBtn('glass')}>Undo</button>
              </div>
            </div>
          )}
        </div>

        {stage === 'review' && (
          <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '14px 18px', paddingBottom: 'calc(16px + env(safe-area-inset-bottom,0px))', background: 'linear-gradient(180deg, transparent, rgba(21,8,24,.92) 40%)' }}>
            <div style={{ maxWidth: 780, margin: '0 auto', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="coach-press" onClick={loadQuestions} style={coachBtn('glass')}>Start over</button>
              <button className="coach-press" onClick={send} disabled={!chosen} style={coachBtn('gold', { opacity: chosen ? 1 : .5 })}>✦ Send {chosen} to my OS</button>
            </div>
          </div>
        )}
      </CoachNight>
    </div>
  );
};

const CoachPlanHost = () => {
  const [dreamId, setDreamId] = React.useState(null);
  React.useEffect(() => {
    const fn = e => setDreamId((e.detail && e.detail.dreamId) || null);
    window.addEventListener('nyla-coach-plan', fn);
    return () => window.removeEventListener('nyla-coach-plan', fn);
  }, []);
  return dreamId ? <PlanBuilder key={dreamId} dreamId={dreamId} onClose={() => setDreamId(null)}/> : null;
};

const CoachPlans = () => {
  const NC = window.nylaCoach, NP = window.nylaCoachPlan;
  useCoachRev();
  const isMobile = useIsMobile();
  const dreams = NC.loadDreams();
  const goals = NC.read(NC.KEYS.goals, []);
  const tasks = NC.read(NC.KEYS.tasks, []);
  const plans = NP.loadPlans().filter(p => !p.undoneAt);
  const latest = id => plans.find(p => p.dreamId === id);
  const planned = dreams.filter(d => latest(d.id));
  const unplanned = dreams.filter(d => !latest(d.id) && d.status !== 'real');
  return (
    <div className="fade-in" style={{ maxWidth: 1100 }}>
      <CoachStyles/>
      <CoachHero eyebrow="◆ Plans" title="From dream to" accent="done." sub="Every roadmap your Coach built with you, what's next on each, and what it still needs."
        right={unplanned[0] && <button className="coach-press" onClick={() => openPlanBuilder(unplanned[0].id)} style={coachBtn('gold')}>✦ Plan “{unplanned[0].title.slice(0, 26)}{unplanned[0].title.length > 26 ? '…' : ''}”</button>}/>

      {planned.length === 0 && (
        <EmptyState icon="🗺️" title="No plans yet" text={dreams.length ? 'Pick a dream below and tap Make it real. Your Coach will interview you and build the roadmap.' : 'Add a dream in the Dream Vault first.'}/>
      )}

      <div style={{ display: 'grid', gap: 16 }}>
        {planned.map(d => {
          const p = latest(d.id);
          const road = goals.find(g => g.dreamId === d.id && g.layer === 'roadmap');
          const nextMs = (road && road.milestones || []).filter(m => !m.done).slice(0, 3);
          const q = goals.filter(g => g.dreamId === d.id && g.layer === 'quarter');
          const open = tasks.filter(t => !t.done && t.dreamId === d.id).length;
          const needs = NP.NEEDS.flatMap(k => (p.roadmap.needs[k] || []).map(x => ({ k, ...x }))).slice(0, 6);
          return (
            <div key={d.id} className="coach-card" style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : '260px minmax(0,1fr)', borderRadius: 24, overflow: 'hidden', background: C.card, border: `0.5px solid ${C.border}`, boxShadow: '0 10px 30px rgba(43,16,48,.08)' }}>
              <div style={{ position: 'relative', minHeight: isMobile ? 150 : 230 }}>
                <div style={{ position: 'absolute', inset: 0 }}><DreamArt dream={d} height="100%" big={false}/></div>
                <div style={{ position: 'absolute', left: 18, right: 18, bottom: 16, color: COACH_INK_ON_DARK, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
                  <div style={{ fontFamily: coachSerif, fontSize: 22, lineHeight: 1.1, flex: 1 }}>{d.title}</div>
                  <CoachRing pct={dreamProgressOf(d, goals, tasks)} size={50} dark/>
                </div>
              </div>
              <div style={{ padding: '18px 22px' }}>
                <div style={{ fontSize: 13.5, color: C.textLight, lineHeight: 1.6 }}>{p.roadmap.summary}</div>
                <div style={{ display: 'flex', gap: 18, marginTop: 14, flexWrap: 'wrap' }}>
                  {[[q.length, 'quarterly goals'], [open, 'open steps'], [(road && road.milestones || []).filter(m => m.done).length + '/' + ((road && road.milestones) || []).length, 'milestones']].map(([v, l]) => (
                    <div key={l}><span style={{ fontFamily: coachSerif, fontSize: 22, color: C.rose }}>{v}</span> <span style={{ fontSize: 12, color: C.textMuted }}>{l}</span></div>
                  ))}
                </div>
                {nextMs.length > 0 && <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 10.5, letterSpacing: 1.6, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700 }}>Next up</div>
                  {nextMs.map(m => <div key={m.id} style={{ fontSize: 13.5, color: C.text, marginTop: 6 }}>✦ {m.text}{m.date && <span style={{ color: C.textMuted }}> · {planMonth(m.date)}</span>}</div>)}
                </div>}
                {needs.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 14 }}>
                  {needs.map((x, n) => <span key={n} style={{ fontSize: 11.5, padding: '4px 10px', borderRadius: 12, background: C.pinkLight, color: C.textLight }}>{PLAN_NEED_EMOJI[x.k]} {x.text}</span>)}
                </div>}
                <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                  <button className="coach-press" onClick={() => openPlanBuilder(d.id)} style={coachBtn('soft', { height: 34 })}>Re-plan</button>
                  <button className="coach-press" onClick={() => openCoach({ newThread: true, mode: 'accountability', send: true, prompt: `Check me on my plan for "${d.title}". What have I done, what slipped, and what's the next move?` })} style={coachBtn('quiet', { height: 34 })}>Check in with the Coach</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {unplanned.length > 0 && (
        <CoachSection eyebrow="Waiting for a plan" title="Dreams without a roadmap">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {unplanned.map(d => <button key={d.id} className="coach-press" onClick={() => openPlanBuilder(d.id)} style={coachBtn('soft')}>{NC.areaOf(d.area).emoji} {d.title} · Make it real</button>)}
          </div>
        </CoachSection>
      )}
    </div>
  );
};
