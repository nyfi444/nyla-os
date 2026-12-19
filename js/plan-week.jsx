/* ── Plan › This Week (Dec 19, 2026) ──────────────────────────────────
   From the planner inspo Nyla sent: the whole week as seven columns. Each
   day shows what's on the calendar and the tasks due that day; drag a task
   to another day to move it, or up from "Not scheduled yet". Under the
   board, a focus line for the week and this week's habits as a grid.

   Data (all existing keys, nothing new except the focus line)
     nylaos_tasks       tasks; a day column is t.calendarDate
     nylaos_events      calendar events (date, time, text)
     nylaos_habits, nylaos_habit_log   same as Lists & Habits
     nylaos_week_focus_<monday YYYY-MM-DD>   the week's focus line

   Exports: PlanWeek()
   Loads before the main app script: the top level only declares names.
   Every top-level name starts with planw_ / PlanW. */

const planw_read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
const planw_monday = (offsetWeeks = 0) => {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offsetWeeks * 7);
  return d;
};
const planw_days = (monday) => Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return d; });
const planw_fmtTime = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return '';
  const h = +m[1]; return `${h % 12 || 12}:${m[2]}${h < 12 ? 'a' : 'p'}`;
};
const PLANW_DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const PlanWeek = () => {
  const isMobile = useIsMobile();
  const [week, setWeek] = useState(0);
  const [tasks, setTasks] = useState(() => planw_read('nylaos_tasks', []));
  const [habits] = useState(() => planw_read('nylaos_habits', null) || DEFAULT_HABITS.map((h, i) => ({ id: i + 1, name: h })));
  const [log, setLog] = useState(() => planw_read('nylaos_habit_log', {}));
  const [adding, setAdding] = useState({});
  const [dragId, setDragId] = useState(null);
  const [overDay, setOverDay] = useState(null);
  const monday = planw_monday(week);
  const days = planw_days(monday);
  const keys = days.map(d => toDateKey(d));
  const today = toDateKey();
  const focusKey = 'nylaos_week_focus_' + keys[0];
  const [focus, setFocus] = useState(() => localStorage.getItem(focusKey) || '');
  useEffect(() => { setFocus(localStorage.getItem(focusKey) || ''); }, [focusKey]);
  useEffect(() => {
    const f = () => { setTasks(planw_read('nylaos_tasks', [])); setLog(planw_read('nylaos_habit_log', {})); };
    window.addEventListener('nyla:data-changed', f);
    return () => window.removeEventListener('nyla:data-changed', f);
  }, []);
  const events = planw_read('nylaos_events', []);

  const save = (next) => { setTasks(next); localStorage.setItem('nylaos_tasks', JSON.stringify(next)); };
  const toggle = (id) => { const r = nylaTasks.toggleTaskIn(tasks, id); save(r.list); };
  const moveTo = (id, key) => save(tasks.map(t => t.id === id ? { ...t, calendarDate: key } : t));
  const add = (key) => {
    const text = (adding[key] || '').trim(); if (!text) return;
    save([...tasks, { id: Date.now(), text, done: false, calendarDate: key, created: new Date().toISOString() }]);
    setAdding(a => ({ ...a, [key]: '' }));
  };
  const toggleHabit = (id, key) => {
    const k = `${id}_${key}`; const nl = { ...log, [k]: !log[k] }; if (!nl[k]) delete nl[k];
    setLog(nl); localStorage.setItem('nylaos_habit_log', JSON.stringify(nl));
  };
  const mine = tasks.filter(t => t.source !== 'calendar');
  const loose = mine.filter(t => !t.done && !t.calendarDate);
  const range = `${days[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  const weekDone = mine.filter(t => t.done && keys.includes(t.calendarDate)).length;
  const weekAll = mine.filter(t => keys.includes(t.calendarDate)).length;

  const drop = (key) => ({
    onDragOver: e => { if (dragId != null) { e.preventDefault(); setOverDay(key); } },
    onDragLeave: () => setOverDay(o => o === key ? null : o),
    onDrop: e => { e.preventDefault(); if (dragId != null) moveTo(dragId, key); setDragId(null); setOverDay(null); },
  });
  const TaskRow = ({ t }) => (
    <div draggable={!isMobile} onDragStart={() => setDragId(t.id)} onDragEnd={() => { setDragId(null); setOverDay(null); }}
      style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 2px', cursor: isMobile ? 'default' : 'grab', opacity: dragId === t.id ? .4 : 1 }}>
      <Checkbox checked={!!t.done} onChange={() => toggle(t.id)} size={16} />
      <span style={{ fontSize: 12.5, lineHeight: 1.35, color: t.done ? C.textMuted : C.text, textDecoration: t.done ? 'line-through' : 'none', wordBreak: 'break-word' }}>{t.text}</span>
    </div>
  );

  return (
    <div className="fade-in">
      <PageTitle subtitle={`Week of ${range}${weekAll ? ` · ${weekDone} of ${weekAll} done` : ''}`}
        right={<div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Pill onClick={() => setWeek(w => w - 1)}>‹</Pill>
          <Pill active={week === 0} onClick={() => setWeek(0)}>This week</Pill>
          <Pill onClick={() => setWeek(w => w + 1)}>›</Pill>
        </div>}>Plan</PageTitle>

      <input value={focus} onChange={e => { setFocus(e.target.value); localStorage.setItem(focusKey, e.target.value); }}
        placeholder="This week's focus: one line you want to be true by Sunday"
        style={{ width: '100%', margin: '0 0 14px', padding: '11px 14px', borderRadius: 10, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontFamily: "'DM Serif Display',serif", fontSize: 16 }} />

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(7, minmax(0,1fr))', gap: 10, alignItems: 'start' }}>
        {days.map((d, i) => {
          const key = keys[i]; const isToday = key === today;
          const dayEvents = [...events.filter(e => e.date === key).map(e => ({ text: e.text, time: e.time })),
            ...tasks.filter(t => t.source === 'calendar' && t.calendarDate === key).map(t => ({ text: t.text, time: t.time }))]
            .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
          const dayTasks = mine.filter(t => t.calendarDate === key).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));
          return (
            <div key={key} {...drop(key)} style={{ background: C.card, border: `1px solid ${overDay === key ? C.rose : C.border}`, borderRadius: 12, padding: '10px 10px 8px', minHeight: isMobile ? 0 : 260, display: 'flex', flexDirection: 'column', transition: 'border-color .12s' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 10.5, letterSpacing: 1.1, textTransform: 'uppercase', color: isToday ? C.rose : C.textLight, fontWeight: 500 }}>{PLANW_DAY[i]}</span>
                <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, lineHeight: 1, width: 28, height: 28, display: 'grid', placeItems: 'center', borderRadius: 8,
                  background: isToday ? C.rose : 'transparent', color: isToday ? '#fff' : C.text }}>{d.getDate()}</span>
              </div>
              {dayEvents.map((e, j) => (
                <div key={j} style={{ fontSize: 11.5, color: C.textLight, padding: '4px 7px', borderRadius: 6, background: C.secondaryBg, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {e.time && <span style={{ color: C.text, fontVariantNumeric: 'tabular-nums', marginRight: 5 }}>{planw_fmtTime(e.time)}</span>}{e.text}
                </div>
              ))}
              <div style={{ flex: 1 }}>{dayTasks.map(t => <TaskRow key={t.id} t={t} />)}</div>
              <input value={adding[key] || ''} onChange={e => setAdding(a => ({ ...a, [key]: e.target.value }))}
                onKeyDown={e => { if (e.key === 'Enter') add(key); }} placeholder="+ Add"
                style={{ marginTop: 6, width: '100%', border: 'none', background: 'transparent', fontSize: 12.5, color: C.text, padding: '4px 2px' }} />
            </div>
          );
        })}
      </div>

      {loose.length > 0 && (
        <Card style={{ marginTop: 14 }}>
          <SectionHeading>Not scheduled yet</SectionHeading>
          <div style={{ fontSize: 12, color: C.textLight, margin: '-4px 0 8px' }}>{isMobile ? 'Give these a day from Tasks.' : 'Drag one onto a day to plan it.'}</div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0,1fr))', columnGap: 18 }}>
            {loose.slice(0, 18).map(t => <TaskRow key={t.id} t={t} />)}
          </div>
        </Card>
      )}

      <Card style={{ marginTop: 14, overflowX: 'auto' }}>
        <SectionHeading>Habits this week</SectionHeading>
        <div style={{ display: 'grid', gridTemplateColumns: `minmax(120px,200px) repeat(7, minmax(30px,56px))`, gap: 6, alignItems: 'center', minWidth: 420 }}>
          <span />
          {PLANW_DAY.map((n, i) => <span key={n} style={{ fontSize: 10.5, textAlign: 'center', letterSpacing: .8, textTransform: 'uppercase', color: keys[i] === today ? C.rose : C.textMuted }}>{n[0]}</span>)}
          {habits.map(h => (
            <React.Fragment key={h.id}>
              <span style={{ fontSize: 12.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(h.name || '').replace(/^\s*(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, '').trim() || h.name}</span>
              {days.map((d, i) => {
                const key = keys[i]; const due = habitDue(h, d); const on = !!log[`${h.id}_${key}`]; const future = key > today;
                return (
                  <button key={key} disabled={!due || future} onClick={() => toggleHabit(h.id, key)} aria-label={`${h.name}, ${PLANW_DAY[i]}`} aria-pressed={on}
                    style={{ height: 26, borderRadius: 6, border: 'none', cursor: due && !future ? 'pointer' : 'default',
                      background: on ? C.rose : due ? C.secondaryBg : 'transparent', opacity: future ? .45 : 1,
                      boxShadow: !due ? `inset 0 0 0 1px ${C.border}` : 'none' }} />
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </Card>
    </div>
  );
};
