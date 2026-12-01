/* ── Life Coach: Decision Room + Wins & Evidence ───────────────────────
   Decision Room  She names a decision (and the options she sees). The
                  Coach lays out options, pros, cons, risks and how well each
                  serves her goals (fit 0-10), then recommends one and says
                  why. She can record what she chose, put a revisit date on
                  her calendar and make the first step a task.
                  nylaos_decisions
   Wins           Proof of what she has done, worked out from her own data
                  (nylaos_wins for wins she adds by hand). "I'm doubting
                  myself" opens the Coach in Hype mode with this evidence.
   Loads before the main app script; top-level names start with decide/Decide/wins/Wins. */

const decideField = () => ({ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: `0.5px solid ${C.border}`, background: C.cream, color: C.text, fontFamily: 'inherit', fontSize: 13, outline: 'none', lineHeight: 1.5 });

const DecisionView = ({ d }) => {
  const NC = window.nylaCoach, S = window.nylaCoachStudio;
  const isMobile = useIsMobile();
  const choose = name => { S.saveDecision({ ...d, chosen: name, chosenAt: new Date().toISOString() }); toast('Recorded', 'success', 1200); };
  return (
    <div className="coach-rise">
      <div style={{ padding: '14px 16px', borderRadius: 12, background: C.card, border: `0.5px solid ${C.border}`, borderLeft: `2px solid ${C.rose}` }}>
        <CoachLabel>Recommendation</CoachLabel>
        <div style={{ fontFamily: coachSerif, fontSize: 22, color: C.text, marginTop: 6 }}>{d.recommendation}</div>
        <div style={{ fontSize: 13, color: C.textLight, lineHeight: 1.6, marginTop: 6 }}>{d.why}</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {d.firstStep && <button className="coach-press" onClick={() => { NC.applyAction({ type: 'task', text: d.firstStep, date: NC.dateKey() }); toast('First step is on today', 'success', 1300); }} style={coachBtn('gold', { height: 'auto', minHeight: 32, padding: '7px 14px', fontSize: 12, whiteSpace: 'normal', textAlign: 'left', lineHeight: 1.4 })}>Make the first step a task: {d.firstStep}</button>}
          {d.revisitOn && <button className="coach-press" onClick={() => { NC.applyAction({ type: 'event', text: `Revisit: ${d.question}`, date: d.revisitOn }); toast('Revisit date is on your calendar', 'success', 1300); }} style={coachBtn('glass', { height: 32, fontSize: 12 })}>Revisit on {new Date(d.revisitOn + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</button>}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10, marginTop: 10 }}>
        {d.options.map(o => {
          const rec = o.name === d.recommendation, chosen = o.name === d.chosen;
          return (
            <div key={o.name} style={{ padding: '12px 14px', borderRadius: 12, background: C.card, border: `0.5px solid ${rec ? C.text : C.border}` }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <div style={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: C.text }}>{o.name}</div>
                <span style={{ fontFamily: coachSerif, fontSize: 18, color: rec ? C.rose : C.textLight }}>{o.fit}<span style={{ fontSize: 11, color: C.textMuted }}>/10</span></span>
              </div>
              <div style={{ height: 3, borderRadius: 2, background: C.border, marginTop: 6 }}><div style={{ width: `${o.fit * 10}%`, height: '100%', borderRadius: 2, background: rec ? C.rose : C.textMuted }}/></div>
              {[['Pros', o.pros], ['Cons', o.cons], ['Risks', o.risks]].map(([l, xs]) => xs.length ? (
                <div key={l} style={{ marginTop: 9 }}>
                  <div style={{ fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: C.textMuted, fontWeight: 600 }}>{l}</div>
                  {xs.map((x, n) => <div key={n} style={{ fontSize: 12, color: C.text, lineHeight: 1.5, marginTop: 2 }}>– {x}</div>)}
                </div>
              ) : null)}
              <button className="coach-press" onClick={() => choose(o.name)} style={coachBtn(chosen ? 'gold' : 'quiet', { height: 28, fontSize: 11.5, marginTop: 10, padding: '0 10px' })}>{chosen ? 'You chose this' : 'I chose this'}</button>
            </div>
          );
        })}
      </div>
      {d.watch && d.watch.length > 0 && <div style={{ fontSize: 12, color: C.textLight, marginTop: 10 }}><b style={{ color: C.text }}>Signs it's the wrong call: </b>{d.watch.join(' · ')}</div>}
    </div>
  );
};

const CoachDecisions = () => {
  const NC = window.nylaCoach, S = window.nylaCoachStudio, AI = window.nylaCoachAI;
  useCoachRev();
  const isMobile = useIsMobile();
  const [question, setQuestion] = React.useState('');
  const [options, setOptions] = React.useState('');
  const [context, setContext] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const all = S.loadDecisions();
  const [openId, setOpenId] = React.useState(() => (all[0] && all[0].id) || null);
  const open = all.find(d => d.id === openId);
  const run = async () => {
    if (!question.trim()) return;
    if (NC.holdsSecret(question + options + context)) { toast('That looks like a password or key. Keep it out of the Coach.', 'error'); return; }
    setBusy(true);
    try {
      const opts = options.split(/\n|,|\bor\b/i).map(x => x.trim()).filter(Boolean).slice(0, 5);
      const r = await AI.decide({ question: question.trim(), options: opts, context: context.trim() });
      const d = S.saveDecision({ id: NC.uid(), question: question.trim(), context: context.trim(), ...r, created: new Date().toISOString() });
      setOpenId(d.id); setQuestion(''); setOptions(''); setContext('');
    } catch (e) { toast(e.message, 'error', 4000); }
    setBusy(false);
  };
  const f = decideField();
  return (
    <div className="fade-in" style={{ maxWidth: 1180 }}>
      <CoachStyles/>
      <CoachHero eyebrow="Decision Room" title="Decide with a" accent="clear head" sub="Name the decision. The Coach lays out the options, the trade-offs and the risks, weighs each against your goals, and tells you which one it would choose and why."/>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'minmax(0,1fr) 260px', gap: 14, alignItems: 'start' }}>
        <div>
          <CoachNight radius={14} style={{ padding: 16 }}>
            <input value={question} onChange={e => setQuestion(e.target.value)} placeholder="The decision, e.g. Should I take the summer internship or go full time on Semester HQ?" aria-label="The decision" style={f}/>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,1fr)', gap: 8, marginTop: 8 }}>
              <textarea rows={2} value={options} onChange={e => setOptions(e.target.value)} placeholder="Options you see (one per line, optional)" aria-label="Options" style={{ ...f, resize: 'vertical' }}/>
              <textarea rows={2} value={context} onChange={e => setContext(e.target.value)} placeholder="Anything the Coach should know (optional)" aria-label="Context" style={{ ...f, resize: 'vertical' }}/>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
              <button className="coach-press" onClick={run} disabled={!question.trim() || busy} style={coachBtn('gold', { opacity: question.trim() ? 1 : .5 })}>{busy ? 'Weighing it…' : 'Weigh it'}</button>
              {busy && <CoachOrb size={24} busy/>}
            </div>
          </CoachNight>
          {open && <div style={{ marginTop: 16 }}>
            <div style={{ fontFamily: coachSerif, fontSize: 18, color: C.text, marginBottom: 10 }}>{open.question}</div>
            <DecisionView d={open}/>
          </div>}
        </div>
        <CoachNight radius={14} style={{ padding: '12px 14px' }}>
          <CoachLabel>Past decisions</CoachLabel>
          {all.length === 0 && <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8 }}>None yet.</div>}
          {all.map(d => (
            <button key={d.id} onClick={() => setOpenId(d.id)} style={{ display: 'block', width: '100%', textAlign: 'left', background: d.id === openId ? C.secondaryBg : 'transparent', border: 'none', borderTop: `0.5px solid ${C.border}`, padding: '8px 6px', cursor: 'pointer', fontFamily: 'inherit' }}>
              <div style={{ fontSize: 12.5, color: C.text, lineHeight: 1.4 }}>{d.question}</div>
              <div style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>{d.chosen ? `Chose: ${d.chosen}` : `Coach: ${d.recommendation}`}</div>
            </button>
          ))}
        </CoachNight>
      </div>
    </div>
  );
};

const WINS_KIND = { task: 'Finished', plan: 'Planned', reflection: 'Evening win', dream: 'Dream made real', manual: 'Win' };

const CoachWins = () => {
  const NC = window.nylaCoach, S = window.nylaCoachStudio;
  useCoachRev();
  const [days, setDays] = React.useState(90);
  const [text, setText] = React.useState('');
  const { items, stats } = S.collectWins({ days });
  const byMonth = {};
  items.forEach(w => { const k = w.date.slice(0, 7); (byMonth[k] = byMonth[k] || []).push(w); });
  const doubt = () => openCoach({ newThread: true, mode: 'hype', send: true,
    extraContext: 'HER EVIDENCE (last ' + days + ' days): ' + stats.tasksDone + ' tasks finished, ' + stats.milestonesDone + ' milestones done, ' + stats.focusHours + ' focus hours, ' + stats.dreamsReal + ' dreams made real.\n' + items.slice(0, 40).map(w => '- ' + w.date + ' ' + w.text).join('\n'),
    prompt: "I'm doubting myself right now. Show me the proof of what I've actually done." });
  const add = () => { try { S.addWin(text); setText(''); toast('Added to your evidence', 'success', 1300); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="fade-in" style={{ maxWidth: 1000 }}>
      <CoachStyles/>
      <CoachHero eyebrow="Wins & Evidence" title="Proof of what" accent="you've done" sub="Collected from what you finish, plan, reflect on and make real. Open it when you're doubting yourself."
        right={<button className="coach-press" onClick={doubt} style={coachBtn('gold')}>I'm doubting myself</button>}>
        <CoachStats items={[{ value: stats.tasksDone, label: 'Tasks finished' }, { value: stats.milestonesDone, label: 'Milestones' }, { value: stats.focusHours + 'h', label: 'Focused' }, { value: stats.checkins, label: 'Check-ins' }, { value: stats.dreamsReal, label: 'Dreams made real' }]}/>
      </CoachHero>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} placeholder="Add a win the app can't see (a compliment, a yes, a first)" aria-label="Add a win" style={{ ...decideField(), flex: 1, minWidth: 220 }}/>
        <button className="coach-press" onClick={add} style={coachBtn('glass')}>Add</button>
        <span style={{ flex: 1 }}/>
        {[30, 90, 365].map(n => <CoachChip key={n} active={days === n} onClick={() => setDays(n)}>{n === 365 ? 'Year' : `${n} days`}</CoachChip>)}
      </div>
      {items.length === 0 ? <div style={{ fontSize: 13, color: C.textMuted, marginTop: 24 }}>Your wins will collect here as you finish tasks, check in and make plans.</div> :
        Object.keys(byMonth).sort().reverse().map(m => (
          <CoachSection key={m} eyebrow={new Date(m + '-15T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} title={null} style={{ marginTop: 22 }}>
            <div style={{ borderTop: `0.5px solid ${C.border}` }}>
              {byMonth[m].map((w, n) => (
                <div key={n} style={{ display: 'grid', gridTemplateColumns: '64px 110px minmax(0,1fr) auto', gap: 10, alignItems: 'baseline', padding: '8px 0', borderBottom: `0.5px solid ${C.border}`, fontSize: 12.5 }}>
                  <span style={{ color: C.textMuted, fontSize: 11.5 }}>{new Date(w.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  <span style={{ fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 600 }}>{WINS_KIND[w.kind]}</span>
                  <span style={{ color: C.text, lineHeight: 1.45 }}>{w.text}</span>
                  {w.kind === 'manual' ? <button onClick={() => S.removeWin(w.id)} aria-label="Remove win" style={{ background: 'none', border: 'none', color: C.textMuted, cursor: 'pointer', fontSize: 12 }}>✕</button> : <span/>}
                </div>
              ))}
            </div>
          </CoachSection>
        ))}
    </div>
  );
};
