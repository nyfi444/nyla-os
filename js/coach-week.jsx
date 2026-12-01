/* ── Life Coach: Reorganize my week / month ────────────────────────────
   Coach > Week & Month. The Coach looks at her open tasks (with their
   venture, so business work across all her companies is in it), her
   calendar, her life hubs, and, only when she switches them on:
     🌸 her cycle phase for each day (getCycleForDate + PHASE_ENERGY from
        js/energy.jsx). Only the phase name and the work it suits are sent,
        never her logs.
     🌙 the sky for each day (nylaSky.dayFacts on her own chart): moon
        phase and sign, Mercury retrograde, easy and hard transits.
   It proposes a theme for each day and specific task moves, each with a
   reason. Nothing changes until she taps Apply, and Undo puts back every
   task she has not moved again since (nylaCoachPlan.applyMoves).
   The switches are saved in her Coach memory (cycleOn, cosmicOn).
   Her separate Business OS dashboards are not readable from Nyla OS yet;
   that link is Phase 5 of the Coach plan.
   Loads before the main app script; top-level names start with week/Week. */

const WEEK_ENERGY_WORD = { create: 'creating', connect: 'connecting (pitches, calls, filming)', focus: 'deep focus', admin: 'admin', rest: 'rest' };
const weekDayName = k => new Date(k + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
const weekDayNum = k => new Date(k + 'T12:00:00').getDate();
const weekPretty = k => new Date(k + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

// One line per day about her cycle (only if she switched it on).
const weekCycleLine = (key) => {
  try {
    if (typeof getCycleForDate !== 'function') return null;
    const c = getCycleForDate(key);
    if (!c || !c.name) return null;
    const suits = (typeof PHASE_ENERGY !== 'undefined' && PHASE_ENERGY[c.name]) || [];
    return { phase: c.name, color: c.color, text: `${c.name} phase${suits.length ? ', suits ' + suits.map(k => WEEK_ENERGY_WORD[k] || k).join(' and ') : ''}` };
  } catch (e) { return null; }
};

// One line per day about the sky (only if she switched it on). Needs astronomy-engine.
const weekSkyLines = async (days) => {
  const S = window.nylaSky;
  if (!S) return {};
  try { if (!window.Astronomy && typeof loadAstronomy === 'function') await loadAstronomy(); } catch (e) { return {}; }
  const A = window.Astronomy; if (!A) return {};
  const natal = typeof ct_natal === 'function' ? ct_natal() : null;
  const out = {};
  days.forEach(k => {
    try {
      const s = new Date(k + 'T00:00:00'), e = new Date(k + 'T23:59:59');
      const f = S.dayFacts(A, s, e, natal || {});
      const bits = [`${f.phaseEmoji} ${f.phaseName}`, `Moon in ${S.SIGNS[f.moonSign]}`];
      if (f.mercuryRx) bits.push('Mercury retrograde');
      if (Array.isArray(f.easy) && f.easy.length) bits.push(`${f.easy.length} easy transit${f.easy.length === 1 ? '' : 's'}`);
      if (Array.isArray(f.hard) && f.hard.length) bits.push(`${f.hard.length} tense transit${f.hard.length === 1 ? '' : 's'}`);
      out[k] = { emoji: f.phaseEmoji, text: bits.join(', ') };
    } catch (e) {}
  });
  return out;
};

const WeekSwitch = ({ on, onClick, children }) => (
  <button className="coach-press" onClick={onClick} role="switch" aria-checked={on}
    style={{ display: 'inline-flex', alignItems: 'center', gap: 9, height: 36, padding: '0 14px 0 6px', borderRadius: 18, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
      border: `0.5px solid ${on ? COACH_GOLD_LIT : 'rgba(255,255,255,.25)'}`, background: on ? 'rgba(230,199,146,.16)' : 'rgba(255,255,255,.06)', color: COACH_INK_ON_DARK }}>
    <span style={{ width: 34, height: 22, borderRadius: 11, background: on ? `linear-gradient(135deg, #f4dcae, ${COACH_GOLD_LIT})` : 'rgba(255,255,255,.2)', position: 'relative', transition: 'background .2s' }}>
      <span style={{ position: 'absolute', top: 3, left: on ? 15 : 3, width: 16, height: 16, borderRadius: '50%', background: on ? COACH_PLUM : '#fff', transition: 'left .2s' }}/>
    </span>{children}
  </button>
);

const CoachWeek = () => {
  const NC = window.nylaCoach, NP = window.nylaCoachPlan, AI = window.nylaCoachAI;
  useCoachRev();
  const isMobile = useIsMobile();
  const profile = NC.loadProfile();
  const [range, setRange] = React.useState('week');
  const [busy, setBusy] = React.useState(false);
  const [res, setRes] = React.useState(null);
  const [pick, setPick] = React.useState([]);
  const [undo, setUndo] = React.useState(null);
  const [sky, setSky] = React.useState({});
  const today = NC.dateKey();
  const n = range === 'week' ? 7 : 30;
  const days = NP.rangeDays(today, n);
  const start = days[0], end = days[days.length - 1];
  const setPref = (k, v) => NC.saveProfile({ ...NC.loadProfile(), [k]: v });

  React.useEffect(() => { let live = true; if (profile.cosmicOn) weekSkyLines(days).then(s => { if (live) setSky(s); }); else setSky({}); return () => { live = false; }; }, [profile.cosmicOn, range]);

  const tasks = NC.read(NC.KEYS.tasks, []);
  const dueOn = k => tasks.filter(t => !t.done && t.source !== 'calendar' && t.calendarDate === k).length;
  const eventsOn = k => NC.read(NC.KEYS.events, []).filter(e => e.date === k).length;

  const run = async () => {
    setBusy(true); setRes(null); setUndo(null);
    try {
      const movable = NP.movableTasks(start, end).map(t => ({ ...t, energy: typeof taskEnergy === 'function' ? taskEnergy(t) : null }));
      const dayInfo = days.map(k => ({ date: k, weekday: weekDayName(k), cycle: profile.cycleOn ? (weekCycleLine(k) || {}).text : null, sky: profile.cosmicOn && sky[k] ? sky[k].text : null }));
      const r = await AI.reorganize({ range, start, end, days: dayInfo, tasks: movable });
      setRes(r); setPick(r.moves.map(() => true));
    } catch (e) { toast(e.message, 'error', 4000); }
    setBusy(false);
  };
  const apply = () => {
    const moves = res.moves.filter((_, i) => pick[i]);
    const u = NP.applyMoves(moves);
    setUndo(() => u);
    coachCelebrate(`${moves.length} task${moves.length === 1 ? '' : 's'} moved. Your ${range} has a shape ✦`);
  };
  const themeOf = k => res && res.days.find(d => d.date === k);
  const chosen = pick.filter(Boolean).length;
  const shownDays = range === 'week' ? days : days.filter((k, i) => i === 0 || new Date(k + 'T12:00:00').getDay() === 1);

  return (
    <div className="fade-in" style={{ maxWidth: 1240 }}>
      <CoachStyles/>
      <CoachHero eyebrow="🗓️ Week & Month" title="Reorganize my" accent={range === 'week' ? 'week.' : 'month.'}
        sub="Your Coach reshapes your tasks across school and every venture, around your calendar, your energy and, if you want, your cycle and the sky. You approve every move.">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 22 }}>
          <CoachChip dark active={range === 'week'} onClick={() => { setRange('week'); setRes(null); }}>This week</CoachChip>
          <CoachChip dark active={range === 'month'} onClick={() => { setRange('month'); setRes(null); }}>Next 30 days</CoachChip>
          <span style={{ width: 8 }}/>
          <WeekSwitch on={profile.cycleOn} onClick={() => setPref('cycleOn', !profile.cycleOn)}>🌸 Use my cycle</WeekSwitch>
          <WeekSwitch on={profile.cosmicOn} onClick={() => setPref('cosmicOn', !profile.cosmicOn)}>🌙 Use the sky</WeekSwitch>
          <span style={{ flex: 1 }}/>
          <button className="coach-press" onClick={run} disabled={busy} style={coachBtn('gold')}>{busy ? 'Thinking it through…' : res ? '✦ Try again' : `✦ Reorganize my ${range}`}</button>
        </div>
      </CoachHero>

      {/* The days */}
      <div className="no-scrollbar" style={{ display: 'grid', gridAutoFlow: isMobile ? 'column' : undefined, gridAutoColumns: isMobile ? '132px' : undefined,
        gridTemplateColumns: isMobile ? undefined : `repeat(${shownDays.length}, minmax(0,1fr))`, gap: 10, overflowX: isMobile ? 'auto' : 'visible', paddingBottom: 4 }}>
        {shownDays.map((k, i) => {
          const c = profile.cycleOn ? weekCycleLine(k) : null;
          const t = themeOf(k);
          const isToday = k === today;
          const incoming = res ? res.moves.filter((m, j) => pick[j] && m.to === k).length : 0;
          return (
            <div key={k} className="coach-rise" style={{ animationDelay: `${i * 35}ms`, borderRadius: 20, padding: '14px 12px', minHeight: 170, display: 'flex', flexDirection: 'column', gap: 6,
              background: isToday ? `linear-gradient(${C.card},${C.card}) padding-box, ${coachHalo()} border-box` : C.card, border: isToday ? '1.5px solid transparent' : `0.5px solid ${C.border}` }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 10.5, letterSpacing: 1.4, textTransform: 'uppercase', color: isToday ? C.rose : C.textMuted, fontWeight: 700 }}>{range === 'week' ? weekDayName(k) : 'Week of'}</span>
                <span style={{ fontSize: 15 }}>{sky[k] ? sky[k].emoji : ''}</span>
              </div>
              <div style={{ fontFamily: coachSerif, fontSize: 30, color: C.text, lineHeight: 1 }}>{range === 'week' ? weekDayNum(k) : weekPretty(k).replace(/^\w+, /, '')}</div>
              {c && <span style={{ alignSelf: 'flex-start', fontSize: 10.5, padding: '3px 8px', borderRadius: 10, background: `${c.color}1f`, color: c.color, fontWeight: 700 }}>🌸 {c.phase}</span>}
              {t ? <div style={{ marginTop: 4, padding: '8px 10px', borderRadius: 12, background: `${COACH_GOLD}14`, fontSize: 12.5, color: C.text, lineHeight: 1.35 }}><span style={{ fontSize: 16, marginRight: 4 }}>{t.emoji}</span><b>{t.theme}</b>{t.note && <div style={{ fontSize: 11.5, color: C.textLight, marginTop: 3, fontWeight: 400 }}>{t.note}</div>}</div>
                : <div style={{ flex: 1 }}/>}
              <div style={{ marginTop: 'auto', fontSize: 11.5, color: C.textMuted }}>{range === 'week' ? `${dueOn(k)} tasks · ${eventsOn(k)} events` : ''}{incoming ? <span style={{ color: COACH_GOLD, fontWeight: 700 }}> · +{incoming}</span> : null}</div>
            </div>
          );
        })}
      </div>

      {busy && (
        <div className="coach-rise" style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 22, padding: '18px 22px', borderRadius: 20, background: C.card, border: `0.5px solid ${C.border}` }}>
          <CoachOrb size={36} busy/>
          <div style={{ fontSize: 14, color: C.textLight }}>Weighing deadlines, classes, every venture{profile.cycleOn ? ', your cycle' : ''}{profile.cosmicOn ? ', the sky' : ''}…</div>
        </div>
      )}

      {res && (
        <div className="coach-rise">
          {res.strategy && (
            <div style={{ marginTop: 24, padding: '22px 26px', borderRadius: 24, background: `radial-gradient(90% 120% at 0% 0%, ${C.pink}40, transparent 60%), ${C.card}`, border: `0.5px solid ${C.border}` }}>
              <div style={{ fontSize: 10.5, letterSpacing: 1.8, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700 }}>✦ The strategy</div>
              <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 19 : 22, color: C.text, lineHeight: 1.45, marginTop: 8, fontStyle: 'italic' }}>{res.strategy}</div>
              {res.protect.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 14 }}>{res.protect.map((p, i) => <span key={i} style={{ fontSize: 12, padding: '5px 11px', borderRadius: 12, background: `${C.lavender}40`, color: C.text }}>🛡️ {p}</span>)}</div>}
            </div>
          )}

          <CoachSection eyebrow={`${res.moves.length} suggested move${res.moves.length === 1 ? '' : 's'}`} title="What moves, and why"
            right={res.moves.length > 0 && (undo
              ? <button className="coach-press" onClick={() => { undo(); setUndo(null); toast('Moves taken back', 'info', 1500); }} style={coachBtn('quiet')}>Undo</button>
              : <button className="coach-press" onClick={apply} disabled={!chosen} style={coachBtn('primary', { opacity: chosen ? 1 : .5 })}>✦ Apply {chosen} move{chosen === 1 ? '' : 's'}</button>)}>
            {res.moves.length === 0 ? <div style={{ fontSize: 14, color: C.textLight }}>Your Coach would leave your tasks where they are. The themes above are the plan.</div> : (
              <div style={{ display: 'grid', gap: 8 }}>
                {res.moves.map((m, i) => (
                  <label key={m.taskId} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', borderRadius: 16, background: C.card, border: `0.5px solid ${pick[i] ? COACH_GOLD + '88' : C.border}`, cursor: undo ? 'default' : 'pointer', opacity: pick[i] ? 1 : .55 }}>
                    <input type="checkbox" checked={!!pick[i]} disabled={!!undo} onChange={() => setPick(p => p.map((v, j) => (j === i ? !v : v)))} style={{ width: 18, height: 18, accentColor: C.rose }}/>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14.5, color: C.text }}>{m.text}{m.venture && <span style={{ marginLeft: 8, fontSize: 11, padding: '2px 8px', borderRadius: 10, background: `${C.accent}18`, color: C.accent, fontWeight: 600 }}>💼 {m.venture}</span>}</div>
                      {m.why && <div style={{ fontSize: 12.5, color: C.textLight, marginTop: 3, fontStyle: 'italic' }}>{m.why}</div>}
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12.5, whiteSpace: 'nowrap' }}>
                      <span style={{ color: C.textMuted, textDecoration: m.from ? 'line-through' : 'none' }}>{m.from ? weekPretty(m.from) : 'No date'}</span>
                      <span style={{ color: COACH_GOLD, margin: '0 6px' }}>→</span>
                      <b style={{ color: C.text }}>{weekPretty(m.to)}</b>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </CoachSection>
        </div>
      )}

      <div style={{ marginTop: 26, fontSize: 12, color: C.textMuted, lineHeight: 1.6 }}>
        Business tasks here are the ones in Nyla OS (with their venture). Your separate Business OS dashboards aren't connected yet; that link comes in a later phase of the Coach, once you say yes.
      </div>
    </div>
  );
};
