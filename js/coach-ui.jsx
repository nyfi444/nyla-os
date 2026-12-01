/* ── Life Coach: shared look ───────────────────────────────────────────
   The Coach's one signature element is the halo: a thin ring that runs
   rose → lavender → champagne gold. It wraps the Coach's orb, every
   progress ring and anything the Coach marks as "today's move". Every
   other color comes from the app's own palette (C), so dark mode and her
   theme colors carry through.

   Loads before the main app script: top level only defines names, and
   bodies use app globals (C, toast) after the app has loaded. Every
   top-level name starts with coach / Coach / COACH_. */

const COACH_GOLD = '#c6a26a';
const coachHalo = (from = 210) => `conic-gradient(from ${from}deg, ${C.rose}, ${C.lavender}, ${COACH_GOLD}, ${C.rose})`;
const coachSerif = "'DM Serif Display',serif";

const openCoach = (detail = {}) => window.dispatchEvent(new CustomEvent('nyla-coach-open', { detail }));

// Re-render when Coach data (or anything synced in from another device) changes.
const useCoachRev = () => {
  const [rev, setRev] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setRev(r => r + 1);
    window.addEventListener('nyla-coach-changed', bump);
    window.addEventListener('nyla-tasks-changed', bump);
    window.addEventListener('storage', bump);
    return () => { window.removeEventListener('nyla-coach-changed', bump); window.removeEventListener('nyla-tasks-changed', bump); window.removeEventListener('storage', bump); };
  }, []);
  return rev;
};

const CoachStyles = () => (
  <style>{`
    @keyframes coachPulse { 0%,100% { transform: scale(1); filter: saturate(1); } 50% { transform: scale(1.06); filter: saturate(1.4); } }
    @keyframes coachIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
    @keyframes coachShine { from { background-position: -200% 0; } to { background-position: 200% 0; } }
    @keyframes coachBurst { 0% { opacity: 0; transform: scale(.6); } 30% { opacity: 1; } 100% { opacity: 0; transform: scale(1.8); } }
    .coach-msg { animation: coachIn .28s cubic-bezier(.2,.8,.2,1) both; }
    .coach-card { transition: transform .22s cubic-bezier(.2,.8,.2,1), box-shadow .22s; }
    .coach-card:hover { transform: translateY(-3px); box-shadow: 0 18px 40px rgba(64,24,40,.14); }
    .coach-press { transition: transform .12s, background .15s, box-shadow .15s; }
    .coach-press:active { transform: scale(.97); }
    .coach-scroll::-webkit-scrollbar { width: 6px; } .coach-scroll::-webkit-scrollbar-thumb { background: rgba(156,112,144,.25); border-radius: 6px; }
    @media (prefers-reduced-motion: reduce) { .coach-msg, .coach-card, .coach-press { animation: none !important; transition: none !important; } }
  `}</style>
);

// The Coach's mark: a serif star inside the halo.
const CoachOrb = ({ size = 34, busy = false }) => (
  <div aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', padding: Math.max(1.5, size / 22), background: coachHalo(), flexShrink: 0,
    animation: busy ? 'coachPulse 1.4s ease-in-out infinite' : undefined }}>
    <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: C.card, display: 'grid', placeItems: 'center', fontFamily: coachSerif, color: C.rose, fontSize: size * 0.46, lineHeight: 1 }}>✦</div>
  </div>
);

// Progress ring in the halo colors. The arc eases in when it changes.
let _coachRingSeq = 0;
const CoachRing = ({ pct = 0, size = 56, stroke = 4, label, sub }) => {
  const id = React.useMemo(() => 'coachRing' + (++_coachRingSeq), []);
  const [shown, setShown] = React.useState(0);
  React.useEffect(() => { const t = requestAnimationFrame(() => setShown(Math.max(0, Math.min(100, pct)))); return () => cancelAnimationFrame(t); }, [pct]);
  const r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} role="img" aria-label={`${Math.round(pct)}% there`}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={C.rose}/><stop offset=".55" stopColor={C.accent}/><stop offset="1" stopColor={COACH_GOLD}/></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`${C.rose}1f`} strokeWidth={stroke}/>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - shown / 100)} style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)' }}/>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', lineHeight: 1.05 }}>
        <div>
          <div style={{ fontFamily: coachSerif, fontSize: size * 0.27, color: C.text }}>{label != null ? label : `${Math.round(pct)}%`}</div>
          {sub && <div style={{ fontSize: Math.max(8.5, size * 0.12), color: C.textMuted, marginTop: 1 }}>{sub}</div>}
        </div>
      </div>
    </div>
  );
};

// Buttons in three weights. Primary carries the halo as its border.
const coachBtn = (kind = 'quiet', extra = {}) => {
  const base = { height: 36, padding: '0 16px', borderRadius: 12, fontFamily: 'inherit', fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap', fontWeight: 500 };
  if (kind === 'primary') return { ...base, border: '1.5px solid transparent', color: '#fff', background: `linear-gradient(${C.rose},${C.roseDark}) padding-box, ${coachHalo(120)} border-box`, boxShadow: `0 6px 18px ${C.rose}33`, ...extra };
  if (kind === 'soft') return { ...base, border: `0.5px solid ${C.border}`, color: C.rose, background: C.pinkLight, ...extra };
  return { ...base, border: `0.5px solid ${C.border}`, color: C.textLight, background: 'transparent', ...extra };
};

const CoachChip = ({ active, onClick, children, ink }) => (
  <button className="coach-press" onClick={onClick} aria-pressed={!!active}
    style={{ height: 30, padding: '0 12px', borderRadius: 15, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0,
      border: `0.5px solid ${active ? (ink || C.rose) : C.border}`, background: active ? `${ink || C.rose}14` : 'transparent', color: active ? (ink || C.rose) : C.textLight, fontWeight: active ? 600 : 400 }}>
    {children}
  </button>
);

// A short gold burst for moments worth feeling (a dream made real).
const coachCelebrate = (message) => {
  try {
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `position:fixed;left:50%;top:42%;width:220px;height:220px;margin:-110px 0 0 -110px;border-radius:50%;pointer-events:none;z-index:99999;
      background:radial-gradient(circle, ${COACH_GOLD}66 0%, ${C.lavender}44 40%, transparent 70%);animation:coachBurst 1.1s ease-out forwards`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  } catch (e) {}
  if (message) toast(message, 'success', 2600);
};

// Top-bar entry point (also ⌘J).
const CoachTopButton = ({ compact }) => (
  <button className="coach-press" onClick={() => openCoach({})} title="Your Coach (⌘J)" aria-label="Open your Coach"
    style={{ height: 34, padding: compact ? 0 : '0 12px 0 4px', width: compact ? 36 : undefined, borderRadius: 17, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
      background: compact ? 'transparent' : `${C.rose}0d`, color: C.rose, fontFamily: 'inherit', fontSize: 13, flexShrink: 0 }}>
    <CoachOrb size={compact ? 26 : 26}/>{!compact && <span>Coach</span>}
  </button>
);
