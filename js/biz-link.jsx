/* The business card on Home (Dec 4 2026): each linked business's open to-dos, what is due this week and overdue,
   and one or two of its numbers. Checking a to-do here checks it off in the business (js/biz-link.js sends it).
   Shows nothing until a business is connected. Plan: the Obsidian note 03 Projects/Nyla OS/Business Link Plan.md.
   No top-level constant reads app globals (C, toast) at load time (tests/coach-load-order.test.mjs's rule). */
class BizBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.warn('Business card failed to render', e); }
  render() { return this.state.failed ? null : this.props.children; }
}

const biz_ago = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return !isFinite(m) ? '' : m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
const biz_num = (n) => (n.money ? '$' + Number(n.value).toLocaleString('en-US', { maximumFractionDigits: 0 }) : Number(n.value).toLocaleString('en-US'));

const BizCardBody = () => {
  const read = () => ({ cache: window.nylaBiz ? window.nylaBiz.cache() : null, tasks: JSON.parse(localStorage.getItem('nylaos_tasks') || '[]') });
  const [st, setSt] = useState(read);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const f = () => setSt(read());
    window.addEventListener('nyla-biz-changed', f); window.addEventListener('nyla-tasks-changed', f);
    return () => { window.removeEventListener('nyla-biz-changed', f); window.removeEventListener('nyla-tasks-changed', f); };
  }, []);
  const list = (st.cache && st.cache.businesses) || [];
  if (!list.length) return null;
  const today = toDateKey();
  const check = (id) => {
    const all = JSON.parse(localStorage.getItem('nylaos_tasks') || '[]');
    const { list: next, nowDone } = toggleTaskIn(all, id);
    localStorage.setItem('nylaos_tasks', JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('nyla-tasks-changed'));
    if (window.nylaBiz) window.nylaBiz.soon();
    if (nowDone) toast('Done ✓ (sending to the business)', 'success', 1400);
  };
  const again = () => { if (!window.nylaBiz) return; setBusy(true); window.nylaBiz.refresh().finally(() => setBusy(false)); };
  return (
    <div style={{ marginBottom: 16, padding: '14px 16px', borderRadius: 16, border: `0.5px solid ${C.border}`, background: C.card }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 12.5, color: C.rose, fontWeight: 600 }}>Your businesses</span>
        <span style={{ fontSize: 11, color: C.textMuted }}>{st.cache.at ? `updated ${biz_ago(st.cache.at)}` : ''}</span>
        <button onClick={again} disabled={busy} style={{ marginLeft: 'auto', fontSize: 12, color: C.rose, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', minHeight: 32 }}>{busy ? 'Checking…' : 'Refresh'}</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(240px, 1fr))`, gap: 14 }}>
        {list.map((b) => {
          const mine = st.tasks.filter((t) => t.biz && t.biz.key === b.key && !t.done)
            .sort((x, y) => (x.calendarDate || '9999') < (y.calendarDate || '9999') ? -1 : 1);
          const late = mine.filter((t) => t.calendarDate && t.calendarDate < today).length;
          return (
            <div key={b.key} style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: C.text }}>💼 {b.name}</div>
              {!b.ok ? <div style={{ fontSize: 12, color: C.textLight, marginTop: 4 }}>{b.error}</div> : (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '6px 0 8px' }}>
                    {[`${mine.length} open`, late ? `${late} overdue` : null, b.counts && b.counts.dueWeek ? `${b.counts.dueWeek} this week` : null, ...(b.numbers || []).map((n) => `${n.label}: ${biz_num(n)}`)].filter(Boolean).map((c) => (
                      <span key={c} style={{ fontSize: 11.5, color: C.textLight, padding: '3px 10px', borderRadius: 20, background: C.pinkLight, border: `0.5px solid ${C.border}` }}>{c}</span>
                    ))}
                  </div>
                  {mine.slice(0, 3).map((t) => (
                    <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 34 }}>
                      <Checkbox size={16} checked={false} onChange={() => check(t.id)} />
                      <span style={{ fontSize: 12.5, color: C.text, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.text}</span>
                      {t.calendarDate && <span style={{ fontSize: 11, color: t.calendarDate < today ? '#d05a5a' : C.textMuted, whiteSpace: 'nowrap' }}>{t.calendarDate < today ? 'overdue' : prettyDue(t.calendarDate)?.label}</span>}
                    </div>
                  ))}
                  {!mine.length && <div style={{ fontSize: 12, color: C.textLight }}>Nothing open. Nice.</div>}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
const BizCard = () => <BizBoundary><BizCardBody /></BizBoundary>;
