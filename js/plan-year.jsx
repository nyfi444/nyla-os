/* ── Plan › Your Year (Dec 19, 2026; reworked the same day) ────────────
   The start of her 2027 master plan: the year on one page. Her theme for
   the year and where the year stands, then Q1 to Q4 with the goals for
   each (the current quarter shows this week's focus, so This Week and Your
   Year read as one plan), every dated goal on a 12-month line with today
   marked, and the year in days.

   Goals added here are ordinary goals (same record as Goals › New goal),
   so they show in Goals, on Home and in This Week's "Toward Q" line.

   Data
     nylaos_goals                      goals (periodType yearly|quarterly|monthly)
     nylaos_reflection_year_<YYYY>     the year's theme, shared with Goals › Yearly
     nylaos_week_focus_<monday>        this week's focus line (from This Week)
     nylaos_tasks, nylaos_habit_log    for the year in days

   Exports: PlanYear(), plany_quarterOf(), plany_newGoal()
   Loads before the main app script: the top level only declares names.
   Every top-level name starts with plany_ / PlanY. */

const plany_read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
const PLANY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const plany_label = { fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 500 };

// Which quarter (1-4) of year y a goal belongs to, or 0 when it isn't tied to one.
const plany_quarterOf = (g, y) => {
  const v = String(g.periodValue || '');
  if (g.periodType === 'quarterly' && v.startsWith(y + '-Q')) return +v.slice(-1) || 0;
  if (g.periodType === 'monthly' && v.startsWith(y + '-')) return Math.ceil((+v.split('-')[1] || 1) / 3);
  return 0;
};
// A goal in the same shape Goals › New goal saves. q = 0 makes a goal for the whole year.
const plany_newGoal = (title, y, q, id = Date.now()) => ({
  id, created: new Date().toISOString(), title: String(title).trim(), description: '', targetDate: '', category: '', progress: 0,
  periodType: q ? 'quarterly' : 'yearly', periodValue: q ? `${y}-Q${q}` : String(y), milestones: [], venture: '',
});
// How far through year y a date is, 0 to 1.
const plany_yearPart = (y, d = new Date()) => {
  const a = new Date(y, 0, 1), b = new Date(y + 1, 0, 1);
  return Math.min(1, Math.max(0, (d - a) / (b - a)));
};

const PlanYear = () => {
  const isMobile = useIsMobile();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0));
  const [goals, setGoals] = useState(() => plany_read('nylaos_goals', []));
  const [draft, setDraft] = useState({});
  const tasks = plany_read('nylaos_tasks', []);
  const log = plany_read('nylaos_habit_log', {});
  const themeKey = `nylaos_reflection_year_${year}`;
  const [theme, setTheme] = useState(() => localStorage.getItem(themeKey) || '');
  useEffect(() => { setTheme(localStorage.getItem(themeKey) || ''); }, [themeKey]);
  useEffect(() => {
    const f = () => setGoals(plany_read('nylaos_goals', []));
    window.addEventListener('nyla:data-changed', f);
    return () => window.removeEventListener('nyla:data-changed', f);
  }, []);
  const live = goals.filter(g => !g.deleted);
  const pct = g => typeof goalProgress === 'function' ? goalProgress(g, tasks) : (g.progress || 0);
  const go = (sub) => window._navigateTo && window._navigateTo('goals', sub);
  const thisYear = now.getFullYear() === year;
  const curQ = thisYear ? Math.floor(now.getMonth() / 3) + 1 : 0;
  const part = plany_yearPart(year, now);
  const weekFocus = typeof planw_monday === 'function' ? localStorage.getItem('nylaos_week_focus_' + toDateKey(planw_monday(0))) || '' : '';

  const addGoal = (q) => {
    const k = q || 'y'; const title = (draft[k] || '').trim(); if (!title) return;
    const next = [...goals, plany_newGoal(title, year, q)];
    setGoals(next); localStorage.setItem('nylaos_goals', JSON.stringify(next)); setDraft(d => ({ ...d, [k]: '' }));
    toast(q ? `Added to Q${q}` : `Added to ${year}`, 'success', 1200);
  };

  const yearly = live.filter(g => (g.periodType || 'yearly') === 'yearly' && String(g.periodValue || '') === String(year));
  const dated = live.filter(g => String(g.targetDate || '').startsWith(year + '-')).sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const all = [...yearly, ...live.filter(g => plany_quarterOf(g, year))];
  const avg = all.length ? Math.round(all.reduce((s, g) => s + pct(g), 0) / all.length) : 0;

  // The year in days: tasks finished + habits checked, per day.
  const counts = {};
  tasks.forEach(t => { if (t.done && String(t.completedDate || '').startsWith(year + '-')) counts[t.completedDate] = (counts[t.completedDate] || 0) + 1; });
  Object.keys(log).forEach(k => { const d = k.slice(k.lastIndexOf('_') + 1); if (log[k] && d.startsWith(year + '-')) counts[d] = (counts[d] || 0) + 1; });
  const first = new Date(year, 0, 1, 12); const lead = (first.getDay() + 6) % 7;
  const cells = []; for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = new Date(first); d.getFullYear() === year; d.setDate(d.getDate() + 1)) cells.push(toDateKey(d));
  const tone = n => !n ? C.secondaryBg : n === 1 ? `${C.rose}40` : n <= 3 ? `${C.rose}80` : n <= 5 ? `${C.rose}bb` : C.rose;
  const active = Object.keys(counts).length;
  const daysIn = Math.round((new Date(year + 1, 0, 1) - new Date(year, 0, 1)) / 86400000);
  const dayNo = Math.floor((now - new Date(year, 0, 1)) / 86400000) + 1;
  const status = part <= 0 ? `Starts in ${Math.ceil((new Date(year, 0, 1) - now) / 86400000)} days` : part >= 1 ? 'Wrapped' : `Day ${dayNo} of ${daysIn}`;

  const GoalLine = ({ g }) => {
    const p = pct(g);
    return (
      <button onClick={() => go(g.periodType === 'quarterly' ? 'Quarterly' : g.periodType === 'monthly' ? 'Monthly' : 'Yearly')}
        style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '7px 0', cursor: 'pointer', fontFamily: 'inherit' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5, color: C.text, marginBottom: 5 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.title}</span>
          <span style={{ color: p >= 100 ? C.rose : C.textMuted, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{p >= 100 ? '✓' : `${p}%`}</span>
        </div>
        <div style={{ height: 3, borderRadius: 2, background: C.secondaryBg }}><div style={{ width: `${p}%`, height: '100%', borderRadius: 2, background: C.rose }} /></div>
      </button>
    );
  };
  // Called as a function, not <AddLine/>, so the input is not remounted (and loses focus) on every keystroke.
  const addLine = ({ k, q, hint }) => (
    <input value={draft[k] || ''} onChange={e => setDraft(d => ({ ...d, [k]: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') addGoal(q); }}
      placeholder={hint} aria-label={hint}
      style={{ width: '100%', marginTop: 6, border: `1px dashed ${C.border}`, borderRadius: 8, background: 'transparent', fontSize: 12, color: C.text, padding: '6px 8px', fontFamily: 'inherit' }} />
  );
  const empty = (t) => <div style={{ fontSize: 12, color: C.textMuted, padding: '6px 0' }}>{t}</div>;

  return (
    <div className="fade-in">
      <PageTitle subtitle={`${all.length} goal${all.length === 1 ? '' : 's'} · ${avg}% of the way · ${active} active day${active === 1 ? '' : 's'}`}
        right={<div style={{ display: 'flex', gap: 6 }}>
          {[now.getFullYear(), now.getFullYear() + 1].map(y => <Pill key={y} active={year === y} onClick={() => setYear(y)}>{y}</Pill>)}
        </div>}>Your year</PageTitle>

      {/* The year's cover: the numeral, the theme, where the year stands, the goals for all of it. */}
      <Card style={{ marginBottom: 14, padding: isMobile ? 16 : '22px 26px', background: `linear-gradient(135deg, ${C.card} 50%, ${C.rose}12)` }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1.15fr) minmax(0,1fr)', gap: isMobile ? 18 : 34 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: isMobile ? 46 : 64, lineHeight: .9, color: C.rose, letterSpacing: -1 }}>{year}</span>
              <span style={{ ...plany_label, color: C.textLight }}>{status}</span>
            </div>
            <textarea value={theme} onChange={e => { setTheme(e.target.value); localStorage.setItem(themeKey, e.target.value); }} rows={3}
              placeholder={`${year} in a sentence. What do you want to create, become, or achieve?`}
              style={{ width: '100%', resize: 'none', border: 'none', background: 'transparent', color: C.text, fontFamily: "'DM Serif Display',serif", fontSize: isMobile ? 19 : 22, lineHeight: 1.3, padding: 0, marginTop: 12 }} />
            {/* The year as one line: quarters marked, today a dot. */}
            <div style={{ position: 'relative', height: 26, marginTop: 8 }} aria-label={`${Math.round(part * 100)}% of ${year} gone`}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 4, borderRadius: 2, background: C.secondaryBg }} />
              <div style={{ position: 'absolute', left: 0, top: 8, height: 4, borderRadius: 2, width: `${part * 100}%`, background: C.rose }} />
              {[1, 2, 3].map(i => <div key={i} style={{ position: 'absolute', left: `${i * 25}%`, top: 5, width: 1, height: 10, background: C.border }} />)}
              {part > 0 && part < 1 && <div style={{ position: 'absolute', left: `calc(${part * 100}% - 6px)`, top: 4, width: 12, height: 12, borderRadius: '50%', background: C.card, border: `2px solid ${C.rose}` }} />}
              {[1, 2, 3, 4].map(i => <span key={i} style={{ position: 'absolute', left: `${(i - 1) * 25}%`, top: 16, fontSize: 10, color: i === curQ ? C.rose : C.textMuted, paddingLeft: 2 }}>Q{i}</span>)}
            </div>
          </div>
          <div>
            <div style={{ ...plany_label, color: C.rose, marginBottom: 2 }}>Goals for the year</div>
            {yearly.length ? yearly.map(g => <GoalLine key={g.id} g={g} />) : empty('The big ones, for all of the year.')}
            {addLine({ k: 'y', q: 0, hint: `Add a goal for ${year}` })}
          </div>
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, minmax(0,1fr))', gap: 10, marginBottom: 14 }}>
        {[1, 2, 3, 4].map(q => {
          const list = live.filter(g => plany_quarterOf(g, year) === q);
          const isNow = q === curQ;
          const qEnd = new Date(year, q * 3, 1); const weeksLeft = Math.max(0, Math.ceil((qEnd - now) / (7 * 86400000)));
          const over = thisYear ? q < curQ : year < now.getFullYear();
          return (
            <Card key={q} style={{ padding: '14px 14px 12px', marginBottom: 0, display: 'flex', flexDirection: 'column', opacity: over ? .7 : 1,
              ...(isNow ? { borderColor: `${C.rose}90`, background: `linear-gradient(180deg, ${C.rose}10, ${C.card} 45%)` } : {}) }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, color: isNow ? C.rose : C.text }}>Q{q}</span>
                <span style={{ fontSize: 11, color: isNow ? C.rose : C.textMuted }}>{isNow ? `${weeksLeft} week${weeksLeft === 1 ? '' : 's'} left` : PLANY_MONTHS.slice((q - 1) * 3, q * 3).join(' · ')}</span>
              </div>
              {isNow && (
                <button onClick={() => window._navigateTo('plan', 'This Week')} style={{ textAlign: 'left', margin: '8px 0 2px', padding: '8px 10px', borderRadius: 10, border: `0.5px solid ${C.border}`, background: C.card, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <div style={{ ...plany_label, fontSize: 9.5, color: C.textLight }}>This week</div>
                  <div style={{ fontSize: 12.5, color: weekFocus ? C.text : C.textMuted, marginTop: 2 }}>{weekFocus || 'Set the week’s focus'}</div>
                </button>
              )}
              <div style={{ margin: '6px 0 0', flex: 1 }}>{list.length ? list.map(g => <GoalLine key={g.id} g={g} />) : empty('Nothing set yet.')}</div>
              {addLine({ k: q, q, hint: `Add to Q${q}` })}
            </Card>
          );
        })}
      </div>

      <Card style={{ marginBottom: 14, overflowX: 'auto' }}>
        <SectionHeading>Timeline</SectionHeading>
        <div style={{ minWidth: 640, position: 'relative' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '180px repeat(12, minmax(0,1fr))', fontSize: 10.5, color: C.textMuted, letterSpacing: .6, textTransform: 'uppercase', marginBottom: 6 }}>
            <span />{PLANY_MONTHS.map((m, i) => <span key={m} style={{ color: thisYear && now.getMonth() === i ? C.rose : C.textMuted }}>{m}</span>)}
          </div>
          {dated.length ? dated.map(g => {
            const end = +g.targetDate.slice(5, 7) - 1;
            const c = String(g.created || '');
            const start = c.startsWith(year + '-') ? Math.min(+c.slice(5, 7) - 1, end) : 0;
            const p = pct(g);
            return (
              <button key={g.id} onClick={() => go('Overview')} style={{ display: 'grid', width: '100%', gridTemplateColumns: '180px repeat(12, minmax(0,1fr))', alignItems: 'center', padding: '5px 0', border: 'none', borderTop: `1px solid ${C.border}`, background: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                <span style={{ fontSize: 12.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 10 }}>{g.title}</span>
                <span style={{ gridColumn: `${start + 2} / ${end + 3}`, height: 18, borderRadius: 9, background: `${C.rose}22`, position: 'relative', overflow: 'hidden', display: 'block' }}>
                  <span style={{ position: 'absolute', inset: 0, width: `${p}%`, background: `${C.rose}99`, borderRadius: 9 }} />
                  <span style={{ position: 'absolute', right: 6, top: 2, fontSize: 10, color: C.text, fontVariantNumeric: 'tabular-nums' }}>{p}%</span>
                </span>
              </button>
            );
          }) : empty(`No goals with a date in ${year} yet. Give a goal a target date and it shows here.`)}
          {thisYear && dated.length > 0 && (
            <div aria-hidden="true" style={{ position: 'absolute', top: 18, bottom: 0, left: `calc(180px + (100% - 180px) * ${part})`, width: 1, background: C.rose, opacity: .6 }} />
          )}
        </div>
      </Card>

      <Card style={{ overflowX: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <SectionHeading>The year in days</SectionHeading>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: C.textMuted }}>
            Less {[0, 1, 3, 5, 6].map(n => <span key={n} style={{ width: 10, height: 10, borderRadius: 2, background: tone(n) }} />)} More
          </span>
        </div>
        <div style={{ fontSize: 12, color: C.textLight, margin: '-4px 0 10px' }}>Each square is a day: tasks finished and habits checked.</div>
        <div style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, 11px)', gridAutoColumns: '11px', gap: 3, minWidth: 'max-content' }}>
          {cells.map((k, i) => <span key={i} title={k ? `${k}: ${counts[k] || 0}` : ''} style={{ width: 11, height: 11, borderRadius: 2, background: k ? tone(counts[k] || 0) : 'transparent', outline: k === toDateKey() ? `1px solid ${C.rose}` : 'none' }} />)}
        </div>
      </Card>
    </div>
  );
};
