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
                            movement:[{ kind, minutes }], energy 1-5, mood (a word, e.g. 'Calm';
                            entries from before Nov 30 round 3 may hold an emoji, shown as its word),
                            water (glasses), note, rituals:{ [ritualId]: true } } }
     nylaos_rituals       { morning:[{ id, text }], evening:[{ id, text }] }
                          (gentle defaults are saved the first time the page opens)

   The plan card only suggests an order. It never changes her saved tasks.

   Loads before the main script (after js/hubs-core.js): the top level only
   defines things. Every top-level name is prefixed wel_ / Wel. */

const WEL_LOG_KEY = 'nylaos_wellness_log';
const WEL_RIT_KEY = 'nylaos_rituals';
// Grown-up wording (Nov 30 round 3: "it feels like a kid's app"). Words, not emoji.
const WEL_ENERGY = [[1, 'Depleted'], [2, 'Low'], [3, 'Steady'], [4, 'Good'], [5, 'Radiant']];
const WEL_MOODS = ['Calm', 'Content', 'Joyful', 'Focused', 'Tired', 'Anxious', 'Irritable', 'Low'];
// Older entries stored an emoji. Show them as a word; new choices save the word.
// Older check-ins saved an emoji as the mood; this turns them into words (kept as escapes: never shown).
const WEL_MOOD_WORDS = { '\u{1F970}': 'Loved', '\u{1F60A}': 'Content', '\u{1F60C}': 'Calm', '\u{1F610}': 'Neutral', '\u{1F614}': 'Low', '\u{1F624}': 'Irritable', '\u{1F630}': 'Anxious', '\u{1F971}': 'Tired' };
const wel_moodWord = m => (m == null || m === '' ? null : WEL_MOOD_WORDS[m] || String(m));
const wel_energyWord = n => (WEL_ENERGY.find(e => e[0] === n) || [])[1] || '';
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
    return { energy: wel_num(d.energy), sleepHours: wel_num(d.sleepHours), movedMinutes: wel_moved(d), mood: wel_moodWord(d.mood), phase: wel_phase() };
  },
  context() {
    const t = this.today();
    const bits = [];
    if (t.energy != null) bits.push(`energy ${t.energy}/5 (${wel_energyWord(t.energy)})`);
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
// The look comes from js/hub-ui.jsx: editorial, hairlines, ink buttons, no emoji.
const wel_mood = () => (typeof HUB_MOODS !== 'undefined' && HUB_MOODS.wellness) || { a: '#4d6b5a', b: '#d8e4dc' };
const wel_ink = () => (hub_isDark() ? '#f0dce6' : (typeof HUB_INK !== 'undefined' ? HUB_INK : '#4a1f33'));
const wel_line = () => (hub_isDark() ? 'rgba(255,255,255,.08)' : C.border);
const wel_muted = () => (hub_isDark() ? C.textLight : '#8a6a78');
const wel_field = () => ({ padding: '8px 10px', borderRadius: 10, border: `1px solid ${wel_line()}`, background: hub_isDark() ? 'rgba(255,255,255,.03)' : '#fffdfb', color: C.text, fontSize: 13.5, fontFamily: 'inherit', minWidth: 0, boxSizing: 'border-box' });
const wel_btn = primary => ({ padding: '8px 16px', borderRadius: 999, border: primary ? 'none' : `1px solid ${wel_ink()}33`, background: primary ? wel_ink() : 'transparent',
  color: primary ? (hub_isDark() ? '#2a1620' : '#fff8f4') : wel_ink(), fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', fontWeight: 500, letterSpacing: .2 });
const wel_textBtn = { border: 'none', background: 'none', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', padding: '2px 4px' };
const wel_go = (nav, sub) => window._navigateTo && window._navigateTo(nav, sub);
const WEL_PHASE_LINE = {
  Menstrual: 'Menstrual phase. Rest counts as productive today.',
  Follicular: 'Follicular phase. Fresh energy for new things.',
  Ovulation: 'Ovulation. Your most magnetic, outward days.',
  Luteal: 'Luteal phase. Go gently, and finish what’s open.',
};

// A ritual checklist: hairline rows with an ink check.
const WelRitualList = ({ which, list, done, onToggle }) => (
  <div>
    {!list.length && <div style={{ fontSize: 12.5, color: wel_muted() }}>No {which} ritual yet. Add steps under Rituals.</div>}
    {list.map((r, i) => {
      const on = !!done[r.id];
      return (
        <button key={r.id} onClick={() => onToggle(r.id)} aria-pressed={on} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '11px 2px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
          border: 'none', borderTop: i ? `1px solid ${wel_line()}` : 'none', background: 'transparent' }}>
          <span style={{ width: 18, height: 18, borderRadius: 4, flexShrink: 0, display: 'grid', placeItems: 'center', transition: 'all .15s',
            background: on ? wel_ink() : 'transparent', border: `1px solid ${on ? wel_ink() : `${wel_ink()}55`}` }}>
            {on && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={hub_isDark() ? '#2a1620' : '#fff8f4'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
          </span>
          <span style={{ fontSize: 13.5, color: on ? wel_muted() : C.text, textDecoration: on ? 'line-through' : 'none', textDecorationColor: `${wel_muted()}88` }}>{r.text}</span>
        </button>
      );
    })}
  </div>
);

const WelBars = ({ values, max, color, unit, keys }) => {
  const c = color || wel_mood().a, grid = wel_line();
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 84, borderBottom: `1px solid ${grid}`, backgroundImage: `linear-gradient(${grid} 1px, transparent 1px)`, backgroundSize: '100% 25%' }}>
        {values.map((v, i) => <div key={keys[i]} title={`${hub_fmt(keys[i])}: ${v == null ? '—' : `${v}${unit}`}`} style={{ flex: 1, minWidth: 0, height: `${v ? Math.max(4, v / max * 100) : 0}%`, borderRadius: 1,
          background: v ? c : 'transparent', opacity: i === values.length - 1 ? 1 : .6 }} />)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', ...hub_label, fontSize: 9.5, color: wel_muted(), marginTop: 6 }}><span>{hub_fmt(keys[0])}</span><span>Today</span></div>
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
    setMoveMin(''); toast('Movement logged', 'success', 1200);
  };
  const plan = wel_plan(energy, phase);
  const morningFirst = new Date().getHours() < 14;
  const blocks = [['morning', 'Morning ritual'], ['evening', 'Evening ritual']];
  if (!morningFirst) blocks.reverse();
  const moves = Array.isArray(d.movement) ? d.movement : [];
  const eWord = wel_energyWord(energy);
  const moodWord = wel_moodWord(d.mood);
  const ritualAll = [...(rituals.morning || []), ...(rituals.evening || [])];
  const ritualDone = ritualAll.filter(r => (d.rituals || {})[r.id]).length;
  const line = energy != null && energy <= 2 ? `${eWord} today. Be easy on yourself.` : phase && WEL_PHASE_LINE[phase] ? WEL_PHASE_LINE[phase]
    : energy != null && energy >= 4 ? `${eWord} energy. A day to lead with the big things.` : 'Check in with your body, and the day arranges itself around you.';
  const ink = wel_ink();
  const glasses = Number(d.water) || 0;
  return (
    <div>
      <HubHero hub="wellness" eyebrow={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} title="Wellness" line={line}
        chips={[phase ? { text: `${phase} phase`, onClick: () => wel_go('period', 'Cycle Overview') } : null,
          { text: eWord ? `${eWord} energy` : 'Energy not logged' },
          { text: d.sleepHours != null ? `${d.sleepHours}h sleep` : 'Sleep not logged' },
          wel_moved(d) ? { text: `${wel_moved(d)} min moved` } : null]}
        actions={[{ label: 'Habits', onClick: () => wel_go('lists', 'Habits') }, { label: 'Trends', onClick: () => wel_go('wellness', 'Trends') }]} />

      {/* The plan sits right under the hero: the day shaped around her energy. */}
      <div style={{ borderRadius: 18, padding: '20px 22px', marginBottom: 18, background: hub_isDark() ? 'rgba(255,255,255,.05)' : ink, color: hub_isDark() ? '#f6e8ee' : '#fff8f4' }}>
        <div style={{ ...hub_label, fontSize: 10, color: typeof HUB_CHAMPAGNE !== 'undefined' ? HUB_CHAMPAGNE : '#c9a77c' }}>Plan for your energy</div>
        <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 21, lineHeight: 1.35, margin: '8px 0 14px', maxWidth: 640, letterSpacing: -.2 }}>{wel_planLine(energy, phase)}</div>
        {!plan.tasks.length && <div style={{ fontSize: 13, opacity: .8 }}>Nothing due today. Enjoy the room to breathe.</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', columnGap: 22 }}>
          {plan.tasks.slice(0, 6).map((t, i) => {
            const k = (() => { try { return typeof taskEnergy === 'function' ? taskEnergy(t) : null; } catch (e) { return null; } })();
            const lbl = k && typeof energyLabel === 'function' ? energyLabel(k) : '';
            return (
              <div key={t.id ?? i} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '9px 0', borderTop: '1px solid rgba(255,255,255,.14)', fontSize: 13.5, minWidth: 0 }}>
                <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 15, opacity: .7, width: 16, flexShrink: 0 }}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.text}</span>
                {lbl && <span style={{ ...hub_label, fontSize: 9, opacity: .7, flexShrink: 0 }}>{lbl}</span>}
              </div>
            );
          })}
        </div>
        {plan.tasks.length > 6 && <div style={{ fontSize: 12, opacity: .75, marginTop: 8 }}>And {plan.tasks.length - 6} more</div>}
        {!!plan.tasks.length && <div style={{ fontSize: 11.5, opacity: .65, marginTop: 12 }}>A suggestion only. Your task list keeps its own order.</div>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', alignContent: 'start' }}>
          <HubSection hub="wellness" title="Energy" sub={eWord ? `${eWord}. Tap again to clear.` : 'Choose the one that feels true.'}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', border: `1px solid ${ink}33`, borderRadius: 999, overflow: 'hidden' }}>
              {WEL_ENERGY.map(([n, label], i) => {
                const on = energy === n;
                return (
                  <button key={n} onClick={() => set('energy', on ? null : n)} aria-pressed={on} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, padding: '9px 2px 8px', cursor: 'pointer', fontFamily: 'inherit', minWidth: 0, transition: 'all .15s',
                    border: 'none', borderLeft: i ? `1px solid ${ink}22` : 'none', background: on ? ink : 'transparent', color: on ? (hub_isDark() ? '#2a1620' : '#fff8f4') : ink }}>
                    <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 16, lineHeight: 1.1 }}>{n}</span>
                    <span style={{ fontSize: 10.5, letterSpacing: .2, opacity: on ? 1 : .75, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{label}</span>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 18 }}><FieldLabel>Mood</FieldLabel>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{WEL_MOODS.map(mo => {
                const on = moodWord === mo;
                return <button key={mo} onClick={() => set('mood', on ? null : mo)} aria-pressed={on} style={{ fontSize: 12.5, padding: '6px 13px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', transition: 'all .15s',
                  border: `1px solid ${on ? ink : `${ink}2e`}`, background: on ? ink : 'transparent', color: on ? (hub_isDark() ? '#2a1620' : '#fff8f4') : (hub_isDark() ? '#e6cdd8' : '#6b4a57') }}>{mo}</button>;
              })}
              {moodWord && !WEL_MOODS.includes(moodWord) && <span style={{ fontSize: 12.5, padding: '6px 13px', borderRadius: 999, border: `1px solid ${ink}`, color: ink }}>{moodWord}</span>}
              </div>
            </div>
          </HubSection>
          <HubSection hub="wellness" title="Sleep & water" sub={d.sleepHours != null ? `${d.sleepHours} hours last night` : 'How did you sleep?'}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12, alignItems: 'end' }}>
              <div><FieldLabel>Hours slept</FieldLabel><input key={`s${d.sleepHours}`} defaultValue={d.sleepHours ?? ''} inputMode="decimal" placeholder="7.5" onBlur={e => { const v = wel_num(e.target.value); if (v !== wel_num(d.sleepHours) && (v == null || (v >= 0 && v <= 24))) set('sleepHours', v); }} style={{ ...wel_field(), width: '100%', fontFamily: "'DM Serif Display',serif", fontSize: 17 }} /></div>
              <div><FieldLabel>Sleep quality</FieldLabel>
                <div style={{ display: 'flex', gap: 5, alignItems: 'center', height: 38 }}>{[1, 2, 3, 4, 5].map(n => {
                  const on = (d.sleepQuality || 0) >= n;
                  return <button key={n} onClick={() => set('sleepQuality', d.sleepQuality === n ? null : n)} aria-label={`${n} of 5`} style={{ width: 22, height: 22, borderRadius: '50%', cursor: 'pointer', padding: 0, transition: 'all .15s', border: `1px solid ${ink}66`, background: on ? ink : 'transparent' }} />;
                })}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16, paddingTop: 14, flexWrap: 'wrap', borderTop: `1px solid ${wel_line()}` }}>
              <span style={{ ...hub_label, fontSize: 10, color: wel_muted() }}>Water</span>
              <button onClick={() => set('water', Math.max(0, glasses - 1))} style={{ ...wel_btn(), padding: '4px 12px' }} aria-label="One less glass">−</button>
              <span style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, minWidth: 90 }}>
                {Array.from({ length: 8 }, (_, i) => <span key={i} style={{ width: 8, height: 14, borderRadius: 2, border: `1px solid ${ink}55`, background: i < glasses ? ink : 'transparent' }} />)}
                <span style={{ fontSize: 12, color: wel_muted(), marginLeft: 8, fontVariantNumeric: 'tabular-nums' }}>{glasses} {glasses === 1 ? 'glass' : 'glasses'}</span>
              </span>
              <button onClick={() => set('water', glasses + 1)} style={{ ...wel_btn(true), padding: '4px 12px' }} aria-label="One more glass">+</button>
            </div>
          </HubSection>
          <HubSection hub="wellness" title="Movement" sub={wel_moved(d) ? `${wel_moved(d)} minutes today` : 'Any movement counts.'}>
            {!moves.length && <HubEmpty hub="wellness" title="No movement yet today" text="Choose one, then add the minutes." starters={WEL_MOVES.slice(0, 6)}
              onStarter={k => { setMoveKind(k); setTimeout(() => { try { moveRef.current && moveRef.current.focus(); } catch (e) {} }, 0); }} />}
            {moves.map((mv, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: C.text, padding: '9px 0', borderTop: i ? `1px solid ${wel_line()}` : 'none' }}>
                <span style={{ flex: 1 }}>{mv.kind}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{mv.minutes} min</span>
                <button onClick={() => patch(x => ({ ...x, movement: (x.movement || []).filter((_, j) => j !== i) }))} style={{ ...wel_textBtn, color: wel_muted(), textDecoration: 'underline', textUnderlineOffset: 3 }}>Remove</button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '12px 0 10px' }}>
              {WEL_MOVES.map(k => <HubChip key={k} hub="wellness" active={moveKind === k} onClick={() => setMoveKind(k)}>{k}</HubChip>)}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8 }}>
              <input ref={moveRef} value={moveMin} onChange={e => setMoveMin(e.target.value)} onKeyDown={e => e.key === 'Enter' && addMove()} inputMode="numeric" placeholder={`Minutes of ${moveKind.toLowerCase()}`} style={wel_field()} />
              <button onClick={addMove} style={wel_btn(true)}>Add</button>
            </div>
          </HubSection>
        </div>
        <div style={{ display: 'grid', alignContent: 'start' }}>
          <HubStats hub="wellness" items={[
            { label: 'Rituals done', value: `${ritualDone}/${ritualAll.length}`, pct: ritualAll.length ? ritualDone / ritualAll.length * 100 : 0, onClick: () => wel_go('wellness', 'Rituals') },
            { label: 'Water', value: `${glasses}`, sub: 'Glasses of 8', pct: Math.min(100, glasses / 8 * 100) },
          ]} />
          {blocks.map(([which, title]) => {
            const list = rituals[which] || [], done = d.rituals || {};
            const n = list.filter(r => done[r.id]).length;
            return (
              <HubSection key={which} hub="wellness" title={title}
                sub={list.length ? (n === list.length ? 'Complete.' : `${n} of ${list.length} done`) : 'No steps yet'}
                right={list.length ? <span style={{ ...hub_label, fontSize: 10, color: n === list.length ? wel_mood().a : wel_muted() }}>{Math.round(n / list.length * 100)}%</span> : null}>
                <WelRitualList which={which} list={list} done={done} onToggle={toggleRitual} />
              </HubSection>
            );
          })}
          <HubSection hub="wellness" title="A note for today" sub="For future you">
            <TextArea key={`n${today}${d.note ? 1 : 0}`} defaultValue={d.note || ''} height={80} placeholder="How does your body feel? Anything worth remembering?" onBlur={e => { if ((e.target.value || '') !== (d.note || '')) set('note', e.target.value); }}
              style={{ background: hub_isDark() ? 'rgba(255,255,255,.03)' : '#fffdfb', border: `1px solid ${wel_line()}`, borderRadius: 10 }} />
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
      <HubHero hub="wellness" compact eyebrow="Rituals" title="Rituals" line="The small things that open and close your day."
        chips={[{ text: streaks.morning ? `Morning: ${streaks.morning}-day streak` : 'Morning: no streak yet' }, { text: streaks.evening ? `Evening: ${streaks.evening}-day streak` : 'Evening: no streak yet' }]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16, alignItems: 'start' }}>
        {[['morning', 'Morning'], ['evening', 'Evening']].map(([which, title]) => {
          const streak = streaks[which];
          const ideas = WEL_RITUAL_IDEAS[which].filter(t => !rituals[which].some(r => r.text.toLowerCase() === t.toLowerCase()));
          return (
            <HubSection key={which} hub="wellness" title={title} sub={`${rituals[which].length} step${rituals[which].length === 1 ? '' : 's'}`}
              right={<span style={{ ...hub_label, fontSize: 10, color: streak ? wel_ink() : wel_muted() }}>{streak ? `${streak}-day streak` : 'No streak yet'}</span>}>
              {!rituals[which].length && <HubEmpty hub="wellness" title={`Build your ${which} ritual`} text="Choose an idea to put it in the box, then Add." starters={WEL_RITUAL_IDEAS[which]} onStarter={t => setDrafts(x => ({ ...x, [which]: t }))} />}
              {rituals[which].map((r, i) => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', borderTop: i ? `1px solid ${wel_line()}` : 'none' }}>
                  <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 14, color: wel_muted(), width: 18 }}>{i + 1}</span>
                  <input key={r.text} defaultValue={r.text} onBlur={e => { const v = e.target.value.trim(); if (v && v !== r.text) edit(which, r.id, v); }} style={{ ...wel_field(), flex: 1, background: 'transparent', border: 'none', padding: '8px 4px' }} />
                  <button onClick={() => move(which, i, -1)} style={{ ...wel_textBtn, color: wel_muted() }} aria-label="Move up">↑</button>
                  <button onClick={() => move(which, i, 1)} style={{ ...wel_textBtn, color: wel_muted() }} aria-label="Move down">↓</button>
                  <button onClick={() => remove(which, r.id)} style={{ ...wel_textBtn, color: wel_muted(), textDecoration: 'underline', textUnderlineOffset: 3 }}>Remove</button>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <input value={drafts[which]} onChange={e => setDrafts(x => ({ ...x, [which]: e.target.value }))} onKeyDown={e => e.key === 'Enter' && add(which)} placeholder="Add a step" style={{ ...wel_field(), flex: 1 }} />
                <button onClick={() => add(which)} style={wel_btn(true)}>Add</button>
              </div>
              {!!rituals[which].length && ideas.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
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
  let insight = 'Log sleep and energy for a week or so, and a pattern will show here.';
  if (good != null && short != null) {
    const diff = good - short;
    insight = Math.abs(diff) < 0.3 ? 'Your energy has held fairly steady whether you sleep seven hours or less.'
      : diff > 0 ? `After nights of seven hours or more, your energy runs about ${diff.toFixed(1)} points higher the next day.`
        : 'Your energy hasn’t been higher after longer nights lately. Sleep quality may matter more than hours.';
  }
  const logged = days.filter(d => Object.keys(d).length).length;
  const hero = <HubHero hub="wellness" compact eyebrow="The last 30 days" title="Trends" line="Sleep, energy and movement, side by side."
    chips={[{ text: `${logged} of 30 days logged` }, avgSleep != null ? { text: `${avgSleep.toFixed(1)}h average sleep` } : null]} />;
  if (!logged) return (
    <div>
      {hero}
      <HubEmpty hub="wellness" title="Nothing logged yet" text="Check in on Today for a few days, and your sleep, energy and movement trends appear here." action={<button onClick={() => wel_go('wellness', 'Today')} style={wel_btn(true)}>Go to Today</button>} />
    </div>
  );
  const m = wel_mood();
  return (
    <div>
      {hero}
      <HubStats hub="wellness" items={[
        { label: 'Avg sleep', value: avgSleep != null ? `${avgSleep.toFixed(1)}h` : '—', pct: avgSleep != null ? Math.min(100, avgSleep / 8 * 100) : undefined, sub: 'Goal 8h' },
        { label: 'Avg energy', value: avgEnergy != null ? `${avgEnergy.toFixed(1)}/5` : '—', pct: avgEnergy != null ? avgEnergy / 5 * 100 : undefined },
        { label: 'Moved', value: `${totalMoved} min`, sub: `${moved.filter(Boolean).length} active days` },
        { label: 'Days logged', value: logged, sub: 'Of 30', pct: logged / 30 * 100 },
      ]} />
      <HubSection hub="wellness" title="What your body is saying">
        <div style={{ fontFamily: "'DM Serif Display',serif", fontStyle: 'italic', fontSize: 18, color: wel_ink(), lineHeight: 1.45, paddingLeft: 14, borderLeft: `1px solid ${wel_ink()}55` }}>{insight}</div>
      </HubSection>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
        <HubSection hub="wellness" title="Sleep" sub={avgSleep != null ? `${avgSleep.toFixed(1)}h average` : ''}><WelBars values={sleep} max={Math.max(9, ...sleep.filter(x => x != null))} color="#5b4a8a" unit="h" keys={keys} /></HubSection>
        <HubSection hub="wellness" title="Energy" sub={avgEnergy != null ? `${avgEnergy.toFixed(1)} out of 5` : ''}><WelBars values={energy} max={5} color={typeof HUB_INK !== 'undefined' ? HUB_INK : '#4a1f33'} unit="/5" keys={keys} /></HubSection>
        <HubSection hub="wellness" title="Movement" sub={`${totalMoved} minutes`}><WelBars values={moved} max={Math.max(30, ...moved.filter(x => x != null))} color={m.a} unit=" min" keys={keys} /></HubSection>
      </div>
    </div>
  );
};

const WellnessPanel = ({ sub }) => {
  if (sub === 'Rituals') return <WelRituals />;
  if (sub === 'Trends') return <WelTrends />;
  return <WelToday />;
};
