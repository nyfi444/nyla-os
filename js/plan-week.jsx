/* ── Plan › This Week (Dec 19, 2026; reworked the same day) ────────────
   The week as one page, tied to the year. On top, the week's cover: the
   focus line, this quarter's goals (the same ones Your Year shows), and how
   the week is going. Under it the seven days side by side: what's on the
   calendar, the tasks for each day, a quick add, and drag to move a task to
   another day or to Someday. Tasks left on earlier days can be carried to
   today in one tap. At the bottom, Someday and this week's habits.

   Data (all existing keys, nothing new except the focus line)
     nylaos_tasks       tasks; a day column is t.calendarDate, Someday has none
     nylaos_events      calendar events (date, time, text)
     nylaos_goals       this quarter's goals, read only (Goals owns them)
     nylaos_opportunities  internship deadlines and interviews, read only,
                        shown on their day (Internships owns them)
     nylaos_habits, nylaos_habit_log   same as Lists & Habits
     nylaos_week_focus_<monday YYYY-MM-DD>   the week's focus line

   Exports: PlanWeek()
   Loads before the main app script: the top level only declares names.
   Every top-level name starts with planw_ / PlanW. */

const planw_read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
const planw_monday = (offsetWeeks = 0, from = new Date()) => {
  const d = new Date(from); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offsetWeeks * 7);
  return d;
};
const planw_days = (monday) => Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return d; });
const planw_fmtTime = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return '';
  const h = +m[1]; return `${h % 12 || 12}:${m[2]}${h < 12 ? 'a' : 'p'}`;
};
// ISO week number, the one paper planners print.
const planw_weekNo = (d) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
};
// Unfinished tasks on a day before `fromKey` (the ones worth carrying forward).
const planw_leftBehind = (tasks, fromKey) => tasks.filter(t => t.source !== 'calendar' && !t.done && t.calendarDate && t.calendarDate < fromKey);
const planw_plain = (s) => String(s || '').replace(/^\s*(?:[\p{Extended_Pictographic}️‍]+\s*)+/u, '').trim() || String(s || '');
// Internship dates for one day: "Due:" for an open application's deadline, "Interview:" for an interview.
const planw_jobDates = (opps, key) => (Array.isArray(opps) ? opps : []).filter(o => o && o.title && !o.archived && o.status !== 'Won' && o.status !== 'Passed')
  .flatMap(o => [o.deadline === key && { text: `Due: ${o.title}${o.org ? `, ${o.org}` : ''}`, time: '', job: true },
                 o.interviewDate === key && { text: `Interview: ${o.title}${o.org ? `, ${o.org}` : ''}`, time: '', job: true }].filter(Boolean));
const PLANW_DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const planw_label = { fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 500 };

const PlanWeek = () => {
  const isMobile = useIsMobile();
  const [week, setWeek] = useState(0);
  const [tasks, setTasks] = useState(() => planw_read('nylaos_tasks', []));
  const [habits] = useState(() => planw_read('nylaos_habits', null) || DEFAULT_HABITS.map((h, i) => ({ id: i + 1, name: h })));
  const [log, setLog] = useState(() => planw_read('nylaos_habit_log', {}));
  const [adding, setAdding] = useState({});
  const [someday, setSomeday] = useState('');
  const [dragId, setDragId] = useState(null);
  const [over, setOver] = useState(null);
  const monday = planw_monday(week);
  const days = planw_days(monday);
  const keys = days.map(d => toDateKey(d));
  const today = toDateKey();
  const thisWeek = keys.includes(today);
  const focusKey = 'nylaos_week_focus_' + keys[0];
  const [focus, setFocus] = useState(() => localStorage.getItem(focusKey) || '');
  useEffect(() => { setFocus(localStorage.getItem(focusKey) || ''); }, [focusKey]);
  useEffect(() => {
    const f = () => { setTasks(planw_read('nylaos_tasks', [])); setLog(planw_read('nylaos_habit_log', {})); };
    window.addEventListener('nyla:data-changed', f);
    return () => window.removeEventListener('nyla:data-changed', f);
  }, []);
  const events = planw_read('nylaos_events', []);
  const opps = planw_read('nylaos_opportunities', []);
  // On a phone the days scroll sideways; open on today, not Monday.
  const board = useRef(null);
  useEffect(() => {
    const el = board.current; const i = keys.indexOf(today);
    if (isMobile && el && i > 0 && el.children[i]) el.scrollLeft = el.children[i].offsetLeft - el.offsetLeft - 4;
  }, [isMobile, keys[0]]);

  // This quarter's goals, the same list Your Year shows for the quarter.
  const qYear = days[3].getFullYear(); const q = Math.floor(days[3].getMonth() / 3) + 1;
  const qGoals = planw_read('nylaos_goals', []).filter(g => !g.deleted && typeof plany_quarterOf === 'function' && plany_quarterOf(g, qYear) === q);
  const pct = g => typeof goalProgress === 'function' ? goalProgress(g, tasks) : (g.progress || 0);
  const toYear = () => window._navigateTo && window._navigateTo('plan', 'Your Year');

  const save = (next) => { setTasks(next); localStorage.setItem('nylaos_tasks', JSON.stringify(next)); };
  const toggle = (id) => { const r = nylaTasks.toggleTaskIn(tasks, id); save(r.list); };
  const moveTo = (id, key) => save(tasks.map(t => t.id === id ? { ...t, calendarDate: key || null } : t));
  const newTask = (text, key) => ({ id: Date.now(), text, done: false, calendarDate: key || null, created: new Date().toISOString() });
  const add = (key) => {
    const text = (adding[key] || '').trim(); if (!text) return;
    save([...tasks, newTask(text, key)]); setAdding(a => ({ ...a, [key]: '' }));
  };
  const addSomeday = () => { const text = someday.trim(); if (!text) return; save([...tasks, newTask(text, null)]); setSomeday(''); };
  const behind = thisWeek ? planw_leftBehind(tasks, today) : [];
  const carry = () => {
    const ids = new Set(behind.map(t => t.id));
    save(tasks.map(t => ids.has(t.id) ? { ...t, calendarDate: today } : t));
    toast(`Moved ${behind.length} to today`, 'success', 1400);
  };
  const toggleHabit = (id, key) => {
    const k = `${id}_${key}`; const nl = { ...log, [k]: !log[k] }; if (!nl[k]) delete nl[k];
    setLog(nl); localStorage.setItem('nylaos_habit_log', JSON.stringify(nl));
  };

  const mine = tasks.filter(t => t.source !== 'calendar');
  const loose = mine.filter(t => !t.done && !t.calendarDate);
  const inWeek = mine.filter(t => keys.includes(t.calendarDate));
  const weekDone = inWeek.filter(t => t.done).length;
  const slots = []; habits.forEach(h => days.forEach((d, i) => { if (habitDue(h, d) && keys[i] <= today) slots.push(!!log[`${h.id}_${keys[i]}`]); }));
  const habitPct = slots.length ? Math.round(slots.filter(Boolean).length / slots.length * 100) : 0;
  const daysLeft = thisWeek ? 7 - keys.indexOf(today) : keys[0] > today ? 7 : 0;
  const range = `${days[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} to ${days[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  const field = { width: '100%', border: `1px dashed ${C.border}`, borderRadius: 8, background: 'transparent', fontSize: 12, color: C.text, padding: '6px 8px', fontFamily: 'inherit' };

  const drop = (key) => ({
    onDragOver: e => { if (dragId != null) { e.preventDefault(); setOver(key); } },
    onDragLeave: () => setOver(o => o === key ? null : o),
    onDrop: e => { e.preventDefault(); if (dragId != null) moveTo(dragId, key === 'someday' ? null : key); setDragId(null); setOver(null); },
  });
  const TaskRow = ({ t }) => (
    <div draggable={!isMobile} onDragStart={() => setDragId(t.id)} onDragEnd={() => { setDragId(null); setOver(null); }}
      style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 2px', cursor: isMobile ? 'default' : 'grab', opacity: dragId === t.id ? .4 : 1 }}>
      <Checkbox checked={!!t.done} onChange={() => toggle(t.id)} size={16} />
      <span style={{ fontSize: 12.5, lineHeight: 1.35, color: t.done ? C.textMuted : C.text, textDecoration: t.done ? 'line-through' : 'none', wordBreak: 'break-word' }}>{t.text}</span>
    </div>
  );
  const Stat = ({ value, label }) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 26, lineHeight: 1.05, color: C.text, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      <div style={{ ...planw_label, color: C.textLight, marginTop: 4 }}>{label}</div>
    </div>
  );

  return (
    <div className="fade-in">
      <PageTitle subtitle={`Week ${planw_weekNo(days[3])} · ${range}`}
        right={<div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Pill onClick={() => setWeek(w => w - 1)}>‹</Pill>
          <Pill active={week === 0} onClick={() => setWeek(0)}>This week</Pill>
          <Pill onClick={() => setWeek(w => w + 1)}>›</Pill>
        </div>}>This week</PageTitle>

      {/* The week's cover: the focus line, the quarter it belongs to, and how it's going. */}
      <Card style={{ marginBottom: 14, padding: isMobile ? 16 : '20px 24px', background: `linear-gradient(135deg, ${C.card} 55%, ${C.rose}10)` }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1.5fr) minmax(0,1fr)', gap: isMobile ? 18 : 32, alignItems: 'start' }}>
          <div>
            <div style={{ ...planw_label, color: C.rose, marginBottom: 6 }}>The week's focus</div>
            <textarea value={focus} rows={2} onChange={e => { setFocus(e.target.value); localStorage.setItem(focusKey, e.target.value); }}
              placeholder="One line you want to be true by Sunday"
              style={{ width: '100%', resize: 'none', border: 'none', background: 'transparent', color: C.text, padding: 0, fontFamily: "'DM Serif Display',serif", fontSize: isMobile ? 20 : 24, lineHeight: 1.25 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <span style={{ ...planw_label, color: C.textLight }}>Toward Q{q}</span>
              {qGoals.length ? qGoals.slice(0, 4).map(g => (
                <button key={g.id} onClick={toYear}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '5px 10px', borderRadius: 999, border: `0.5px solid ${C.border}`, background: C.card, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, color: C.text, maxWidth: 240 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.title}</span>
                  <span style={{ color: C.rose, fontVariantNumeric: 'tabular-nums' }}>{pct(g)}%</span>
                </button>
              )) : <LinkBtn onClick={toYear}>Set this quarter's goals</LinkBtn>}
            </div>
          </div>
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 12 }}>
              <Stat value={`${weekDone}/${inWeek.length}`} label="Tasks done" />
              <Stat value={`${habitPct}%`} label="Habits kept" />
              <Stat value={daysLeft} label={daysLeft === 1 ? 'Day left' : 'Days left'} />
            </div>
            {/* One bar per day: how much of that day got done. */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 4, marginTop: 16 }} aria-hidden="true">
              {keys.map((k, i) => {
                const list = inWeek.filter(t => t.calendarDate === k); const done = list.filter(t => t.done).length;
                return <div key={k} title={`${PLANW_DAY[i]}: ${done} of ${list.length}`} style={{ height: 6, borderRadius: 3, background: C.secondaryBg, overflow: 'hidden', outline: k === today ? `1px solid ${C.rose}` : 'none', outlineOffset: 1 }}>
                  <div style={{ width: list.length ? `${done / list.length * 100}%` : 0, height: '100%', background: C.rose }} />
                </div>;
              })}
            </div>
          </div>
        </div>
      </Card>

      {behind.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 14px', marginBottom: 12, borderRadius: 12, background: `${C.rose}12`, border: `0.5px solid ${C.rose}40` }}>
          <span style={{ fontSize: 13, color: C.text }}>{behind.length} unfinished from earlier days</span>
          <button onClick={carry} style={{ border: 'none', background: C.rose, color: '#fff', borderRadius: 999, padding: '6px 14px', fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>Move to today</button>
        </div>
      )}

      <div ref={board} style={isMobile
        ? { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '82%', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory', margin: '0 -4px', padding: '0 4px 6px' }
        : { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 10, alignItems: 'stretch' }}>
        {days.map((d, i) => {
          const key = keys[i]; const isToday = key === today; const past = key < today;
          const dayEvents = [...events.filter(e => e.date === key).map(e => ({ text: e.text, time: e.time })),
            ...planw_jobDates(opps, key),
            ...tasks.filter(t => t.source === 'calendar' && t.calendarDate === key).map(t => ({ text: t.text, time: t.time }))]
            .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
          const dayTasks = mine.filter(t => t.calendarDate === key).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));
          const open = dayTasks.filter(t => !t.done).length;
          return (
            <div key={key} {...drop(key)} style={{ scrollSnapAlign: 'start', background: isToday ? `linear-gradient(180deg, ${C.rose}0d, ${C.card} 40%)` : C.card,
              border: `${isToday ? 1.5 : 1}px solid ${over === key ? C.rose : isToday ? `${C.rose}80` : C.border}`, borderRadius: 14, padding: '12px 10px 8px',
              minHeight: isMobile ? 220 : 300, display: 'flex', flexDirection: 'column', transition: 'border-color .12s' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10, opacity: past ? .55 : 1 }}>
                <div>
                  <div style={{ ...planw_label, color: isToday ? C.rose : C.textLight }}>{isToday ? 'Today' : PLANW_DAY[i]}</div>
                  <div style={{ fontSize: 11, color: C.textMuted, marginTop: 3, minHeight: 14 }}>{open ? `${open} to do` : dayTasks.length ? 'All done' : ''}</div>
                </div>
                <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 26, lineHeight: 1, color: isToday ? C.rose : C.text }}>{d.getDate()}</span>
              </div>
              {dayEvents.map((e, j) => (
                <div key={j} title={e.text} onClick={e.job ? () => window._navigateTo('radar', 'Deadlines') : undefined} style={{ cursor: e.job ? 'pointer' : 'default', fontSize: 11.5, color: C.text, padding: '5px 8px', borderRadius: 7, background: e.job ? `${C.rose}14` : `${C.lavender}55`, borderLeft: `2px solid ${e.job ? C.rose : C.accent}`, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {e.time && <span style={{ color: C.textLight, fontVariantNumeric: 'tabular-nums', marginRight: 5 }}>{planw_fmtTime(e.time)}</span>}{e.text}
                </div>
              ))}
              <div style={{ flex: 1, marginTop: dayEvents.length ? 4 : 0 }}>{dayTasks.map(t => <TaskRow key={t.id} t={t} />)}</div>
              <input value={adding[key] || ''} onChange={e => setAdding(a => ({ ...a, [key]: e.target.value }))}
                onKeyDown={e => { if (e.key === 'Enter') add(key); }} placeholder="Add a task" aria-label={`Add a task on ${PLANW_DAY[i]}`}
                style={{ ...field, marginTop: 6 }} />
            </div>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1fr) minmax(0,1.25fr)', gap: 14, marginTop: 14, alignItems: 'start' }}>
        <div {...drop('someday')} style={{ borderRadius: 16, outline: over === 'someday' ? `1.5px solid ${C.rose}` : 'none' }}>
          <Card style={{ marginBottom: 0 }}>
            <SectionHeading>Someday</SectionHeading>
            <div style={{ fontSize: 12, color: C.textLight, margin: '-4px 0 8px' }}>{isMobile ? 'No day yet.' : 'No day yet. Drag one onto a day, or drag a day’s task here to unplan it.'}</div>
            {loose.slice(0, 14).map(t => <TaskRow key={t.id} t={t} />)}
            {loose.length > 14 && <div style={{ fontSize: 12, color: C.textMuted, padding: '4px 2px' }}>and {loose.length - 14} more in Tasks</div>}
            <input value={someday} onChange={e => setSomeday(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addSomeday(); }} placeholder="Add for someday" style={{ ...field, marginTop: 6 }} />
          </Card>
        </div>

        <Card style={{ overflowX: 'auto', marginBottom: 0 }}>
          <SectionHeading>Habits this week</SectionHeading>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(100px,1fr) repeat(7, 28px) 40px', gap: 6, alignItems: 'center', minWidth: 380 }}>
            <span />
            {PLANW_DAY.map((n, i) => <span key={n} style={{ fontSize: 10.5, textAlign: 'center', letterSpacing: .8, textTransform: 'uppercase', color: keys[i] === today ? C.rose : C.textMuted }}>{n[0]}</span>)}
            <span />
            {habits.map(h => {
              const due = days.map(d => habitDue(h, d)); const kept = keys.filter((k, i) => due[i] && log[`${h.id}_${k}`]).length;
              return (
                <React.Fragment key={h.id}>
                  <span style={{ fontSize: 12.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{planw_plain(h.name)}</span>
                  {days.map((d, i) => {
                    const key = keys[i]; const on = !!log[`${h.id}_${key}`]; const future = key > today;
                    return (
                      <button key={key} disabled={!due[i] || future} onClick={() => toggleHabit(h.id, key)} aria-label={`${planw_plain(h.name)}, ${PLANW_DAY[i]}`} aria-pressed={on}
                        style={{ width: 28, height: 28, borderRadius: '50%', border: 'none', cursor: due[i] && !future ? 'pointer' : 'default', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 12, padding: 0,
                          background: on ? C.rose : due[i] ? C.secondaryBg : 'transparent', opacity: future ? .45 : 1,
                          boxShadow: !due[i] ? `inset 0 0 0 1px ${C.border}` : key === today && !on ? `inset 0 0 0 1px ${C.rose}` : 'none' }}>{on ? '✓' : ''}</button>
                    );
                  })}
                  <span style={{ fontSize: 11.5, color: C.textMuted, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{kept}/{due.filter(Boolean).length}</span>
                </React.Fragment>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};
