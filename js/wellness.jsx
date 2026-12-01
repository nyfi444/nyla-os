/* ── Wellness & Rituals (Nov 30, 2026) ────────────────────────────────────
   Sleep, movement, energy, mood, water, and her morning and evening rituals.
   Today's energy (with her cycle phase) shapes a suggested order for the
   day's tasks, and the coach reads it through window.nylaHubs.wellness.
   Habits stay in Lists & Habits; this page links there, it doesn't copy them.

   Exports
     WellnessPanel({ sub })     sub: 'Today' | 'Rituals' | 'Trends'
     window.nylaHubs.wellness   { context(), today() }
       today() → { energy: 1-5|null, sleepHours, movedMinutes, mood, phase }

   Storage
     nylaos_wellness_log  { 'YYYY-MM-DD': { sleepHours, sleepQuality 1-5,
                            movement:[{ kind, minutes }], energy 1-5, mood (emoji),
                            water (glasses), note, rituals:{ [ritualId]: true } } }
     nylaos_rituals       { morning:[{ id, text }], evening:[{ id, text }] }
                          (gentle defaults are saved the first time the page opens)

   The plan card only suggests an order. It never changes her saved tasks.

   Loads before the main script (after js/hubs-core.js): the top level only
   defines things. Every top-level name is prefixed wel_ / Wel. */

const WEL_LOG_KEY = 'nylaos_wellness_log';
const WEL_RIT_KEY = 'nylaos_rituals';
const WEL_ENERGY = [[1, '🪫', 'Drained'], [2, '😮‍💨', 'Low'], [3, '🙂', 'Steady'], [4, '✨', 'Good'], [5, '⚡', 'Lit up']];
const WEL_MOODS = ['🥰', '😊', '😌', '😐', '😔', '😤', '😰', '🥱'];
const WEL_MOVES = ['Walk', 'Pilates', 'Yoga', 'Strength', 'Dance', 'Run', 'Stretch', 'Other'];
const WEL_DEFAULT_RITUALS = {
  morning: [{ id: 'm1', text: 'Glass of water before my phone' }, { id: 'm2', text: 'Stretch or move for 5 minutes' }, { id: 'm3', text: 'Set my top 3 for today' }, { id: 'm4', text: 'Skincare + get ready slowly' }],
  evening: [{ id: 'e1', text: 'Tidy my space for tomorrow' }, { id: 'e2', text: 'Write 3 things I’m grateful for' }, { id: 'e3', text: 'Phone away by bedtime' }, { id: 'e4', text: 'Skincare + wind down' }],
};

// ── Data ─────────────────────────────────────────────────────────────────
const wel_obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
const wel_log = () => wel_obj(hub_read(WEL_LOG_KEY, {})) || {};
const wel_day = (log, key) => wel_obj(log[key]) || {};
const wel_rituals = () => {
  const r = wel_obj(hub_read(WEL_RIT_KEY, null));
  if (!r) return WEL_DEFAULT_RITUALS;
  const clean = l => (Array.isArray(l) ? l : []).filter(x => x && x.id != null && typeof x.text === 'string');
  return { morning: clean(r.morning), evening: clean(r.evening) };
};
const wel_patchDay = (key, fn) => {
  const raw = hub_read(WEL_LOG_KEY, {});
  if (!wel_obj(raw)) { try { toast('Could not read your wellness log, so nothing was changed.', 'error', 4000); } catch (e) {} return false; }
  const next = { ...raw, [key]: { ...fn(wel_day(raw, key)), updated: new Date().toISOString() } };
  return hub_write(WEL_LOG_KEY, next);
};
const wel_moved = d => (Array.isArray(d.movement) ? d.movement : []).reduce((s, m) => s + (Number(m.minutes) || 0), 0);
const wel_phase = () => { try { const c = typeof getCycleForDate === 'function' ? getCycleForDate(new Date()) : null; return c && c.name ? c.name : null; } catch (e) { return null; } };
const wel_num = v => v === '' || v == null || !isFinite(Number(v)) ? null : Number(v);
// Days in a row (ending today, or yesterday if today isn't finished yet) with every ritual in the list done.
const wel_streak = (log, list) => {
  if (!list.length) return 0;
  const all = key => { const r = wel_day(log, key).rituals || {}; return list.every(x => r[x.id]); };
  let key = hub_today(); if (!all(key)) key = hub_addDays(key, -1);
  let n = 0; while (n < 400 && all(key)) { n++; key = hub_addDays(key, -1); }
  return n;
};
// Suggested order for today's open tasks. Suggestion only.
const wel_plan = (energy, phase) => {
  let tasks = [];
  try { tasks = JSON.parse(localStorage.getItem('nylaos_tasks') || '[]'); } catch (e) { tasks = []; }
  if (!Array.isArray(tasks)) tasks = [];
  const today = hub_today();
  const open = tasks.filter(t => t && !t.done && t.source !== 'calendar' && t.calendarDate && t.calendarDate <= today);
  const kind = t => { try { return typeof taskEnergy === 'function' ? taskEnergy(t) : null; } catch (e) { return null; } };
  const low = energy != null ? energy <= 2 : (phase === 'Menstrual' || phase === 'Luteal');
  const high = energy != null && energy >= 4;
  const rank = low ? { rest: 0, admin: 1, focus: 2, create: 3, connect: 4 } : high ? { create: 0, connect: 1, focus: 2, admin: 3, rest: 4 } : null;
  const list = open.map((t, i) => [t, i]);
  if (rank) list.sort((a, b) => ((rank[kind(a[0])] ?? 2.5) - (rank[kind(b[0])] ?? 2.5)) || (a[1] - b[1]));
  return { tasks: list.map(x => x[0]), low, high };
};
const wel_planLine = (energy, phase) => {
  if (energy != null && energy <= 2) return 'Low battery today. Start with the gentle, admin and rest-friendly things, and give yourself permission to move the big stuff.';
  if (energy != null && energy >= 4) return 'You’ve got real energy today. Lead with the creative, deep-focus and connecting work while it lasts.';
  if (energy == null && (phase === 'Menstrual' || phase === 'Luteal')) return `It's your ${phase.toLowerCase()} phase, so lighter, steadier work first. Log your energy for a sharper plan.`;
  if (energy == null) return 'Log how your energy feels and this turns into a plan for your day.';
  return 'Steady energy. Your tasks stay in the order you set, one at a time.';
};

const useWelData = () => {
  const read = () => ({ log: wel_log(), rituals: wel_rituals() });
  const [data, setData] = React.useState(read);
  React.useEffect(() => {
    const re = () => setData(read());
    window.addEventListener('nyla-hub-changed', re); window.addEventListener('nyla:data-changed', re); window.addEventListener('nyla-tasks-changed', re); window.addEventListener('storage', re);
    return () => { window.removeEventListener('nyla-hub-changed', re); window.removeEventListener('nyla:data-changed', re); window.removeEventListener('nyla-tasks-changed', re); window.removeEventListener('storage', re); };
  }, []);
  return [data, () => setData(read())];
};

window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.wellness = {
  today() {
    const d = wel_day(wel_log(), hub_today());
    return { energy: wel_num(d.energy), sleepHours: wel_num(d.sleepHours), movedMinutes: wel_moved(d), mood: d.mood || null, phase: wel_phase() };
  },
  context() {
    const t = this.today();
    const bits = [];
    if (t.energy != null) bits.push(`energy ${t.energy}/5 (${(WEL_ENERGY.find(e => e[0] === t.energy) || [])[2] || ''})`);
    if (t.sleepHours != null) bits.push(`slept ${t.sleepHours}h`);
    if (t.movedMinutes) bits.push(`moved ${t.movedMinutes} min`);
    if (t.mood) bits.push(`mood ${t.mood}`);
    if (t.phase) bits.push(`${t.phase} phase`);
    if (!bits.length) return '';
    const lines = [`Wellness today: ${bits.join(', ')}.`];
    if (t.energy != null && t.energy <= 2) lines.push('Her energy is low today: plan lighter, gentler work first.');
    if (t.energy != null && t.energy >= 4) lines.push('Her energy is high today: lead with creative, deep or connecting work.');
    return lines.join('\n');
  },
};

// ── Small pieces ─────────────────────────────────────────────────────────
// The look comes from js/hub-ui.jsx (HubHero, HubStats, HubSection, HubEmpty, HubChip).
const wel_mood = () => (typeof HUB_MOODS !== 'undefined' && HUB_MOODS.wellness) || { a: '#79ab8e', b: '#b69be6', glow: '#c6e3cf' };
const wel_field = () => ({ padding: '8px 10px', borderRadius: 12, border: `0.5px solid ${C.border}`, background: C.pinkLight, color: C.text, fontSize: 13.5, fontFamily: 'inherit', minWidth: 0, boxSizing: 'border-box' });
const wel_btn = primary => {
  const m = wel_mood();
  return { padding: '8px 14px', borderRadius: 14, border: primary ? 'none' : `0.5px solid ${m.a}55`, background: primary ? `linear-gradient(135deg, ${m.a}, ${m.b})` : C.card,
    color: primary ? '#fff' : C.rose, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', fontWeight: primary ? 500 : 400, boxShadow: primary ? `0 6px 16px ${m.a}40` : 'none' };
};
const wel_go = (nav, sub) => window._navigateTo && window._navigateTo(nav, sub);
const WEL_PHASE_LINE = {
  Menstrual: 'Menstrual phase · rest is productive today',
  Follicular: 'Follicular phase · fresh energy for new things',
  Ovulation: 'Ovulation · your most magnetic, connecting days',
  Luteal: 'Luteal phase · go gentle and finish things',
};

// One ritual step: a soft pill that fills with the wellness gradient when done.
const WelRitualList = ({ which, list, done, onToggle }) => {
  const m = wel_mood();
  return (
    <div style={{ display: 'grid', gap: 7 }}>
      {!list.length && <div style={{ fontSize: 12.5, color: C.textMuted }}>No {which} ritual yet. Add steps under Rituals.</div>}
      {list.map(r => {
        const on = !!done[r.id];
        return (
          <button key={r.id} onClick={() => onToggle(r.id)} aria-pressed={on} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 16, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
            border: `0.5px solid ${on ? 'transparent' : `${m.a}40`}`, transition: 'all .2s ease',
            background: on ? `linear-gradient(120deg, ${m.a}, ${m.b})` : (hub_isDark() ? 'rgba(255,255,255,.04)' : `${m.a}0c`),
            boxShadow: on ? `0 8px 18px ${m.a}38` : 'none' }}>
            <span style={{ width: 20, height: 20, borderRadius: 10, flexShrink: 0, display: 'grid', placeItems: 'center', fontSize: 11,
              background: on ? 'rgba(255,255,255,.9)' : 'transparent', border: on ? 'none' : `1.5px solid ${m.a}88`, color: m.a }}>{on ? '✓' : ''}</span>
            <span style={{ fontSize: 13, color: on ? '#fff' : C.text, fontWeight: on ? 500 : 400 }}>{r.text}</span>
          </button>
        );
      })}
    </div>
  );
};

const WelBars = ({ values, max, color, unit, keys }) => {
  const m = wel_mood(), c = color || m.a;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 84, backgroundImage: `linear-gradient(${m.a}12 1px, transparent 1px)`, backgroundSize: '100% 25%' }}>
        {values.map((v, i) => <div key={keys[i]} title={`${hub_fmt(keys[i])}: ${v == null ? '—' : `${v}${unit}`}`} style={{ flex: 1, minWidth: 0, height: `${v ? Math.max(5, v / max * 100) : 0}%`, borderRadius: '6px 6px 3px 3px',
          background: v ? `linear-gradient(180deg, ${c}, ${c}88)` : 'transparent', opacity: i === values.length - 1 ? 1 : .8, boxShadow: v && i === values.length - 1 ? `0 4px 10px ${c}55` : 'none' }} />)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: C.textMuted, marginTop: 5 }}><span>{hub_fmt(keys[0])}</span><span>today</span></div>
    </div>
  );
};

// ── Today ────────────────────────────────────────────────────────────────
const WelToday = () => {
  const [{ log, rituals }, refresh] = useWelData();
  const today = hub_today();
  const d = wel_day(log, today);
  const phase = wel_phase();
  const energy = wel_num(d.energy);
  const m = wel_mood();
  const [moveKind, setMoveKind] = React.useState(WEL_MOVES[0]);
  const [moveMin, setMoveMin] = React.useState('');
  const moveRef = React.useRef(null);
  React.useEffect(() => { if (!wel_obj(hub_read(WEL_RIT_KEY, null))) hub_write(WEL_RIT_KEY, WEL_DEFAULT_RITUALS); }, []);
  const patch = fn => { if (wel_patchDay(today, fn)) refresh(); };
  const set = (k, v) => patch(x => ({ ...x, [k]: v }));
  const toggleRitual = id => patch(x => ({ ...x, rituals: { ...(x.rituals || {}), [id]: !(x.rituals || {})[id] } }));
  const addMove = () => {
    const mins = Math.round(Number(moveMin));
    if (!mins || mins < 1) { toast('How many minutes?', 'info', 1600); return; }
    patch(x => ({ ...x, movement: [...(Array.isArray(x.movement) ? x.movement : []), { kind: moveKind, minutes: mins }] }));
    setMoveMin(''); toast('Movement logged 💪', 'success', 1200);
  };
  const plan = wel_plan(energy, phase);
  const morningFirst = new Date().getHours() < 14;
  const blocks = [['morning', '🌅', 'Morning ritual'], ['evening', '🌙', 'Evening ritual']];
  if (!morningFirst) blocks.reverse();
  const moves = Array.isArray(d.movement) ? d.movement : [];
  const eInfo = WEL_ENERGY.find(e => e[0] === energy);
  const ritualAll = [...(rituals.morning || []), ...(rituals.evening || [])];
  const ritualDone = ritualAll.filter(r => (d.rituals || {})[r.id]).length;
  const line = energy != null && energy <= 2 ? `${eInfo[2]} today · be soft with yourself` : phase && WEL_PHASE_LINE[phase] ? WEL_PHASE_LINE[phase]
    : energy != null && energy >= 4 ? `${eInfo[2]} · a good day to lead with the big things` : 'Check in with your body and the day plans itself around you';
  return (
    <div>
      <HubHero hub="wellness" eyebrow={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} title="Wellness" line={line}
        chips={[phase ? { text: `🌙 ${phase} phase`, onClick: () => wel_go('period', 'Cycle Overview') } : null,
          { text: eInfo ? `${eInfo[1]} ${eInfo[2]} energy` : '⚡ energy not logged' },
          { text: d.sleepHours != null ? `😴 ${d.sleepHours}h sleep` : '😴 sleep not logged' },
          wel_moved(d) ? { text: `💪 ${wel_moved(d)} min moved` } : null]}
        actions={[{ label: '🔥 Habits', onClick: () => wel_go('lists', 'Habits') }, { label: '📈 Trends', onClick: () => wel_go('wellness', 'Trends') }]} />

      {/* The plan sits right under the hero: the day shaped around her energy. */}
      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 22, padding: '18px 20px', marginBottom: 16, color: '#fff',
        background: `linear-gradient(130deg, ${m.a} 0%, ${m.b} 100%)`, boxShadow: `0 16px 34px ${m.a}45` }}>
        <div style={{ position: 'absolute', right: -14, top: -18, fontSize: 90, opacity: .2, transform: 'rotate(-10deg)', pointerEvents: 'none' }}>☀</div>
        <div style={{ position: 'relative' }}>
          <div style={{ fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', opacity: .9 }}>Plan for your energy</div>
          <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 19, lineHeight: 1.35, margin: '4px 0 12px', maxWidth: 620 }}>{wel_planLine(energy, phase)}</div>
          {!plan.tasks.length && <div style={{ fontSize: 13, opacity: .92 }}>Nothing due today. Enjoy the room to breathe 🌸</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 7 }}>
            {plan.tasks.slice(0, 6).map((t, i) => {
              const k = (() => { try { return typeof taskEnergy === 'function' ? taskEnergy(t) : null; } catch (e) { return null; } })();
              const lbl = k && typeof energyLabel === 'function' ? energyLabel(k) : '';
              return (
                <div key={t.id ?? i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 11px', borderRadius: 14, background: 'rgba(255,255,255,.2)', border: '0.5px solid rgba(255,255,255,.35)', backdropFilter: 'blur(6px)', fontSize: 13, minWidth: 0 }}>
                  <span style={{ width: 22, height: 22, borderRadius: 11, background: 'rgba(255,255,255,.92)', color: m.a, display: 'grid', placeItems: 'center', fontSize: 11.5, fontWeight: 600, flexShrink: 0 }}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.text}</span>
                  {lbl && <span style={{ fontSize: 10.5, opacity: .9, flexShrink: 0 }}>{lbl}</span>}
                </div>
              );
            })}
          </div>
          {plan.tasks.length > 6 && <div style={{ fontSize: 12, opacity: .9, marginTop: 8 }}>+ {plan.tasks.length - 6} more</div>}
          {!!plan.tasks.length && <div style={{ fontSize: 11, opacity: .8, marginTop: 10 }}>A suggestion only. Your task list keeps its own order.</div>}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, alignItems: 'start' }}>
        <div style={{ display: 'grid', alignContent: 'start' }}>
          <HubSection hub="wellness" emoji="⚡" title="How’s your energy?" sub={eInfo ? `${eInfo[2]} · tap again to clear` : 'pick the one that feels true'}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 7 }}>
              {WEL_ENERGY.map(([n, emo, label]) => {
                const on = energy === n;
                return (
                  <button key={n} onClick={() => set('energy', on ? null : n)} aria-pressed={on} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '12px 4px 9px', borderRadius: 18, cursor: 'pointer', fontFamily: 'inherit', minWidth: 0, transition: 'all .2s ease',
                    border: `0.5px solid ${on ? 'transparent' : `${m.a}33`}`, transform: on ? 'translateY(-2px)' : 'none',
                    background: on ? `linear-gradient(150deg, ${m.a}, ${m.b})` : (hub_isDark() ? 'rgba(255,255,255,.04)' : `${m.a}0a`),
                    boxShadow: on ? `0 0 0 4px ${m.glow}88, 0 10px 22px ${m.a}55` : 'none' }}>
                    <span style={{ fontSize: 28, lineHeight: 1, filter: on ? 'drop-shadow(0 3px 6px rgba(0,0,0,.18))' : 'none' }}>{emo}</span>
                    <span style={{ fontSize: 10.5, color: on ? '#fff' : C.textLight, fontWeight: on ? 600 : 400 }}>{label}</span>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 16 }}><FieldLabel>Mood</FieldLabel>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{WEL_MOODS.map(mo => {
                const on = d.mood === mo;
                return <button key={mo} onClick={() => set('mood', on ? null : mo)} aria-pressed={on} style={{ fontSize: 20, width: 42, height: 42, borderRadius: 14, cursor: 'pointer', transition: 'all .15s',
                  border: `0.5px solid ${on ? m.a : `${m.a}30`}`, background: on ? `${m.a}26` : 'transparent', boxShadow: on ? `0 0 0 3px ${m.glow}88` : 'none' }}>{mo}</button>;
              })}</div>
            </div>
          </HubSection>
          <HubSection hub="wellness" emoji="😴" title="Sleep & water" sub={d.sleepHours != null ? `${d.sleepHours} hours last night` : 'how did you sleep?'}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, alignItems: 'end' }}>
              <div><FieldLabel>Hours slept</FieldLabel><input key={`s${d.sleepHours}`} defaultValue={d.sleepHours ?? ''} inputMode="decimal" placeholder="7.5" onBlur={e => { const v = wel_num(e.target.value); if (v !== wel_num(d.sleepHours) && (v == null || (v >= 0 && v <= 24))) set('sleepHours', v); }} style={{ ...wel_field(), width: '100%', fontFamily: "'DM Serif Display',serif", fontSize: 17 }} /></div>
              <div><FieldLabel>Sleep quality</FieldLabel>
                <div style={{ display: 'flex', gap: 2 }}>{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => set('sleepQuality', d.sleepQuality === n ? null : n)} aria-label={`${n} of 5`} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 20, padding: 2, transition: 'all .15s', opacity: (d.sleepQuality || 0) >= n ? 1 : .25, transform: (d.sleepQuality || 0) >= n ? 'scale(1.06)' : 'none' }}>🌙</button>)}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap', padding: '10px 12px', borderRadius: 14, background: `${m.b}12` }}>
              <span style={{ fontSize: 12, color: C.textLight, fontWeight: 600 }}>WATER</span>
              <button onClick={() => set('water', Math.max(0, (Number(d.water) || 0) - 1))} style={{ ...wel_btn(), padding: '5px 12px' }} aria-label="One less glass">−</button>
              <span style={{ flex: 1, fontSize: 17, color: C.text, minWidth: 70, textAlign: 'center', letterSpacing: 1 }}>{'💧'.repeat(Math.min(Number(d.water) || 0, 8))}{(Number(d.water) || 0) > 8 ? ` ${d.water}` : ''}{!d.water && <span style={{ fontSize: 12, color: C.textMuted, letterSpacing: 0 }}>0 glasses</span>}</span>
              <button onClick={() => set('water', (Number(d.water) || 0) + 1)} style={{ ...wel_btn(true), padding: '5px 12px' }} aria-label="One more glass">+</button>
            </div>
          </HubSection>
          <HubSection hub="wellness" emoji="💪" title="Movement" sub={wel_moved(d) ? `${wel_moved(d)} minutes today` : 'any movement counts'}>
            {!moves.length && <HubEmpty hub="wellness" emoji="💪" title="No movement yet today" text="Pick one to start, then add the minutes." starters={WEL_MOVES.slice(0, 6)}
              onStarter={k => { setMoveKind(k); setTimeout(() => { try { moveRef.current && moveRef.current.focus(); } catch (e) {} }, 0); }} />}
            {moves.map((mv, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: C.text, padding: '8px 12px', marginBottom: 6, borderRadius: 14, background: `${m.a}12` }}>
                <span style={{ flex: 1 }}>{mv.kind}</span><span style={{ fontWeight: 500 }}>{mv.minutes} min</span>
                <button onClick={() => patch(x => ({ ...x, movement: (x.movement || []).filter((_, j) => j !== i) }))} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Remove">✕</button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '10px 0 8px' }}>
              {WEL_MOVES.map(k => <HubChip key={k} hub="wellness" active={moveKind === k} onClick={() => setMoveKind(k)}>{k}</HubChip>)}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 6 }}>
              <input ref={moveRef} value={moveMin} onChange={e => setMoveMin(e.target.value)} onKeyDown={e => e.key === 'Enter' && addMove()} inputMode="numeric" placeholder={`Minutes of ${moveKind.toLowerCase()}`} style={wel_field()} />
              <button onClick={addMove} style={wel_btn(true)}>Add</button>
            </div>
          </HubSection>
        </div>
        <div style={{ display: 'grid', alignContent: 'start' }}>
          <HubStats hub="wellness" items={[
            { label: 'Rituals done', emoji: '🕯', value: `${ritualDone}/${ritualAll.length}`, pct: ritualAll.length ? ritualDone / ritualAll.length * 100 : 0, onClick: () => wel_go('wellness', 'Rituals') },
            { label: 'Water', emoji: '💧', value: `${Number(d.water) || 0}`, sub: 'glasses', pct: Math.min(100, (Number(d.water) || 0) / 8 * 100) },
          ]} />
          {blocks.map(([which, emo, title]) => {
            const list = rituals[which] || [], done = d.rituals || {};
            const n = list.filter(r => done[r.id]).length;
            return (
              <HubSection key={which} hub="wellness" emoji={emo} title={title}
                sub={list.length ? (n === list.length ? 'all done ✨' : `${n} of ${list.length} done`) : 'no steps yet'}
                right={list.length ? <span className="glass-chip" style={{ color: n === list.length ? m.a : undefined }}>{Math.round(n / list.length * 100)}%</span> : null}>
                <WelRitualList which={which} list={list} done={done} onToggle={toggleRitual} />
              </HubSection>
            );
          })}
          <HubSection hub="wellness" emoji="📝" title="A note for today" sub="for future you">
            <TextArea key={`n${today}${d.note ? 1 : 0}`} defaultValue={d.note || ''} height={80} placeholder="How does your body feel? Anything worth remembering?" onBlur={e => { if ((e.target.value || '') !== (d.note || '')) set('note', e.target.value); }} />
          </HubSection>
        </div>
      </div>
    </div>
  );
};

// ── Rituals ──────────────────────────────────────────────────────────────
const WEL_RITUAL_IDEAS = {
  morning: ['Sunlight for 5 minutes', 'Journal one page', 'Read my affirmation', 'Make my bed', 'Breakfast with no phone'],
  evening: ['Read 10 pages', 'Plan tomorrow’s top 3', 'Herbal tea', 'Stretch for 10 minutes', 'Lay out tomorrow’s outfit'],
};
const WelRituals = () => {
  const [{ log, rituals }, refresh] = useWelData();
  const [drafts, setDrafts] = React.useState({ morning: '', evening: '' });
  const m = wel_mood();
  const save = next => { if (hub_write(WEL_RIT_KEY, next)) refresh(); };
  const add = which => {
    const text = drafts[which].trim(); if (!text) return;
    save({ ...rituals, [which]: [...rituals[which], { id: hub_id(), text }] }); setDrafts(x => ({ ...x, [which]: '' }));
  };
  const move = (which, i, dir) => { const l = [...rituals[which]]; const j = i + dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; save({ ...rituals, [which]: l }); };
  const edit = (which, id, text) => save({ ...rituals, [which]: rituals[which].map(r => r.id === id ? { ...r, text } : r) });
  const remove = (which, id) => save({ ...rituals, [which]: rituals[which].filter(r => r.id !== id) });
  const streaks = { morning: wel_streak(log, rituals.morning), evening: wel_streak(log, rituals.evening) };
  return (
    <div>
      <HubHero hub="wellness" compact eyebrow="Rituals" title="Rituals" art="🕯" line="The small things that open and close your day"
        chips={[{ text: `🌅 ${streaks.morning ? `${streaks.morning}-day morning streak` : 'morning: no streak yet'}` }, { text: `🌙 ${streaks.evening ? `${streaks.evening}-day evening streak` : 'evening: no streak yet'}` }]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, alignItems: 'start' }}>
        {[['morning', '🌅', 'Morning'], ['evening', '🌙', 'Evening']].map(([which, emo, title]) => {
          const streak = streaks[which];
          const ideas = WEL_RITUAL_IDEAS[which].filter(t => !rituals[which].some(r => r.text.toLowerCase() === t.toLowerCase()));
          return (
            <HubSection key={which} hub="wellness" emoji={emo} title={title} sub={`${rituals[which].length} step${rituals[which].length === 1 ? '' : 's'}`}
              right={<span className="glass-chip" style={{ color: streak ? C.rose : undefined }}>{streak ? `🔥 ${streak} day${streak === 1 ? '' : 's'}` : 'no streak yet'}</span>}>
              {!rituals[which].length && <HubEmpty hub="wellness" emoji={emo} title={`Build your ${which} ritual`} text="Tap an idea to put it in the box, then Add." starters={WEL_RITUAL_IDEAS[which]} onStarter={t => setDrafts(x => ({ ...x, [which]: t }))} />}
              {rituals[which].map((r, i) => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px 4px 12px', marginBottom: 6, borderRadius: 14, background: `${m.a}0f`, border: `0.5px solid ${m.a}26` }}>
                  <span style={{ fontSize: 11, color: m.a, fontWeight: 600, width: 14 }}>{i + 1}</span>
                  <input key={r.text} defaultValue={r.text} onBlur={e => { const v = e.target.value.trim(); if (v && v !== r.text) edit(which, r.id, v); }} style={{ ...wel_field(), flex: 1, background: 'transparent', border: 'none', padding: '6px 4px' }} />
                  <button onClick={() => move(which, i, -1)} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Move up">↑</button>
                  <button onClick={() => move(which, i, 1)} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Move down">↓</button>
                  <button onClick={() => remove(which, r.id)} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Remove">✕</button>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <input value={drafts[which]} onChange={e => setDrafts(x => ({ ...x, [which]: e.target.value }))} onKeyDown={e => e.key === 'Enter' && add(which)} placeholder="Add a step…" style={{ ...wel_field(), flex: 1 }} />
                <button onClick={() => add(which)} style={wel_btn(true)}>Add</button>
              </div>
              {!!rituals[which].length && ideas.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                  {ideas.slice(0, 4).map(t => <HubChip key={t} hub="wellness" onClick={() => setDrafts(x => ({ ...x, [which]: t }))}>+ {t}</HubChip>)}
                </div>
              )}
            </HubSection>
          );
        })}
      </div>
    </div>
  );
};

// ── Trends ───────────────────────────────────────────────────────────────
const WelTrends = () => {
  const [{ log }] = useWelData();
  const m = wel_mood();
  const keys = Array.from({ length: 30 }, (_, i) => hub_addDays(hub_today(), i - 29));
  const days = keys.map(k => wel_day(log, k));
  const sleep = days.map(d => wel_num(d.sleepHours));
  const energy = days.map(d => wel_num(d.energy));
  const moved = days.map(d => wel_moved(d) || null);
  const avg = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const avgSleep = avg(sleep), avgEnergy = avg(energy);
  const totalMoved = moved.reduce((s, x) => s + (x || 0), 0);
  const rested = days.filter(d => wel_num(d.sleepHours) != null && wel_num(d.energy) != null);
  const good = avg(rested.filter(d => d.sleepHours >= 7).map(d => Number(d.energy)));
  const short = avg(rested.filter(d => d.sleepHours < 7).map(d => Number(d.energy)));
  let insight = 'Log sleep and energy for a week or so and a pattern will show up here.';
  if (good != null && short != null) {
    const diff = good - short;
    insight = Math.abs(diff) < 0.3 ? 'Your energy has held fairly steady whether you sleep 7 hours or less. 🌙'
      : diff > 0 ? `On nights with 7+ hours of sleep, your energy runs about ${diff.toFixed(1)} points higher the next day. Your body notices. 🌙`
        : 'Interesting: your energy hasn’t been higher after longer nights lately. Sleep quality might matter more than hours.';
  }
  const logged = days.filter(d => Object.keys(d).length).length;
  const hero = <HubHero hub="wellness" compact eyebrow="The last 30 days" title="Trends" art="📈" line="Sleep, energy and movement, side by side"
    chips={[{ text: `🌿 ${logged} of 30 days logged` }, avgSleep != null ? { text: `😴 ${avgSleep.toFixed(1)}h average` } : null]} />;
  if (!logged) return (
    <div>
      {hero}
      <HubEmpty hub="wellness" emoji="🌿" title="Nothing logged yet" text="Check in on Today for a few days and your sleep, energy and movement trends appear here." action={<button onClick={() => wel_go('wellness', 'Today')} style={wel_btn(true)}>Go to Today</button>} />
    </div>
  );
  return (
    <div>
      {hero}
      <HubStats hub="wellness" items={[
        { label: 'Avg sleep', emoji: '😴', value: avgSleep != null ? `${avgSleep.toFixed(1)}h` : '—', pct: avgSleep != null ? Math.min(100, avgSleep / 8 * 100) : undefined, sub: 'goal 8h' },
        { label: 'Avg energy', emoji: '⚡', value: avgEnergy != null ? `${avgEnergy.toFixed(1)}/5` : '—', pct: avgEnergy != null ? avgEnergy / 5 * 100 : undefined },
        { label: 'Moved', emoji: '💪', value: `${totalMoved} min`, sub: `${moved.filter(Boolean).length} active days` },
        { label: 'Days logged', emoji: '🌿', value: logged, sub: 'of 30', pct: logged / 30 * 100 },
      ]} />
      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 20, padding: '16px 20px', marginBottom: 14, border: `0.5px solid ${m.a}33`, background: hub_isDark() ? `${m.a}18` : `linear-gradient(140deg, ${m.a}1c, ${m.b}22)` }}>
        <div style={{ fontSize: 11, color: m.a, letterSpacing: 1.1, textTransform: 'uppercase', fontWeight: 600, marginBottom: 4 }}>✦ What your body is saying</div>
        <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, color: C.text, lineHeight: 1.45 }}>{insight}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
        <HubSection hub="wellness" emoji="😴" title="Sleep" sub={avgSleep != null ? `${avgSleep.toFixed(1)}h average` : ''}><WelBars values={sleep} max={Math.max(9, ...sleep.filter(x => x != null))} color={m.b} unit="h" keys={keys} /></HubSection>
        <HubSection hub="wellness" emoji="⚡" title="Energy" sub={avgEnergy != null ? `${avgEnergy.toFixed(1)} out of 5` : ''}><WelBars values={energy} max={5} color={C.rose} unit="/5" keys={keys} /></HubSection>
        <HubSection hub="wellness" emoji="💪" title="Movement" sub={`${totalMoved} minutes`}><WelBars values={moved} max={Math.max(30, ...moved.filter(x => x != null))} color={m.a} unit=" min" keys={keys} /></HubSection>
      </div>
    </div>
  );
};

const WellnessPanel = ({ sub }) => {
  if (sub === 'Rituals') return <WelRituals />;
  if (sub === 'Trends') return <WelTrends />;
  return <WelToday />;
};
