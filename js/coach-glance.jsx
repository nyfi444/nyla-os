/* ── Life Coach: Today at a glance ─────────────────────────────────────
   Three dense panels under the Today header, so the page answers "what is
   my day" without leaving the Coach:
     On your calendar   today's events (nylaos_events), in time order
     Due and overdue    open tasks due today or earlier, tick to finish
     Your dreams        each dream's progress, next milestone, days left
   Plus weekGlance(): this week's finished tasks, focus minutes and
   check-ins, for the header figures.
   Loads before the main app script; top-level names start with glance/Glance. */

const glanceTime = t => {
  if (!t) return 'All day';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

// Monday-to-today figures for the header.
const weekGlance = () => {
  const NC = window.nylaCoach;
  const now = new Date(); const day = (now.getDay() + 6) % 7;
  const mon = new Date(now); mon.setDate(now.getDate() - day);
  const start = NC.dateKey(mon), today = NC.dateKey();
  const tasks = NC.read(NC.KEYS.tasks, []);
  const done = tasks.filter(t => t.done && t.completedDate && t.completedDate >= start && t.completedDate <= today && t.source !== 'calendar').length;
  const focus = (NC.read('nylaos_focus_sessions', []) || []).filter(s => s && s.date >= start && s.date <= today).reduce((a, s) => a + (Number(s.minutes) || 0), 0);
  const checkins = Object.keys(NC.read('nylaos_checkins', {}) || {}).filter(k => k >= start && k <= today).length;
  return { done, focus, checkins, days: day + 1 };
};

const GlancePanel = ({ label, count, children, empty }) => (
  <div style={{ borderRadius: 14, border: `0.5px solid ${C.border}`, background: C.card, padding: '14px 16px', minWidth: 0 }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
      <CoachLabel>{label}</CoachLabel>
      {count != null && <span style={{ fontSize: 11, color: C.textMuted }}>{count}</span>}
    </div>
    {children || <div style={{ fontSize: 12, color: C.textMuted, padding: '6px 0' }}>{empty}</div>}
  </div>
);

const GlanceRow = ({ left, children, right, muted }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '6px 0', borderTop: `0.5px solid ${C.border}`, fontSize: 12.5, color: muted ? C.textMuted : C.text }}>
    {left != null && <span style={{ width: 48, flexShrink: 0, fontSize: 10.5, color: C.textMuted }}>{left}</span>}
    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
    {right}
  </div>
);

const TodayGlance = () => {
  const NC = window.nylaCoach;
  useCoachRev();
  const isMobile = useIsMobile();
  const today = NC.dateKey();
  const events = NC.read(NC.KEYS.events, []).filter(e => e && e.date === today).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const tasks = NC.read(NC.KEYS.tasks, []);
  const due = tasks.filter(t => !t.done && t.source !== 'calendar' && t.calendarDate && t.calendarDate <= today)
    .sort((a, b) => a.calendarDate.localeCompare(b.calendarDate));
  const goals = NC.read(NC.KEYS.goals, []);
  const dreams = NC.loadDreams().filter(d => d.status !== 'real').slice(0, 5);
  const progressOf = typeof goalProgress === 'function' ? goalProgress : undefined;
  const finish = id => {
    NC.write(NC.KEYS.tasks, NC.read(NC.KEYS.tasks, []).map(t => (t.id === id ? { ...t, done: true, completedDate: today } : t)));
    toast('Done', 'success', 1200);
  };
  const nextMs = d => {
    const road = goals.find(g => g.dreamId === d.id && g.layer === 'roadmap');
    return road && (road.milestones || []).find(m => !m.done);
  };
  const daysLeft = d => { const n = NC.daysUntil(d.targetDate, today); return n == null ? '' : n < 0 ? 'past date' : `${n}d left`; };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'repeat(3, minmax(0,1fr))', gap: 12, marginBottom: 18 }}>
      <GlancePanel label="On your calendar" count={events.length || null} empty="Nothing scheduled today.">
        {events.length ? events.slice(0, 7).map(e => <GlanceRow key={e.id} left={glanceTime(e.time)}>{e.text}</GlanceRow>) : null}
      </GlancePanel>
      <GlancePanel label="Due and overdue" count={due.length || null} empty="Nothing due. A clean slate.">
        {due.length ? due.slice(0, 7).map(t => (
          <GlanceRow key={t.id} left={t.calendarDate < today ? <span style={{ color: '#b0504f' }}>overdue</span> : 'today'}
            right={<input type="checkbox" aria-label={`Finish ${t.text}`} onChange={() => finish(t.id)} style={{ width: 15, height: 15, accentColor: C.rose, flexShrink: 0 }}/>}>
            {t.text}{t.venture && <span style={{ color: C.textMuted }}> · {t.venture}</span>}
          </GlanceRow>
        )) : null}
        {due.length > 7 && <div style={{ fontSize: 11, color: C.textMuted, marginTop: 6 }}>and {due.length - 7} more in Tasks</div>}
      </GlancePanel>
      <GlancePanel label="Your dreams" count={dreams.length || null} empty="Add a dream in the Dream Vault.">
        {dreams.length ? dreams.map(d => {
          const pct = NC.dreamProgress(d, goals, tasks, progressOf);
          const ms = nextMs(d);
          return (
            <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderTop: `0.5px solid ${C.border}` }}>
              <CoachRing pct={pct} size={30} stroke={2}/>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.title}</div>
                <div style={{ fontSize: 11, color: C.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ms ? `Next: ${ms.text}` : 'No plan yet'}{daysLeft(d) ? ` · ${daysLeft(d)}` : ''}</div>
              </div>
            </div>
          );
        }) : null}
      </GlancePanel>
    </div>
  );
};
