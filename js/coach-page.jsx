/* ── Life Coach: the Coach section ─────────────────────────────────────
   Coach > Today             js/coach-today.jsx (the default page)
   Coach > Dream Vault       js/coach-dreams.jsx
   Coach > Plans             js/coach-plan.jsx
   Coach > Week & Month      js/coach-week.jsx
   Coach > Idea Studio       js/coach-ideas.jsx
   Coach > Clarity           js/coach-clarity.jsx
   Coach > Decisions, Wins   js/coach-decide.jsx
   Coach > Conversations     every chat with the Coach, to reopen or delete
   Coach > Memory            what the Coach knows about her: values,
                             commitments, open loops and how it talks.
                             She can read and change all of it.
   Loads before the main app script; top-level names start with coach/Coach. */

const CoachConversations = () => {
  const NC = window.nylaCoach;
  useCoachRev();
  const threads = NC.loadThreads();
  return (
    <div className="fade-in" style={{ maxWidth: 760 }}>
      <CoachStyles/>
      <PageTitle subtitle="Every conversation with your Coach, newest first." right={<button className="coach-press" onClick={() => openCoach({ newThread: true })} style={coachBtn('primary')}>New conversation</button>}>Conversations</PageTitle>
      {threads.length === 0 ? (
        <EmptyState icon="" title="No conversations yet" text="Open the Coach from the top bar or press ⌘J. Ask it anything about your goals, your week or a decision."/>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {threads.map(t => {
            const last = [...t.messages].reverse().find(m => m.role === 'coach');
            return (
              <div key={t.id} className="coach-card" style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 14px', borderRadius: 16, border: `0.5px solid ${C.border}`, background: C.card }}>
                <CoachOrb size={30}/>
                <button onClick={() => window.dispatchEvent(new CustomEvent('nyla-coach-thread', { detail: { id: t.id } }))}
                  style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
                  <div style={{ fontSize: 13, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
                  <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {(NC.MODES.find(m => m.id === t.mode) || {}).label} · {new Date(t.updated).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}{last ? ' · ' + last.text.slice(0, 90) : ''}
                  </div>
                </button>
                <button aria-label="Delete conversation" title="Delete" onClick={() => { if (confirm('Delete this conversation?')) NC.deleteThread(t.id); }} style={coachBtn('quiet', { width: 34, padding: 0, justifyContent: 'center' })}>✕</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const CoachMemoryList = ({ field, title, hint, placeholder }) => {
  const NC = window.nylaCoach;
  const [text, setText] = React.useState('');
  const p = NC.loadProfile();
  const add = () => {
    const t = text.trim(); if (!t) return;
    if (NC.holdsSecret(t)) { toast('That looks like a password or key. Keep it out of your Coach memory.', 'error'); return; }
    const { profile, applied } = NC.applyMemoryUpdates(p, [{ op: 'add', field, text: t }]);
    if (applied.length) NC.saveProfile(profile); else toast('Already there', 'info', 1200);
    setText('');
  };
  const remove = item => NC.saveProfile({ ...p, [field]: p[field].filter(x => x.id !== item.id) });
  return (
    <div style={{ borderRadius: 20, border: `0.5px solid ${C.border}`, background: C.card, padding: 18, display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontFamily: coachSerif, fontSize: 14, color: C.rose }}>{title}</div>
      <div style={{ fontSize: 12, color: C.textLight, marginTop: 3, lineHeight: 1.5 }}>{hint}</div>
      <div style={{ display: 'grid', gap: 6, marginTop: 14, flex: 1, alignContent: 'start' }}>
        {p[field].length === 0 && <div style={{ fontSize: 12.5, color: C.textMuted, fontStyle: 'italic' }}>Nothing yet.</div>}
        {p[field].map(item => (
          <div key={item.id} className="coach-msg" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 10px', borderRadius: 12, background: `${C.lavender}26` }}>
            <span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: '50%', background: C.rose, marginTop: 8, flexShrink: 0 }}/>
            <span style={{ flex: 1, fontSize: 12.5, color: C.text, lineHeight: 1.5 }}>{item.text}</span>
            <button onClick={() => remove(item)} aria-label={`Remove ${item.text}`} title="Remove" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textMuted, fontSize: 12.5, padding: '0 2px' }}>✕</button>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
        <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} placeholder={placeholder} aria-label={`Add to ${title}`}
          style={{ flex: 1, minWidth: 0, padding: '9px 11px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: C.cream, color: C.text, fontFamily: 'inherit', fontSize: 12.5, outline: 'none' }}/>
        <button onClick={add} style={coachBtn('soft', { height: 37 })}>Add</button>
      </div>
    </div>
  );
};

const CoachMemory = () => {
  const NC = window.nylaCoach;
  useCoachRev();
  const isMobile = useIsMobile();
  const p = NC.loadProfile();
  return (
    <div className="fade-in" style={{ maxWidth: 1100 }}>
      <CoachStyles/>
      <PageTitle subtitle="What your Coach knows about you. It suggests changes in chat, and only you save them.">Memory</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(3, minmax(0,1fr))', gap: 14 }}>
        <CoachMemoryList field="values" title="Values" hint="What matters most. Your Coach checks big choices against these." placeholder="Freedom, faith, family…"/>
        <CoachMemoryList field="commitments" title="Commitments" hint="Promises you made to yourself. Your Coach holds you to them." placeholder="No new venture until May"/>
        <CoachMemoryList field="openLoops" title="Open loops" hint="Things you started and haven't closed. Your Coach brings them back." placeholder="Finish the Veluera supplier list"/>
      </div>
      <div style={{ marginTop: 14, borderRadius: 20, border: `0.5px solid ${C.border}`, background: C.card, padding: 18 }}>
        <div style={{ fontFamily: coachSerif, fontSize: 14, color: C.rose }}>How your Coach talks</div>
        <div style={{ fontSize: 12, color: C.textLight, marginTop: 3 }}>The mode new conversations start in. You can switch any time in the chat.</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {NC.MODES.map(m => (
            <button key={m.id} className="coach-press" onClick={() => NC.saveProfile({ ...p, mode: m.id })} aria-pressed={p.mode === m.id}
              style={{ textAlign: 'left', padding: '10px 14px', borderRadius: 14, cursor: 'pointer', fontFamily: 'inherit', minWidth: 170, flex: isMobile ? '1 1 100%' : '0 1 auto',
                border: `0.5px solid ${p.mode === m.id ? C.text : C.border}`,
                background: 'transparent' }}>
              <div style={{ fontSize: 12.5, color: C.text, fontWeight: 600 }}>{m.label}</div>
              <div style={{ fontSize: 11.5, color: C.textLight, marginTop: 2 }}>{m.hint}</div>
            </button>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 14, padding: '14px 18px', borderRadius: 16, background: `${C.lavender}26`, fontSize: 12.5, color: C.textLight, lineHeight: 1.6 }}>
        <b style={{ color: C.text }}>What your Coach sees:</b> your dreams, goals, tasks, calendar, recent ideas and this memory, sent only when you talk to it, through your own AI connection.
        It never sees your period or cycle logs, and anything that looks like a password or key is held back.
      </div>
    </div>
  );
};

const CoachPage = ({ sub }) => {
  if (sub === 'Dream Vault') return <DreamVault/>;
  if (sub === 'Plans') return <CoachPlans/>;
  if (sub === 'Week & Month') return <CoachWeek/>;
  if (sub === 'Idea Studio') return <CoachIdeas/>;
  if (sub === 'Clarity') return <CoachClarity/>;
  if (sub === 'Decisions') return <CoachDecisions/>;
  if (sub === 'Wins') return <CoachWins/>;
  if (sub === 'Conversations') return <CoachConversations/>;
  if (sub === 'Memory') return <CoachMemory/>;
  return <CoachToday/>;
};
