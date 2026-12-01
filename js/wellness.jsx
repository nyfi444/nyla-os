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
const wel_field = () => ({ padding: '8px 10px', borderRadius: 10, border: `0.5px solid ${C.border}`, background: C.pinkLight, color: C.text, fontSize: 13.5, fontFamily: 'inherit', minWidth: 0, boxSizing: 'border-box' });
const wel_btn = primary => ({ padding: '8px 14px', borderRadius: 20, border: `0.5px solid ${primary ? C.rose : C.border}`, background: primary ? C.rose : C.card, color: primary ? '#fff' : C.rose, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' });
const wel_chip = on => ({ padding: '7px 10px', borderRadius: 14, border: `0.5px solid ${on ? C.rose : C.border}`, background: on ? `${C.rose}18` : C.card, cursor: 'pointer', fontFamily: 'inherit', color: C.text, fontSize: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 0 });

const WelRitualList = ({ which, list, done, onToggle }) => (
  <div>
    {!list.length && <div style={{ fontSize: 12.5, color: C.textMuted }}>No {which} ritual yet. Add steps under Rituals.</div>}
    {list.map(r => (
      <div key={r.id} onClick={() => onToggle(r.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', cursor: 'pointer', borderTop: `0.5px solid ${C.border}` }}>
        <Checkbox checked={!!done[r.id]} onChange={e => { if (e && e.stopPropagation) e.stopPropagation(); onToggle(r.id); }} size={18} />
        <span style={{ fontSize: 13, color: done[r.id] ? C.textMuted : C.text, textDecoration: done[r.id] ? 'line-through' : 'none' }}>{r.text}</span>
      </div>
    ))}
  </div>
);

const WelBars = ({ values, max, color, unit, keys }) => (
  <div>
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 70 }}>
      {values.map((v, i) => <div key={keys[i]} title={`${hub_fmt(keys[i])}: ${v == null ? '—' : `${v}${unit}`}`} style={{ flex: 1, minWidth: 0, height: `${v ? Math.max(4, v / max * 100) : 0}%`, borderRadius: 3, background: v ? color : 'transparent', opacity: i === values.length - 1 ? 1 : .75 }} />)}
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: C.textMuted, marginTop: 4 }}><span>{hub_fmt(keys[0])}</span><span>today</span></div>
  </div>
);

// ── Today ────────────────────────────────────────────────────────────────
const WelToday = () => {
  const [{ log, rituals }, refresh] = useWelData();
  const today = hub_today();
  const d = wel_day(log, today);
  const phase = wel_phase();
  const energy = wel_num(d.energy);
  const [moveKind, setMoveKind] = React.useState(WEL_MOVES[0]);
  const [moveMin, setMoveMin] = React.useState('');
  React.useEffect(() => { if (!wel_obj(hub_read(WEL_RIT_KEY, null))) hub_write(WEL_RIT_KEY, WEL_DEFAULT_RITUALS); }, []);
  const patch = fn => { if (wel_patchDay(today, fn)) refresh(); };
  const set = (k, v) => patch(x => ({ ...x, [k]: v }));
  const toggleRitual = id => patch(x => ({ ...x, rituals: { ...(x.rituals || {}), [id]: !(x.rituals || {})[id] } }));
  const addMove = () => {
    const m = Math.round(Number(moveMin));
    if (!m || m < 1) { toast('How many minutes?', 'info', 1600); return; }
    patch(x => ({ ...x, movement: [...(Array.isArray(x.movement) ? x.movement : []), { kind: moveKind, minutes: m }] }));
    setMoveMin(''); toast('Movement logged 💪', 'success', 1200);
  };
  const plan = wel_plan(energy, phase);
  const morningFirst = new Date().getHours() < 14;
  const blocks = [['morning', '🌅 Morning ritual'], ['evening', '🌙 Evening ritual']];
  if (!morningFirst) blocks.reverse();
  const moves = Array.isArray(d.movement) ? d.movement : [];
  return (
    <div>
      <PageTitle subtitle={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (phase ? ` · ${phase} phase` : '')}
        right={<button onClick={() => window._navigateTo && window._navigateTo('lists', 'Habits')} style={wel_btn()}>🔥 Habits</button>}>🌿 Wellness</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
        <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <Card>
            <SectionHeading>How’s your energy?</SectionHeading>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 6 }}>
              {WEL_ENERGY.map(([n, emo, label]) => (
                <button key={n} onClick={() => set('energy', energy === n ? null : n)} style={wel_chip(energy === n)} aria-pressed={energy === n}>
                  <span style={{ fontSize: 20 }}>{emo}</span><span style={{ fontSize: 10.5, color: C.textLight }}>{label}</span>
                </button>
              ))}
            </div>
            <div style={{ marginTop: 14 }}><FieldLabel>Mood</FieldLabel>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{WEL_MOODS.map(m => <button key={m} onClick={() => set('mood', d.mood === m ? null : m)} style={{ ...wel_chip(d.mood === m), fontSize: 18, padding: '5px 8px' }}>{m}</button>)}</div>
            </div>
          </Card>
          <Card>
            <SectionHeading>😴 Sleep · 💧 Water</SectionHeading>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, alignItems: 'end' }}>
              <div><FieldLabel>Hours slept</FieldLabel><input key={`s${d.sleepHours}`} defaultValue={d.sleepHours ?? ''} inputMode="decimal" placeholder="7.5" onBlur={e => { const v = wel_num(e.target.value); if (v !== wel_num(d.sleepHours) && (v == null || (v >= 0 && v <= 24))) set('sleepHours', v); }} style={{ ...wel_field(), width: '100%' }} /></div>
              <div><FieldLabel>Sleep quality</FieldLabel>
                <div style={{ display: 'flex', gap: 2 }}>{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => set('sleepQuality', d.sleepQuality === n ? null : n)} aria-label={`${n} of 5`} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 18, padding: 2, opacity: (d.sleepQuality || 0) >= n ? 1 : .3 }}>🌙</button>)}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <FieldLabel>Water</FieldLabel>
              <button onClick={() => set('water', Math.max(0, (Number(d.water) || 0) - 1))} style={wel_btn()} aria-label="One less glass">−</button>
              <span style={{ fontSize: 15, color: C.text, minWidth: 70, textAlign: 'center' }}>{'💧'.repeat(Math.min(Number(d.water) || 0, 8))}{(Number(d.water) || 0) > 8 ? ` ${d.water}` : ''}{!d.water && <span style={{ fontSize: 12, color: C.textMuted }}>0 glasses</span>}</span>
              <button onClick={() => set('water', (Number(d.water) || 0) + 1)} style={wel_btn(true)} aria-label="One more glass">+</button>
            </div>
          </Card>
          <Card>
            <SectionHeading>💪 Movement{wel_moved(d) ? ` · ${wel_moved(d)} min` : ''}</SectionHeading>
            {moves.map((m, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: C.text, padding: '4px 0' }}>
                <span>{m.kind} · {m.minutes} min</span>
                <button onClick={() => patch(x => ({ ...x, movement: (x.movement || []).filter((_, j) => j !== i) }))} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Remove">✕</button>
              </div>
            ))}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 80px auto', gap: 6, marginTop: 6 }}>
              <select value={moveKind} onChange={e => setMoveKind(e.target.value)} style={wel_field()}>{WEL_MOVES.map(k => <option key={k}>{k}</option>)}</select>
              <input value={moveMin} onChange={e => setMoveMin(e.target.value)} onKeyDown={e => e.key === 'Enter' && addMove()} inputMode="numeric" placeholder="min" style={wel_field()} />
              <button onClick={addMove} style={wel_btn(true)}>Add</button>
            </div>
          </Card>
        </div>
        <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <Card style={{ background: C.gradA }}>
            <SectionHeading>☀ Plan for your energy</SectionHeading>
            <div style={{ fontSize: 13, color: C.text, lineHeight: 1.6, marginBottom: 10 }}>{wel_planLine(energy, phase)}</div>
            {!plan.tasks.length && <div style={{ fontSize: 12.5, color: C.textLight }}>Nothing due today. Enjoy the room to breathe 🌸</div>}
            {plan.tasks.slice(0, 7).map((t, i) => {
              const k = (() => { try { return typeof taskEnergy === 'function' ? taskEnergy(t) : null; } catch (e) { return null; } })();
              const lbl = k && typeof energyLabel === 'function' ? energyLabel(k) : '';
              return (
                <div key={t.id ?? i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderTop: i ? `0.5px solid ${C.border}` : 'none', fontSize: 13 }}>
                  <span style={{ width: 20, height: 20, borderRadius: 10, background: C.card, color: C.rose, display: 'grid', placeItems: 'center', fontSize: 11, flexShrink: 0 }}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.text}</span>
                  {lbl && <span style={{ fontSize: 11, color: C.textLight, flexShrink: 0 }}>{lbl}</span>}
                </div>
              );
            })}
            {plan.tasks.length > 7 && <div style={{ fontSize: 12, color: C.textLight, marginTop: 6 }}>+ {plan.tasks.length - 7} more</div>}
            {!!plan.tasks.length && <div style={{ fontSize: 11, color: C.textMuted, marginTop: 8 }}>A suggestion only. Your task list keeps its own order.</div>}
          </Card>
          {blocks.map(([which, title]) => {
            const list = rituals[which] || [], done = d.rituals || {};
            const n = list.filter(r => done[r.id]).length;
            return (
              <Card key={which}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <SectionHeading>{title}</SectionHeading>
                  <span style={{ fontSize: 12, color: n === list.length && list.length ? '#4f9d8a' : C.textMuted }}>{list.length ? (n === list.length ? 'done ✨' : `${n}/${list.length}`) : ''}</span>
                </div>
                <WelRitualList which={which} list={list} done={done} onToggle={toggleRitual} />
              </Card>
            );
          })}
          <Card>
            <SectionHeading>📝 A note for today</SectionHeading>
            <TextArea key={`n${today}${d.note ? 1 : 0}`} defaultValue={d.note || ''} height={80} placeholder="How does your body feel? Anything worth remembering?" onBlur={e => { if ((e.target.value || '') !== (d.note || '')) set('note', e.target.value); }} />
          </Card>
        </div>
      </div>
    </div>
  );
};

// ── Rituals ──────────────────────────────────────────────────────────────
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
  return (
    <div>
      <PageTitle subtitle="The small things that open and close your day">🕯 Rituals</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
        {[['morning', '🌅 Morning'], ['evening', '🌙 Evening']].map(([which, title]) => {
          const streak = wel_streak(log, rituals[which]);
          return (
            <Card key={which}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <SectionHeading>{title}</SectionHeading>
                <span style={{ fontSize: 12.5, color: streak ? C.rose : C.textMuted }}>{streak ? `🔥 ${streak} day${streak === 1 ? '' : 's'} in a row` : 'no streak yet'}</span>
              </div>
              {rituals[which].map((r, i) => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 0', borderTop: `0.5px solid ${C.border}` }}>
                  <input key={r.text} defaultValue={r.text} onBlur={e => { const v = e.target.value.trim(); if (v && v !== r.text) edit(which, r.id, v); }} style={{ ...wel_field(), flex: 1, background: 'transparent', border: 'none', padding: '6px 4px' }} />
                  <button onClick={() => move(which, i, -1)} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Move up">↑</button>
                  <button onClick={() => move(which, i, 1)} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Move down">↓</button>
                  <button onClick={() => remove(which, r.id)} style={{ border: 'none', background: 'none', color: C.textMuted, cursor: 'pointer' }} aria-label="Remove">✕</button>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <input value={drafts[which]} onChange={e => setDrafts(x => ({ ...x, [which]: e.target.value }))} onKeyDown={e => e.key === 'Enter' && add(which)} placeholder="Add a step…" style={{ ...wel_field(), flex: 1 }} />
                <button onClick={() => add(which)} style={wel_btn(true)}>Add</button>
              </div>
            </Card>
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
  let insight = 'Log sleep and energy for a week or so and a pattern will show up here.';
  if (good != null && short != null) {
    const diff = good - short;
    insight = Math.abs(diff) < 0.3 ? 'Your energy has held fairly steady whether you sleep 7 hours or less. 🌙'
      : diff > 0 ? `On nights with 7+ hours of sleep, your energy runs about ${diff.toFixed(1)} points higher the next day. Your body notices. 🌙`
        : 'Interesting: your energy hasn’t been higher after longer nights lately. Sleep quality might matter more than hours.';
  }
  const logged = days.filter(d => Object.keys(d).length).length;
  if (!logged) return (
    <div>
      <PageTitle subtitle="The last 30 days">📈 Trends</PageTitle>
      <EmptyState icon="🌿" title="Nothing logged yet" text="Check in on Today for a few days and your sleep, energy and movement trends appear here." action={<button onClick={() => window._navigateTo && window._navigateTo('wellness', 'Today')} style={wel_btn(true)}>Go to Today</button>} />
    </div>
  );
  return (
    <div>
      <PageTitle subtitle="The last 30 days">📈 Trends</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
        <StatTile label="Avg sleep" icon="😴" value={avgSleep != null ? `${avgSleep.toFixed(1)}h` : '—'} color={C.accent} />
        <StatTile label="Avg energy" icon="⚡" value={avgEnergy != null ? `${avgEnergy.toFixed(1)}/5` : '—'} color={C.rose} />
        <StatTile label="Moved" icon="💪" value={`${totalMoved} min`} color="#4f9d8a" sub={`${moved.filter(Boolean).length} active days`} />
        <StatTile label="Days logged" icon="🌿" value={logged} color={C.rose} sub="of 30" />
      </div>
      <Card style={{ marginBottom: 14, background: C.gradA }}><div style={{ fontSize: 13.5, color: C.text, lineHeight: 1.6 }}>{insight}</div></Card>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
        <Card><SectionHeading>😴 Sleep</SectionHeading><WelBars values={sleep} max={Math.max(9, ...sleep.filter(x => x != null))} color={C.accent} unit="h" keys={keys} /></Card>
        <Card><SectionHeading>⚡ Energy</SectionHeading><WelBars values={energy} max={5} color={C.rose} unit="/5" keys={keys} /></Card>
        <Card><SectionHeading>💪 Movement</SectionHeading><WelBars values={moved} max={Math.max(30, ...moved.filter(x => x != null))} color="#4f9d8a" unit=" min" keys={keys} /></Card>
      </div>
    </div>
  );
};

const WellnessPanel = ({ sub }) => {
  if (sub === 'Rituals') return <WelRituals />;
  if (sub === 'Trends') return <WelTrends />;
  return <WelToday />;
};
