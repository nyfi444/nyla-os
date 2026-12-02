/* ── Life Coach: Clarity Board ("make it make sense") ──────────────────
   She writes or says something messy (a decision, a stressful week, a
   tangled project). The Coach turns it into cards in four lanes: what's
   actually going on, what matters, what to let go of, next steps, plus the
   one next move. Cards drag between lanes (or use the lane menu on a
   phone), and next steps can become tasks. Boards are kept
   (nylaos_clarity_maps) so she can come back to them.
   Loads before the main app script; top-level names start with clarity/Clarity. */

const CLARITY_SHORT = { happening: 'Going on', matters: 'Matters', ignore: 'Let go', next: 'Next steps' };

const CoachClarity = () => {
  const NC = window.nylaCoach, S = window.nylaCoachStudio, AI = window.nylaCoachAI;
  useCoachRev();
  const isMobile = useIsMobile();
  const [text, setText] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const maps = S.loadMaps();
  const [openId, setOpenId] = React.useState(() => (maps[0] && maps[0].id) || null);
  const [drag, setDrag] = React.useState(null);
  const [over, setOver] = React.useState(null);
  const map = maps.find(m => m.id === openId) || null;

  const run = async () => {
    if (!text.trim()) return;
    if (NC.holdsSecret(text)) { toast('That looks like a password or key. Keep it out of the Coach.', 'error'); return; }
    setBusy(true);
    try { const r = await AI.clarity(text); const m = S.saveMap({ id: NC.uid(), ...r, input: text.trim().slice(0, 4000), created: new Date().toISOString() }); setOpenId(m.id); setText(''); }
    catch (e) { toast(e.message, 'error', 4000); }
    setBusy(false);
  };
  const drop = lane => { if (drag && map) S.moveCard(map.id, drag, lane); setDrag(null); setOver(null); };
  const field = { width: '100%', boxSizing: 'border-box', padding: '11px 13px', borderRadius: 10, border: `0.5px solid ${C.border}`, background: C.cream, color: C.text, fontFamily: 'inherit', fontSize: 13, outline: 'none', lineHeight: 1.55, resize: 'vertical' };

  return (
    <div className="fade-in" style={{ maxWidth: 1240 }}>
      <CoachStyles/>
      <CoachHero eyebrow="Clarity Board" title="Make it" accent="make sense" sub="Write out whatever feels tangled: a decision, a heavy week, a project that's stuck. The Coach separates what's real from the noise and gives you the next step."/>

      <CoachNight radius={14} style={{ padding: 16 }}>
        <div style={{ position: 'relative' }}>
          <textarea rows={4} value={text} onChange={e => setText(e.target.value)} placeholder="What's going on? Don't organize it. Just write." aria-label="What's going on" style={field}/>
          {typeof VoiceButton === 'function' && <div style={{ position: 'absolute', right: 8, bottom: 10 }}><VoiceButton size={30} onText={t => setText(v => (v ? v + ' ' : '') + t)} title="Say it instead"/></div>}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <button className="coach-press" onClick={run} disabled={!text.trim() || busy} style={coachBtn('gold', { opacity: text.trim() ? 1 : .5 })}>{busy ? 'Mapping it…' : 'Map it'}</button>
          {busy && <CoachOrb size={24} busy/>}
        </div>
      </CoachNight>

      {maps.length > 0 && (
        <div className="no-scrollbar" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '18px 0 4px' }}>
          {maps.map(m => <CoachChip key={m.id} active={m.id === openId} onClick={() => setOpenId(m.id)}>{m.title}</CoachChip>)}
        </div>
      )}

      {map && (
        <div className="coach-rise" key={map.id} style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontFamily: coachSerif, fontSize: 22, color: C.text }}>{map.title}</div>
              <div style={{ fontSize: 11.5, color: C.textMuted }}>{new Date(map.created || map.updated).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · drag cards between lanes</div>
            </div>
            <button onClick={() => { if (confirm('Delete this board?')) { S.deleteMap(map.id); setOpenId(null); } }} style={coachBtn('quiet', { height: 30, fontSize: 12 })}>Delete board</button>
          </div>
          {map.nextStep && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, borderLeft: `2px solid ${C.rose}`, background: C.card, marginBottom: 12, flexWrap: 'wrap' }}>
              <span style={{ flex: 1, fontSize: 13, color: C.text }}><span style={{ color: COACH_GOLD, fontWeight: 600 }}>Next move </span>{map.nextStep}</span>
              <button className="coach-press" onClick={() => { NC.applyAction({ type: 'task', text: map.nextStep, date: NC.dateKey() }); toast('On today', 'success', 1200); }} style={coachBtn('glass', { height: 30, fontSize: 12 })}>Make it a task</button>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(4, minmax(0,1fr))', gap: 10 }}>
            {S.LANES.map(lane => (
              <div key={lane} onDragOver={e => { e.preventDefault(); setOver(lane); }} onDragLeave={() => setOver(o => (o === lane ? null : o))} onDrop={() => drop(lane)}
                style={{ borderRadius: 12, padding: 10, minHeight: isMobile ? 0 : 220, background: over === lane ? C.pinkLight : C.secondaryBg, border: `0.5px solid ${over === lane ? C.rose : 'transparent'}`, transition: 'background .15s' }}>
                <CoachLabel style={{ color: lane === 'ignore' ? C.textMuted : COACH_GOLD, marginBottom: 8 }}>{S.LANE_LABEL[lane]}</CoachLabel>
                {map.cards.filter(c => c.lane === lane).map(c => (
                  <div key={c.id} draggable onDragStart={() => setDrag(c.id)} onDragEnd={() => { setDrag(null); setOver(null); }}
                    style={{ background: C.card, border: `0.5px solid ${C.border}`, borderRadius: 8, padding: '9px 10px', marginBottom: 7, fontSize: 12.5, lineHeight: 1.45, cursor: 'grab',
                      color: lane === 'ignore' ? C.textMuted : C.text, textDecoration: lane === 'ignore' ? 'line-through' : 'none', opacity: drag === c.id ? .4 : 1 }}>
                    {c.text}
                    <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
                      <select value="" onChange={e => e.target.value && S.moveCard(map.id, c.id, e.target.value)} aria-label="Move card to another lane" style={{ fontSize: 10.5, color: C.textMuted, border: 'none', background: 'transparent', fontFamily: 'inherit', padding: 0, cursor: 'pointer', maxWidth: 70 }}>
                        <option value="" disabled>Move…</option>
                        {S.LANES.filter(l => l !== lane).map(l => <option key={l} value={l}>{CLARITY_SHORT[l]}</option>)}
                      </select>
                      {lane === 'next' && <button onClick={() => { NC.applyAction({ type: 'task', text: c.text, date: NC.dateKey() }); toast('On today', 'success', 1200); }} style={{ marginLeft: 'auto', fontSize: 10.5, color: C.rose, background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>Make task</button>}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          {map.input && <details style={{ marginTop: 12 }}><summary style={{ fontSize: 11.5, color: C.textMuted, cursor: 'pointer' }}>What you wrote</summary><div style={{ fontSize: 12.5, color: C.textLight, lineHeight: 1.6, marginTop: 6, whiteSpace: 'pre-wrap' }}>{map.input}</div></details>}
        </div>
      )}
    </div>
  );
};
