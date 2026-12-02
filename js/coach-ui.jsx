/* ── Life Coach: shared look ("the private office") ─────────────────────
   Light, quiet and adult: her cream paper, ink text, serif headlines at
   measured sizes, small-caps labels in bronze, hairline borders, one
   accent (her rose). Real photographs carry the color; no emoji, stars,
   sparkles or multicolor gradients. Nyla, Dec 1 2026: the dark "night
   studio" version looked "way too kiddie... I'm 21 years old and an
   entrepreneur."

   The names below (CoachNight, COACH_GOLD_LIT, "gold"/"glass" buttons…) are
   kept from the first version so every page keeps working; they now draw
   the light look. Colors that depend on her theme (C) are read inside
   functions, because C exists only after the app has loaded.

   Loads before the main app script: top level only defines names. Every
   top-level name starts with coach / Coach / COACH_. */

const COACH_GOLD = '#9a7a4e';       // bronze: labels and small accents
const COACH_GOLD_LIT = '#9a7a4e';
const COACH_PLUM = '#2a1820';       // ink, for type on photographs' dark areas
const COACH_INK_ON_DARK = '#fffaf7';
const coachSerif = "'DM Serif Display',serif";
// One quiet two-tone line, used where a border should feel special.
const coachHalo = () => `linear-gradient(135deg, ${C.rose}, ${COACH_GOLD})`;
const COACH_STARS = 'none';
const COACH_GRAIN = 'none';

const openCoach = (detail = {}) => window.dispatchEvent(new CustomEvent('nyla-coach-open', { detail }));
const openPlanBuilder = dreamId => window.dispatchEvent(new CustomEvent('nyla-coach-plan', { detail: { dreamId } }));

// Re-render when Coach data (or anything synced in from another device) changes.
const useCoachRev = () => {
  const [rev, setRev] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setRev(r => r + 1);
    const evs = ['nyla-coach-changed', 'nyla-tasks-changed', 'storage'];
    evs.forEach(e => window.addEventListener(e, bump));
    return () => evs.forEach(e => window.removeEventListener(e, bump));
  }, []);
  return rev;
};

const CoachStyles = () => (
  <style>{`
    @keyframes coachPulse { 0%,100% { opacity: 1; } 50% { opacity: .45; } }
    @keyframes coachIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
    @keyframes coachShine { from { background-position: -200% 0; } to { background-position: 200% 0; } }
    .coach-msg { animation: coachIn .3s cubic-bezier(.2,.8,.2,1) both; }
    .coach-rise { animation: coachIn .45s cubic-bezier(.2,.8,.2,1) both; }
    .coach-card { transition: transform .3s cubic-bezier(.2,.8,.2,1), box-shadow .3s; }
    .coach-card:hover { transform: translateY(-2px); box-shadow: 0 18px 40px rgba(40,20,30,.10); }
    .coach-card .coach-art { transition: transform 1.2s cubic-bezier(.2,.8,.2,1); }
    .coach-card:hover .coach-art { transform: scale(1.03); }
    .coach-press { transition: transform .12s, background .15s, border-color .15s, color .15s; }
    .coach-press:active { transform: scale(.98); }
    .coach-scroll::-webkit-scrollbar { width: 6px; } .coach-scroll::-webkit-scrollbar-thumb { background: rgba(120,90,100,.22); border-radius: 6px; }
    @media (prefers-reduced-motion: reduce) { .coach-msg, .coach-rise, .coach-card, .coach-press, .coach-card .coach-art { animation: none !important; transition: none !important; } }
  `}</style>
);

// A panel: paper, hairline border. (Was the dark "night" surface.)
const CoachNight = ({ radius = 20, style = {}, children, className = '' }) => (
  <div className={className} style={{ position: 'relative', overflow: 'hidden', borderRadius: radius, background: C.card, border: `0.5px solid ${C.border}`, color: C.text, ...style }}>
    {children}
  </div>
);

// Small-caps label.
const CoachLabel = ({ children, style }) => (
  <div style={{ fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 600, ...style }}>{children}</div>
);

// Page header: a small-caps label, a serif title (one word may be italic), a line of context.
const CoachHero = ({ eyebrow, title, accent, sub, right, children, compact }) => {
  const isMobile = useIsMobile();
  return (
    <div style={{ padding: isMobile ? '8px 2px 22px' : '14px 4px 26px', marginBottom: 22, borderBottom: `0.5px solid ${C.border}` }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 18, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: '1 1 360px' }}>
          {eyebrow && <CoachLabel>{eyebrow}</CoachLabel>}
          <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 24 : compact ? 25 : 31, lineHeight: 1.05, letterSpacing: -.5, marginTop: 10, color: C.text }}>
            {title}{accent && <> <span style={{ fontStyle: 'italic', color: C.rose }}>{accent}</span></>}
          </div>
          {sub && <div style={{ fontSize: 13, color: C.textLight, marginTop: 10, lineHeight: 1.6, maxWidth: 600 }}>{sub}</div>}
        </div>
        {right && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{right}</div>}
      </div>
      {children}
    </div>
  );
};

// Figures in a row, divided by hairlines.
const CoachStats = ({ items }) => (
  <div style={{ display: 'flex', marginTop: 22, flexWrap: 'wrap', rowGap: 12 }}>
    {items.map((it, i) => (
      <div key={it.label} style={{ paddingRight: 26, marginRight: 26, borderRight: i < items.length - 1 ? `0.5px solid ${C.border}` : 'none' }}>
        <div style={{ fontFamily: coachSerif, fontSize: 22, lineHeight: 1, color: C.text }}>{it.value}</div>
        <div style={{ fontSize: 10.5, letterSpacing: 1.6, textTransform: 'uppercase', color: C.textMuted, marginTop: 7 }}>{it.label}</div>
      </div>
    ))}
  </div>
);

// The Coach's mark: a serif C in a fine ring.
const CoachOrb = ({ size = 34, busy = false, dark = false }) => (
  <div aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center',
    border: `1px solid ${dark ? 'rgba(255,250,247,.6)' : C.rose}`, background: dark ? 'transparent' : C.card,
    fontFamily: coachSerif, fontStyle: 'italic', color: dark ? COACH_INK_ON_DARK : C.rose, fontSize: size * 0.48, lineHeight: 1,
    animation: busy ? 'coachPulse 1.4s ease-in-out infinite' : undefined }}>C</div>
);

// Progress ring: one fine arc in her accent.
const CoachRing = ({ pct = 0, size = 56, stroke = 3, label, sub, dark }) => {
  const [shown, setShown] = React.useState(0);
  React.useEffect(() => { const t = requestAnimationFrame(() => setShown(Math.max(0, Math.min(100, pct)))); return () => cancelAnimationFrame(t); }, [pct]);
  const r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  const ink = dark ? COACH_INK_ON_DARK : C.text;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} role="img" aria-label={`${Math.round(pct)}% there`}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? 'rgba(255,250,247,.25)' : C.border} strokeWidth={stroke}/>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? COACH_INK_ON_DARK : C.rose} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - shown / 100)} style={{ transition: 'stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)' }}/>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', lineHeight: 1.05 }}>
        <div>
          <div style={{ fontFamily: coachSerif, fontSize: size * 0.26, color: ink }}>{label != null ? label : `${Math.round(pct)}%`}</div>
          {sub && <div style={{ fontSize: Math.max(8.5, size * 0.105), color: dark ? 'rgba(255,250,247,.75)' : C.textMuted, marginTop: 3, letterSpacing: .8, textTransform: 'uppercase' }}>{sub}</div>}
        </div>
      </div>
    </div>
  );
};

// Buttons. gold = the main action (solid ink); glass = outlined; primary = her rose.
const coachBtn = (kind = 'quiet', extra = {}) => {
  const base = { height: 38, padding: '0 18px', borderRadius: 10, fontFamily: 'inherit', fontSize: 12.5, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap', fontWeight: 500, letterSpacing: .2 };
  if (kind === 'gold') return { ...base, border: `1px solid ${C.text}`, color: C.cream, background: C.text, ...extra };
  if (kind === 'primary') return { ...base, border: `1px solid ${C.rose}`, color: '#fff', background: C.rose, ...extra };
  if (kind === 'glass') return { ...base, border: `0.5px solid ${C.text}55`, color: C.text, background: 'transparent', ...extra };
  if (kind === 'soft') return { ...base, border: `0.5px solid ${C.rose}66`, color: C.rose, background: 'transparent', ...extra };
  return { ...base, border: `0.5px solid ${C.border}`, color: C.textLight, background: 'transparent', ...extra };
};

const CoachChip = ({ active, onClick, children }) => (
  <button className="coach-press" onClick={onClick} aria-pressed={!!active}
    style={{ height: 32, padding: '0 14px', borderRadius: 16, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, whiteSpace: 'nowrap', flexShrink: 0,
      border: `0.5px solid ${active ? C.text : C.border}`, background: active ? C.text : 'transparent', color: active ? C.cream : C.textLight, fontWeight: 500 }}>
    {children}
  </button>
);

// Section heading.
const CoachSection = ({ eyebrow, title, right, children, style }) => (
  <div style={{ marginTop: 32, ...style }}>
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
      <div>
        {eyebrow && <CoachLabel>{eyebrow}</CoachLabel>}
        {title && <div style={{ fontFamily: coachSerif, fontSize: 18, color: C.text, lineHeight: 1.15, marginTop: 4 }}>{title}</div>}
      </div>
      {right}
    </div>
    {children}
  </div>
);

// A finished moment: a quiet confirmation, nothing flying across the screen.
const coachCelebrate = (message) => { if (message) toast(message, 'success', 2600); };

// Top-bar entry point (also ⌘J).
const CoachTopButton = ({ compact }) => (
  <button className="coach-press" onClick={() => openCoach({})} title="Your Coach (⌘J)" aria-label="Open your Coach"
    style={{ height: 34, padding: compact ? 0 : '0 14px 0 5px', width: compact ? 36 : undefined, borderRadius: 17, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      border: compact ? 'none' : `0.5px solid ${C.border}`, background: 'transparent', color: C.text, fontFamily: 'inherit', fontSize: 12.5, flexShrink: 0 }}>
    <CoachOrb size={24}/>{!compact && <span>Coach</span>}
  </button>
);
