/* ── Life Coach: Today + Focus ─────────────────────────────────────────
   Coach > Today, top to bottom:
     Sky header      greeting, date, moon, the sky follows the time of day
     Check-in        60 seconds: energy, mood, top 3 (top 3 is the same list
                     the Daily planner shows: nylaos_top3_<date>)
     The One Thing   the single task that moves her biggest dream today
                     (the Coach's pick from "Build my day", or worked out on
                     this device by nylaCoachPlan.pickOneThing)
     Focus           a timer tied to the One Thing or a dream; finished
                     sessions go into nylaos_focus_sessions like Focus Mode's
     Day plan        "Build my day" shapes the hours around her calendar and
                     energy; one tap puts the blocks on her calendar
     Evening         wins, what slipped, tomorrow's first move (becomes a task
                     for tomorrow), and the Coach's read with memory to save
   A running timer is kept on this device only (nyla_coach_focus), so a
   reload does not lose it. Loads before the main app script. */

const TODAY_ENERGY = [['', 'Empty'], ['', 'Low'], ['', 'Steady'], ['', 'Good'], ['', 'On fire']];
const TODAY_MOOD = [['', 'Heavy'], ['', 'Off'], ['', 'Calm'], ['', 'Good'], ['', 'Glowing']];
const TODAY_KIND = { focus: 'Focus', class: 'Class', meeting: 'Meeting', rest: 'Rest', admin: 'Admin', move: 'Move' };
const TODAY_GREETING = { morning: 'Good morning,', afternoon: 'Good afternoon,', evening: 'Good evening,', night: 'Still up,' };
const todayName = () => { try { const p = JSON.parse(localStorage.getItem('nylaos_profile') || '{}'); return (p.name || 'Nyla').split(' ')[0]; } catch (e) { return 'Nyla'; } };
// A function, not a constant: C (her theme colors) exists only after the app has loaded.
const todayCardStyle = () => ({ borderRadius: 16, background: C.card, border: `0.5px solid ${C.border}`, padding: 22, boxShadow: 'none' });

const TodayScale = ({ label, options, value, onPick }) => (
  <div>
    <div style={{ fontSize: 10.5, letterSpacing: 1.8, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700, marginBottom: 10 }}>{label}</div>
    <div style={{ display: 'flex', gap: 8 }}>
      {options.map(([emoji, word], n) => {
        const on = value === n + 1;
        return (
          <button key={word} className="coach-press" onClick={() => onPick(n + 1)} aria-pressed={on} aria-label={`${label}: ${word}`}
            style={{ flex: 1, minWidth: 0, padding: '10px 4px 9px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit',
              border: `0.5px solid ${on ? C.text : C.border}`, background: on ? C.text : 'transparent' }}>
            <div style={{ fontFamily: coachSerif, fontSize: 15, lineHeight: 1, color: on ? C.cream : C.text }}>{n + 1}</div>
            <div style={{ fontSize: 10.5, color: on ? C.cream : C.textMuted, marginTop: 5, letterSpacing: .3 }}>{word}</div>
          </button>
        );
      })}
    </div>
  </div>
);

// Focus timer. The ring empties as time passes.
const TodayFocus = ({ oneThing, dreams }) => {
  const NP = window.nylaCoachPlan;
  const KEY = 'nyla_coach_focus';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const [run, setRun] = React.useState(read);
  const [mins, setMins] = React.useState(25);
  const [, tick] = React.useState(0);
  const save = r => { setRun(r); try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY); } catch (e) {} };
  React.useEffect(() => { if (!run || run.pausedLeft != null) return; const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, [run]);
  const left = run ? (run.pausedLeft != null ? run.pausedLeft : Math.max(0, run.endAt - Date.now())) : mins * 60000;
  const finish = (early) => {
    const done = run ? Math.round((run.minutes * 60000 - left) / 60000) : 0;
    if (done >= 1) { NP.logFocus({ minutes: done, taskId: run.taskId, dreamId: run.dreamId }); coachCelebrate(`${done} focused minutes${run.label ? ' on ' + run.label : ''} `); }
    else if (early) toast('Session ended', 'info', 1200);
    save(null);
  };
  React.useEffect(() => { if (run && run.pausedLeft == null && left <= 0) finish(false); });
  const start = () => save({ endAt: Date.now() + mins * 60000, minutes: mins, label: oneThing ? oneThing.text : '', taskId: oneThing && oneThing.taskId, dreamId: oneThing && oneThing.dreamId });
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  const pct = run ? (left / (run.minutes * 60000)) * 100 : 100;
  const total = NP.focusMinutes();
  return (
    <div style={{ ...todayCardStyle(), display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      <div style={{ fontSize: 10.5, letterSpacing: 1.8, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700 }}>Focus</div>
      <div style={{ margin: '14px 0 6px' }}><CoachRing pct={pct} size={176} stroke={7} label={`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`} sub={run ? (run.pausedLeft != null ? 'paused' : 'stay with it') : 'ready'}/></div>
      <div style={{ fontSize: 12.5, color: C.textLight, minHeight: 18, maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{run ? (run.label || 'Deep work') : oneThing ? `On: ${oneThing.text}` : 'Deep work'}</div>
      {!run ? (
        <>
          <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>{[25, 50, 90].map(m => <CoachChip key={m} active={mins === m} onClick={() => setMins(m)}>{m} min</CoachChip>)}</div>
          <button className="coach-press" onClick={start} style={coachBtn('primary', { marginTop: 14 })}>▶ Start focus</button>
        </>
      ) : (
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          {run.pausedLeft != null
            ? <button className="coach-press" onClick={() => save({ ...run, endAt: Date.now() + run.pausedLeft, pausedLeft: null })} style={coachBtn('primary')}>▶ Resume</button>
            : <button className="coach-press" onClick={() => save({ ...run, pausedLeft: left })} style={coachBtn('soft')}>❚❚ Pause</button>}
          <button className="coach-press" onClick={() => finish(true)} style={coachBtn('quiet')}>End</button>
        </div>
      )}
      <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 12 }}>{total ? `${total} focused minutes today` : 'No focus logged yet today'}</div>
    </div>
  );
};

const CoachToday = () => {
  const NC = window.nylaCoach, NP = window.nylaCoachPlan, AI = window.nylaCoachAI;
  useCoachRev();
  const isMobile = useIsMobile();
  const today = NC.dateKey();
  const ci = NP.loadCheckin(today);
  const part = NP.dayPart();
  const [energy, setEnergy] = React.useState(ci.energy || null);
  const [mood, setMood] = React.useState(ci.mood || null);
  const [top3, setTop3] = React.useState(() => NP.readTop3(today).map(x => x.text));
  const [editing, setEditing] = React.useState(!ci.morningAt);
  const [busy, setBusy] = React.useState('');
  const [ev, setEv] = React.useState(() => ({ wins: '', slipped: '', firstMove: '', ...(ci.evening || {}) }));
  const [read, setRead] = React.useState(ci.evening && ci.evening.read || null);
  const [memo, setMemo] = React.useState({});

  const tasks = NC.read(NC.KEYS.tasks, []);
  const doneToday = tasks.filter(t => t.done && t.completedDate === today && t.source !== 'calendar').length;
  const top3Saved = NP.readTop3(today);
  const local = NP.pickOneThing({ today, progressOf: typeof goalProgress === 'function' ? goalProgress : undefined });
  // Today's chosen One Thing stays on the card once it is done (that's the win);
  // the next suggestion shows under it.
  const oneThing = ci.oneThing || local;
  const oneDone = !!(oneThing && oneThing.taskId && tasks.find(t => t.id === oneThing.taskId && t.done));
  const nextUp = oneDone && local && local.taskId !== oneThing.taskId ? local : null;
  let moon = null; try { if (typeof getMoonForDate === 'function') moon = getMoonForDate(new Date()); } catch (e) {}

  const saveMorning = async (withPlan) => {
    NP.writeTop3(today, top3);
    NP.saveCheckin(today, { energy: NP.scale(energy), mood: NP.scale(mood), morningAt: new Date().toISOString() });
    setEditing(false);
    if (!withPlan) { toast('Checked in ', 'success', 1400); return; }
    setBusy('plan');
    try {
      const plan = await AI.dayPlan({ energy, mood, top3, oneThing: local });
      const ot = plan.oneThing ? { ...plan.oneThing, dreamId: (tasks.find(t => t.id === plan.oneThing.taskId) || {}).dreamId || (local && local.dreamId) || null } : null;
      NP.saveCheckin(today, { dayPlan: { blocks: plan.blocks, note: plan.note, at: new Date().toISOString() }, ...(ot ? { oneThing: ot } : {}) });
    } catch (e) { toast(e.message, 'error', 4000); }
    setBusy('');
  };

  const markOneDone = () => {
    if (!oneThing || !oneThing.taskId) return;
    NC.write(NC.KEYS.tasks, NC.read(NC.KEYS.tasks, []).map(t => (t.id === oneThing.taskId ? { ...t, done: true, completedDate: today } : t)));
    NP.saveCheckin(today, { oneThing: { ...oneThing } });
    coachCelebrate('The One Thing is done. That moved the needle ');
  };

  const toCalendar = () => {
    const blocks = (ci.dayPlan && ci.dayPlan.blocks) || [];
    const kept = NC.read(NC.KEYS.events, []).filter(e => !(e.source === 'coach-day' && e.date === today));
    const add = blocks.filter(b => b.kind !== 'class' && b.kind !== 'meeting').map(b => ({ id: NC.uid(), date: today, time: b.time, endTime: b.end || null, text: `${TODAY_KIND[b.kind] || ''} ${b.text}`, color: 'rose', source: 'coach-day' }));
    NC.write(NC.KEYS.events, [...kept, ...add]);
    toast(`${add.length} blocks on today's calendar `, 'success', 1800);
  };

  const saveEvening = async (wantRead) => {
    const tomorrow = NP.addDays(today, 1);
    let taskId = ci.evening && ci.evening.taskId;
    const fm = ev.firstMove.trim();
    if (fm) {
      const list = NC.read(NC.KEYS.tasks, []);
      const existing = taskId && list.find(t => t.id === taskId);
      if (existing) NC.write(NC.KEYS.tasks, list.map(t => (t.id === taskId ? { ...t, text: fm, calendarDate: tomorrow } : t)));
      else { taskId = NC.uid(); NC.write(NC.KEYS.tasks, [...list, { id: taskId, text: fm, done: false, calendarDate: tomorrow, source: 'coach-evening', created: new Date().toISOString() }]); }
    }
    const evening = { wins: ev.wins.trim(), slipped: ev.slipped.trim(), firstMove: fm, taskId: fm ? taskId : null, at: new Date().toISOString(), read };
    NP.saveCheckin(today, { evening });
    toast(fm ? "Saved. Tomorrow's first move is on your list " : 'Saved ', 'success', 2000);
    if (!wantRead) return;
    setBusy('read');
    try { const r = await AI.eveningRead(evening); setRead(r); setMemo({}); NP.saveCheckin(today, { evening: { ...evening, read: r } }); }
    catch (e) { toast(e.message, 'error', 4000); }
    setBusy('');
  };

  const dayPlan = ci.dayPlan;
  const wk = weekGlance();
  // Her cycle phase shows only when she switched it on (Coach > Week & Month or Memory).
  let cyc = null;
  try { if (NC.loadProfile().cycleOn && typeof getCycleForDate === 'function') { const c = getCycleForDate(today); if (c && c.name) cyc = { phase: c.name, day: c.day }; } } catch (e) {}
  const evening = part === 'evening' || part === 'night';
  const field = { width: '100%', boxSizing: 'border-box', padding: '11px 14px', borderRadius: 14, border: `0.5px solid ${C.border}`, background: C.cream, color: C.text, fontFamily: 'inherit', fontSize: 13, outline: 'none', lineHeight: 1.5, resize: 'none' };
  const glassField = field;

  const eveningCard = (
    <CoachNight sky="evening" style={{ padding: isMobile ? 20 : 28, marginTop: 20 }}>
      <div style={{ fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 700 }}>Evening reflection</div>
      <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 19 : 24, marginTop: 8, lineHeight: 1.1 }}>Put the day <span style={{ fontStyle: 'italic', color: COACH_GOLD_LIT }}>down.</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(3, minmax(0,1fr))', gap: 12, marginTop: 18 }}>
        {[['wins', 'Wins', 'What went right, big or small'], ['slipped', 'What slipped', 'No judgment, just the truth'], ['firstMove', "Tomorrow's first move", 'One thing, first thing']].map(([k, l, ph]) => (
          <label key={k} style={{ display: 'block' }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 7 }}>{l}</div>
            <textarea rows={3} value={ev[k]} placeholder={ph} onChange={e => setEv(x => ({ ...x, [k]: e.target.value }))} style={glassField}/>
          </label>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
        <button className="coach-press" onClick={() => saveEvening(true)} disabled={busy === 'read'} style={coachBtn('gold')}>{busy === 'read' ? 'Reading your day…' : "Save + the Coach's read"}</button>
        <button className="coach-press" onClick={() => saveEvening(false)} style={coachBtn('glass')}>Just save</button>
      </div>
      {read && (
        <div className="coach-rise" style={{ marginTop: 18, padding: '16px 18px', borderRadius: 18, background: 'rgba(60,30,40,.04)', border: '0.5px solid rgba(60,30,40,.10)', display: 'flex', gap: 12 }}>
          <CoachOrb size={30}/>
          <div style={{ flex: 1, fontSize: 13, lineHeight: 1.6 }}>
            {typeof CoachText === 'function' ? <CoachText text={read.reply}/> : read.reply}
            {(read.memory || []).map((u, n) => memo[n] === 'skip' ? null : (
              <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, padding: '8px 12px', borderRadius: 12, background: 'rgba(230,199,146,.14)', fontSize: 12.5 }}>
                <span style={{ flex: 1 }}>{memo[n] === 'saved' ? 'Remembered' : 'Remember'} · <b>{NC.MEMORY_LABEL[u.field]}</b>: {u.text}</span>
                {!memo[n] && <>
                  <button onClick={() => { const r = NC.applyMemoryUpdates(NC.loadProfile(), [u]); if (r.applied.length) NC.saveProfile(r.profile); setMemo(m => ({ ...m, [n]: 'saved' })); }} style={coachBtn('gold', { height: 28, padding: '0 12px', fontSize: 11.5 })}>Save</button>
                  <button onClick={() => setMemo(m => ({ ...m, [n]: 'skip' }))} aria-label="Dismiss" style={coachBtn('glass', { height: 28, padding: '0 10px', fontSize: 11.5 })}>✕</button>
                </>}
              </div>
            ))}
          </div>
        </div>
      )}
    </CoachNight>
  );

  return (
    <div className="fade-in" style={{ maxWidth: 1180 }}>
      <CoachStyles/>
      <CoachHero sky={part} eyebrow={`${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${moon ? ' · ' + moon.label : ''}`}
        title={TODAY_GREETING[part]} accent={todayName() + '.'}
        sub={ci.morningAt ? (dayPlan && dayPlan.note) || 'You checked in. Now protect the One Thing.' : (part === 'evening' || part === 'night') ? "The day is almost done. Put it down below, and set up tomorrow's first move." : 'Sixty seconds to check in, and your Coach will shape the day with you.'}
        right={<button className="coach-press" onClick={() => openCoach({ mode: 'strategist', newThread: true, send: true, prompt: "Look at my day. What's the smartest way to spend it?" })} style={coachBtn('glass')}>Ask the Coach</button>}>
        <CoachStats items={[
          { value: ci.energy ? TODAY_ENERGY[ci.energy - 1][1] : '—', label: 'Energy' },
          { value: `${top3Saved.filter(x => x.done).length}/${top3Saved.filter(x => x.text).length || 3}`, label: 'Top 3 done' },
          { value: doneToday, label: 'Tasks done' },
          { value: `${NP.focusMinutes()}m`, label: 'Focused today' },
          { value: wk.done, label: 'Done this week' },
          { value: `${Math.round(wk.focus / 6) / 10}h`, label: 'Focus this week' },
          ...(cyc ? [{ value: cyc.phase, label: `Cycle day ${cyc.day}` }] : []),
        ]}/>
      </CoachHero>

      <TodayGlance/>

      {evening && eveningCard}

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'minmax(0,1.35fr) minmax(0,1fr)', gap: 18, marginTop: evening ? 20 : 0 }}>
        {/* Check-in */}
        {editing ? (
          <div style={todayCardStyle()} className="coach-rise">
            <div style={{ fontFamily: coachSerif, fontSize: 18, color: C.text }}>Morning check-in <span style={{ fontSize: 12.5, color: C.textMuted, fontFamily: 'inherit' }}>· 60 seconds</span></div>
            <div style={{ display: 'grid', gap: 20, marginTop: 18 }}>
              <TodayScale label="Energy" options={TODAY_ENERGY} value={energy} onPick={setEnergy}/>
              <TodayScale label="Mood" options={TODAY_MOOD} value={mood} onPick={setMood}/>
              <div>
                <div style={{ fontSize: 10.5, letterSpacing: 1.8, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700, marginBottom: 10 }}>Today's top 3</div>
                {[0, 1, 2].map(n => (
                  <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                    <span style={{ fontFamily: coachSerif, fontSize: 19, color: COACH_GOLD, width: 18, textAlign: 'center' }}>{n + 1}</span>
                    <input value={top3[n] || ''} onChange={e => setTop3(t => { const x = [...t]; x[n] = e.target.value; return x; })} placeholder={['The big one', 'The next one', 'The one that would feel good'][n]} aria-label={`Top ${n + 1}`} style={field}/>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
              <button className="coach-press" onClick={() => saveMorning(true)} disabled={busy === 'plan'} style={coachBtn('primary')}>{busy === 'plan' ? 'Shaping your day…' : 'Build my day'}</button>
              <button className="coach-press" onClick={() => saveMorning(false)} style={coachBtn('quiet')}>Just check in</button>
            </div>
          </div>
        ) : (
          <div style={todayCardStyle()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: coachSerif, fontSize: 15, color: C.text }}>Checked in</div>
                <div style={{ fontSize: 12.5, color: C.textMuted }}>{[ci.energy && `Energy: ${TODAY_ENERGY[ci.energy - 1][1]}`, ci.mood && `Mood: ${TODAY_MOOD[ci.mood - 1][1]}`].filter(Boolean).join(' · ')}</div>
              </div>
              <button onClick={() => setEditing(true)} style={coachBtn('quiet', { height: 32 })}>Edit</button>
            </div>
            <div style={{ marginTop: 14 }}>
              {top3Saved.map((x, n) => x.text ? (
                <label key={n} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderTop: n ? `0.5px solid ${C.border}` : 'none', cursor: 'pointer' }}>
                  <span style={{ fontFamily: coachSerif, fontSize: 16, color: x.done ? C.textMuted : COACH_GOLD, width: 16 }}>{n + 1}</span>
                  <span style={{ flex: 1, fontSize: 13, color: x.done ? C.textMuted : C.text, textDecoration: x.done ? 'line-through' : 'none' }}>{x.text}</span>
                  <input type="checkbox" checked={x.done} onChange={() => { const all = NP.readTop3(today); all[n] = { ...all[n], done: !all[n].done }; NC.write('nylaos_top3_' + today, all); if (!x.done) coachCelebrate(); }} style={{ width: 18, height: 18, accentColor: C.rose }}/>
                </label>
              ) : null)}
            </div>
            {!dayPlan && <button className="coach-press" onClick={() => saveMorning(true)} disabled={busy === 'plan'} style={coachBtn('soft', { marginTop: 10 })}>{busy === 'plan' ? 'Shaping your day…' : 'Build my day'}</button>}
          </div>
        )}

        {/* The One Thing */}
        <CoachNight sky="night" style={{ padding: isMobile ? 22 : 26, display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 10.5, letterSpacing: 2.2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 700 }}>The One Thing</div>
          {oneThing ? <>
            <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 20 : 23, lineHeight: 1.12, marginTop: 14, textDecoration: oneDone ? 'line-through' : 'none', opacity: oneDone ? .6 : 1 }}>{oneThing.text}</div>
            {oneThing.why && <div style={{ fontSize: 12.5, color: C.textLight, fontStyle: 'italic', marginTop: 10, lineHeight: 1.5 }}>{oneThing.why}</div>}
            <div style={{ flex: 1 }}/>
            {nextUp && (
              <div style={{ marginTop: 16, padding: '10px 14px', borderRadius: 14, background: 'rgba(60,30,40,.04)', border: '0.5px solid rgba(60,30,40,.10)', display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ flex: 1, fontSize: 12.5 }}><span style={{ color: COACH_GOLD_LIT, fontWeight: 700 }}>Next · </span>{nextUp.text}</span>
                <button className="coach-press" onClick={() => NP.saveCheckin(today, { oneThing: nextUp })} style={coachBtn('glass', { height: 30, padding: '0 12px', fontSize: 12 })}>Make it the One</button>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
              {oneThing.taskId && !oneDone && <button className="coach-press" onClick={markOneDone} style={coachBtn('gold')}>✓ Done</button>}
              {oneDone && <span style={{ ...coachBtn('gold'), cursor: 'default' }}>Done today</span>}
              <button className="coach-press" onClick={() => openCoach({ newThread: true, mode: 'accountability', prompt: `About my One Thing today, "${oneThing.text}": ` })} style={coachBtn('glass')}>I'm stuck</button>
            </div>
          </> : <>
            <div style={{ fontFamily: coachSerif, fontSize: 19, marginTop: 14, lineHeight: 1.2 }}>Nothing is pulling on you yet.</div>
            <div style={{ fontSize: 12.5, color: C.textLight, marginTop: 10, lineHeight: 1.5 }}>Give a dream a plan, or check in, and your Coach will name the one task that matters most.</div>
          </>}
        </CoachNight>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'minmax(0,1.35fr) minmax(0,1fr)', gap: 18, marginTop: 18 }}>
        {/* Day plan */}
        <div style={todayCardStyle()}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10.5, letterSpacing: 1.8, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700 }}>Your day</div>
              <div style={{ fontFamily: coachSerif, fontSize: 16, color: C.text, marginTop: 3 }}>{dayPlan ? 'Shaped around your energy' : 'Not shaped yet'}</div>
            </div>
            {dayPlan && dayPlan.blocks.length > 0 && <button className="coach-press" onClick={toCalendar} style={coachBtn('soft', { height: 34 })}>Put on my calendar</button>}
          </div>
          {dayPlan && dayPlan.blocks.length ? (
            <div style={{ position: 'relative', marginTop: 16, paddingLeft: 70 }}>
              <div style={{ position: 'absolute', left: 58, top: 6, bottom: 6, width: 1, background: `linear-gradient(${COACH_GOLD}, ${C.rose}55, transparent)` }}/>
              {dayPlan.blocks.map((b, n) => (
                <div key={n} className="coach-msg" style={{ position: 'relative', padding: '8px 0', animationDelay: `${n * 40}ms` }}>
                  <div style={{ position: 'absolute', left: -70, top: 9, width: 50, textAlign: 'right', fontFamily: coachSerif, fontSize: 13, color: C.textLight }}>{b.time}</div>
                  <div style={{ position: 'absolute', left: -16, top: 14, width: 9, height: 9, borderRadius: '50%', background: b.kind === 'focus' ? COACH_GOLD : b.kind === 'rest' ? C.lavender : C.rose }}/>
                  <div style={{ padding: '9px 14px', borderRadius: 14, background: b.kind === 'focus' ? `${COACH_GOLD}14` : C.cream, border: `0.5px solid ${C.border}`, fontSize: 13, color: C.text }}>
                    <span style={{ marginRight: 10, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 600 }}>{TODAY_KIND[b.kind]}</span>{b.text}{b.end && <span style={{ color: C.textMuted, fontSize: 12 }}> · until {b.end}</span>}
                  </div>
                </div>
              ))}
            </div>
          ) : <div style={{ fontSize: 12.5, color: C.textLight, marginTop: 12, lineHeight: 1.6 }}>Check in and tap <b>Build my day</b>. Your Coach fits your top 3 and the One Thing around today's calendar and how much energy you have.</div>}
        </div>
        <TodayFocus oneThing={oneDone ? nextUp : oneThing} dreams={NC.loadDreams()}/>
      </div>

      {!evening && eveningCard}
    </div>
  );
};
