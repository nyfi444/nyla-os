/* ── Life Coach: the glow look (Dec 18 2026) ──────────────────────────
   Nyla asked for the Coach to look like her AI-coach references: a soft
   iridescent glass orb, "Hello, Nyla" in a pink-to-lilac gradient, one big
   ask box, and quick-action cards with line icons, on a blush-to-lilac wash.

   CoachBubble     the orb (pure CSS, css/coach-glow.css). CoachOrb in
                   js/coach-ui.jsx draws it at every size.
   CoachWelcome    the top of Coach > Today: greeting, ask box, cards.
   CoachQuickGrid  the empty chat panel's four quick actions.
   coachMicWrap    wraps the app's VoiceButton in the pink mic circle.

   Loads before the main app script: the top level only declares names.
   Every top-level name starts with coach / Coach / COACH_. */

// Line icons (24px grid, stroke) for the quick actions.
const COACH_ICONS = {
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  spark: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></>,
  week: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></>,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>,
  chart: <><path d="M4 19h16"/><path d="M6 15l4-5 3 3 5-7"/></>,
  bulb: <><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/></>,
};
const CoachIcon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{COACH_ICONS[name]}</svg>
);

// The quick actions. Each opens a fresh conversation and sends its prompt.
const COACH_QUICK = [
  { icon: 'sun', title: 'Plan my day', sub: 'Shape today around my energy and calendar.', mode: 'strategist', prompt: 'What should I focus on today?' },
  { icon: 'spark', title: 'Daily motivation', sub: 'A pep talk built from my own goals.', mode: 'hype', prompt: 'Give me a short pep talk built from my goals and what I did this week.' },
  { icon: 'week', title: 'Check my week', sub: 'Am I taking on too much?', mode: 'accountability', prompt: 'Am I overcommitting this week?' },
  { icon: 'heart', title: 'Make a dream real', sub: 'Turn one dream into first steps.', mode: 'strategist', prompt: 'Help me make one of my dreams real.' },
];
const coachAsk = (prompt, mode) => openCoach({ prompt, mode, send: true, newThread: true });

// The orb: layered gradients, a slow swirl inside, a glossy highlight.
const CoachBubble = ({ size = 120, busy = false, float = false }) => (
  <div aria-hidden="true" className={'coach-bubble' + (busy ? ' coach-bubble-busy' : '') + (float ? ' coach-bubble-float' : '')}
    style={{ width: size, height: size, flexShrink: 0, fontSize: Math.max(8, size / 3) }} />
);

// The app's mic button inside a pink gradient circle.
const coachMicWrap = (size, onText) => typeof VoiceButton === 'function'
  ? <span className="coach-mic" style={{ width: size, height: size }}><VoiceButton size={size} onText={onText} title="Speak to your Coach"/></span>
  : null;

const CoachWelcome = ({ name, eyebrow }) => {
  const isMobile = useIsMobile();
  const NC = window.nylaCoach;
  const [text, setText] = React.useState('');
  const [mode, setMode] = React.useState('strategist');
  const send = () => { const t = text.trim(); if (!t) return; coachAsk(t, mode); setText(''); };
  return (
    <div className="coach-glow-wash" style={{ borderRadius: 28, padding: isMobile ? '26px 14px 18px' : '34px 28px 26px', marginBottom: 22, textAlign: 'center' }}>
      {eyebrow && <div style={{ fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: '#9a7ab0', fontWeight: 600 }}>{eyebrow}</div>}
      <div style={{ display: 'grid', placeItems: 'center', margin: isMobile ? '14px 0 10px' : '18px 0 12px' }}><CoachBubble size={isMobile ? 96 : 124} float /></div>
      <div className="coach-gradient-text" style={{ fontSize: isMobile ? 20 : 23, fontWeight: 500, letterSpacing: -0.6, lineHeight: 1.15 }}>Hello, {name}</div>
      <div style={{ fontSize: isMobile ? 16 : 19, fontWeight: 500, letterSpacing: -0.6, lineHeight: 1.2, color: C.text, marginTop: 2 }}>How can I help you today?</div>

      <div className="coach-ask" style={{ maxWidth: 640, margin: '22px auto 0', textAlign: 'left' }}>
        <textarea value={text} rows={2} placeholder="Ask your Coach anything…" aria-label="Ask your Coach"
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          style={{ width: '100%', resize: 'none', border: 'none', outline: 'none', background: 'transparent', color: C.text, fontFamily: 'inherit', fontSize: 14, lineHeight: 1.5, padding: '4px 2px' }}/>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <div className="no-scrollbar" style={{ display: 'flex', gap: 6, overflowX: 'auto', flex: 1, minWidth: 0 }}>
            {NC.MODES.map(m => (
              <button key={m.id} type="button" onClick={() => setMode(m.id)} aria-pressed={mode === m.id} aria-label={m.label} title={m.hint}
                className={'coach-mode' + (mode === m.id ? ' on' : '')}>{m.label}</button>
            ))}
          </div>
          {coachMicWrap(36, t => setText(v => (v ? v + ' ' : '') + t))}
          <button type="button" onClick={send} disabled={!text.trim()} aria-label="Send to your Coach" className="coach-send">↑</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 10, maxWidth: 820, margin: '16px auto 0', textAlign: 'left' }}>
        {COACH_QUICK.map(q => (
          <button key={q.title} type="button" className="coach-quick" onClick={() => coachAsk(q.prompt, q.mode)}>
            <span className="coach-quick-icon"><CoachIcon name={q.icon}/></span>
            <span style={{ display: 'block', fontSize: 13.5, fontWeight: 500, color: C.text, marginTop: 10 }}>{q.title}</span>
            <span style={{ display: 'block', fontSize: 11.5, color: C.textMuted, marginTop: 3, lineHeight: 1.45 }}>{q.sub}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// Empty chat: the orb, a hello, and the four actions as compact tiles.
const CoachQuickGrid = ({ name, onPick }) => (
  <div className="coach-msg" style={{ padding: '6px 2px 10px', textAlign: 'center' }}>
    <div style={{ fontSize: 21, fontWeight: 500, letterSpacing: -0.4, lineHeight: 1.25, color: C.text, marginTop: 6 }}>
      Hello, {name}! Your <span className="coach-gradient-text">Coach</span> is ready to help.
    </div>
    <div style={{ display: 'grid', placeItems: 'center', margin: '22px 0' }}><CoachBubble size={150} float /></div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, textAlign: 'left' }}>
      {COACH_QUICK.map(q => (
        <button key={q.title} type="button" className="coach-quick coach-quick-sm" onClick={() => onPick(q)}>
          <span style={{ color: C.text, display: 'grid', placeItems: 'center' }}><CoachIcon name={q.icon} size={17}/></span>
          <span style={{ fontSize: 12.5, color: C.text }}>{q.title}</span>
        </button>
      ))}
    </div>
  </div>
);
