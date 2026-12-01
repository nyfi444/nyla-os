/* ── Life hubs: the shared look (Nov 30, 2026) ───────────────────────────
   Nyla said the first version of the hubs "still looks too basic": a plain
   title over empty boxes. These pieces give every hub the same atmosphere as
   the Home hero (gradient ground, floating orbs, glass chips, DM Serif), each
   in its own color mood, so the hubs feel like part of Nyla OS.

   Globals
     HUB_MOODS                 { [hubId]: { a, b, glow, emoji, wash } } colors per hub
     HubHero({ hub, eyebrow, title, line, chips, actions, art, compact })
                               compact: the smaller version for sub-pages
                               the big top card. chips: [{ text, onClick?, tone? }]
                               actions: [{ label, onClick, primary? }]
                               art: optional big emoji (defaults to the hub's)
     HubStats({ hub, items })  a row of stat tiles. items: [{ label, value, sub?, emoji?, pct? }]
                               pct (0-100) draws a soft progress line under the value
     HubSection({ hub, emoji, title, sub, right, children, style })
                               a card with a gradient emoji badge and a serif title
     HubEmpty({ hub, emoji, title, text, starters, onStarter, action })
                               an empty state that invites, with starter chips
     HubBadge({ hub, emoji, size })   the gradient emoji badge on its own
     HubChip({ hub, active, onClick, children })   a filter chip in the hub's color

   Loads after js/hubs-core.js and before the hub files and the main script:
   the top level is only literals and components. Every name starts with Hub or HUB_. */

const HUB_MOODS = {
  network:  { a:'#e88aa6', b:'#f3bd8f', glow:'#f6c7b0', emoji:'🤝', wash:'linear-gradient(135deg,#fde9ee 0%,#fdf1e6 55%,#f8e8f6 100%)' },
  radar:    { a:'#9b8cf0', b:'#7fb4ec', glow:'#c4b8ff', emoji:'🧭', wash:'linear-gradient(135deg,#efeafd 0%,#e7f0fc 60%,#f6ecfa 100%)' },
  studio:   { a:'#c2689a', b:'#a985e8', glow:'#e4a4cf', emoji:'🎙️', wash:'linear-gradient(135deg,#fbe6f1 0%,#efe6fc 60%,#fdeef4 100%)' },
  money:    { a:'#5fa58a', b:'#d8b25a', glow:'#bfe0c8', emoji:'💰', wash:'linear-gradient(135deg,#e9f5ee 0%,#fbf3e0 60%,#f6efe9 100%)' },
  brand:    { a:'#c98a7a', b:'#e2a7c0', glow:'#f1cbbd', emoji:'✨', wash:'linear-gradient(135deg,#fbece6 0%,#fce8f0 60%,#f7efe9 100%)' },
  school:   { a:'#6f93e0', b:'#b08ae6', glow:'#bcd0f7', emoji:'🎓', wash:'linear-gradient(135deg,#e8effc 0%,#f0e8fb 60%,#f4f1fb 100%)' },
  learning: { a:'#d99a4e', b:'#d9789a', glow:'#f4cf9f', emoji:'📚', wash:'linear-gradient(135deg,#fcf0e0 0%,#fbe7ee 60%,#f9efe6 100%)' },
  wellness: { a:'#79ab8e', b:'#b69be6', glow:'#c6e3cf', emoji:'🌿', wash:'linear-gradient(135deg,#eaf5ee 0%,#efe9fb 60%,#f3f6ee 100%)' },
};
const hub_mood = hub => HUB_MOODS[hub] || HUB_MOODS.network;
const hub_isDark = () => { try { return document.documentElement.classList.contains('dark') || (typeof _dk !== 'undefined' && _dk); } catch (e) { return false; } };
const hub_isPhone = () => { try { return window.innerWidth < 640; } catch (e) { return false; } };

const HubBadge = ({ hub, emoji, size = 38 }) => {
  const m = hub_mood(hub);
  return (
    <span style={{ width:size, height:size, borderRadius:size * 0.34, flexShrink:0, display:'grid', placeItems:'center', fontSize:size * 0.5,
      background:`linear-gradient(140deg, ${m.a}33, ${m.b}40)`, border:`0.5px solid ${m.a}40`, boxShadow:`0 6px 16px ${m.a}22, inset 0 1px 0 rgba(255,255,255,.6)` }}>{emoji || m.emoji}</span>
  );
};

const HubHero = ({ hub, eyebrow, title, line, chips = [], actions = [], art, compact }) => {
  const m = hub_mood(hub);
  const dark = hub_isDark(), phone = hub_isPhone() || compact;
  const bg = dark ? `linear-gradient(135deg, ${m.a}26 0%, #221822 55%, ${m.b}22 100%)` : m.wash;
  return (
    <div className="hub-hero" style={{ position:'relative', overflow:'hidden', borderRadius:26, padding: phone ? '20px 18px 18px' : '28px 32px 26px', marginBottom:16,
      background:bg, border:`0.5px solid ${m.a}33`, boxShadow:`0 1px 2px rgba(64,24,40,.04), 0 18px 40px ${m.a}1f` }}>
      <div className="hero-orb" style={{ position:'absolute', right:-70, top:-90, width:300, height:300, borderRadius:'50%', background:`radial-gradient(circle, ${m.a}40, transparent 65%)` }}/>
      <div className="hero-orb" style={{ position:'absolute', right:150, bottom:-140, width:260, height:260, borderRadius:'50%', background:`radial-gradient(circle, ${m.b}38, transparent 65%)`, animationDelay:'-5s' }}/>
      <div className="hero-orb" style={{ position:'absolute', left:-90, bottom:-110, width:220, height:220, borderRadius:'50%', background:`radial-gradient(circle, ${m.glow}55, transparent 70%)`, animationDelay:'-9s' }}/>
      <div aria-hidden="true" style={{ position:'absolute', right: phone ? 10 : 34, top: phone ? 12 : 20, fontSize: phone ? 54 : 84, lineHeight:1, opacity: dark ? .5 : .85,
        filter:`drop-shadow(0 12px 22px ${m.a}55)`, transform:'rotate(-8deg)', pointerEvents:'none' }}>{art || m.emoji}</div>
      <div style={{ position:'relative', maxWidth: phone ? 'calc(100% - 64px)' : 620 }}>
        {eyebrow && <div style={{ fontSize:11, color: dark ? C.textLight : m.a, letterSpacing:1.3, textTransform:'uppercase', fontWeight:600, marginBottom:6 }}>{eyebrow}</div>}
        <div style={{ fontFamily:"'DM Serif Display',serif", fontSize: phone ? 28 : 38, lineHeight:1.05, color:C.rose, marginBottom:8, letterSpacing:-.3 }}>
          {title}<span style={{ color:m.a }}> ✦</span>
        </div>
        {line && <div style={{ fontFamily:"'DM Serif Display',serif", fontStyle:'italic', fontSize: phone ? 14 : 16, color:C.roseDark, opacity:.82, lineHeight:1.45, marginBottom:14 }}>{line}</div>}
      </div>
      {chips.filter(Boolean).length > 0 && (
        <div style={{ position:'relative', display:'flex', gap:6, flexWrap:'wrap', marginBottom: actions.length ? 14 : 0 }}>
          {chips.filter(Boolean).map((c, i) => (
            <span key={i} className="glass-chip" onClick={c.onClick} style={{ cursor: c.onClick ? 'pointer' : 'default', color: c.tone || undefined }}>{c.text}</span>
          ))}
        </div>
      )}
      {actions.length > 0 && (
        <div style={{ position:'relative', display:'flex', gap:8, flexWrap:'wrap' }}>
          {actions.map((a, i) => (
            <button key={i} onClick={a.onClick} style={{ padding:'9px 16px', borderRadius:14, fontSize:13, fontFamily:'inherit', cursor:'pointer', fontWeight:500,
              border: a.primary ? 'none' : `0.5px solid ${m.a}55`,
              background: a.primary ? `linear-gradient(135deg, ${m.a}, ${m.b})` : (dark ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.7)'),
              color: a.primary ? '#fff' : C.rose, boxShadow: a.primary ? `0 8px 20px ${m.a}45` : 'none' }}>{a.label}</button>
          ))}
        </div>
      )}
    </div>
  );
};

const HubStats = ({ hub, items = [] }) => {
  const m = hub_mood(hub);
  return (
    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:10, marginBottom:16 }}>
      {items.filter(Boolean).map((it, i) => (
        <div key={i} className="nyla-card hub-tile" onClick={it.onClick} style={{ position:'relative', overflow:'hidden', borderRadius:18, padding:'14px 16px 13px',
          background:C.card, border:`0.5px solid ${C.border}`, cursor: it.onClick ? 'pointer' : 'default',
          boxShadow:`0 1px 2px rgba(64,24,40,.04), 0 10px 26px ${m.a}14` }}>
          <div style={{ position:'absolute', right:-26, top:-26, width:84, height:84, borderRadius:'50%', background:`radial-gradient(circle, ${i % 2 ? m.b : m.a}2e, transparent 70%)` }}/>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6, position:'relative' }}>
            <HubBadge hub={hub} emoji={it.emoji || m.emoji} size={26}/>
            <div style={{ fontSize:10.5, color:C.textMuted, textTransform:'uppercase', letterSpacing:.7, fontWeight:600, lineHeight:1.2 }}>{it.label}</div>
          </div>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:28, lineHeight:1.1, color: it.color || C.rose, position:'relative' }}>{it.value}</div>
          {it.sub && <div style={{ fontSize:11.5, color:C.textLight, marginTop:2, position:'relative' }}>{it.sub}</div>}
          {typeof it.pct === 'number' && (
            <div style={{ height:5, borderRadius:5, background:`${m.a}1a`, marginTop:8, overflow:'hidden', position:'relative' }}>
              <div style={{ width:`${Math.max(0, Math.min(100, it.pct))}%`, height:'100%', borderRadius:5, background:`linear-gradient(90deg, ${m.a}, ${m.b})`, transition:'width .5s ease' }}/>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const HubSection = ({ hub, emoji, title, sub, right, children, style = {} }) => (
  <div className="nyla-card" style={{ background:C.card, border:`0.5px solid ${C.border}`, borderRadius:20, padding:'16px 18px', marginBottom:14,
    boxShadow:`0 1px 2px rgba(64,24,40,.04), 0 10px 28px ${hub_mood(hub).a}12`, ...style }}>
    {(title || right) && (
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12, flexWrap:'wrap' }}>
        {emoji && <HubBadge hub={hub} emoji={emoji} size={32}/>}
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:17, color:C.rose, lineHeight:1.2 }}>{title}</div>
          {sub && <div style={{ fontSize:11.5, color:C.textLight, marginTop:1 }}>{sub}</div>}
        </div>
        {right}
      </div>
    )}
    {children}
  </div>
);

const HubEmpty = ({ hub, emoji, title, text, starters = [], onStarter, action }) => {
  const m = hub_mood(hub);
  return (
    <div style={{ position:'relative', overflow:'hidden', textAlign:'center', padding:'30px 20px 26px', borderRadius:20,
      background: hub_isDark() ? `${m.a}12` : `linear-gradient(160deg, ${m.a}0d, ${m.b}12)`, border:`1px dashed ${m.a}55` }}>
      <div style={{ position:'relative', width:76, height:76, margin:'0 auto 12px' }}>
        <div style={{ position:'absolute', inset:0, borderRadius:'50%', background:`radial-gradient(circle, ${m.glow}, transparent 70%)` }}/>
        <div style={{ position:'absolute', inset:10, borderRadius:20, display:'grid', placeItems:'center', fontSize:30, transform:'rotate(-6deg)',
          background:`linear-gradient(140deg, #fff, ${m.a}22)`, border:`0.5px solid ${m.a}40`, boxShadow:`0 10px 24px ${m.a}33` }}>{emoji || m.emoji}</div>
      </div>
      <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:19, color:C.rose, marginBottom:5 }}>{title}</div>
      {text && <div style={{ fontSize:12.5, color:C.textLight, maxWidth:380, margin:'0 auto', lineHeight:1.6 }}>{text}</div>}
      {starters.length > 0 && (
        <div style={{ marginTop:14 }}>
          <div style={{ fontSize:10.5, color:C.textMuted, textTransform:'uppercase', letterSpacing:.8, fontWeight:600, marginBottom:7 }}>Start with one of these</div>
          <div style={{ display:'flex', gap:6, flexWrap:'wrap', justifyContent:'center' }}>
            {starters.map((s, i) => (
              <button key={i} onClick={() => onStarter && onStarter(s)} style={{ padding:'6px 12px', borderRadius:20, fontSize:12, cursor:'pointer', fontFamily:'inherit',
                border:`0.5px solid ${m.a}55`, background: hub_isDark() ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.75)', color:C.rose }}>{typeof s === 'string' ? s : s.label}</button>
            ))}
          </div>
        </div>
      )}
      {action && <div style={{ marginTop:14 }}>{action}</div>}
    </div>
  );
};

const HubChip = ({ hub, active, onClick, children }) => {
  const m = hub_mood(hub);
  return (
    <button onClick={onClick} style={{ padding:'6px 13px', borderRadius:20, fontSize:12.5, cursor:'pointer', fontFamily:'inherit', transition:'all .15s',
      border:`0.5px solid ${active ? 'transparent' : `${m.a}44`}`, fontWeight: active ? 500 : 400,
      background: active ? `linear-gradient(135deg, ${m.a}, ${m.b})` : (hub_isDark() ? 'rgba(255,255,255,.05)' : `${m.a}0f`),
      color: active ? '#fff' : C.rose, boxShadow: active ? `0 6px 14px ${m.a}40` : 'none' }}>{children}</button>
  );
};
