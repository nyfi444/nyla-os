/* ── Life Coach: shared look ("the night studio") ──────────────────────
   The Coach is the one place in Nyla OS that goes dark on purpose: a
   private studio after hours. Deep plum, champagne gold, a little grain
   and starlight, big editorial serif. It sits beside Home's light hero
   (same drifting orbs, same DM Serif Display) as its evening twin.

   The signature element is the halo: a thin ring that runs rose →
   lavender → champagne gold. It wraps the Coach's orb, every progress
   ring and anything the Coach calls "today's move".

   Emoji are part of her app's personality, so every area, mood and step
   carries one.

   Loads before the main app script: top level only defines names, and
   bodies use app globals (C, toast) after the app has loaded. Every
   top-level name starts with coach / Coach / COACH_. */

const COACH_GOLD = '#c9a46c';       // on light surfaces
const COACH_GOLD_LIT = '#e6c792';   // on the night surfaces
const COACH_PLUM = '#2b1030';
const COACH_INK_ON_DARK = '#fbf2f5';
const coachHalo = (from = 210) => `conic-gradient(from ${from}deg, ${C.rose}, ${C.lavender}, ${COACH_GOLD_LIT}, ${C.rose})`;
const coachSerif = "'DM Serif Display',serif";

// Fine paper grain, drawn once as an SVG data address.
const COACH_GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='.5'/></svg>")`;
// Scattered starlight.
const COACH_STARS = [
  'radial-gradient(1.2px 1.2px at 12% 22%, #fff8 50%, transparent 51%)', 'radial-gradient(1px 1px at 28% 68%, #fff6 50%, transparent 51%)',
  'radial-gradient(1.4px 1.4px at 46% 14%, #ffe9c0aa 50%, transparent 51%)', 'radial-gradient(1px 1px at 63% 42%, #fff5 50%, transparent 51%)',
  'radial-gradient(1.3px 1.3px at 78% 18%, #fff9 50%, transparent 51%)', 'radial-gradient(1px 1px at 88% 62%, #ffe9c088 50%, transparent 51%)',
  'radial-gradient(1px 1px at 36% 40%, #fff4 50%, transparent 51%)', 'radial-gradient(1.2px 1.2px at 70% 82%, #fff6 50%, transparent 51%)',
].join(',');

// The night sky changes with the time of day (Today uses it; other pages use night).
const COACH_SKIES = {
  morning:   `radial-gradient(120% 90% at 85% 115%, #f2a97f88, transparent 55%), radial-gradient(90% 80% at 10% 0%, #c4607a66, transparent 60%), linear-gradient(165deg, #2c1033 0%, #5a2148 55%, #a2486a 100%)`,
  afternoon: `radial-gradient(120% 90% at 90% 110%, #e9a0b588, transparent 55%), radial-gradient(90% 80% at 0% 0%, #8f6fd066, transparent 60%), linear-gradient(165deg, #261238 0%, #4c2462 55%, #8a4e86 100%)`,
  evening:   `radial-gradient(110% 90% at 90% 120%, #c4607a55, transparent 55%), radial-gradient(80% 70% at 5% 0%, #7c5cbf55, transparent 60%), linear-gradient(165deg, #1d0a24 0%, #2f1236 55%, #4a1d44 100%)`,
  night:     `radial-gradient(110% 90% at 90% 120%, #c4607a44, transparent 55%), radial-gradient(80% 70% at 5% 0%, #5a46a855, transparent 60%), linear-gradient(165deg, #150818 0%, #24102c 55%, #3a1838 100%)`,
};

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
    @keyframes coachPulse { 0%,100% { transform: scale(1); box-shadow: 0 0 0 0 ${COACH_GOLD_LIT}00; } 50% { transform: scale(1.06); box-shadow: 0 0 22px 2px ${COACH_GOLD_LIT}55; } }
    @keyframes coachIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    @keyframes coachShine { from { background-position: -200% 0; } to { background-position: 200% 0; } }
    @keyframes coachBurst { 0% { opacity: 0; transform: scale(.5); } 25% { opacity: 1; } 100% { opacity: 0; transform: scale(2.1); } }
    @keyframes coachTwinkle { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
    @keyframes coachDrift { 0%,100% { transform: translate(0,0); } 50% { transform: translate(-14px, 10px); } }
    @keyframes coachSpark { 0% { opacity: 0; transform: translate(0,0) scale(.4); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1); } }
    .coach-msg { animation: coachIn .32s cubic-bezier(.2,.8,.2,1) both; }
    .coach-rise { animation: coachIn .5s cubic-bezier(.2,.8,.2,1) both; }
    .coach-card { transition: transform .28s cubic-bezier(.2,.8,.2,1), box-shadow .28s; }
    .coach-card:hover { transform: translateY(-4px); box-shadow: 0 22px 48px rgba(43,16,48,.22); }
    .coach-card .coach-art { transition: transform .9s cubic-bezier(.2,.8,.2,1); }
    .coach-card:hover .coach-art { transform: scale(1.05); }
    .coach-press { transition: transform .12s, background .15s, box-shadow .15s, border-color .15s; }
    .coach-press:active { transform: scale(.96); }
    .coach-stars { animation: coachTwinkle 5s ease-in-out infinite; }
    .coach-orbit { animation: coachDrift 14s ease-in-out infinite; }
    .coach-scroll::-webkit-scrollbar { width: 6px; } .coach-scroll::-webkit-scrollbar-thumb { background: rgba(156,112,144,.25); border-radius: 6px; }
    .coach-dark input::placeholder, .coach-dark textarea::placeholder { color: #f3dbe6aa; }
    @media (prefers-reduced-motion: reduce) { .coach-msg, .coach-rise, .coach-card, .coach-press, .coach-stars, .coach-orbit, .coach-card .coach-art { animation: none !important; transition: none !important; } }
  `}</style>
);

// The night surface: sky, glows, starlight, grain. Children sit on top.
const CoachNight = ({ sky = 'night', radius = 28, style = {}, children, className = '' }) => (
  <div className={'coach-dark ' + className} style={{ position: 'relative', overflow: 'hidden', borderRadius: radius, background: COACH_SKIES[sky] || COACH_SKIES.night, color: COACH_INK_ON_DARK, ...style }}>
    <div aria-hidden="true" className="coach-stars" style={{ position: 'absolute', inset: 0, backgroundImage: COACH_STARS, pointerEvents: 'none' }}/>
    <div aria-hidden="true" className="coach-orbit" style={{ position: 'absolute', right: -90, top: -110, width: 320, height: 320, borderRadius: '50%', background: `radial-gradient(circle, ${COACH_GOLD_LIT}2e, transparent 62%)`, pointerEvents: 'none' }}/>
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundImage: COACH_GRAIN, mixBlendMode: 'overlay', opacity: .35, pointerEvents: 'none' }}/>
    <div style={{ position: 'relative' }}>{children}</div>
  </div>
);

// Page header for every Coach page: gold eyebrow, big serif title with an italic gold word.
const CoachHero = ({ eyebrow, title, accent, sub, right, sky = 'night', children, compact }) => {
  const isMobile = useIsMobile();
  return (
    <CoachNight sky={sky} style={{ padding: isMobile ? '24px 20px 22px' : compact ? '26px 32px' : '34px 38px 32px', marginBottom: 20, boxShadow: '0 24px 60px rgba(43,16,48,.22)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 18, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: '1 1 340px' }}>
          {eyebrow && <div style={{ fontSize: 11, letterSpacing: 2.2, textTransform: 'uppercase', color: COACH_GOLD_LIT, fontWeight: 600 }}>{eyebrow}</div>}
          <div style={{ fontFamily: coachSerif, fontSize: isMobile ? 34 : compact ? 38 : 50, lineHeight: 1.02, letterSpacing: -.6, marginTop: 10 }}>
            {title}{accent && <> <span style={{ fontStyle: 'italic', color: COACH_GOLD_LIT }}>{accent}</span></>}
          </div>
          {sub && <div style={{ fontSize: 14, color: '#f3dbe6cc', marginTop: 10, lineHeight: 1.55, maxWidth: 560 }}>{sub}</div>}
        </div>
        {right && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{right}</div>}
      </div>
      {children}
    </CoachNight>
  );
};

// Big gold numbers in a hero.
const CoachStats = ({ items }) => (
  <div style={{ display: 'flex', gap: 28, marginTop: 24, flexWrap: 'wrap' }}>
    {items.map(it => (
      <div key={it.label}>
        <div style={{ fontFamily: coachSerif, fontSize: 34, lineHeight: 1, color: COACH_GOLD_LIT }}>{it.value}</div>
        <div style={{ fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: '#f3dbe6aa', marginTop: 6 }}>{it.label}</div>
      </div>
    ))}
  </div>
);

// The Coach's mark: a serif star inside the halo.
const CoachOrb = ({ size = 34, busy = false, dark = false }) => (
  <div aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', padding: Math.max(1.5, size / 22), background: coachHalo(), flexShrink: 0,
    boxShadow: dark ? `0 0 ${size / 2}px ${COACH_GOLD_LIT}44` : 'none', animation: busy ? 'coachPulse 1.4s ease-in-out infinite' : undefined }}>
    <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: dark ? COACH_PLUM : C.card, display: 'grid', placeItems: 'center',
      fontFamily: coachSerif, color: dark ? COACH_GOLD_LIT : C.rose, fontSize: size * 0.46, lineHeight: 1 }}>✦</div>
  </div>
);

// Progress ring in the halo colors. The arc eases in when it changes.
let _coachRingSeq = 0;
const CoachRing = ({ pct = 0, size = 56, stroke = 4, label, sub, dark }) => {
  const id = React.useMemo(() => 'coachRing' + (++_coachRingSeq), []);
  const [shown, setShown] = React.useState(0);
  React.useEffect(() => { const t = requestAnimationFrame(() => setShown(Math.max(0, Math.min(100, pct)))); return () => cancelAnimationFrame(t); }, [pct]);
  const r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} role="img" aria-label={`${Math.round(pct)}% there`}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={dark ? '#f39ab0' : C.rose}/><stop offset=".55" stopColor={dark ? '#c9b0f2' : C.accent}/><stop offset="1" stopColor={COACH_GOLD_LIT}/></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? 'rgba(255,255,255,.16)' : `${C.rose}1f`} strokeWidth={stroke}/>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - shown / 100)} style={{ transition: 'stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)' }}/>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', lineHeight: 1.05 }}>
        <div>
          <div style={{ fontFamily: coachSerif, fontSize: size * 0.27, color: dark ? COACH_INK_ON_DARK : C.text }}>{label != null ? label : `${Math.round(pct)}%`}</div>
          {sub && <div style={{ fontSize: Math.max(8.5, size * 0.11), color: dark ? '#f3dbe6aa' : C.textMuted, marginTop: 2, letterSpacing: .4 }}>{sub}</div>}
        </div>
      </div>
    </div>
  );
};

// Buttons. gold = the luxe primary on night surfaces; glass = secondary on night.
const coachBtn = (kind = 'quiet', extra = {}) => {
  const base = { height: 38, padding: '0 18px', borderRadius: 19, fontFamily: 'inherit', fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap', fontWeight: 600, letterSpacing: .1 };
  if (kind === 'gold') return { ...base, border: 'none', color: COACH_PLUM, background: `linear-gradient(135deg, #f4dcae, ${COACH_GOLD_LIT} 45%, #c79a5c)`, boxShadow: `0 8px 24px ${COACH_GOLD_LIT}40, inset 0 1px 0 #fff8`, ...extra };
  if (kind === 'glass') return { ...base, border: '0.5px solid rgba(255,255,255,.28)', color: COACH_INK_ON_DARK, background: 'rgba(255,255,255,.1)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', fontWeight: 500, ...extra };
  if (kind === 'primary') return { ...base, border: '1.5px solid transparent', color: '#fff', background: `linear-gradient(135deg, ${C.rose}, ${C.roseDark}) padding-box, ${coachHalo(120)} border-box`, boxShadow: `0 8px 22px ${C.rose}3a`, ...extra };
  if (kind === 'soft') return { ...base, border: `0.5px solid ${C.border}`, color: C.rose, background: C.pinkLight, ...extra };
  return { ...base, border: `0.5px solid ${C.border}`, color: C.textLight, background: 'transparent', fontWeight: 500, ...extra };
};

const CoachChip = ({ active, onClick, children, ink, dark }) => (
  <button className="coach-press" onClick={onClick} aria-pressed={!!active}
    style={{ height: 32, padding: '0 14px', borderRadius: 16, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, whiteSpace: 'nowrap', flexShrink: 0,
      border: dark ? `0.5px solid ${active ? COACH_GOLD_LIT : 'rgba(255,255,255,.25)'}` : `0.5px solid ${active ? (ink || C.rose) : C.border}`,
      background: dark ? (active ? 'rgba(230,199,146,.18)' : 'rgba(255,255,255,.06)') : (active ? `${ink || C.rose}16` : C.card),
      color: dark ? (active ? COACH_GOLD_LIT : COACH_INK_ON_DARK) : (active ? (ink || C.rose) : C.textLight), fontWeight: active ? 600 : 500 }}>
    {children}
  </button>
);

// Section heading on the light part of a page.
const CoachSection = ({ eyebrow, title, right, children, style }) => (
  <div style={{ marginTop: 28, ...style }}>
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
      <div>
        {eyebrow && <div style={{ fontSize: 10.5, letterSpacing: 1.8, textTransform: 'uppercase', color: COACH_GOLD, fontWeight: 700 }}>{eyebrow}</div>}
        {title && <div style={{ fontFamily: coachSerif, fontSize: 24, color: C.text, lineHeight: 1.15, marginTop: 3 }}>{title}</div>}
      </div>
      {right}
    </div>
    {children}
  </div>
);

// A short burst of gold sparks for moments worth feeling.
const coachCelebrate = (message) => {
  try {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:50%;top:40%;width:0;height:0;pointer-events:none;z-index:99999';
    const glow = document.createElement('div');
    glow.style.cssText = `position:absolute;left:-130px;top:-130px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle, ${COACH_GOLD_LIT}88 0%, ${C.lavender}55 38%, transparent 70%);animation:coachBurst 1.2s ease-out forwards`;
    host.appendChild(glow);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, d = 90 + Math.random() * 80;
      const s = document.createElement('div');
      s.textContent = i % 3 ? '✦' : '✧';
      s.style.cssText = `position:absolute;left:-6px;top:-10px;font-size:${10 + Math.random() * 12}px;color:${i % 2 ? COACH_GOLD_LIT : C.rose};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;animation:coachSpark ${0.9 + Math.random() * 0.5}s cubic-bezier(.2,.8,.2,1) forwards`;
      host.appendChild(s);
    }
    document.body.appendChild(host);
    setTimeout(() => host.remove(), 1600);
  } catch (e) {}
  if (message) toast(message, 'success', 2800);
};

// Top-bar entry point (also ⌘J).
const CoachTopButton = ({ compact }) => (
  <button className="coach-press" onClick={() => openCoach({})} title="Your Coach (⌘J)" aria-label="Open your Coach"
    style={{ height: 34, padding: compact ? 0 : '0 14px 0 4px', width: compact ? 36 : undefined, borderRadius: 17, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
      background: compact ? 'transparent' : `linear-gradient(135deg, ${COACH_PLUM}, #4a1d44)`, color: COACH_GOLD_LIT, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, flexShrink: 0,
      boxShadow: compact ? 'none' : `0 4px 14px ${COACH_PLUM}33` }}>
    <CoachOrb size={26} dark={!compact}/>{!compact && <span>Coach</span>}
  </button>
);
