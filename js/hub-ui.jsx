/* ── Life hubs: the shared look (Nov 30, 2026) ───────────────────────────
   Round 1 was "too basic" (a plain title over empty boxes). Round 2 borrowed
   the Home hero (pastel washes, floating orbs, big tilted emoji, emoji badges)
   and Nyla said it "feels very kiddie … I'm a grown up, I'm 21". Round 3, this
   file: editorial and grown-up, still hers. Her rose stays, but deepened toward
   plum and wine, with a champagne accent. Thin line icons replace emoji. The
   type is bigger and quieter (DM Serif titles, small-caps labels), buttons are
   solid ink and glows are faint. Emoji that the hub files still pass in are
   dropped here at render time (hub_plain), so one file sets the tone.

   Globals (same API as round 2, so the hub files did not change)
     HUB_MOODS                 { [hubId]: { a, b, icon } } a: the hub's ink, b: its soft second
     HubHero({ hub, eyebrow, title, line, chips, actions, art, compact })
                               the top of every hub page. compact: the sub-page version.
                               chips: [{ text, onClick?, tone? }]  actions: [{ label, onClick, primary? }]
                               art is ignored now (it was a big emoji).
     HubStats({ hub, items })  stat tiles. items: [{ label, value, sub?, pct?, onClick?, color? }]
     HubSection({ hub, emoji, title, sub, right, children, style })   a titled card (emoji ignored)
     HubEmpty({ hub, emoji, title, text, starters, onStarter, action })
                               an empty state that invites, with starter chips
     HubBadge({ hub, size })   the hub's line icon in a fine ring
     HubChip({ hub, active, onClick, children })   a filter chip
     hub_plain(text)           text without emoji or ✦ ✧ sparkles

   Loads after js/hubs-core.js and before the hub files and the main script:
   the top level is only literals and components. Every name starts with Hub, HUB_ or hub_. */

const HUB_INK = '#4a1f33';      // deep wine, the grown-up version of her rose
const HUB_CHAMPAGNE = '#c9a77c';

// Line icons (24px grid, 1.5 stroke), one per hub.
const HUB_ICONS = {
  network:  '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2.5 20c.6-3.4 2.9-5.5 5.5-5.5s4.9 2.1 5.5 5.5"/><path d="M14 15.2c.9-.6 1.9-.9 3-.9 2.2 0 4 1.6 4.5 4.7"/>',
  radar:    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/><circle cx="12" cy="12" r="1"/>',
  studio:   '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0"/><path d="M12 17.5V21"/>',
  money:    '<path d="M3 7h18v10H3z"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/>',
  brand:    '<path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z"/>',
  school:   '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6V16c3 2.3 8 2.3 11 0v-4.4"/><path d="M21.5 9.5v5"/>',
  learning: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 016.5 18H20v3H6.5"/><path d="M9 7.5h7"/>',
  wellness: '<path d="M12 21c-5-3.3-8-6.7-8-10.5A4.5 4.5 0 0112 7.7a4.5 4.5 0 018 2.8C20 14.3 17 17.7 12 21z"/>',
};
const HUB_MOODS = {
  network:  { a:'#8e3b5c', b:'#e7cfd8', icon:HUB_ICONS.network },
  radar:    { a:'#5b4a8a', b:'#dcd6ec', icon:HUB_ICONS.radar },
  studio:   { a:'#7a2f52', b:'#ecd3df', icon:HUB_ICONS.studio },
  money:    { a:'#3f6b58', b:'#d6e3dc', icon:HUB_ICONS.money },
  brand:    { a:'#8a5a44', b:'#eedccf', icon:HUB_ICONS.brand },
  school:   { a:'#3f5784', b:'#d5dceb', icon:HUB_ICONS.school },
  learning: { a:'#8a5a2b', b:'#eedfcb', icon:HUB_ICONS.learning },
  wellness: { a:'#4d6b5a', b:'#d8e4dc', icon:HUB_ICONS.wellness },
};
Object.values(HUB_MOODS).forEach(m => { m.glow = m.b; });   // older hub code reads .glow
const hub_mood = hub => HUB_MOODS[hub] || HUB_MOODS.network;
const hub_isDark = () => { try { return document.documentElement.classList.contains('dark') || (typeof _dk !== 'undefined' && _dk); } catch (e) { return false; } };
const hub_isPhone = () => { try { return window.innerWidth < 640; } catch (e) { return false; } };
const hub_ink = m => hub_isDark() ? '#f0dce6' : m.a;
const hub_plain = v => {
  if (typeof v !== 'string') return v;
  return v.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍⃣✦✧✨★☆]/gu, '')
    .replace(/\s+·\s+·\s+/g, ' · ').replace(/^\s*[·•]\s*/, '').replace(/\s{2,}/g, ' ').trim();
};
const hub_label = { fontSize:10.5, letterSpacing:1.6, textTransform:'uppercase', fontWeight:600 };

const HubIcon = ({ hub, size = 20, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color || hub_ink(hub_mood(hub))} strokeWidth="1.5"
    strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: hub_mood(hub).icon }} />
);

const HubBadge = ({ hub, size = 38 }) => {
  const m = hub_mood(hub);
  return (
    <span style={{ width:size, height:size, borderRadius:'50%', flexShrink:0, display:'grid', placeItems:'center',
      border:`1px solid ${hub_isDark() ? 'rgba(255,255,255,.18)' : `${m.a}38`}`, background: hub_isDark() ? 'rgba(255,255,255,.04)' : '#fffdfb' }}>
      <HubIcon hub={hub} size={Math.round(size * 0.5)} />
    </span>
  );
};

const HubHero = ({ hub, eyebrow, title, line, chips = [], actions = [], compact }) => {
  const m = hub_mood(hub);
  const dark = hub_isDark(), phone = hub_isPhone(), small = phone || compact;
  const ink = hub_ink(m);
  const bg = dark ? `linear-gradient(180deg, ${m.a}22, rgba(0,0,0,0) 70%), #1f171d` : `radial-gradient(120% 140% at 100% 0%, ${m.b}90 0%, transparent 55%), linear-gradient(180deg, #fffdfb, #fbf6f2)`;
  const list = chips.filter(Boolean).map(c => ({ ...c, text: hub_plain(c.text) })).filter(c => c.text);
  return (
    <div className="hub-hero" style={{ position:'relative', overflow:'hidden', borderRadius:20, padding: small ? '18px 20px 16px' : '30px 34px 26px', marginBottom:18,
      background:bg, border:`1px solid ${dark ? 'rgba(255,255,255,.08)' : `${m.a}1f`}`, boxShadow: dark ? 'none' : '0 1px 0 rgba(255,255,255,.8) inset, 0 12px 32px rgba(60,20,40,.05)' }}>
      {!small && <div aria-hidden="true" style={{ position:'absolute', right:34, top:30, opacity: dark ? .35 : .5 }}><HubIcon hub={hub} size={phone ? 54 : 88} /></div>}
      <div style={{ position:'relative', maxWidth: small ? '100%' : 640 }}>
        {eyebrow && (
          <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom: small ? 6 : 12 }}>
            {small && <HubIcon hub={hub} size={15} />}
            <span style={{ ...hub_label, color: dark ? C.textLight : HUB_CHAMPAGNE }}>{hub_plain(eyebrow)}</span>
            {!small && <span style={{ flex:'0 0 48px', height:1, background:`${HUB_CHAMPAGNE}88` }}/>}
          </div>
        )}
        <div style={{ fontFamily:"'DM Serif Display',serif", fontSize: small ? 26 : (phone ? 32 : 46), lineHeight:1.02, color: dark ? '#f6e8ee' : HUB_INK, letterSpacing:-.6, marginBottom: line ? 10 : 0 }}>
          {hub_plain(title)}
        </div>
        {line && <div style={{ fontFamily:"'DM Serif Display',serif", fontStyle:'italic', fontSize: small ? 14.5 : 18, color: dark ? C.textLight : ink, opacity:.9, lineHeight:1.4, maxWidth:560 }}>{hub_plain(line)}</div>}
      </div>
      {list.length > 0 && (
        <div style={{ position:'relative', display:'flex', gap:0, flexWrap:'wrap', marginTop: small ? 12 : 20, paddingTop: small ? 10 : 14, borderTop:`1px solid ${dark ? 'rgba(255,255,255,.08)' : `${m.a}1a`}` }}>
          {list.map((c, i) => (
            <span key={i} onClick={c.onClick} style={{ fontSize:12.5, color: c.tone || (dark ? C.textLight : '#6b4a57'), cursor: c.onClick ? 'pointer' : 'default',
              padding:'2px 14px 2px 0', marginRight:14, borderRight: i < list.length - 1 ? `1px solid ${dark ? 'rgba(255,255,255,.1)' : `${m.a}22`}` : 'none',
              textDecoration: c.onClick ? 'underline' : 'none', textDecorationColor:`${m.a}40`, textUnderlineOffset:3 }}>{c.text}</span>
          ))}
        </div>
      )}
      {actions.length > 0 && (
        <div style={{ position:'relative', display:'flex', gap:8, flexWrap:'wrap', marginTop:16 }}>
          {actions.map((a, i) => (
            <button key={i} onClick={a.onClick} style={{ padding:'10px 18px', borderRadius:999, fontSize:13, fontFamily:'inherit', cursor:'pointer', fontWeight:500, letterSpacing:.2,
              border: a.primary ? 'none' : `1px solid ${dark ? 'rgba(255,255,255,.2)' : `${HUB_INK}33`}`,
              background: a.primary ? (dark ? '#f0dce6' : HUB_INK) : 'transparent',
              color: a.primary ? (dark ? '#2a1620' : '#fff8f4') : (dark ? '#f0dce6' : HUB_INK) }}>{hub_plain(a.label)}</button>
          ))}
        </div>
      )}
    </div>
  );
};

const HubStats = ({ hub, items = [] }) => {
  const m = hub_mood(hub);
  const dark = hub_isDark();
  return (
    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(160px, 1fr))', gap:0, marginBottom:18, borderRadius:18, overflow:'hidden',
      border:`1px solid ${dark ? 'rgba(255,255,255,.08)' : C.border}`, background: dark ? C.card : '#fffdfb' }}>
      {items.filter(Boolean).map((it, i) => (
        <div key={i} className="hub-tile" onClick={it.onClick} style={{ padding:'16px 18px 15px', cursor: it.onClick ? 'pointer' : 'default',
          borderLeft: i ? `1px solid ${dark ? 'rgba(255,255,255,.06)' : C.border}` : 'none' }}>
          <div style={{ ...hub_label, fontSize:10, color: dark ? C.textLight : '#8a6a78', marginBottom:8 }}>{hub_plain(it.label)}</div>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:30, lineHeight:1, color: it.color || (dark ? '#f6e8ee' : HUB_INK), letterSpacing:-.4 }}>{hub_plain(String(it.value))}</div>
          {it.sub && <div style={{ fontSize:12, color: dark ? C.textLight : '#8a6a78', marginTop:6 }}>{hub_plain(it.sub)}</div>}
          {typeof it.pct === 'number' && (
            <div style={{ height:2, background:`${m.a}1f`, marginTop:10 }}>
              <div style={{ width:`${Math.max(0, Math.min(100, it.pct))}%`, height:'100%', background: hub_ink(m), transition:'width .5s ease' }}/>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const HubSection = ({ hub, title, sub, right, children, style = {} }) => {
  const dark = hub_isDark();
  return (
    <div style={{ background: dark ? C.card : '#fffdfb', border:`1px solid ${dark ? 'rgba(255,255,255,.08)' : C.border}`, borderRadius:18, padding:'18px 20px', marginBottom:16, ...style }}>
      {(title || right) && (
        <div style={{ display:'flex', alignItems:'baseline', gap:12, marginBottom:14, paddingBottom:10, borderBottom:`1px solid ${dark ? 'rgba(255,255,255,.06)' : C.border}`, flexWrap:'wrap' }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:19, color: dark ? '#f6e8ee' : HUB_INK, lineHeight:1.2, letterSpacing:-.2 }}>{hub_plain(title)}</div>
            {sub && <div style={{ fontSize:12, color: dark ? C.textLight : '#8a6a78', marginTop:3 }}>{hub_plain(sub)}</div>}
          </div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
};

const HubEmpty = ({ hub, title, text, starters = [], onStarter, action }) => {
  const m = hub_mood(hub);
  const dark = hub_isDark();
  return (
    <div style={{ textAlign:'center', padding:'34px 22px 30px', borderRadius:18, background: dark ? 'rgba(255,255,255,.02)' : '#fffdfb', border:`1px solid ${dark ? 'rgba(255,255,255,.08)' : C.border}` }}>
      <div style={{ display:'flex', justifyContent:'center', marginBottom:14 }}><HubBadge hub={hub} size={52} /></div>
      <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:22, color: dark ? '#f6e8ee' : HUB_INK, marginBottom:6, letterSpacing:-.2 }}>{hub_plain(title)}</div>
      {text && <div style={{ fontSize:13, color: dark ? C.textLight : '#7a5a68', maxWidth:420, margin:'0 auto', lineHeight:1.65 }}>{hub_plain(text)}</div>}
      {starters.length > 0 && (
        <div style={{ marginTop:18 }}>
          <div style={{ ...hub_label, fontSize:10, color:HUB_CHAMPAGNE, marginBottom:10 }}>Start with</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap', justifyContent:'center' }}>
            {starters.map((s, i) => (
              <button key={i} onClick={() => onStarter && onStarter(s)} style={{ padding:'7px 14px', borderRadius:999, fontSize:12.5, cursor:'pointer', fontFamily:'inherit',
                border:`1px solid ${dark ? 'rgba(255,255,255,.16)' : `${m.a}33`}`, background:'transparent', color: dark ? '#f0dce6' : HUB_INK }}>{hub_plain(typeof s === 'string' ? s : s.label)}</button>
            ))}
          </div>
        </div>
      )}
      {action && <div style={{ marginTop:16 }}>{action}</div>}
    </div>
  );
};

const HubChip = ({ hub, active, onClick, children }) => {
  const dark = hub_isDark();
  const kids = typeof children === 'string' ? hub_plain(children) : children;
  return (
    <button onClick={onClick} style={{ padding:'6px 14px', borderRadius:999, fontSize:12.5, cursor:'pointer', fontFamily:'inherit', transition:'all .15s', letterSpacing:.1,
      border:`1px solid ${active ? 'transparent' : (dark ? 'rgba(255,255,255,.14)' : `${HUB_INK}26`)}`, fontWeight: active ? 500 : 400,
      background: active ? (dark ? '#f0dce6' : HUB_INK) : 'transparent',
      color: active ? (dark ? '#2a1620' : '#fff8f4') : (dark ? '#e6cdd8' : '#6b4a57') }}>{kids}</button>
  );
};
