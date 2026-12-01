/* ── Life Coach: the chat side panel ───────────────────────────────────
   Open from anywhere: the Coach button in the top bar, ⌘J, or any page
   calling openCoach({ prompt, send, mode, newThread, extraContext }).
   It knows which page she is on and everything coach-core's context holds.

   Coach replies can carry action buttons (task, calendar, Idea Vault,
   dream roadmap). A tap is her approval: it applies at once and can be
   undone from the same button while the panel is open. Memory the Coach
   proposes shows as chips she saves or dismisses; nothing is remembered
   without her tap.

   Storage: nylaos_coach_threads (via nylaCoach). Each message:
     { id, role:'user'|'coach', text, actions[], memory[], acted:{i:true}, memo:{i:'saved'|'skipped'}, at }
   Loads before the main app script; top-level names start with coach/Coach. */

const COACH_STARTERS = [
  'What should I focus on today?',
  'I feel scattered. Make it make sense.',
  'Am I overcommitting this week?',
  'Help me make one of my dreams real.',
];

const coachPageLabel = (navId, sub) => {
  try { const n = NAV.find(x => x.id === navId); return n ? (n.label + (sub ? ' > ' + sub : '')) : ''; } catch (e) { return ''; }
};

// Coach text: keeps line breaks, and lifts the "Today:" line into its own card.
const CoachText = ({ text }) => {
  const lines = String(text || '').split('\n');
  const ti = lines.findIndex(l => /^\s*\**today:?\**\s*:?/i.test(l));
  const body = (ti >= 0 ? lines.slice(0, ti).concat(lines.slice(ti + 1)) : lines).join('\n').trim();
  const today = ti >= 0 ? lines[ti].replace(/^\s*\**today:?\**\s*:?\s*/i, '').replace(/\*\*/g, '') : '';
  return (
    <div>
      {body && <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.62 }}>{body.replace(/\*\*(.+?)\*\*/g, '$1')}</div>}
      {today && (
        <div style={{ marginTop: body ? 10 : 0, padding: 1.5, borderRadius: 14, background: coachHalo(160) }}>
          <div style={{ borderRadius: 12.5, background: C.card, padding: '9px 12px' }}>
            <div style={{ fontSize: 10, letterSpacing: 1.1, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700, marginBottom: 2 }}>Today's move</div>
            <div style={{ color: C.text, lineHeight: 1.5 }}>{today}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const CoachPanel = ({ navId, sub }) => {
  const NC = window.nylaCoach, AI = window.nylaCoachAI;
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  const [thread, setThread] = React.useState(() => NC.loadThreads()[0] || NC.newThread(NC.loadProfile().mode));
  const [input, setInput] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [showList, setShowList] = React.useState(false);
  const undos = React.useRef({});
  const extraRef = React.useRef('');
  const scroller = React.useRef(null);
  const inputRef = React.useRef(null);
  const threadRef = React.useRef(thread); threadRef.current = thread;

  const persist = t => { setThread(t); if (t.messages.length) NC.saveThread(t); };

  const send = async (raw, base) => {
    const text = String(raw || '').trim();
    if (!text || busy) return;
    if (NC.holdsSecret(text)) { setError('That looks like a password or key. Keep it out of the chat.'); return; }
    setError(''); setInput('');
    const t0 = base || threadRef.current;
    const userMsg = { id: NC.uid(), role: 'user', text, at: new Date().toISOString() };
    let t = { ...t0, messages: [...t0.messages, userMsg] };
    if (t.title === 'New conversation') t.title = text.slice(0, 60);
    persist(t);
    setBusy(true);
    try {
      const r = await AI.chat({ thread: t0, text, page: coachPageLabel(navId, sub), extraContext: extraRef.current });
      const coachMsg = { id: NC.uid(), role: 'coach', text: r.reply, actions: r.actions, memory: r.memory, acted: {}, memo: {}, at: new Date().toISOString() };
      persist({ ...threadRef.current, messages: [...threadRef.current.messages, coachMsg] });
    } catch (e) {
      setError(e.message || 'The Coach could not answer just now.');
    } finally { setBusy(false); }
  };

  // Open requests from anywhere in the app.
  React.useEffect(() => {
    const onOpen = e => {
      const d = (e && e.detail) || {};
      setOpen(true); setShowList(false);
      extraRef.current = d.extraContext || '';
      let base = threadRef.current;
      if (d.newThread || (d.mode && d.mode !== base.mode && base.messages.length)) { base = NC.newThread(d.mode || NC.loadProfile().mode); setThread(base); }
      else if (d.mode) { base = { ...base, mode: d.mode }; setThread(base); }
      if (d.prompt && d.send) setTimeout(() => send(d.prompt, base), 30);
      else if (d.prompt) setInput(d.prompt);
      setTimeout(() => inputRef.current && inputRef.current.focus(), 260);
    };
    const onKey = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); setOpen(o => !o); } if (e.key === 'Escape') setOpen(false); };
    const onThread = e => {
      const t = NC.loadThreads().find(x => x.id === (e.detail && e.detail.id));
      if (t) { setThread(t); setShowList(false); setOpen(true); }
    };
    window.addEventListener('nyla-coach-open', onOpen);
    window.addEventListener('nyla-coach-thread', onThread);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('nyla-coach-open', onOpen); window.removeEventListener('nyla-coach-thread', onThread); window.removeEventListener('keydown', onKey); };
  }, [navId, sub]);

  React.useEffect(() => { const el = scroller.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); }, [thread.messages.length, busy, open]);

  const updateMsg = (id, fn) => persist({ ...threadRef.current, messages: threadRef.current.messages.map(m => (m.id === id ? fn(m) : m)) });

  const act = (m, i) => {
    const key = m.id + ':' + i;
    if (m.acted && m.acted[i]) {
      const u = undos.current[key];
      if (!u) return;
      try { u(); delete undos.current[key]; updateMsg(m.id, x => ({ ...x, acted: { ...x.acted, [i]: false } })); toast('Taken back', 'info', 1400); } catch (e) { toast(e.message, 'error'); }
      return;
    }
    try {
      const r = NC.applyAction(m.actions[i]);
      undos.current[key] = r.undo;
      updateMsg(m.id, x => ({ ...x, acted: { ...(x.acted || {}), [i]: true } }));
      toast(r.done, 'success', 1800);
    } catch (e) { toast(e.message, 'error'); }
  };

  const remember = (m, i, keep) => {
    if (keep) {
      const { profile, applied } = NC.applyMemoryUpdates(NC.loadProfile(), [m.memory[i]]);
      if (applied.length) { NC.saveProfile(profile); toast('Saved to your Coach memory', 'success', 1500); }
    }
    updateMsg(m.id, x => ({ ...x, memo: { ...(x.memo || {}), [i]: keep ? 'saved' : 'skipped' } }));
  };

  const setMode = mode => {
    const t = { ...threadRef.current, mode };
    setThread(t); if (t.messages.length) NC.saveThread(t);
    const p = NC.loadProfile(); if (p.mode !== mode) NC.saveProfile({ ...p, mode });
  };

  if (!NC || !AI) return null;
  const width = 430;
  const modeHint = (NC.MODES.find(x => x.id === thread.mode) || NC.MODES[0]).hint;

  return (
    <>
      <CoachStyles />
      <CoachPlanHost />
      {open && isMobile && <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(30,12,24,.25)', zIndex: 9400 }}/>}
      <aside aria-label="Your Coach" aria-hidden={!open}
        style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: isMobile ? 0 : 'auto', width: isMobile ? 'auto' : width, maxWidth: '100vw', zIndex: 9500, display: 'flex', flexDirection: 'column',
          background: _dk ? 'rgba(30,22,34,.97)' : 'rgba(253,250,247,.97)', backdropFilter: 'saturate(1.5) blur(18px)', WebkitBackdropFilter: 'saturate(1.5) blur(18px)',
          borderLeft: `0.5px solid ${C.border}`, boxShadow: open ? '-24px 0 60px rgba(64,24,40,.16)' : 'none',
          transform: open ? 'none' : (isMobile ? 'translateY(104%)' : 'translateX(460px)'), transition: 'transform .38s cubic-bezier(.2,.8,.2,1), box-shadow .38s',
          paddingTop: 'env(safe-area-inset-top,0px)', visibility: open ? 'visible' : 'hidden' }}>

        {/* Header */}
        <CoachNight sky="night" radius={0} style={{ padding: '16px 16px 12px', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <CoachOrb size={42} busy={busy} dark/>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: coachSerif, fontSize: 22, lineHeight: 1.05 }}>Your <span style={{ fontStyle: 'italic', color: COACH_GOLD_LIT }}>Coach</span></div>
              <div style={{ fontSize: 11.5, color: '#f3dbe6aa', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{modeHint}</div>
            </div>
            <button title="Conversations" aria-label="Conversations" onClick={() => setShowList(s => !s)} style={coachBtn('glass', { width: 34, height: 34, padding: 0, justifyContent: 'center' })}>☰</button>
            <button title="New conversation" aria-label="New conversation" onClick={() => { setThread(NC.newThread(thread.mode)); setShowList(false); setError(''); }} style={coachBtn('glass', { width: 34, height: 34, padding: 0, justifyContent: 'center' })}>＋</button>
            <button title="Close (Esc)" aria-label="Close the Coach" onClick={() => setOpen(false)} style={coachBtn('glass', { width: 34, height: 34, padding: 0, justifyContent: 'center' })}>✕</button>
          </div>
          <div className="no-scrollbar" style={{ display: 'flex', gap: 6, overflowX: 'auto', marginTop: 12, paddingBottom: 2 }}>
            {NC.MODES.map(m => <CoachChip dark key={m.id} active={thread.mode === m.id} onClick={() => setMode(m.id)}>{({ strategist: '♟️', accountability: '🎯', reflective: '🌙', student: '🎓', hype: '🔥' })[m.id]} {m.label}</CoachChip>)}
          </div>
        </CoachNight>

        {/* Conversation list */}
        {showList ? (
          <div className="coach-scroll" style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {NC.loadThreads().length === 0 && <div style={{ fontSize: 13, color: C.textMuted, padding: 12 }}>No conversations yet.</div>}
            {NC.loadThreads().map(t => (
              <button key={t.id} onClick={() => { setThread(t); setShowList(false); }} className="coach-press"
                style={{ width: '100%', textAlign: 'left', padding: '10px 12px', marginBottom: 6, borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit',
                  border: `0.5px solid ${t.id === thread.id ? C.rose : C.border}`, background: t.id === thread.id ? C.pinkLight : 'transparent' }}>
                <div style={{ fontSize: 13, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
                <div style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>{(NC.MODES.find(m => m.id === t.mode) || {}).label} · {new Date(t.updated).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {t.messages.length} messages</div>
              </button>
            ))}
          </div>
        ) : (
          <div ref={scroller} className="coach-scroll" style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 8px' }}>
            {thread.messages.length === 0 && (
              <div className="coach-msg" style={{ padding: '18px 4px' }}>
                <div style={{ fontFamily: coachSerif, fontSize: 30, color: C.text, lineHeight: 1.1 }}>What are we making <span style={{ fontStyle: 'italic', color: COACH_GOLD }}>real</span> today?</div>
                <div style={{ fontSize: 13, color: C.textLight, marginTop: 6, lineHeight: 1.55 }}>I can see your dreams, goals, tasks and calendar. I'll be honest with you, and every answer ends with one move for today.</div>
                <div style={{ display: 'grid', gap: 8, marginTop: 18 }}>
                  {COACH_STARTERS.map(s => (
                    <button key={s} className="coach-press" onClick={() => send(s)}
                      style={{ textAlign: 'left', padding: '11px 14px', borderRadius: 14, border: `0.5px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>{s}</button>
                  ))}
                </div>
              </div>
            )}
            {thread.messages.map(m => m.role === 'user' ? (
              <div key={m.id} className="coach-msg" style={{ display: 'flex', justifyContent: 'flex-end', margin: '0 0 12px' }}>
                <div style={{ maxWidth: '84%', padding: '10px 14px', borderRadius: '18px 18px 5px 18px', background: `linear-gradient(135deg, ${C.rose}, ${C.roseDark})`, color: '#fff', boxShadow: `0 6px 16px ${C.rose}30`, fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{m.text}</div>
              </div>
            ) : (
              <div key={m.id} className="coach-msg" style={{ display: 'flex', gap: 9, margin: '0 0 16px' }}>
                <CoachOrb size={26}/>
                <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, color: C.text }}>
                  <CoachText text={m.text}/>
                  {(m.actions || []).length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      {m.actions.map((a, i) => {
                        const done = m.acted && m.acted[i];
                        return (
                          <button key={i} className="coach-press" onClick={() => act(m, i)} title={done ? (undos.current[m.id + ':' + i] ? 'Tap to take it back' : 'Done') : a.text}
                            style={{ maxWidth: '100%', padding: '6px 11px', borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, textAlign: 'left', lineHeight: 1.35,
                              border: `0.5px solid ${done ? COACH_GOLD : C.border}`, background: done ? `${COACH_GOLD}18` : C.card, color: done ? C.text : C.rose }}>
                            <b style={{ fontWeight: 600 }}>{done ? '✓ Done' : NC.ACTION_LABEL[a.type]}</b>
                            <span style={{ color: C.textLight }}> · {a.text}{a.date ? ` · ${a.date === NC.dateKey() ? 'today' : a.date}` : ''}{done && undos.current[m.id + ':' + i] ? ' · Undo' : ''}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {(m.memory || []).map((u, i) => {
                    const st = m.memo && m.memo[i];
                    if (st === 'skipped') return null;
                    return (
                      <div key={'m' + i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, padding: '7px 10px', borderRadius: 12, background: `${C.lavender}38`, fontSize: 12 }}>
                        <span style={{ flex: 1, color: C.textLight }}>{st === 'saved' ? 'Remembered' : (u.op === 'remove' ? 'Forget' : 'Remember')} · <b style={{ color: C.text, fontWeight: 600 }}>{NC.MEMORY_LABEL[u.field]}</b>: {u.text}</span>
                        {!st && <>
                          <button onClick={() => remember(m, i, true)} style={coachBtn('soft', { height: 26, padding: '0 10px', fontSize: 11.5 })}>Save</button>
                          <button onClick={() => remember(m, i, false)} aria-label="Dismiss" style={coachBtn('quiet', { height: 26, padding: '0 8px', fontSize: 11.5 })}>✕</button>
                        </>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {busy && (
              <div className="coach-msg" style={{ display: 'flex', gap: 9, alignItems: 'center', margin: '0 0 16px' }}>
                <CoachOrb size={26} busy/>
                <div style={{ height: 10, width: 120, borderRadius: 6, background: `linear-gradient(90deg, ${C.rose}14, ${COACH_GOLD}55, ${C.rose}14)`, backgroundSize: '200% 100%', animation: 'coachShine 1.3s linear infinite' }}/>
              </div>
            )}
            {error && <div role="alert" style={{ margin: '0 0 12px 35px', padding: '9px 12px', borderRadius: 12, background: '#d05a5a14', color: '#b04a4a', fontSize: 12.5, lineHeight: 1.5 }}>{error}</div>}
          </div>
        )}

        {/* Composer */}
        <div style={{ padding: '10px 12px', paddingBottom: 'calc(12px + env(safe-area-inset-bottom,0px))', borderTop: `0.5px solid ${C.border}` }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, padding: 1.5, borderRadius: 18, background: input ? coachHalo(200) : C.border }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 6, borderRadius: 16.5, background: C.card, padding: '6px 6px 6px 12px' }}>
              <textarea ref={inputRef} value={input} rows={1} placeholder="Talk to your Coach…" aria-label="Message your Coach"
                onChange={e => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; }}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); } }}
                style={{ flex: 1, resize: 'none', border: 'none', outline: 'none', background: 'transparent', color: C.text, fontFamily: 'inherit', fontSize: 14, lineHeight: 1.5, padding: '5px 0', maxHeight: 140 }}/>
              {typeof VoiceButton === 'function' && <VoiceButton size={32} onText={t => setInput(v => (v ? v + ' ' : '') + t)} title="Speak to your Coach"/>}
              <button onClick={() => send(input)} disabled={!input.trim() || busy} aria-label="Send"
                style={{ width: 32, height: 32, borderRadius: '50%', border: 'none', cursor: input.trim() && !busy ? 'pointer' : 'default', flexShrink: 0,
                  background: input.trim() && !busy ? C.rose : `${C.rose}30`, color: '#fff', fontSize: 15 }}>↑</button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
