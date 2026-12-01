/* ── Brand Vault (Nov 30, 2026) ────────────────────────────────────────
   Her colors, fonts, bios, headshots, pitch decks and links for each brand,
   ready to copy or send.

   Exports
     BrandVault()                  the page (no sub-pages)
     window.nylaHubs.brand.context()   which brands exist and how much is filled
                                   in — never the bios themselves

   Storage
     nylaos_brand_vault  { brands:[{ id, name,
                           colors:[{ hex, name }], fonts:[{ name, use }],
                           bios:[{ id, label ('Short'|'Long'|'Speaker'|custom), text }],
                           links:[{ id, label, url }],
                           assets:[{ id, label, kind ('Headshot'|'Pitch deck'|'Logo'|'Media kit'|'Other'), url }] }] }
     nyla_bv_active      this device only: the brand that was open last

   Assets are links (Drive, Canva, Dropbox…), never uploaded files: the whole
   synced store has to stay under ~900 KB. One empty "Nyla (personal)" brand
   is made on first open; nothing about her is ever made up.

   Loads before the main script (after js/hubs-core.js): the top level only
   defines things. Every top-level name starts with bv_ / BV_ / Bv. */

const BV_KEY = 'nylaos_brand_vault';
const BV_ACTIVE_KEY = 'nyla_bv_active';
const BV_ASSET_KINDS = [['Headshot', '📸'], ['Pitch deck', '📊'], ['Logo', '✦'], ['Media kit', '🗂️'], ['Other', '📎']];
const BV_BIO_LABELS = ['Short', 'Long', 'Speaker'];

const bv_blank = name => ({ id: hub_id(), name, colors: [], fonts: [], bios: [], links: [], assets: [] });
const bv_arr = v => Array.isArray(v) ? v : [];
const bv_cleanBrand = b => (b && typeof b === 'object' && b.id != null && typeof b.name === 'string')
  ? { ...b, colors: bv_arr(b.colors), fonts: bv_arr(b.fonts), bios: bv_arr(b.bios), links: bv_arr(b.links), assets: bv_arr(b.assets) } : null;
// { ok, brands }: ok is false when what is stored can't be read, so it is never written over.
const bv_load = () => {
  const v = hub_read(BV_KEY, { brands: [] });
  if (!v || typeof v !== 'object' || !Array.isArray(v.brands)) return { ok: false, brands: [] };
  return { ok: true, brands: v.brands.map(bv_cleanBrand).filter(Boolean), raw: v };
};
// Re-reads before every write, so a change from another device is kept.
const bv_update = fn => {
  const cur = bv_load();
  if (!cur.ok) { try { toast('Couldn’t read the Brand Vault, so nothing was changed.', 'error', 4000); } catch (e) {} return false; }
  const brands = fn(cur.brands);
  return hub_write(BV_KEY, { ...cur.raw, brands });
};
const bv_patchBrand = (id, fn) => bv_update(list => list.map(b => b.id === id ? fn(b) : b));
const bv_hex = v => { const s = String(v || '').trim().replace(/^#?/, '#'); return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s) ? s.toLowerCase() : null; };
const bv_url = v => { const s = String(v || '').trim(); if (!s) return ''; return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`; };
const bv_safeUrl = v => /^https?:\/\//i.test(String(v || '')) ? v : '';
const bv_isImage = u => /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i.test(String(u || '')) || /images\.unsplash\.com|googleusercontent\.com/i.test(String(u || ''));
const bv_copy = async (text, what) => {
  try { await navigator.clipboard.writeText(String(text || '')); toast(`${what || 'Copied'} ✓`, 'success', 1300); }
  catch (e) { toast('Couldn’t copy — select it and copy instead.', 'error', 3000); }
};
const bv_pressKit = b => {
  const bio = (b.bios.find(x => x.label === 'Short') || b.bios[0] || {}).text || '';
  const lines = [b.name, ''];
  if (bio.trim()) lines.push(bio.trim(), '');
  if (b.links.length) { lines.push('Links'); b.links.forEach(l => lines.push(`• ${l.label || 'Link'}: ${l.url}`)); lines.push(''); }
  if (b.assets.length) { lines.push('Assets'); b.assets.forEach(a => lines.push(`• ${a.kind}${a.label ? ` — ${a.label}` : ''}: ${a.url}`)); lines.push(''); }
  if (b.colors.length) lines.push(`Colors: ${b.colors.map(c => `${c.name ? c.name + ' ' : ''}${c.hex}`).join(', ')}`);
  if (b.fonts.length) lines.push(`Fonts: ${b.fonts.map(f => `${f.name}${f.use ? ` (${f.use})` : ''}`).join(', ')}`);
  return lines.join('\n').trim();
};

// ── Coach context ──────────────────────────────────────────────────────
window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.brand = {
  context() {
    const { ok, brands } = bv_load();
    if (!ok || !brands.length) return '';
    const parts = brands.slice(0, 6).map(b => `${b.name} (${b.bios.filter(x => String(x.text || '').trim()).length} bios, ${b.assets.length} assets, ${b.links.length} links)`);
    return `Brand Vault: ${parts.join('; ')}.`;
  },
};

// ── Small pieces ───────────────────────────────────────────────────────
const bv_btn = primary => {
  const m = hub_mood('brand');
  return {
    padding:'7px 14px', borderRadius:14, fontSize:12.5, cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap', fontWeight: primary ? 500 : 400,
    border: primary ? 'none' : `0.5px solid ${m.a}44`, background: primary ? `linear-gradient(135deg, ${m.a}, ${m.b})` : C.card, color: primary ? '#fff' : C.rose,
    boxShadow: primary ? `0 6px 16px ${m.a}40` : 'none', textAlign:'center',
  };
};
const bv_small = () => ({ ...bv_btn(false), padding:'3px 10px', fontSize:11.5 });
const bv_field = () => ({ width:'100%', boxSizing:'border-box', padding:'8px 11px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.text, fontSize:13, fontFamily:'inherit' });
const BvX = ({ onClick, title }) => (
  <button onClick={onClick} title={title || 'Remove'} style={{ border:'none', background:'transparent', color:C.textMuted, cursor:'pointer', fontSize:15, padding:'0 4px', lineHeight:1 }}>×</button>
);
const BvSection = ({ icon, title, children, hint, right }) => (
  <HubSection hub="brand" emoji={icon} title={title} sub={hint} right={right} style={{ marginBottom:0 }}>{children}</HubSection>
);

// ── Sections ───────────────────────────────────────────────────────────
const BvColors = ({ b }) => {
  const [hex, setHex] = React.useState('');
  const [name, setName] = React.useState('');
  const add = () => {
    const h = bv_hex(hex);
    if (!h) { toast('Use a hex code like #C4607A', 'info', 2200); return; }
    if (bv_patchBrand(b.id, x => ({ ...x, colors: [...x.colors, { hex: h, name: name.trim() }] }))) { setHex(''); setName(''); }
  };
  return (
    <BvSection icon="🎨" title="Colors" hint="Tap a swatch to copy its hex.">
      {b.colors.length === 0 && <div style={{ marginBottom:12 }}><HubEmpty hub="brand" emoji="🎨" title="Your palette lives here" text="Pick a role to name the first color, then choose the shade below." starters={['Primary', 'Accent', 'Neutral', 'Background']} onStarter={t => setName(t)}/></div>}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(104px, 1fr))', gap:12, marginBottom: b.colors.length ? 14 : 0 }}>
        {b.colors.map((c, i) => (
          <div key={i} style={{ position:'relative' }}>
            <button onClick={() => bv_copy(c.hex, `${c.hex} copied`)} style={{ width:'100%', height:96, borderRadius:18, border:'0.5px solid rgba(0,0,0,.06)', background: bv_hex(c.hex) || '#ccc', cursor:'pointer',
              boxShadow:`0 12px 26px ${(bv_hex(c.hex) && bv_hex(c.hex).length === 7 ? bv_hex(c.hex) : '#c4607a')}55, inset 0 1px 0 rgba(255,255,255,.35)` }} title={`Copy ${c.hex}`}/>
            <div style={{ fontSize:12.5, color:C.text, marginTop:8, fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{c.name || c.hex}</div>
            <div style={{ fontSize:10.5, color:C.textMuted, letterSpacing:.6, textTransform:'uppercase' }}>{c.hex}</div>
            <span style={{ position:'absolute', top:4, right:4, background:'rgba(255,255,255,.75)', borderRadius:10 }}><BvX onClick={() => bv_patchBrand(b.id, x => ({ ...x, colors: x.colors.filter((_, j) => j !== i) }))}/></span>
          </div>
        ))}
      </div>
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
        <input type="color" value={bv_hex(hex) && bv_hex(hex).length === 7 ? bv_hex(hex) : '#c4607a'} onChange={e => setHex(e.target.value)} style={{ width:36, height:34, border:'none', background:'transparent', padding:0, cursor:'pointer' }}/>
        <input value={hex} onChange={e => setHex(e.target.value)} placeholder="#C4607A" style={{ ...bv_field(), width:100 }}/>
        <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Name (optional)" style={{ ...bv_field(), flex:'1 1 120px', width:'auto' }}/>
        <button onClick={add} style={bv_btn(false)}>Add</button>
      </div>
    </BvSection>
  );
};

const BvFonts = ({ b }) => {
  const [name, setName] = React.useState('');
  const [use, setUse] = React.useState('');
  const add = () => {
    if (!name.trim()) return;
    if (bv_patchBrand(b.id, x => ({ ...x, fonts: [...x.fonts, { name: name.trim(), use: use.trim() }] }))) { setName(''); setUse(''); }
  };
  return (
    <BvSection icon="🔤" title="Fonts">
      {b.fonts.length === 0 && <HubEmpty hub="brand" emoji="🔤" title="Type that sounds like you" text="Pick what the font is for, then type its name below." starters={['Headings', 'Body', 'Accent / script']} onStarter={t => setUse(t)}/>}
      {b.fonts.map((f, i) => (
        <div key={i} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 0', borderBottom:`0.5px solid ${C.border}` }}>
          <div style={{ fontFamily:`'${String(f.name).replace(/'/g, '')}', 'DM Sans', sans-serif`, fontSize:46, lineHeight:1, color:C.rose, width:70, flexShrink:0, textAlign:'center' }}>Aa</div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:`'${String(f.name).replace(/'/g, '')}', 'DM Sans', sans-serif`, fontSize:19, color:C.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.name}</div>
            <div style={{ fontFamily:`'${String(f.name).replace(/'/g, '')}', 'DM Sans', sans-serif`, fontSize:12.5, color:C.textLight, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>Your entire life, beautifully in one place.</div>
            {f.use && <div style={{ fontSize:10.5, color:C.textMuted, textTransform:'uppercase', letterSpacing:.7, marginTop:2 }}>{f.use}</div>}
          </div>
          <button onClick={() => bv_copy(f.name, 'Font name copied')} style={bv_small()}>Copy</button>
          <BvX onClick={() => bv_patchBrand(b.id, x => ({ ...x, fonts: x.fonts.filter((_, j) => j !== i) }))}/>
        </div>
      ))}
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:10 }}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Font name" style={{ ...bv_field(), flex:'1 1 140px', width:'auto' }}/>
        <input value={use} onChange={e => setUse(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Used for (headings, body…)" style={{ ...bv_field(), flex:'1 1 140px', width:'auto' }}/>
        <button onClick={add} style={bv_btn(false)}>Add</button>
      </div>
    </BvSection>
  );
};

const BvBio = ({ b, bio }) => {
  const [text, setText] = React.useState(bio.text || '');
  React.useEffect(() => { setText(bio.text || ''); }, [bio.text]);
  const save = () => { if (text !== (bio.text || '')) bv_patchBrand(b.id, x => ({ ...x, bios: x.bios.map(y => y.id === bio.id ? { ...y, text } : y) })); };
  return (
    <div style={{ position:'relative', marginBottom:14, padding:'14px 14px 12px', borderRadius:16, background:`linear-gradient(150deg, ${hub_mood('brand').a}10, ${hub_mood('brand').b}14)`, border:`0.5px solid ${hub_mood('brand').a}30` }}>
      <div aria-hidden="true" style={{ position:'absolute', left:10, top:-6, fontFamily:"'DM Serif Display',serif", fontSize:54, lineHeight:1, color:hub_mood('brand').a, opacity:.35, pointerEvents:'none' }}>“</div>
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6, paddingLeft:26, flexWrap:'wrap' }}>
        <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:15, color:C.rose, flex:1 }}>{bio.label} bio</span>
        <span style={{ fontSize:11, color:C.textMuted }}>{text.length} chars · {text.trim() ? text.trim().split(/\s+/).length : 0} words</span>
        <button onClick={() => bv_copy(text, `${bio.label} bio copied`)} disabled={!text.trim()} style={{ ...bv_small(), opacity: text.trim() ? 1 : .5 }}>Copy</button>
        <BvX onClick={() => { if (!text.trim() || confirm(`Remove the ${bio.label} bio?`)) bv_patchBrand(b.id, x => ({ ...x, bios: x.bios.filter(y => y.id !== bio.id) })); }}/>
      </div>
      <TextArea value={text} onChange={e => setText(e.target.value)} onBlur={save} placeholder={`Your ${String(bio.label).toLowerCase()} bio, in your own words…`} height={bio.label === 'Short' ? 80 : 130}
        style={{ fontFamily:"'DM Serif Display',serif", fontStyle:'italic', fontSize:14.5, background: hub_isDark() ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.7)' }}/>
    </div>
  );
};
const BvBios = ({ b }) => {
  const [custom, setCustom] = React.useState('');
  const add = label => {
    const l = String(label || '').trim();
    if (!l) return;
    if (bv_patchBrand(b.id, x => ({ ...x, bios: [...x.bios, { id: hub_id(), label: l, text: '' }] }))) setCustom('');
  };
  const missing = BV_BIO_LABELS.filter(l => !b.bios.some(x => x.label === l));
  return (
    <BvSection icon="💬" title="Bios" hint="Saved when you click away.">
      {b.bios.length === 0 && <div style={{ marginBottom:12 }}><HubEmpty hub="brand" emoji="💬" title="Say who you are, three ways" text="A short one for socials, a long one for press, a speaker intro for stages. Pick one to open a blank card." starters={[...BV_BIO_LABELS, 'Podcast intro']} onStarter={add}/></div>}
      {b.bios.map(bio => <BvBio key={bio.id} b={b} bio={bio}/>)}
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
        {b.bios.length > 0 && missing.map(l => <HubChip key={l} hub="brand" onClick={() => add(l)}>+ {l}</HubChip>)}
        <input value={custom} onChange={e => setCustom(e.target.value)} onKeyDown={e => e.key === 'Enter' && add(custom)} placeholder="Other (e.g. Podcast intro)" style={{ ...bv_field(), flex:'1 1 150px', width:'auto' }}/>
        {custom.trim() && <button onClick={() => add(custom)} style={bv_btn(false)}>Add</button>}
      </div>
    </BvSection>
  );
};

const BvLinks = ({ b }) => {
  const [label, setLabel] = React.useState('');
  const [url, setUrl] = React.useState('');
  const add = () => {
    const u = bv_url(url);
    if (!u) return;
    if (bv_patchBrand(b.id, x => ({ ...x, links: [...x.links, { id: hub_id(), label: label.trim(), url: u }] }))) { setLabel(''); setUrl(''); }
  };
  return (
    <BvSection icon="🔗" title="Links">
      {b.links.length === 0 && <HubEmpty hub="brand" emoji="🔗" title="Everywhere you live online" text="Pick one to label it, then paste the link below." starters={['Website', 'Instagram', 'TikTok', 'Link in bio', 'Booking page']} onStarter={t => setLabel(t)}/>}
      {b.links.map(l => (
        <div key={l.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 0', borderBottom:`0.5px solid ${C.border}`, flexWrap:'wrap' }}>
          <HubBadge hub="brand" emoji="🔗" size={30}/>
          <div style={{ flex:'1 1 140px', minWidth:0 }}>
            <div style={{ fontSize:13, color:C.text }}>{l.label || 'Link'}</div>
            <div style={{ fontSize:11, color:C.textMuted, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{l.url}</div>
          </div>
          <button onClick={() => bv_copy(l.url, 'Link copied')} style={bv_small()}>Copy</button>
          {bv_safeUrl(l.url) && <a href={bv_safeUrl(l.url)} target="_blank" rel="noopener noreferrer" style={{ ...bv_small(), textDecoration:'none' }}>Open</a>}
          <BvX onClick={() => bv_patchBrand(b.id, x => ({ ...x, links: x.links.filter(y => y.id !== l.id) }))}/>
        </div>
      ))}
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:10 }}>
        <input value={label} onChange={e => setLabel(e.target.value)} placeholder="Label" style={{ ...bv_field(), flex:'1 1 110px', width:'auto' }}/>
        <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="https://…" style={{ ...bv_field(), flex:'2 1 180px', width:'auto' }}/>
        <button onClick={add} style={bv_btn(false)}>Add</button>
      </div>
    </BvSection>
  );
};

const BvAssets = ({ b }) => {
  const [label, setLabel] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [kind, setKind] = React.useState('Headshot');
  const add = () => {
    const u = bv_url(url);
    if (!u) return;
    if (bv_patchBrand(b.id, x => ({ ...x, assets: [...x.assets, { id: hub_id(), label: label.trim(), kind, url: u }] }))) { setLabel(''); setUrl(''); }
  };
  return (
    <BvSection icon="📸" title="Headshots, decks & files" hint="Paste a share link from Drive, Canva or Dropbox — files stay where they are.">
      {b.assets.length === 0 && <div style={{ marginBottom:12 }}><HubEmpty hub="brand" emoji="📸" title="Your press-ready files" text="Pick a kind, then paste its share link below. The files stay where they are." starters={BV_ASSET_KINDS.map(k => ({ label:`${k[1]} ${k[0]}`, kind:k[0] }))} onStarter={s => setKind(s.kind)}/></div>}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(min(170px, 100%), 1fr))', gap:12, marginBottom: b.assets.length ? 14 : 0 }}>
        {b.assets.map(a => {
          const emoji = (BV_ASSET_KINDS.find(k => k[0] === a.kind) || BV_ASSET_KINDS[4])[1];
          const safe = bv_safeUrl(a.url);
          return (
            <div key={a.id} className="nyla-card" style={{ border:`0.5px solid ${C.border}`, borderRadius:18, overflow:'hidden', background:C.card, boxShadow:`0 10px 24px ${hub_mood('brand').a}1f` }}>
              <div style={{ height:132, display:'grid', placeItems:'center', background:`linear-gradient(145deg, ${hub_mood('brand').a}2a, ${hub_mood('brand').b}33)`, fontSize:40, overflow:'hidden' }}>
                {safe && bv_isImage(safe) ? <img src={safe} alt={a.label || a.kind} referrerPolicy="no-referrer" style={{ width:'100%', height:'100%', objectFit:'cover' }} onError={e => { e.currentTarget.style.display = 'none'; }}/> : emoji}
              </div>
              <div style={{ padding:'8px 10px' }}>
                <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:14.5, color:C.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.label || a.kind}</div>
                <div style={{ fontSize:10.5, color:C.textMuted, marginBottom:6 }}>{a.kind}</div>
                <div style={{ display:'flex', gap:4, flexWrap:'wrap', alignItems:'center' }}>
                  <button onClick={() => bv_copy(a.url, 'Link copied')} style={bv_small()}>Copy</button>
                  {safe && <a href={safe} target="_blank" rel="noopener noreferrer" style={{ ...bv_small(), textDecoration:'none' }}>Open</a>}
                  <BvX onClick={() => bv_patchBrand(b.id, x => ({ ...x, assets: x.assets.filter(y => y.id !== a.id) }))}/>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
        <select value={kind} onChange={e => setKind(e.target.value)} style={{ ...bv_field(), width:'auto', flex:'0 1 130px' }}>{BV_ASSET_KINDS.map(k => <option key={k[0]} value={k[0]}>{k[1]} {k[0]}</option>)}</select>
        <input value={label} onChange={e => setLabel(e.target.value)} placeholder="Label" style={{ ...bv_field(), flex:'1 1 110px', width:'auto' }}/>
        <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Share link" style={{ ...bv_field(), flex:'2 1 170px', width:'auto' }}/>
        <button onClick={add} style={bv_btn(false)}>Add</button>
      </div>
    </BvSection>
  );
};

// ── Page ───────────────────────────────────────────────────────────────
const BrandVault = () => {
  const [, setN] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setN(n => n + 1);
    window.addEventListener('nyla-hub-changed', bump);
    window.addEventListener('nyla:data-changed', bump);
    return () => { window.removeEventListener('nyla-hub-changed', bump); window.removeEventListener('nyla:data-changed', bump); };
  }, []);
  const data = bv_load();
  // First open: one empty personal brand to start from.
  React.useEffect(() => {
    const cur = bv_load();
    let raw = null; try { raw = localStorage.getItem(BV_KEY); } catch (e) {}
    if (cur.ok && !cur.brands.length && !raw) hub_write(BV_KEY, { brands: [bv_blank('Nyla (personal)')] });
  }, []);
  const [activeId, setActiveId] = React.useState(() => { try { return localStorage.getItem(BV_ACTIVE_KEY) || ''; } catch (e) { return ''; } });
  const [adding, setAdding] = React.useState(false);
  const [newName, setNewName] = React.useState('');
  const pick = id => { setActiveId(id); try { localStorage.setItem(BV_ACTIVE_KEY, id); } catch (e) {} };

  if (!data.ok) return <HubEmpty hub="brand" emoji="🔒" title="Couldn’t read the Brand Vault" text="Something unexpected is stored there, so nothing was changed. Backup & Restore in Settings has earlier copies."/>;
  const brands = data.brands;
  const b = brands.find(x => String(x.id) === String(activeId)) || brands[0];
  const filled = b ? [b.colors, b.fonts, b.bios.filter(x => String(x.text || '').trim()), b.links, b.assets].filter(x => x.length).length : 0;
  const ventures = (() => { try { return Array.isArray(VENTURES) ? VENTURES : []; } catch (e) { return []; } })().filter(v => !brands.some(x => x.name === v));

  const addBrand = name => {
    const n = String(name || '').trim();
    if (!n) return;
    if (brands.some(x => x.name.toLowerCase() === n.toLowerCase())) { toast('That brand is already here', 'info'); return; }
    const nb = bv_blank(n);
    if (bv_update(list => [...list, nb])) { pick(nb.id); setAdding(false); setNewName(''); toast(`${n} added ✨`, 'success', 1300); }
  };
  const removeBrand = () => {
    if (!b || !confirm(`Remove ${b.name} and everything saved for it?`)) return;
    if (bv_update(list => list.filter(x => x.id !== b.id))) pick('');
  };
  const rename = () => {
    const n = prompt('Brand name', b.name);
    if (n && n.trim()) bv_patchBrand(b.id, x => ({ ...x, name: n.trim() }));
  };
  const share = async () => {
    const text = bv_pressKit(b);
    try { await navigator.share({ title: b.name, text }); } catch (e) { if (e && e.name !== 'AbortError') bv_copy(text, 'Press kit copied'); }
  };

  return (
    <div>
      <HubHero hub="brand" eyebrow="Your brand, ready to send" title="Brand Vault"
        line={b ? `${b.name} · ${filled}/5 sections filled in${brands.length > 1 ? ` · ${brands.length} brands` : ''}` : 'Colors, fonts, bios, headshots and links — ready to copy or send.'}
        chips={b ? [
          { text:`🎨 ${b.colors.length} color${b.colors.length === 1 ? '' : 's'}` },
          { text:`🔤 ${b.fonts.length} font${b.fonts.length === 1 ? '' : 's'}` },
          { text:`💬 ${b.bios.filter(x => String(x.text || '').trim()).length} bio${b.bios.length === 1 ? '' : 's'}` },
          { text:`📸 ${b.assets.length} file${b.assets.length === 1 ? '' : 's'}` },
          { text:`🔗 ${b.links.length} link${b.links.length === 1 ? '' : 's'}` },
        ] : []}
        actions={[
          { label:'+ Add brand', primary: !b, onClick:() => setAdding(true) },
          b ? { label:'📋 Copy press kit', primary:true, onClick:() => bv_copy(bv_pressKit(b), 'Press kit copied') } : null,
          b && typeof navigator !== 'undefined' && navigator.share ? { label:'Share', onClick:share } : null,
        ].filter(Boolean)}/>
      <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:16, alignItems:'center' }}>
        {brands.map(x => <HubChip key={x.id} hub="brand" active={b && x.id === b.id} onClick={() => pick(x.id)}>{x.name}</HubChip>)}
        {!adding && <HubChip hub="brand" onClick={() => setAdding(true)}>+ Add brand</HubChip>}
        {adding && (
          <span style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
            {ventures.length > 0 && <select defaultValue="" onChange={e => e.target.value && addBrand(e.target.value)} style={{ ...bv_field(), width:'auto' }}>
              <option value="">From a venture…</option>
              {ventures.map(v => <option key={v}>{v}</option>)}
            </select>}
            <input value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addBrand(newName)} placeholder="Or type a name" autoFocus style={{ ...bv_field(), width:150 }}/>
            <button onClick={() => addBrand(newName)} style={bv_btn(false)}>Add</button>
            <button onClick={() => { setAdding(false); setNewName(''); }} style={bv_btn(false)}>Cancel</button>
          </span>
        )}
      </div>
      {!b
        ? <HubEmpty hub="brand" emoji="✨" title="No brands yet" text="Add your personal brand or one of your ventures to start." starters={['Nyla (personal)', ...ventures.slice(0, 4)]} onStarter={addBrand} action={<button onClick={() => addBrand('Nyla (personal)')} style={bv_btn(true)}>Add Nyla (personal)</button>}/>
        : <div>
            <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:12, flexWrap:'wrap' }}>
              <span style={{ fontFamily:"'DM Serif Display',serif", fontSize:20, color:C.text }}>{b.name}</span>
              <button onClick={rename} style={bv_small()}>Rename</button>
              {brands.length > 1 && <button onClick={removeBrand} style={bv_small()}>Remove</button>}
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap:14, alignItems:'start' }}>
              <BvColors b={b}/>
              <BvFonts b={b}/>
              <BvBios b={b}/>
              <BvLinks b={b}/>
            </div>
            <div style={{ marginTop:14 }}><BvAssets b={b}/></div>
          </div>}
    </div>
  );
};
