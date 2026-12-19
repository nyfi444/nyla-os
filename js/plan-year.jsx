/* ── Plan › Your Year (Dec 19, 2026) ──────────────────────────────────
   From the planner inspo Nyla sent, and the start of her 2027 master plan:
   the year on one page. Her theme for the year on top, then Q1 to Q4 side
   by side with the goals set for each quarter, every dated goal on a
   12-month line, and the year in days (how much got done each day).

   It reads Goals; it adds no goals of its own. "Add a goal" opens Goals on
   the right quarter, so a goal lives in one place.

   Data
     nylaos_goals                      goals (periodType yearly|quarterly|monthly)
     nylaos_reflection_year_<YYYY>     the year's theme, shared with Goals › Yearly
     nylaos_tasks, nylaos_habit_log    for the year in days

   Exports: PlanYear()
   Loads before the main app script: the top level only declares names.
   Every top-level name starts with plany_ / PlanY. */

const plany_read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
const PLANY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Which quarter (1-4) of year y a goal belongs to, or 0 when it isn't tied to one.
const plany_quarterOf = (g, y) => {
  const v = String(g.periodValue || '');
  if (g.periodType === 'quarterly' && v.startsWith(y + '-Q')) return +v.slice(-1) || 0;
  if (g.periodType === 'monthly' && v.startsWith(y + '-')) return Math.ceil((+v.split('-')[1] || 1) / 3);
  return 0;
};

const PlanYear = () => {
  const isMobile = useIsMobile();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0));
  const goals = plany_read('nylaos_goals', []).filter(g => !g.deleted);
  const tasks = plany_read('nylaos_tasks', []);
  const log = plany_read('nylaos_habit_log', {});
  const themeKey = `nylaos_reflection_year_${year}`;
  const [theme, setTheme] = useState(() => localStorage.getItem(themeKey) || '');
  useEffect(() => { setTheme(localStorage.getItem(themeKey) || ''); }, [themeKey]);
  const pct = g => typeof goalProgress === 'function' ? goalProgress(g, tasks) : (g.progress || 0);
  const go = (sub) => window._navigateTo && window._navigateTo('goals', sub);
  const curQ = now.getFullYear() === year ? Math.floor(now.getMonth() / 3) + 1 : 0;

  const yearly = goals.filter(g => (g.periodType || 'yearly') === 'yearly' && String(g.periodValue || '') === String(year));
  const dated = goals.filter(g => String(g.targetDate || '').startsWith(year + '-')).sort((a, b) => a.targetDate.localeCompare(b.targetDate));

  // The year in days: tasks finished + habits checked, per day.
  const counts = {};
  tasks.forEach(t => { if (t.done && String(t.completedDate || '').startsWith(year + '-')) counts[t.completedDate] = (counts[t.completedDate] || 0) + 1; });
  Object.keys(log).forEach(k => { const d = k.slice(k.lastIndexOf('_') + 1); if (log[k] && d.startsWith(year + '-')) counts[d] = (counts[d] || 0) + 1; });
  const first = new Date(year, 0, 1, 12); const lead = (first.getDay() + 6) % 7;
  const cells = []; for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = new Date(first); d.getFullYear() === year; d.setDate(d.getDate() + 1)) cells.push(toDateKey(d));
  const tone = n => !n ? C.secondaryBg : n === 1 ? `${C.rose}40` : n <= 3 ? `${C.rose}80` : n <= 5 ? `${C.rose}bb` : C.rose;
  const active = Object.keys(counts).length;

  const GoalLine = ({ g }) => {
    const p = pct(g);
    return (
      <button onClick={() => go(g.periodType === 'quarterly' ? 'Quarterly' : g.periodType === 'monthly' ? 'Monthly' : 'Yearly')}
        style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '7px 0', cursor: 'pointer', fontFamily: 'inherit' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5, color: C.text, marginBottom: 5 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.title}</span>
          <span style={{ color: C.textMuted, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{p}%</span>
        </div>
        <div style={{ height: 3, borderRadius: 2, background: C.secondaryBg }}><div style={{ width: `${p}%`, height: '100%', borderRadius: 2, background: C.rose }} /></div>
      </button>
    );
  };
  const empty = (t) => <div style={{ fontSize: 12, color: C.textMuted, padding: '6px 0' }}>{t}</div>;

  return (
    <div className="fade-in">
      <PageTitle subtitle={`${yearly.length + goals.filter(g => plany_quarterOf(g, year)).length} goals set for ${year} · ${active} active days`}
        right={<div style={{ display: 'flex', gap: 6 }}>
          {[now.getFullYear(), now.getFullYear() + 1].map(y => <Pill key={y} active={year === y} onClick={() => setYear(y)}>{y}</Pill>)}
        </div>}>Your year</PageTitle>

      <Card style={{ marginBottom: 14, display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1.1fr) minmax(0,1fr)', gap: isMobile ? 14 : 28 }}>
        <div>
          <div style={{ fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: C.textLight, marginBottom: 6 }}>{year}, in a sentence</div>
          <textarea value={theme} onChange={e => { setTheme(e.target.value); localStorage.setItem(themeKey, e.target.value); }} rows={3}
            placeholder={`Your word or theme for ${year}. What do you want to create, become, or achieve?`}
            style={{ width: '100%', resize: 'none', border: 'none', background: 'transparent', color: C.text, fontFamily: "'DM Serif Display',serif", fontSize: 22, lineHeight: 1.3, padding: 0 }} />
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 }}>
            <span style={{ fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: C.textLight }}>Goals for the year</span>
            <LinkBtn onClick={() => go('Yearly')}>+ Add</LinkBtn>
          </div>
          {yearly.length ? yearly.map(g => <GoalLine key={g.id} g={g} />) : empty('No yearly goals yet.')}
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, minmax(0,1fr))', gap: 10, marginBottom: 14 }}>
        {[1, 2, 3, 4].map(q => {
          const list = goals.filter(g => plany_quarterOf(g, year) === q);
          return (
            <Card key={q} style={{ padding: '14px 14px 10px', ...(q === curQ ? { borderColor: C.rose } : {}) }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 22, color: C.text }}>Q{q}</span>
                <span style={{ fontSize: 11, color: q === curQ ? C.rose : C.textMuted }}>{q === curQ ? 'Now' : PLANY_MONTHS.slice((q - 1) * 3, q * 3).join(' · ')}</span>
              </div>
              <div style={{ margin: '6px 0 4px', minHeight: 60 }}>{list.length ? list.map(g => <GoalLine key={g.id} g={g} />) : empty('Nothing set yet.')}</div>
              <LinkBtn onClick={() => go('Quarterly')}>+ Add a goal</LinkBtn>
            </Card>
          );
        })}
      </div>

      <Card style={{ marginBottom: 14, overflowX: 'auto' }}>
        <SectionHeading>Timeline</SectionHeading>
        <div style={{ minWidth: 640 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '180px repeat(12, minmax(0,1fr))', fontSize: 10.5, color: C.textMuted, letterSpacing: .6, textTransform: 'uppercase', marginBottom: 6 }}>
            <span />{PLANY_MONTHS.map((m, i) => <span key={m} style={{ color: now.getFullYear() === year && now.getMonth() === i ? C.rose : C.textMuted }}>{m}</span>)}
          </div>
          {dated.length ? dated.map(g => {
            const end = +g.targetDate.slice(5, 7) - 1;
            const c = String(g.created || '');
            const start = c.startsWith(year + '-') ? Math.min(+c.slice(5, 7) - 1, end) : 0;
            return (
              <div key={g.id} style={{ display: 'grid', gridTemplateColumns: '180px repeat(12, minmax(0,1fr))', alignItems: 'center', padding: '5px 0', borderTop: `1px solid ${C.border}` }}>
                <span style={{ fontSize: 12.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 10 }}>{g.title}</span>
                <div style={{ gridColumn: `${start + 2} / ${end + 3}`, height: 18, borderRadius: 5, background: `${C.rose}26`, position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', inset: 0, width: `${pct(g)}%`, background: `${C.rose}88` }} />
                </div>
              </div>
            );
          }) : empty(`No goals with a date in ${year} yet. Give a goal a target date and it shows here.`)}
        </div>
      </Card>

      <Card style={{ overflowX: 'auto' }}>
        <SectionHeading>The year in days</SectionHeading>
        <div style={{ fontSize: 12, color: C.textLight, margin: '-4px 0 10px' }}>Each square is a day. Darker means more tasks finished and habits checked.</div>
        <div style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, 11px)', gridAutoColumns: '11px', gap: 3, minWidth: 'max-content' }}>
          {cells.map((k, i) => <span key={i} title={k ? `${k}: ${counts[k] || 0}` : ''} style={{ width: 11, height: 11, borderRadius: 2, background: k ? tone(counts[k] || 0) : 'transparent' }} />)}
        </div>
      </Card>
    </div>
  );
};
