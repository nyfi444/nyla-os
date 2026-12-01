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
// Muted, ink-like venture colors (Nov 30 round 3: grown-up, no candy tones).
const MNY_COLORS = ['#3f6b58', '#7a2f52', '#a87b3a', '#4d5f7a', '#5b4a8a', '#8a5a44', '#5f6b3a', '#7a5a68', '#3f6b6b', '#4a1f33'];
const MNY_INCOME = '#3f6b58', MNY_EXPENSE = '#7a2f52', MNY_OCHRE = '#a87b3a';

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
// The look comes from js/hub-ui.jsx: editorial, hairlines, ink buttons, no emoji.
const mny_ink = () => (hub_isDark() ? '#f0dce6' : (typeof HUB_INK !== 'undefined' ? HUB_INK : '#4a1f33'));
const mny_line = () => (hub_isDark() ? 'rgba(255,255,255,.08)' : C.border);
const mny_muted = () => (hub_isDark() ? C.textLight : '#8a6a78');
const mny_field = () => ({ padding: '9px 11px', borderRadius: 10, border: `1px solid ${mny_line()}`, background: hub_isDark() ? 'rgba(255,255,255,.03)' : '#fffdfb', color: C.text, fontSize: 13.5, fontFamily: 'inherit', minWidth: 0, width: '100%', boxSizing: 'border-box' });
const mny_btn = primary => ({ padding: '9px 18px', borderRadius: 999, border: primary ? 'none' : `1px solid ${mny_ink()}33`, background: primary ? mny_ink() : 'transparent',
  color: primary ? (hub_isDark() ? '#2a1620' : '#fff8f4') : mny_ink(), fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', fontWeight: 500, letterSpacing: .2 });
const mny_iconBtn = { border: 'none', background: 'none', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', padding: '2px 4px', textDecoration: 'underline', textUnderlineOffset: 3 };
const mny_go = (sub, venture) => { if (venture) window._mnyPrefill = { venture }; if (window._navigateTo) window._navigateTo('money', sub); };
const mny_kicker = text => <div style={{ ...hub_label, fontSize: 10, color: mny_muted(), marginBottom: 6 }}>{text}</div>;

const MnyBar = ({ value, max, color, label, right, muted }) => (
  <div style={{ marginBottom: 10 }}>
    {(label || right) && <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5, color: C.text, marginBottom: 5 }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ color: mny_muted(), flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{right}</span>
    </div>}
    <div style={{ height: muted ? 4 : 6, borderRadius: 1, background: hub_isDark() ? 'rgba(255,255,255,.06)' : '#f1e9e4' }}>
      <div style={{ width: `${max > 0 ? Math.min(100, Math.max(0, value / max * 100)) : 0}%`, height: '100%', borderRadius: 1, transition: 'width .5s ease',
        background: muted ? MNY_EXPENSE : (color || MNY_INCOME), opacity: muted ? .55 : 1 }} />
    </div>
  </div>
);

const MnyMonthPicker = ({ ym, setYm }) => {
  const arrow = { width: 28, height: 28, borderRadius: 14, border: 'none', background: 'transparent', color: mny_ink(), cursor: 'pointer', fontSize: 15, fontFamily: 'inherit' };
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2, padding: '2px 4px', borderRadius: 999, border: `1px solid ${mny_line()}` }}>
      <button onClick={() => setYm(mny_shiftYm(ym, -1))} style={arrow} aria-label="Previous month">‹</button>
      <span style={{ fontSize: 12.5, color: mny_ink(), minWidth: 116, textAlign: 'center', letterSpacing: .3 }}>{mny_ymLabel(ym, true)}</span>
      <button onClick={() => setYm(mny_shiftYm(ym, 1))} style={arrow} aria-label="Next month">›</button>
    </div>
  );
};

const MnyEntryForm = ({ kind, initial, preset, onSave, onCancel }) => {
  const [f, setF] = React.useState(() => ({ amount: '', date: hub_today(), venture: mny_ventures()[0] || 'Personal', category: MNY_CATEGORIES[kind][0], note: '', recurring: null, ...(preset || {}), ...(initial || {}) }));
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const save = () => {
    const amount = Math.abs(Number(String(f.amount).replace(/[$,\s]/g, '')));
    if (!amount || !isFinite(amount)) { toast('Add an amount first', 'info', 1800); return; }
    if (!hub_isKey(f.date)) { toast('Pick a date', 'info', 1800); return; }
    onSave({ ...f, amount, kind });
    if (!initial) setF(x => ({ ...x, amount: '', note: '' }));
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, alignItems: 'end' }}>
      <div><FieldLabel>Amount</FieldLabel><input autoFocus={!!preset} inputMode="decimal" value={f.amount} onChange={e => set('amount', e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} placeholder="$0" style={{ ...mny_field(), fontFamily: "'DM Serif Display',serif", fontSize: 17 }} /></div>
      <div><FieldLabel>Date</FieldLabel><input type="date" value={f.date} onChange={e => set('date', e.target.value)} style={mny_field()} /></div>
      <div><FieldLabel>Venture</FieldLabel><select value={f.venture} onChange={e => set('venture', e.target.value)} style={mny_field()}>{mny_ventures().map(v => <option key={v}>{v}</option>)}</select></div>
      <div><FieldLabel>Category</FieldLabel><select value={f.category} onChange={e => set('category', e.target.value)} style={mny_field()}>{MNY_CATEGORIES[kind].map(v => <option key={v}>{v}</option>)}</select></div>
      <div style={{ gridColumn: '1 / -1' }}><FieldLabel>Note</FieldLabel><input value={f.note} onChange={e => set('note', e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} placeholder={kind === 'income' ? 'e.g. November orders' : 'e.g. Shopify plan'} style={mny_field()} /></div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: mny_muted(), cursor: 'pointer' }}>
        <input type="checkbox" checked={f.recurring === 'monthly'} onChange={e => set('recurring', e.target.checked ? 'monthly' : null)} style={{ accentColor: mny_ink() }} /> Repeats every month
      </label>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {onCancel && <button onClick={onCancel} style={mny_btn()}>Cancel</button>}
        <button onClick={save} style={mny_btn(true)}>{initial ? 'Save' : kind === 'income' ? 'Add income' : 'Add expense'}</button>
      </div>
    </div>
  );
};

// A small colored mark for a venture: a hairline ring with its initial.
const MnyDot = ({ v, size = 26 }) => (
  <span style={{ width: size, height: size, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', color: mny_color(v), fontSize: size * .44,
    fontFamily: "'DM Serif Display',serif", border: `1px solid ${mny_color(v)}66`, background: 'transparent' }}>{String(v).trim()[0] || '·'}</span>
);

// ── Income / Expenses ────────────────────────────────────────────────────
const MnyLedger = ({ kind }) => {
  const [data, update] = useMnyData();
  const [ym, setYm] = React.useState(mny_thisYm);
  const [editing, setEditing] = React.useState(null);
  const [preset, setPreset] = React.useState(() => { const p = window._mnyPrefill; window._mnyPrefill = null; return p || null; });
  const [formKey, setFormKey] = React.useState(0);
  const list = data.entries.filter(e => e.kind === kind && mny_inMonth(e, ym)).sort((a, b) => b.date.localeCompare(a.date));
  const groups = {};
  list.forEach(e => { const v = e.venture || 'Personal'; (groups[v] = groups[v] || []).push(e); });
  const total = list.reduce((s, e) => s + Math.abs(Number(e.amount) || 0), 0);
  const add = f => { update(d => ({ ...d, entries: [...d.entries, { ...f, id: hub_id(), created: new Date().toISOString() }] })); toast(kind === 'income' ? 'Income added' : 'Expense added', 'success', 1400); };
  const saveEdit = f => { update(d => ({ ...d, entries: d.entries.map(e => e.id === editing.id ? { ...e, ...f, updated: new Date().toISOString() } : e) })); setEditing(null); };
  const remove = e => { if (!confirm(`Delete ${hub_money(e.amount)}${e.note ? ` (${e.note})` : ''}?`)) return; update(d => ({ ...d, entries: d.entries.filter(x => x.id !== e.id) })); };
  const startWith = v => { setPreset({ venture: v }); setFormKey(k => k + 1); };
  const word = kind === 'income' ? 'Income' : 'Expenses';
  const monthly = list.filter(e => e.recurring === 'monthly').length;
  const nV = Object.keys(groups).length;
  return (
    <div>
      <HubHero hub="money" compact eyebrow={mny_ymLabel(ym, true)} title={word}
        line={kind === 'income' ? 'Every dollar that came in, by venture.' : 'What each venture costs to run.'}
        chips={[{ text: `${hub_money(total)} this month` }, { text: `${nV} venture${nV === 1 ? '' : 's'}` }, monthly ? { text: `${monthly} monthly` } : null]} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}><MnyMonthPicker ym={ym} setYm={setYm} /></div>
      <HubSection hub="money" title={kind === 'income' ? 'Add income' : 'Add an expense'} sub={preset && preset.venture ? `For ${preset.venture}` : 'Monthly ones only need adding once.'}>
        <MnyEntryForm key={formKey} kind={kind} preset={preset} onSave={add} />
      </HubSection>
      {!list.length && <HubEmpty hub="money" title={`No ${word.toLowerCase()} in ${mny_ymLabel(ym, true)}`}
        text="Choose a venture to start the form with it. Recurring items, like a subscription or a retainer, only need adding once." starters={mny_ventures().slice(0, 6)} onStarter={startWith} />}
      {Object.entries(groups).sort((a, b) => b[1].reduce((s, e) => s + Number(e.amount), 0) - a[1].reduce((s, e) => s + Number(e.amount), 0)).map(([v, rows]) => (
        <HubSection key={v} hub="money" title={<span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><MnyDot v={v} />{v}</span>} sub={`${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`}
          right={<span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 22, color: kind === 'income' ? MNY_INCOME : MNY_EXPENSE, fontVariantNumeric: 'tabular-nums' }}>{hub_money(rows.reduce((s, e) => s + Math.abs(Number(e.amount) || 0), 0))}</span>}>
          {rows.map((e, i) => editing && editing.id === e.id ? (
            <div key={e.id} style={{ padding: '12px 0', borderTop: i ? `1px solid ${mny_line()}` : 'none' }}><MnyEntryForm kind={kind} initial={e} onSave={saveEdit} onCancel={() => setEditing(null)} /></div>
          ) : (
            <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i ? `1px solid ${mny_line()}` : 'none', fontSize: 13 }}>
              <span style={{ color: mny_muted(), width: 52, flexShrink: 0, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{hub_fmt(e.date)}</span>
              <span style={{ flex: 1, minWidth: 0, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.note || e.category}{e.recurring === 'monthly' && <span title="Repeats every month" style={{ ...hub_label, fontSize: 9.5, marginLeft: 8, color: MNY_OCHRE }}>Monthly</span>}</span>
              <span style={{ color: C.text, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{hub_money(e.amount)}</span>
              <button onClick={() => setEditing(e)} style={{ ...mny_iconBtn, color: mny_ink() }}>Edit</button>
              <button onClick={() => remove(e)} style={{ ...mny_iconBtn, color: mny_muted() }}>Delete</button>
            </div>
          ))}
        </HubSection>
      ))}
    </div>
  );
};

// ── Overview ─────────────────────────────────────────────────────────────
const MnyTrend = ({ data, months }) => {
  const series = months.map(ym => mny_totals(data, ym));
  const ventures = mny_ventures().filter(v => series.some(s => s.by[v] && s.by[v].inc > 0));
  const max = Math.max(1, ...series.map(s => s.inc));
  if (!ventures.length) return <div style={{ fontSize: 12.5, color: mny_muted() }}>Revenue shows here once you add some income.</div>;
  const grid = mny_line();
  return (
    <div>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', gap: 14, height: 150, padding: '0 2px', borderBottom: `1px solid ${grid}`,
        backgroundImage: `linear-gradient(${grid} 1px, transparent 1px)`, backgroundSize: '100% 25%' }}>
        {series.map((s, i) => (
          <div key={months[i]} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'stretch', height: '100%', justifyContent: 'flex-end' }} title={`${mny_ymLabel(months[i], true)}: ${hub_money(s.inc)}`}>
            {s.inc > 0 && <div style={{ fontSize: 10, color: mny_muted(), textAlign: 'center', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', fontVariantNumeric: 'tabular-nums' }}>{hub_money(Math.round(s.inc))}</div>}
            <div style={{ display: 'flex', flexDirection: 'column-reverse', height: `${s.inc / max * 82}%`, minHeight: s.inc ? 3 : 0, opacity: i === series.length - 1 ? 1 : .72 }}>
              {ventures.map(v => s.by[v] && s.by[v].inc ? <div key={v} style={{ height: `${s.by[v].inc / s.inc * 100}%`, background: mny_color(v), borderTop: '1px solid rgba(255,255,255,.5)' }} /> : null)}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 14, marginTop: 8 }}>{months.map((ym, i) => <div key={ym} style={{ flex: 1, textAlign: 'center', ...hub_label, fontSize: 9.5, color: i === months.length - 1 ? mny_ink() : mny_muted() }}>{mny_ymLabel(ym)}</div>)}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: 14 }}>
        {ventures.map(v => <span key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, color: mny_muted() }}><span style={{ width: 10, height: 10, background: mny_color(v) }} />{v}</span>)}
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
  const goals = (data.goals && data.goals[ym]) || {};
  const totalGoal = Object.values(goals).reduce((s, n) => s + Number(n || 0), 0);
  const monthName = mny_ymLabel(ym, true).split(' ')[0];
  const line = !data.entries.length ? 'Start with one number, and see which ventures pay their way.'
    : top ? `${top[0]} is carrying ${monthName}.`
      : t.exp ? `Nothing in yet for ${monthName}, and ${hub_money(t.exp)} out.` : `A quiet ${monthName} so far.`;
  const ink = mny_ink();
  return (
    <div>
      <HubHero hub="money" eyebrow={`Money · ${mny_ymLabel(ym, true)}`} title="Money" line={line}
        chips={[{ text: `${hub_money(t.inc)} in` }, { text: `Net ${hub_money(t.net)}`, tone: t.net < 0 ? MNY_EXPENSE : undefined },
          { text: r.months != null ? `${r.months.toFixed(1)} months runway` : data.cash == null ? 'Add cash on hand' : 'Cash-flow positive', onClick: () => mny_go('Goals & Runway') }]}
        actions={[{ label: 'Add income', primary: true, onClick: () => mny_go('Income') }, { label: 'Add expense', onClick: () => mny_go('Expenses') }]} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}><MnyMonthPicker ym={ym} setYm={setYm} /></div>
      <HubStats hub="money" items={[
        { label: 'Revenue', value: hub_money(t.inc), color: MNY_INCOME, sub: totalGoal ? `Goal ${hub_money(totalGoal)}` : 'This month', pct: totalGoal ? t.inc / totalGoal * 100 : undefined, onClick: () => mny_go('Income') },
        { label: 'Expenses', value: hub_money(t.exp), sub: t.inc ? `${Math.round(t.exp / t.inc * 100)}% of revenue` : 'This month', onClick: () => mny_go('Expenses') },
        { label: 'Net', value: hub_money(t.net), color: t.net >= 0 ? MNY_INCOME : MNY_EXPENSE, sub: t.inc ? `${Math.round(t.net / t.inc * 100)}% margin` : null },
        { label: 'Runway', value: r.months != null ? `${r.months.toFixed(1)} mo` : data.cash == null ? '—' : '∞', sub: r.months != null ? 'At your recent burn' : data.cash == null ? 'Add cash on hand' : 'Cash-flow positive', onClick: () => mny_go('Goals & Runway') },
      ]} />
      {!data.entries.length && <HubEmpty hub="money" title="Start with one number" text="Choose a venture to record its first income this month. This page then shows which businesses are paying their way."
        starters={mny_ventures().slice(0, 6)} onStarter={v => mny_go('Income', v)} />}
      {!!data.entries.length && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, alignItems: 'start' }}>
          <HubSection hub="money" title="By venture" sub={`${mny_ymLabel(ym, true)} · in and out`}>
            {!rows.length && <div style={{ fontSize: 12.5, color: mny_muted() }}>Nothing recorded this month.</div>}
            {rows.map(([v, x], i) => (
              <div key={v} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', borderTop: i ? `1px solid ${mny_line()}` : 'none' }}>
                <MnyDot v={v} size={26} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MnyBar label={v} value={x.inc} max={max} color={MNY_INCOME} right={`${hub_money(x.inc)} in`} />
                  {x.exp > 0 && <MnyBar muted value={x.exp} max={max} right={`${hub_money(x.exp)} out · net ${hub_money(x.inc - x.exp)}`} label=" " />}
                </div>
              </div>
            ))}
          </HubSection>
          <div style={{ display: 'grid', gap: 0, alignContent: 'start' }}>
            {top && (
              <div style={{ borderRadius: 18, padding: '18px 20px', marginBottom: 16, background: hub_isDark() ? 'rgba(255,255,255,.05)' : ink, color: hub_isDark() ? '#f6e8ee' : '#fff8f4' }}>
                <div style={{ ...hub_label, fontSize: 10, color: typeof HUB_CHAMPAGNE !== 'undefined' ? HUB_CHAMPAGNE : '#c9a77c' }}>Top earner this month</div>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 28, marginTop: 6, letterSpacing: -.3 }}>{top[0]}</div>
                <div style={{ fontSize: 12.5, opacity: .8, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{hub_money(top[1].inc)} revenue · {hub_money(top[1].inc - top[1].exp)} net</div>
              </div>
            )}
            {losing.length > 0 && (
              <HubSection hub="money" title="Costing more than it makes" sub="Worth a look, not a worry.">
                {losing.map(([v, x], i) => <div key={v} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: C.text, padding: '8px 0', borderTop: i ? `1px solid ${mny_line()}` : 'none' }}><MnyDot v={v} size={22} /><span style={{ flex: 1 }}>{v}</span><span style={{ color: MNY_EXPENSE, fontVariantNumeric: 'tabular-nums' }}>{hub_money(x.inc - x.exp)}</span></div>)}
              </HubSection>
            )}
            <HubSection hub="money" title="Last six months" sub="Revenue, stacked by venture"><MnyTrend data={data} months={months} /></HubSection>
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
    update(d => { const g = { ...(d.goals || {}) }; const mm = { ...(g[ym] || {}) }; if (n) mm[v] = n; else delete mm[v]; g[ym] = mm; return { ...d, goals: g }; });
  };
  const copyLast = () => { const prev = (data.goals || {})[mny_shiftYm(ym, -1)]; if (!prev || !Object.keys(prev).length) { toast('No goals last month to copy', 'info', 1800); return; } update(d => ({ ...d, goals: { ...d.goals, [ym]: { ...prev } } })); };
  const saveCash = () => {
    const n = Number(String(cashDraft).replace(/[$,\s]/g, ''));
    if (cashDraft === '' || !isFinite(n)) { toast('Type a number for cash on hand', 'info', 1800); return; }
    update(d => ({ ...d, cash: n, cashUpdated: hub_today() })); setCashDraft(null);
  };
  const totalGoal = Object.values(goals).reduce((s, n) => s + Number(n || 0), 0);
  const runwayText = r.months != null ? `${r.months.toFixed(1)} months` : !r.haveHistory ? '—' : r.burn > 0 ? 'Add cash' : '∞';
  return (
    <div>
      <HubHero hub="money" compact eyebrow={mny_ymLabel(ym, true)} title="Goals & Runway" line="Monthly revenue goals, and how long your cash lasts."
        chips={[totalGoal ? { text: `${Math.round(t.inc / totalGoal * 100)}% of ${hub_money(totalGoal)}` } : { text: 'No goals set yet' }, { text: `Runway ${runwayText}` }]} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}><MnyMonthPicker ym={ym} setYm={setYm} /></div>
      <HubStats hub="money" items={[
        { label: 'Goal progress', value: totalGoal ? `${Math.round(t.inc / totalGoal * 100)}%` : '—', sub: totalGoal ? `${hub_money(t.inc)} of ${hub_money(totalGoal)}` : 'Set goals below', pct: totalGoal ? t.inc / totalGoal * 100 : undefined },
        { label: 'Cash on hand', value: data.cash == null ? '—' : hub_money(data.cash), sub: data.cashUpdated ? `Updated ${hub_fmt(data.cashUpdated)}` : 'Add it below' },
        { label: 'Runway', value: runwayText, color: MNY_INCOME, sub: r.burn > 0 ? `${hub_money(r.burn)} a month burn` : r.haveHistory ? 'Cash-flow positive' : 'Needs a month of records' },
      ]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, alignItems: 'start' }}>
        <HubSection hub="money" title="Revenue goals" sub="A goal for each venture" right={<button onClick={copyLast} style={{ ...mny_btn(), padding: '5px 12px', fontSize: 12 }}>Copy last month</button>}>
          {totalGoal > 0 && <MnyBar label="All ventures" value={t.inc} max={totalGoal} color={MNY_OCHRE} right={`${hub_money(t.inc)} of ${hub_money(totalGoal)}`} />}
          {mny_ventures().map(v => {
            const goal = Number(goals[v] || 0), got = (t.by[v] || {}).inc || 0;
            return (
              <div key={v} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) 92px', gap: 12, alignItems: 'center', padding: '8px 0', borderTop: `1px solid ${mny_line()}` }}>
                <MnyDot v={v} size={24} />
                {goal ? <MnyBar label={v} value={got} max={goal} color={mny_color(v)} right={`${hub_money(got)} · ${Math.round(got / goal * 100)}%`} /> : <div style={{ fontSize: 12.5, color: mny_muted(), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v}{got ? ` · ${hub_money(got)}` : ''}</div>}
                <input key={`${ym}-${v}-${goal}`} defaultValue={goal || ''} placeholder="Goal $" inputMode="decimal" onBlur={e => { if (String(e.target.value) !== String(goal || '')) setGoal(v, e.target.value); }} style={{ ...mny_field(), padding: '6px 9px', fontSize: 12.5 }} />
              </div>
            );
          })}
        </HubSection>
        <div style={{ display: 'grid', alignContent: 'start' }}>
          <HubSection hub="money" title="Cash on hand" sub={data.cashUpdated ? `Updated ${hub_fmt(data.cashUpdated)}` : 'What you have across your accounts'}>
            {cashDraft == null ? (
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 32, color: mny_ink(), fontVariantNumeric: 'tabular-nums' }}>{data.cash == null ? '—' : hub_money(data.cash)}</div>
                <button onClick={() => setCashDraft(data.cash == null ? '' : String(data.cash))} style={mny_btn()}>Update</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <input autoFocus inputMode="decimal" value={cashDraft} onChange={e => setCashDraft(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveCash()} placeholder="$0" style={mny_field()} />
                <button onClick={saveCash} style={mny_btn(true)}>Save</button>
              </div>
            )}
          </HubSection>
          <HubSection hub="money" title="Runway">
            {!r.haveHistory ? <div style={{ fontSize: 13, color: mny_muted(), lineHeight: 1.65 }}>Once there's a month or more of income and expenses, this shows your average monthly burn and how many months your cash covers.</div>
              : r.burn > 0 ? (
                <div>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 32, color: mny_ink(), letterSpacing: -.3 }}>{r.months != null ? `${r.months.toFixed(1)} months` : 'Add cash on hand'}</div>
                  <div style={{ fontSize: 12.5, color: mny_muted(), marginTop: 4 }}>Average net burn over the last three months: {hub_money(r.burn)} a month.</div>
                </div>
              ) : (
                <div>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 26, color: MNY_INCOME }}>You're cash-flow positive.</div>
                  <div style={{ fontSize: 12.5, color: mny_muted(), marginTop: 4 }}>Average net over the last three months: {hub_money(r.avgNet)} a month.</div>
                </div>
              )}
          </HubSection>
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
