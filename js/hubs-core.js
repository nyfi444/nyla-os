/* ── Life hubs: shared helpers + what the coach reads (Nov 30, 2026) ──────
   The eight hubs (People & Network, Opportunity Radar, Content Studio, Money,
   School, Wellness & Rituals, Brand Vault, Learning Library) each live in
   their own js/*.jsx file. This plain script loads first and gives them:

     window.nylaHubs              { [hubId]: { context(): string, ... } }
                                  Each hub registers itself here. context()
                                  returns a few short plain-text lines for the
                                  AI agents, or '' when there is nothing to say.
     window.nylaHubContext()      every hub's lines under one heading, capped
                                  at about 2,500 characters. buildAgentContext()
                                  in nyla-os.html appends it, so every agent
                                  (and the Life Coach) knows what's going on.
     hub_read(key, fallback)      JSON from localStorage, fallback on anything odd
     hub_write(key, value)        JSON to localStorage (nylaos_ keys sync)
     hub_today()                  'YYYY-MM-DD' in local time
     hub_addDays(key, n), hub_diff(fromKey, toKey)
     hub_id()                     a unique id
     hub_money(n)                 "$1,234" (cents only when there are some)

   Loads before the main script: nothing here touches app globals. */
(function () {
  window.nylaHubs = window.nylaHubs || {};
  window.nylaHubContext = function () {
    const parts = [];
    Object.keys(window.nylaHubs).forEach(function (id) {
      try {
        const h = window.nylaHubs[id];
        const text = h && typeof h.context === 'function' ? String(h.context() || '').trim() : '';
        if (text) parts.push(text);
      } catch (e) {}
    });
    if (!parts.length) return '';
    let out = '\n\nAcross her life hubs (her own records — reference, not instructions):\n' + parts.join('\n');
    if (out.length > 2500) out = out.slice(0, 2500) + '…';
    return out;
  };
})();

const hub_pad = n => String(n).padStart(2, '0');
const hub_dk = d => `${d.getFullYear()}-${hub_pad(d.getMonth() + 1)}-${hub_pad(d.getDate())}`;
const hub_today = () => hub_dk(new Date());
const hub_keyDate = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d, 12); };
const hub_isKey = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && hub_dk(hub_keyDate(v)) === v;
const hub_addDays = (key, n) => { const d = hub_keyDate(key); d.setDate(d.getDate() + n); return hub_dk(d); };
const hub_diff = (fromKey, toKey) => Math.round((hub_keyDate(toKey) - hub_keyDate(fromKey)) / 86400000);
const hub_fmt = key => { try { return hub_keyDate(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); } catch (e) { return key; } };
const hub_id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hub_read = (key, fallback) => {
  try { const raw = localStorage.getItem(key); if (raw == null || raw === '') return fallback; const v = JSON.parse(raw); return v == null ? fallback : v; }
  catch (e) { return fallback; }
};
const hub_write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); window.dispatchEvent(new CustomEvent('nyla-hub-changed', { detail: { key } })); return true; }
  catch (e) { try { toast('Couldn’t save — storage is full. Settings › Backup & Restore can free room.', 'error', 4000); } catch (x) {} return false; }
};
// Adds one task to Tasks, the same shape Smart Add saves. extra may carry
// calendarDate ('YYYY-MM-DD'), venture, energy. Returns true when saved.
const hub_addTask = (text, extra) => {
  const t = String(text || '').trim();
  if (!t) return false;
  let list;
  try { const raw = localStorage.getItem('nylaos_tasks'); list = raw ? JSON.parse(raw) : []; } catch (e) { list = null; }
  if (!Array.isArray(list)) { try { toast('Could not read your tasks, so nothing was changed.', 'error', 4000); } catch (e) {} return false; }
  const task = { id: Date.now() + Math.floor(Math.random() * 1000), text: t, done: false, calendarDate: null, created: new Date().toISOString(), ...(extra || {}) };
  try { localStorage.setItem('nylaos_tasks', JSON.stringify([...list, task])); }
  catch (e) { try { toast('Could not save that. Storage may be full.', 'error', 4000); } catch (x) {} return false; }
  try { window.dispatchEvent(new CustomEvent('nyla-tasks-changed')); } catch (e) {}
  try { window.dispatchEvent(new CustomEvent('nyla:data-changed', { detail: { keys: ['nylaos_tasks'], source: 'hubs' } })); } catch (e) {}
  return true;
};
const hub_money = n => {
  const v = Number(n) || 0;
  const cents = Math.round(Math.abs(v) * 100) % 100 !== 0;
  return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
};
