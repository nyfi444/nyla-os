/* ── Money hub (Nov 30, 2026) ─────────────────────────────────────────────
   Revenue by venture, expenses, monthly goals and a runway view, so she (and
   the coach) can see which businesses actually pay. Her own tracking only:
   no advice, no bank connections, nothing leaves the device but the normal sync.

   Exports
     MoneyPanel({ sub })     sub: 'Overview' | 'Income' | 'Expenses' | 'Goals & Runway'
     window.nylaHubs.money   { context() } — a few lines for the AI agents

   Storage
     nylaos_money  { entries:[{ id, kind:'income'|'expense', amount, date:'YYYY-MM-DD',
                     venture (one of VENTURES, or 'Personal'), category, note,
                     recurring:null|'monthly' }],
                     goals:{ 'YYYY-MM': { [venture]: amount } },
                     cash: number (cash on hand, typed by her), cashUpdated:'YYYY-MM-DD' }
     A recurring monthly entry counts in every month from its own month onward.

   Loads before the main script (after js/hubs-core.js): the top level only
   defines things; app globals (C, Card, VENTURES…) are read at render time.
   Every top-level name is prefixed mny_ / Mny. */

const MNY_KEY = 'nylaos_money';
const MNY_CATEGORIES = {
  income: ['Sales', 'Services', 'Sponsorship', 'Affiliate', 'Grant', 'Paycheck', 'Other'],
  expense: ['Inventory', 'Software', 'Ads', 'Contractors', 'Fees', 'Supplies', 'Shipping', 'Education', 'Personal', 'Other'],
};
const MNY_COLORS = ['#c4607a', '#9080d8', '#5b8ed6', '#4f9d8a', '#c4904a', '#a8467a', '#d0843e', '#7a9a4a', '#b07ad0', '#6a8caf'];

// ── Data ─────────────────────────────────────────────────────────────────
const mny_clean = raw => {
  const d = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const entries = (Array.isArray(d.entries) ? d.entries : []).filter(e => e && e.id != null && (e.kind === 'income' || e.kind === 'expense') && hub_isKey(e.date) && isFinite(Number(e.amount)));
  return { ...d, entries, goals: d.goals && typeof d.goals === 'object' ? d.goals : {}, cash: isFinite(Number(d.cash)) && d.cash !== '' && d.cash != null ? Number(d.cash) : null };
};
const mny_load = () => mny_clean(hub_read(MNY_KEY, {}));
const mny_save = fn => {
  const raw = hub_read(MNY_KEY, {});
  if (raw && (typeof raw !== 'object' || Array.isArray(raw))) { try { toast('Could not read your money records, so nothing was changed.', 'error', 4000); } catch (e) {} return false; }
  const cur = mny_clean(raw);
  return hub_write(MNY_KEY, fn(cur));
};
const mny_ventures = () => { const v = typeof VENTURES !== 'undefined' && Array.isArray(VENTURES) ? VENTURES : []; return [...v, 'Personal']; };
const mny_ym = key => String(key).slice(0, 7);
const mny_thisYm = () => mny_ym(hub_today());
const mny_shiftYm = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${hub_pad(d.getMonth() + 1)}`; };
const mny_ymLabel = (ym, long) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-US', long ? { month: 'long', year: 'numeric' } : { month: 'short' }); };
const mny_inMonth = (e, ym) => e.recurring === 'monthly' ? mny_ym(e.date) <= ym : mny_ym(e.date) === ym;
const mny_totals = (data, ym) => {
  const by = {}; let inc = 0, exp = 0;
  data.entries.forEach(e => {
    if (!mny_inMonth(e, ym)) return;
    const v = e.venture || 'Personal', a = Math.abs(Number(e.amount) || 0);
    by[v] = by[v] || { inc: 0, exp: 0 };
    if (e.kind === 'income') { by[v].inc += a; inc += a; } else { by[v].exp += a; exp += a; }
  });
  return { by, inc, exp, net: inc - exp };
};
const mny_color = v => { const i = mny_ventures().indexOf(v); return MNY_COLORS[(i < 0 ? 0 : i) % MNY_COLORS.length]; };
// Average net burn over the last 3 full months (positive number = burning).
const mny_runway = data => {
  const ym = mny_thisYm();
  const nets = [1, 2, 3].map(n => mny_totals(data, mny_shiftYm(ym, -n)).net);
  const used = nets.filter((n, i) => data.entries.some(e => mny_inMonth(e, mny_shiftYm(ym, -(i + 1)))));
  const avgNet = used.length ? used.reduce((a, b) => a + b, 0) / used.length : null;
  const burn = avgNet != null && avgNet < 0 ? -avgNet : 0;
  const months = burn > 0 && data.cash != null ? data.cash / burn : null;
  return { avgNet, burn, months, haveHistory: used.length > 0 };
};

const useMnyData = () => {
  const [data, setData] = React.useState(mny_load);
  React.useEffect(() => {
    const re = () => setData(mny_load());
    window.addEventListener('nyla-hub-changed', re); window.addEventListener('nyla:data-changed', re); window.addEventListener('storage', re);
    return () => { window.removeEventListener('nyla-hub-changed', re); window.removeEventListener('nyla:data-changed', re); window.removeEventListener('storage', re); };
  }, []);
  const update = fn => { if (mny_save(fn)) setData(mny_load()); };
  return [data, update];
};

window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.money = {
  context() {
    const data = mny_load();
    if (!data.entries.length && data.cash == null) return '';
    const t = mny_totals(data, mny_thisYm());
    const top = Object.entries(t.by).filter(([, v]) => v.inc > 0).sort((a, b) => b[1].inc - a[1].inc).slice(0, 3).map(([v, x]) => `${v} ${hub_money(x.inc)}`);
    const r = mny_runway(data);
    const lines = [`Money this month: revenue ${hub_money(t.inc)}, expenses ${hub_money(t.exp)}, net ${hub_money(t.net)}.`];
    if (top.length) lines.push(`Top earning ventures this month: ${top.join(' · ')}.`);
    if (r.months != null) lines.push(`Runway: about ${r.months.toFixed(1)} months of cash at the recent burn.`);
    else if (r.haveHistory && r.avgNet != null && r.avgNet >= 0) lines.push('Cash-flow positive over the last 3 months.');
    return lines.join('\n');
  },
};

// ── Small pieces ─────────────────────────────────────────────────────────
const mny_field = () => ({ padding: '9px 11px', borderRadius: 10, border: `0.5px solid ${C.border}`, background: C.pinkLight, color: C.text, fontSize: 13.5, fontFamily: 'inherit', minWidth: 0, width: '100%', boxSizing: 'border-box' });
const mny_btn = primary => ({ padding: '9px 16px', borderRadius: 20, border: `0.5px solid ${primary ? C.rose : C.border}`, background: primary ? C.rose : C.card, color: primary ? '#fff' : C.rose, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' });

const MnyBar = ({ value, max, color, label, right }) => (
  <div style={{ marginBottom: 9 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5, color: C.text, marginBottom: 4 }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ color: C.textLight, flexShrink: 0 }}>{right}</span>
    </div>
    <div style={{ height: 8, borderRadius: 8, background: `${C.pink}50`, overflow: 'hidden' }}>
      <div style={{ width: `${max > 0 ? Math.min(100, Math.max(0, value / max * 100)) : 0}%`, height: '100%', borderRadius: 8, background: color || C.rose, transition: 'width .3s' }} />
    </div>
  </div>
);

const MnyMonthPicker = ({ ym, setYm }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
    <button onClick={() => setYm(mny_shiftYm(ym, -1))} style={mny_btn()} aria-label="Previous month">‹</button>
    <span style={{ fontSize: 13, color: C.rose, minWidth: 110, textAlign: 'center' }}>{mny_ymLabel(ym, true)}</span>
    <button onClick={() => setYm(mny_shiftYm(ym, 1))} style={mny_btn()} aria-label="Next month">›</button>
  </div>
);

const MnyEntryForm = ({ kind, initial, onSave, onCancel }) => {
  const [f, setF] = React.useState(() => ({ amount: '', date: hub_today(), venture: mny_ventures()[0] || 'Personal', category: MNY_CATEGORIES[kind][0], note: '', recurring: null, ...(initial || {}) }));
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const save = () => {
    const amount = Math.abs(Number(String(f.amount).replace(/[$,\s]/g, '')));
    if (!amount || !isFinite(amount)) { toast('Add an amount first', 'info', 1800); return; }
    if (!hub_isKey(f.date)) { toast('Pick a date', 'info', 1800); return; }
    onSave({ ...f, amount, kind });
    if (!initial) setF(x => ({ ...x, amount: '', note: '' }));
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, alignItems: 'end' }}>
      <div><FieldLabel>Amount</FieldLabel><input inputMode="decimal" value={f.amount} onChange={e => set('amount', e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} placeholder="$0" style={mny_field()} /></div>
      <div><FieldLabel>Date</FieldLabel><input type="date" value={f.date} onChange={e => set('date', e.target.value)} style={mny_field()} /></div>
      <div><FieldLabel>Venture</FieldLabel><select value={f.venture} onChange={e => set('venture', e.target.value)} style={mny_field()}>{mny_ventures().map(v => <option key={v}>{v}</option>)}</select></div>
      <div><FieldLabel>Category</FieldLabel><select value={f.category} onChange={e => set('category', e.target.value)} style={mny_field()}>{MNY_CATEGORIES[kind].map(v => <option key={v}>{v}</option>)}</select></div>
      <div style={{ gridColumn: '1 / -1' }}><FieldLabel>Note</FieldLabel><input value={f.note} onChange={e => set('note', e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} placeholder={kind === 'income' ? 'e.g. November orders' : 'e.g. Shopify plan'} style={mny_field()} /></div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: C.textLight, cursor: 'pointer' }}>
        <input type="checkbox" checked={f.recurring === 'monthly'} onChange={e => set('recurring', e.target.checked ? 'monthly' : null)} /> Repeats every month
      </label>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {onCancel && <button onClick={onCancel} style={mny_btn()}>Cancel</button>}
        <button onClick={save} style={mny_btn(true)}>{initial ? 'Save' : kind === 'income' ? '+ Add income' : '+ Add expense'}</button>
      </div>
    </div>
  );
};

// ── Income / Expenses ────────────────────────────────────────────────────
const MnyLedger = ({ kind }) => {
  const [data, update] = useMnyData();
  const [ym, setYm] = React.useState(mny_thisYm);
  const [editing, setEditing] = React.useState(null);
  const list = data.entries.filter(e => e.kind === kind && mny_inMonth(e, ym)).sort((a, b) => b.date.localeCompare(a.date));
  const groups = {};
  list.forEach(e => { const v = e.venture || 'Personal'; (groups[v] = groups[v] || []).push(e); });
  const total = list.reduce((s, e) => s + Math.abs(Number(e.amount) || 0), 0);
  const add = f => { update(d => ({ ...d, entries: [...d.entries, { ...f, id: hub_id(), created: new Date().toISOString() }] })); toast(kind === 'income' ? 'Income added 💸' : 'Expense added', 'success', 1400); };
  const saveEdit = f => { update(d => ({ ...d, entries: d.entries.map(e => e.id === editing.id ? { ...e, ...f, updated: new Date().toISOString() } : e) })); setEditing(null); };
  const remove = e => { if (!confirm(`Delete ${hub_money(e.amount)}${e.note ? ` (${e.note})` : ''}?`)) return; update(d => ({ ...d, entries: d.entries.filter(x => x.id !== e.id) })); };
  const word = kind === 'income' ? 'Income' : 'Expenses';
  return (
    <div>
      <PageTitle subtitle={kind === 'income' ? 'Every dollar that came in, by venture' : 'What each venture costs to run'} right={<MnyMonthPicker ym={ym} setYm={setYm} />}>{kind === 'income' ? '💸 Income' : '🧾 Expenses'}</PageTitle>
      <Card style={{ marginBottom: 14 }}><MnyEntryForm kind={kind} onSave={add} /></Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '4px 2px 10px', gap: 8, flexWrap: 'wrap' }}>
        <SectionHeading style={{ marginBottom: 0 }}>{word} in {mny_ymLabel(ym, true)}</SectionHeading>
        <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 20, color: kind === 'income' ? '#4f9d8a' : C.rose }}>{hub_money(total)}</span>
      </div>
      {!list.length && <EmptyState icon={kind === 'income' ? '💸' : '🧾'} title={`No ${word.toLowerCase()} this month yet`} text="Add one above. Monthly ones (like a subscription or a retainer) only need adding once." />}
      {Object.entries(groups).sort((a, b) => b[1].reduce((s, e) => s + Number(e.amount), 0) - a[1].reduce((s, e) => s + Number(e.amount), 0)).map(([v, rows]) => (
        <Card key={v} style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600, color: C.text, minWidth: 0 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: mny_color(v), flexShrink: 0 }} />{v}</span>
            <span style={{ fontSize: 13.5, color: C.textLight }}>{hub_money(rows.reduce((s, e) => s + Math.abs(Number(e.amount) || 0), 0))}</span>
          </div>
          {rows.map(e => editing && editing.id === e.id ? (
            <div key={e.id} style={{ padding: '10px 0', borderTop: `0.5px solid ${C.border}` }}><MnyEntryForm kind={kind} initial={e} onSave={saveEdit} onCancel={() => setEditing(null)} /></div>
          ) : (
            <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: `0.5px solid ${C.border}`, fontSize: 13 }}>
              <span style={{ color: C.textMuted, width: 48, flexShrink: 0 }}>{hub_fmt(e.date)}</span>
              <span style={{ flex: 1, minWidth: 0, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.note || e.category}{e.recurring === 'monthly' && <span title="Repeats every month" style={{ marginLeft: 6, fontSize: 11, color: C.accent }}>↻ monthly</span>}</span>
              <span style={{ color: C.textLight, flexShrink: 0 }}>{hub_money(e.amount)}</span>
              <button onClick={() => setEditing(e)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: C.accent, fontSize: 13 }} aria-label="Edit">✎</button>
              <button onClick={() => remove(e)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: C.textMuted, fontSize: 13 }} aria-label="Delete">✕</button>
            </div>
          ))}
        </Card>
      ))}
    </div>
  );
};

// ── Overview ─────────────────────────────────────────────────────────────
const MnyTrend = ({ data, months }) => {
  const series = months.map(ym => mny_totals(data, ym));
  const ventures = mny_ventures().filter(v => series.some(s => s.by[v] && s.by[v].inc > 0));
  const max = Math.max(1, ...series.map(s => s.inc));
  if (!ventures.length) return <div style={{ fontSize: 12.5, color: C.textMuted }}>Revenue shows here once you add some income.</div>;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 130 }}>
        {series.map((s, i) => (
          <div key={months[i]} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'stretch', height: '100%', justifyContent: 'flex-end' }} title={`${mny_ymLabel(months[i], true)}: ${hub_money(s.inc)}`}>
            <div style={{ display: 'flex', flexDirection: 'column-reverse', borderRadius: 6, overflow: 'hidden', height: `${s.inc / max * 100}%`, minHeight: s.inc ? 3 : 0 }}>
              {ventures.map(v => s.by[v] && s.by[v].inc ? <div key={v} style={{ height: `${s.by[v].inc / s.inc * 100}%`, background: mny_color(v) }} /> : null)}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>{months.map(ym => <div key={ym} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: C.textMuted }}>{mny_ymLabel(ym)}</div>)}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 10 }}>
        {ventures.map(v => <span key={v} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: C.textLight }}><span style={{ width: 8, height: 8, borderRadius: 4, background: mny_color(v) }} />{v}</span>)}
      </div>
    </div>
  );
};

const MnyOverview = () => {
  const [data] = useMnyData();
  const [ym, setYm] = React.useState(mny_thisYm);
  const t = mny_totals(data, ym);
  const rows = Object.entries(t.by).sort((a, b) => (b[1].inc - b[1].exp) - (a[1].inc - a[1].exp));
  const max = Math.max(1, ...rows.map(([, v]) => Math.max(v.inc, v.exp)));
  const top = rows.filter(([, v]) => v.inc > 0).sort((a, b) => b[1].inc - a[1].inc)[0];
  const losing = rows.filter(([, v]) => v.exp > v.inc).sort((a, b) => (a[1].inc - a[1].exp) - (b[1].inc - b[1].exp));
  const months = [-5, -4, -3, -2, -1, 0].map(n => mny_shiftYm(ym, n));
  const r = mny_runway(data);
  return (
    <div>
      <PageTitle subtitle="Which ventures actually pay" right={<MnyMonthPicker ym={ym} setYm={setYm} />}>💰 Money</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
        <StatTile label="Revenue" icon="💸" value={hub_money(t.inc)} color="#4f9d8a" />
        <StatTile label="Expenses" icon="🧾" value={hub_money(t.exp)} color={C.rose} />
        <StatTile label="Net" icon="✦" value={hub_money(t.net)} color={t.net >= 0 ? '#4f9d8a' : C.rose} sub={t.inc ? `${Math.round(t.net / t.inc * 100)}% margin` : null} />
        <StatTile label="Runway" icon="🛟" value={r.months != null ? `${r.months.toFixed(1)} mo` : data.cash == null ? '—' : '∞'} color={C.accent} sub={r.months != null ? 'at your recent burn' : data.cash == null ? 'add cash on hand' : 'cash-flow positive'} />
      </div>
      {!data.entries.length && <EmptyState icon="💰" title="Start with one number" text="Add this month's income and expenses by venture, and this page shows which businesses are paying their way." action={<button onClick={() => window._navigateTo && window._navigateTo('money', 'Income')} style={mny_btn(true)}>+ Add income</button>} />}
      {!!data.entries.length && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
          <Card>
            <SectionHeading>By venture · {mny_ymLabel(ym, true)}</SectionHeading>
            {!rows.length && <div style={{ fontSize: 12.5, color: C.textMuted }}>Nothing recorded this month.</div>}
            {rows.map(([v, x]) => (
              <div key={v} style={{ marginBottom: 12 }}>
                <MnyBar label={v} value={x.inc} max={max} color={mny_color(v)} right={`${hub_money(x.inc)} in`} />
                {x.exp > 0 && <MnyBar label="" value={x.exp} max={max} color={`${C.textMuted}`} right={`${hub_money(x.exp)} out · net ${hub_money(x.inc - x.exp)}`} />}
              </div>
            ))}
          </Card>
          <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
            {top && <Card style={{ background: C.gradA }}><div style={{ fontSize: 12, color: C.textLight }}>🏆 Top earner this month</div><div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 20, color: C.rose, marginTop: 2 }}>{top[0]}</div><div style={{ fontSize: 12.5, color: C.textLight }}>{hub_money(top[1].inc)} revenue · {hub_money(top[1].inc - top[1].exp)} net</div></Card>}
            {losing.length > 0 && <Card><div style={{ fontSize: 12, color: C.textLight, marginBottom: 6 }}>🌧 Costing more than it makes</div>{losing.map(([v, x]) => <div key={v} style={{ fontSize: 13, color: C.text, padding: '3px 0' }}>{v} <span style={{ color: C.rose }}>{hub_money(x.inc - x.exp)}</span></div>)}</Card>}
            <Card><SectionHeading>Last 6 months</SectionHeading><MnyTrend data={data} months={months} /></Card>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Goals & Runway ───────────────────────────────────────────────────────
const MnyGoals = () => {
  const [data, update] = useMnyData();
  const [ym, setYm] = React.useState(mny_thisYm);
  const [cashDraft, setCashDraft] = React.useState(null);
  const goals = (data.goals && data.goals[ym]) || {};
  const t = mny_totals(data, ym);
  const r = mny_runway(data);
  const setGoal = (v, val) => {
    const n = Math.abs(Number(String(val).replace(/[$,\s]/g, '')));
    update(d => { const g = { ...(d.goals || {}) }; const m = { ...(g[ym] || {}) }; if (n) m[v] = n; else delete m[v]; g[ym] = m; return { ...d, goals: g }; });
  };
  const copyLast = () => { const prev = (data.goals || {})[mny_shiftYm(ym, -1)]; if (!prev || !Object.keys(prev).length) { toast('No goals last month to copy', 'info', 1800); return; } update(d => ({ ...d, goals: { ...d.goals, [ym]: { ...prev } } })); };
  const saveCash = () => {
    const n = Number(String(cashDraft).replace(/[$,\s]/g, ''));
    if (cashDraft === '' || !isFinite(n)) { toast('Type a number for cash on hand', 'info', 1800); return; }
    update(d => ({ ...d, cash: n, cashUpdated: hub_today() })); setCashDraft(null);
  };
  const totalGoal = Object.values(goals).reduce((s, n) => s + Number(n || 0), 0);
  return (
    <div>
      <PageTitle subtitle="Monthly revenue goals and how long your cash lasts" right={<MnyMonthPicker ym={ym} setYm={setYm} />}>🎯 Goals & Runway</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <SectionHeading style={{ marginBottom: 0 }}>Revenue goals</SectionHeading>
            <button onClick={copyLast} style={{ ...mny_btn(), padding: '5px 12px', fontSize: 12 }}>Copy last month</button>
          </div>
          {totalGoal > 0 && <MnyBar label={<b>All ventures</b>} value={t.inc} max={totalGoal} color={C.rose} right={`${hub_money(t.inc)} of ${hub_money(totalGoal)}`} />}
          {mny_ventures().map(v => {
            const goal = Number(goals[v] || 0), got = (t.by[v] || {}).inc || 0;
            return (
              <div key={v} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 96px', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: `0.5px solid ${C.border}` }}>
                {goal ? <MnyBar label={v} value={got} max={goal} color={mny_color(v)} right={`${hub_money(got)} · ${Math.round(got / goal * 100)}%`} /> : <div style={{ fontSize: 12.5, color: C.textLight, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v}{got ? ` · ${hub_money(got)}` : ''}</div>}
                <input key={`${ym}-${v}-${goal}`} defaultValue={goal || ''} placeholder="Goal $" inputMode="decimal" onBlur={e => { if (String(e.target.value) !== String(goal || '')) setGoal(v, e.target.value); }} style={{ ...mny_field(), padding: '6px 9px', fontSize: 12.5 }} />
              </div>
            );
          })}
        </Card>
        <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <Card>
            <SectionHeading>🛟 Cash on hand</SectionHeading>
            {cashDraft == null ? (
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 26, color: C.rose }}>{data.cash == null ? '—' : hub_money(data.cash)}</div>
                  <div style={{ fontSize: 11.5, color: C.textMuted }}>{data.cashUpdated ? `updated ${hub_fmt(data.cashUpdated)}` : 'add what you have across your accounts'}</div>
                </div>
                <button onClick={() => setCashDraft(data.cash == null ? '' : String(data.cash))} style={mny_btn()}>Update</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <input autoFocus inputMode="decimal" value={cashDraft} onChange={e => setCashDraft(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveCash()} placeholder="$0" style={mny_field()} />
                <button onClick={saveCash} style={mny_btn(true)}>Save</button>
              </div>
            )}
          </Card>
          <Card style={{ background: C.gradA }}>
            <SectionHeading>Runway</SectionHeading>
            {!r.haveHistory ? <div style={{ fontSize: 13, color: C.textLight, lineHeight: 1.6 }}>Once there's a month or more of income and expenses, this shows your average monthly burn and how many months your cash covers.</div>
              : r.burn > 0 ? (
                <div>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 28, color: C.rose }}>{r.months != null ? `${r.months.toFixed(1)} months` : 'Add cash on hand'}</div>
                  <div style={{ fontSize: 12.5, color: C.textLight, marginTop: 4 }}>Average net burn over the last 3 months: {hub_money(r.burn)} a month.</div>
                </div>
              ) : (
                <div>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 22, color: '#4f9d8a' }}>You're cash-flow positive ✨</div>
                  <div style={{ fontSize: 12.5, color: C.textLight, marginTop: 4 }}>Average net over the last 3 months: {hub_money(r.avgNet)} a month.</div>
                </div>
              )}
          </Card>
        </div>
      </div>
    </div>
  );
};

const MoneyPanel = ({ sub }) => {
  if (sub === 'Income') return <MnyLedger kind="income" />;
  if (sub === 'Expenses') return <MnyLedger kind="expense" />;
  if (sub === 'Goals & Runway') return <MnyGoals />;
  return <MnyOverview />;
};
