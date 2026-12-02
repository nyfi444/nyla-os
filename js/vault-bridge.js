// The Obsidian vault bridge (window.Vault): link a vault folder, read notes, write Nyla OS's
// own notes into "06 From Nyla OS". Moved out of nyla-os.html unchanged on Nov 30, 2026.
// Plain JavaScript (no JSX); loads before the app so window.Vault exists when it starts.
/* ── Obsidian vault bridge ───────────────────────────────────────────
   Nyla OS writes durable thinking into an Obsidian vault folder and reads
   notes back out as context for the AI. The browser can only touch a folder
   the user hands it: showDirectoryPicker returns a handle, which persists in
   IndexedDB so the link survives reloads. Chrome/Edge desktop only.

   Everything Nyla OS writes lives under ONE folder (VAULT_OUT) so the sync
   can clean up after itself without ever touching a note she wrote herself. */
const VAULT_OUT = '06 From Nyla OS';

(function(){
  const _vOpen=()=>new Promise((res,rej)=>{
    const r=indexedDB.open('nylaos_prefs',1);
    r.onupgradeneeded=e=>e.target.result.createObjectStore('kv');
    r.onsuccess=e=>res(e.target.result);
    r.onerror=e=>rej(e.target.error);
  });
  const _vGet=async k=>{const db=await _vOpen();return new Promise((res,rej)=>{const t=db.transaction('kv','readonly');const r=t.objectStore('kv').get(k);r.onsuccess=()=>res(r.result);r.onerror=e=>rej(e.target.error);});};
  const _vSet=async(k,v)=>{const db=await _vOpen();return new Promise((res,rej)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=res;t.onerror=e=>rej(e.target.error);});};

  const SKIP_DIRS=new Set(['.obsidian','.trash','.git','node_modules','.smart-env']);

  // Obsidian forbids these in file names; a note titled "Q4: plan / v2" must
  // still round-trip to something openable.
  const safeName = s => String(s||'').replace(/[\\/:#^\[\]|?*<>"]+/g,'-').replace(/\s+/g,' ').replace(/^[.\s]+|[.\s]+$/g,'').slice(0,80) || 'Untitled';
  const ymd = d => { const t=d?new Date(d):new Date(); return isNaN(t)?'':`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`; };

  /* Some notebook pages are a keyring — "API Keys", "Passwords". Writing those
     into the vault puts live credentials in plaintext inside iCloud, where they
     sync to every signed-in device and ride along in any backup or screenshot
     of the vault. The page stays in Nyla OS; it just never crosses over.
     Matched on the title, and on the shape of a real key in the body, because
     a page called "Setup notes" can hold one just as easily. */
  // "logins" is anchored: a page called "Logins" is a keyring, but "Login flow
  // design" is a design note and was getting held back with it.
  const SECRET_TITLE = /\b(api ?keys?|passwords?|passcodes?|credentials?|secrets?|seed phrase|recovery codes?)\b/i;
  const SECRET_TITLE_EXACT = /^\s*(my )?logins?\s*$/i;
  const SECRET_BODY  = /\b(sk-ant-[A-Za-z0-9_-]{8}|sk_live_[A-Za-z0-9]{8}|sk_test_[A-Za-z0-9]{8}|rk_live_[A-Za-z0-9]{8}|AIza[A-Za-z0-9_-]{20}|ghp_[A-Za-z0-9]{20}|xox[baprs]-[A-Za-z0-9-]{10}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
  const holdsSecrets = (name, body) => SECRET_TITLE.test(String(name||'')) || SECRET_TITLE_EXACT.test(String(name||'')) || SECRET_BODY.test(String(body||''));

  /* Skipping whole pages is not enough on its own: an idea or a goal's notes
     can carry a key without anything in the title hinting at it. Everything
     written is scrubbed at the point of writing, so the guard cannot be
     forgotten by a later caller. Safe on the JSON snapshot too — the
     replacement stays inside the string it replaces. */
  const KEYLIKE = /(sk-ant-[A-Za-z0-9_-]{8,}|sk_live_[A-Za-z0-9]{8,}|sk_test_[A-Za-z0-9]{8,}|rk_live_[A-Za-z0-9]{8,}|pk_live_[A-Za-z0-9]{8,}|whsec_[A-Za-z0-9]{8,}|AIza[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----)/g;
  const vaultScrub = t => String(t==null?'':t).replace(KEYLIKE,'[redacted by the vault sync]');

  /* Notebook pages are contenteditable HTML. Stripping to plain text (what the
     old single-file export did) threw away every heading, list and link, so
     this keeps the structure as real markdown instead. */
  function vaultHtmlToMd(html){
    // An inert document, so nothing in the note loads or runs while it is read.
    const root=new DOMParser().parseFromString('<!DOCTYPE html><body></body>','text/html').body;
    root.innerHTML=String(html||'');
    root.querySelectorAll('script,style').forEach(n=>n.remove());
    const inline=node=>Array.from(node.childNodes).map(n=>{
      if(n.nodeType===3) return n.textContent.replace(/\s+/g,' ');
      if(n.nodeType!==1) return '';
      const tag=n.tagName.toLowerCase();
      if(tag==='br') return '\n';
      if(tag==='input') return n.type==='checkbox'?(n.checked?'[x] ':'[ ] '):'';
      if(tag==='img') return n.getAttribute('src')&&!/^data:/.test(n.getAttribute('src'))?`![](${n.getAttribute('src')})`:'';
      const inner=inline(n);
      if(tag==='strong'||tag==='b') return inner.trim()?`**${inner.trim()}**`:'';
      if(tag==='em'||tag==='i') return inner.trim()?`*${inner.trim()}*`:'';
      if(tag==='s'||tag==='strike'||tag==='del') return inner.trim()?`~~${inner.trim()}~~`:'';
      if(tag==='code') return '`'+n.textContent+'`';
      if(tag==='a'&&/^https?:/.test(n.getAttribute('href')||'')) return `[${inner.trim()||n.getAttribute('href')}](${n.getAttribute('href')})`;
      return inner;
    }).join('');
    const out=[];
    const INLINE=new Set(['br','strong','b','em','i','code','a','span','u','s','strike','del','small','sup','sub','font','input','img','label']);
    const walk=node=>{
      let buf='';
      const flush=()=>{const t=buf.replace(/[ \t]+\n/g,'\n').replace(/\n[ \t]+/g,'\n').trim();if(t)out.push(t);buf='';};
      Array.from(node.childNodes).forEach(n=>{
        if(n.nodeType===3){buf+=n.textContent.replace(/\s+/g,' ');return;}
        if(n.nodeType!==1) return;
        const tag=n.tagName.toLowerCase();
        if(INLINE.has(tag)){buf+=inline({childNodes:[n]});return;}
        flush();
        if(/^h[1-6]$/.test(tag)){const t=inline(n).trim();if(t)out.push('#'.repeat(+tag[1])+' '+t);return;}
        if(tag==='p'||tag==='div'){const t=inline(n).replace(/[ \t]+\n/g,'\n').replace(/\n[ \t]+/g,'\n').trim();
          // A div holding block children (a list, a table) has to recurse, not flatten.
          if(Array.from(n.children).some(c=>!INLINE.has(c.tagName.toLowerCase()))){walk(n);return;}
          if(t)out.push(t);return;}
        if(tag==='ul'||tag==='ol'){out.push(Array.from(n.children).filter(li=>li.tagName==='LI').map((li,k)=>{
          const t=inline(li).trim();
          const box=/^\[[ x]\] /.test(t)?'':'';
          return `${tag==='ol'?(k+1)+'.':'-'} ${box}${t}`;
        }).join('\n'));return;}
        if(tag==='li'){out.push('- '+inline(n).trim());return;}
        if(tag==='table'){
          const rows=Array.from(n.querySelectorAll('tr')).map(tr=>Array.from(tr.children).map(td=>inline(td).trim().replace(/\|/g,'/')));
          if(rows.length) out.push([`| ${rows[0].join(' | ')} |`,`| ${rows[0].map(()=>'---').join(' | ')} |`,...rows.slice(1).map(r=>`| ${r.join(' | ')} |`)].join('\n'));
          return;}
        if(tag==='hr'){out.push('---');return;}
        if(tag==='blockquote'){out.push(inline(n).trim().split('\n').map(l=>'> '+l).join('\n'));return;}
        if(tag==='pre'){out.push('```\n'+n.textContent+'\n```');return;}
        walk(n);
      });
      flush();
    };
    walk(root);
    return out.join('\n\n').replace(/\n{3,}/g,'\n\n').trim();
  }

  const Vault = {
    handle: null,
    name: '',
    busy: false,
    lastError: '',

    supported(){ return typeof window.showDirectoryPicker==='function'; },
    linked(){ return !!Vault.handle; },

    async pick(){
      if(!Vault.supported()){ Vault.lastError='Linking a vault folder needs Chrome or Edge on a computer.'; return false; }
      try{
        const h=await window.showDirectoryPicker({mode:'readwrite',id:'nylaos-vault'});
        Vault.handle=h; Vault.name=h.name;
        await _vSet('vault_dir_handle',h);
        localStorage.setItem('nylaos_vault_name',h.name);
        window.dispatchEvent(new CustomEvent('vault-changed'));
        return true;
      }catch(e){ if(e.name!=='AbortError'){ Vault.lastError=e.message||String(e); } return false; }
    },

    async unlink(){
      Vault.handle=null; Vault.name='';
      try{ await _vSet('vault_dir_handle',null); }catch(e){}
      localStorage.removeItem('nylaos_vault_name');
      window.dispatchEvent(new CustomEvent('vault-changed'));
    },

    // Permission can lapse between sessions; ask again rather than failing silently.
    async ready(interactive=false){
      if(!Vault.handle) return false;
      try{
        let p=await Vault.handle.queryPermission({mode:'readwrite'});
        if(p!=='granted'&&interactive) p=await Vault.handle.requestPermission({mode:'readwrite'});
        return p==='granted';
      }catch(e){ return false; }
    },

    async dir(path,create=false){
      let d=Vault.handle;
      for(const seg of String(path||'').split('/').filter(Boolean)) d=await d.getDirectoryHandle(seg,{create});
      return d;
    },

    async write(relPath,text){
      const parts=relPath.split('/');
      const file=parts.pop();
      const d=await Vault.dir(parts.join('/'),true);
      const fh=await d.getFileHandle(file,{create:true});
      const w=await fh.createWritable();
      await w.write(vaultScrub(text));
      await w.close();
    },

    async read(relPath){
      const parts=relPath.split('/');
      const file=parts.pop();
      const d=await Vault.dir(parts.join('/'),false);
      const fh=await d.getFileHandle(file);
      return (await fh.getFile()).text();
    },

    async remove(relPath){
      try{
        const parts=relPath.split('/');
        const file=parts.pop();
        const d=await Vault.dir(parts.join('/'),false);
        await d.removeEntry(file);
      }catch(e){}
    },

    /* Walk the whole vault once and keep a light index in memory. Contents are
       read lazily — a vault of a few hundred notes is fine, and the cap stops a
       huge one from locking the page up. */
    _index: null,
    async index(force){
      if(Vault._index&&!force) return Vault._index;
      if(!await Vault.ready()) return [];
      const out=[];
      const walk=async(dir,prefix,depth)=>{
        if(depth>8||out.length>2000) return;
        for await (const [name,h] of dir.entries()){
          if(name.startsWith('.')||SKIP_DIRS.has(name)) continue;
          const rel=prefix?`${prefix}/${name}`:name;
          if(h.kind==='directory'){ await walk(h,rel,depth+1); }
          else if(/\.md$/i.test(name)){
            let size=0,mtime=0;
            try{ const f=await h.getFile(); size=f.size; mtime=f.lastModified; }catch(e){}
            out.push({path:rel,name:name.replace(/\.md$/i,''),dir:prefix||'',size,mtime});
          }
        }
      };
      try{ await walk(Vault.handle,'',0); }catch(e){ Vault.lastError=e.message||String(e); }
      out.sort((a,b)=>a.path.localeCompare(b.path));
      Vault._index=out;
      localStorage.setItem('nylaos_vault_index',JSON.stringify({at:Date.now(),count:out.length}));
      return out;
    },

    async search(q,limit=40){
      const needle=String(q||'').toLowerCase().trim();
      if(!needle) return [];
      const idx=await Vault.index();
      const hits=[];
      for(const n of idx){
        if(hits.length>=limit) break;
        const inTitle=n.name.toLowerCase().includes(needle)||n.dir.toLowerCase().includes(needle);
        let snippet='';
        if(n.size<400000){
          try{
            // Frontmatter sits at the top of every note, so a naive snippet around
            // the first hit shows tags and dates instead of the sentence she wants.
            const txt=(await Vault.read(n.path)).replace(/^---\n[\s\S]*?\n---\n?/,'');
            const i=txt.toLowerCase().indexOf(needle);
            if(i>=0) snippet=txt.slice(Math.max(0,i-90),i+150).replace(/\s+/g,' ').trim();
            if(i<0&&!inTitle) continue;
          }catch(e){ if(!inTitle) continue; }
        } else if(!inTitle) continue;
        hits.push({...n,snippet});
      }
      return hits;
    },

    /* Notes Nyla pins are cached in localStorage so buildAgentContext — which is
       synchronous — can reach them without waiting on the disk. */
    pins(){ try{ return JSON.parse(localStorage.getItem('nylaos_vault_pins')||'[]'); }catch(e){ return []; } },
    isPinned(p){ return Vault.pins().includes(p); },
    async pin(path){
      const pins=Vault.pins().filter(p=>p!==path);
      pins.unshift(path);
      const kept=pins.slice(0,10);
      localStorage.setItem('nylaos_vault_pins',JSON.stringify(kept));
      await Vault.refreshPinCache();
      window.dispatchEvent(new CustomEvent('vault-changed'));
    },
    async unpin(path){
      localStorage.setItem('nylaos_vault_pins',JSON.stringify(Vault.pins().filter(p=>p!==path)));
      await Vault.refreshPinCache();
      window.dispatchEvent(new CustomEvent('vault-changed'));
    },
    async refreshPinCache(){
      if(!await Vault.ready()) return;
      const cache={};
      for(const p of Vault.pins()){
        try{ cache[p]=(await Vault.read(p)).slice(0,4000); }catch(e){}
      }
      localStorage.setItem('nylaos_vault_pin_cache',JSON.stringify(cache));
    },
    pinCache(){ try{ return JSON.parse(localStorage.getItem('nylaos_vault_pin_cache')||'{}'); }catch(e){ return {}; } },

    /* ── Writing Nyla OS content out as notes ───────────────────── */
    manifest(){ try{ return JSON.parse(localStorage.getItem('nylaos_vault_manifest')||'[]'); }catch(e){ return []; } },

    async syncAll(opts){
      const quiet=opts&&opts.quiet;
      if(Vault.busy) return null;
      if(!await Vault.ready(!quiet)) return null;
      Vault.busy=true;
      const written=[];
      try{
        const folders=JSON.parse(localStorage.getItem('nylaos_nb_folders')||'[]');
        const pages=JSON.parse(localStorage.getItem('nylaos_nb_pages')||'[]');
        const fname={};
        folders.forEach(f=>{ fname[f.id]=safeName(f.name); });
        const used=new Set();

        let heldBack=0;
        for(const p of pages){
          const rawBody=_htmlToText(p.content||'');
          if(holdsSecrets(p.name,rawBody)){ heldBack++; continue; }
          const folder=fname[p.folderId]||'Unfiled';
          let base=safeName(p.name||'Untitled');
          let rel=`${VAULT_OUT}/Notebook/${folder}/${base}.md`;
          // Two pages can share a title; keep both instead of overwriting one.
          let n=2;
          while(used.has(rel)){ rel=`${VAULT_OUT}/Notebook/${folder}/${base} ${n++}.md`; }
          used.add(rel);
          const body=vaultHtmlToMd(p.content||'');
          const md=`---\ntags: [nyla-os, notebook]\nsource: nyla-os\nfolder: ${folder}\nupdated: ${ymd(p.updated)||ymd()}\n---\n\n# ${p.name||'Untitled'}\n\n${body}\n`;
          await Vault.write(rel,md);
          written.push(rel);
        }

        const ideas=JSON.parse(localStorage.getItem('nylaos_ideas')||'[]');
        if(ideas.length){
          const cats={};
          ideas.forEach(i=>{ const c=i.category||'uncategorised'; (cats[c]=cats[c]||[]).push(i); });
          let md=`---\ntags: [nyla-os, ideas]\nsource: nyla-os\nupdated: ${ymd()}\n---\n\n# Idea Bank\n\nCaptured in Nyla OS. Anything here that survives a few weeks deserves a real note of its own.\n`;
          Object.keys(cats).sort().forEach(c=>{
            md+=`\n## ${c[0].toUpperCase()+c.slice(1)}\n\n`;
            cats[c].forEach(i=>{
              md+=`### ${i.title||'Untitled idea'}\n`;
              if(i.venture) md+=`*${i.venture}*\n`;
              const body=vaultHtmlToMd(i.content||i.description||'');
              if(body) md+=`\n${body}\n`;
              md+='\n';
            });
          });
          await Vault.write(`${VAULT_OUT}/Idea Bank.md`,md);
          written.push(`${VAULT_OUT}/Idea Bank.md`);
        }

        const goals=JSON.parse(localStorage.getItem('nylaos_goals')||'[]');
        if(goals.length){
          let md=`---\ntags: [nyla-os, goals, snapshot]\nsource: nyla-os\nupdated: ${ymd()}\n---\n\n# Goals snapshot\n\nWhere the goals in Nyla OS stood on ${ymd()}. A snapshot, not a live view — the live one is in the app.\n\n| Goal | Progress | Period | Venture |\n|---|---|---|---|\n`;
          goals.forEach(g=>{
            md+=`| ${String(g.title||'').replace(/\|/g,'/')} | ${g.progress||0}% | ${g.periodType||''} | ${g.venture||''} |\n`;
          });
          const withNotes=goals.filter(g=>g.description);
          if(withNotes.length){
            md+=`\n## Detail\n`;
            withNotes.forEach(g=>{ md+=`\n### ${g.title}\n\n${vaultHtmlToMd(g.description)}\n`; });
          }
          await Vault.write(`${VAULT_OUT}/Goals Snapshot.md`,md);
          written.push(`${VAULT_OUT}/Goals Snapshot.md`);
        }

        /* A machine-readable snapshot next to the notes. Nyla OS data lives in
           localStorage, which nothing outside this browser can read — so a
           Claude session on the Mac has no way to see any of it. This file is
           that bridge. Dot-prefixed, so Obsidian ignores it.
           Deliberately excludes the period and cycle logs: nothing about her
           body goes into a file written for something else to read. */
        const snapshot = {
          app: 'nyla-os',
          writtenAt: new Date().toISOString(),
          note: 'Written by Nyla OS when the vault sync runs. As fresh as the last time she used the app.',
          profile: JSON.parse(localStorage.getItem('nylaos_profile') || '{"name":"Nyla"}'),
          goals: (JSON.parse(localStorage.getItem('nylaos_goals') || '[]')).map(g => ({
            title: g.title, progress: g.progress || 0, periodType: g.periodType || '', venture: g.venture || '',
            description: _htmlToText(g.description || '').slice(0, 600),
            milestones: (g.milestones || []).map(m => ({ title: m.title, done: !!m.done })),
          })),
          tasks: (() => {
            const all = JSON.parse(localStorage.getItem('nylaos_tasks') || '[]');
            const cut = Date.now() - 45 * 864e5;
            return {
              open: all.filter(t => !t.done).map(t => ({ text: t.text, due: t.calendarDate || null, venture: t.venture || '', priority: t.priority || '', projectId: t.projectId || null })),
              doneRecently: all.filter(t => t.done && t.doneAt && new Date(t.doneAt).getTime() > cut).map(t => ({ text: t.text, doneAt: t.doneAt })),
            };
          })(),
          ideas: (JSON.parse(localStorage.getItem('nylaos_ideas') || '[]')).map(i => ({
            title: i.title, category: i.category || '', venture: i.venture || '', body: vaultHtmlToMd(i.content || '').slice(0, 600),
          })),
          books: (JSON.parse(localStorage.getItem('nylaos_books') || '[]')).map(b => ({ title: b.title, author: b.author || '', status: b.status || '', rating: b.rating || null, finishedAt: b.finishedAt || null })),
          social: (JSON.parse(localStorage.getItem('nylaos_social_accounts') || '[]')).map(a => ({ platform: a.platform || '', handle: a.handle || '', followers: a.followers || 0, goal: a.goal || null })),
          notebook: pages.filter(p => !holdsSecrets(p.name, _htmlToText(p.content || ''))).map(p => ({ folder: fname[p.folderId] || 'Unfiled', name: p.name || 'Untitled', updated: p.updated || null, chars: _htmlToText(p.content || '').length })),
          vaultFolder: VAULT_OUT,
        };
        await Vault.write(`${VAULT_OUT}/.snapshot.json`, JSON.stringify(snapshot, null, 2));
        written.push(`${VAULT_OUT}/.snapshot.json`);

        // An index note so the folder has a front door in the graph.
        const link=p=>`[[${p.split('/').pop().replace(/\.md$/,'')}]]`;
        let idx=`---\ntags: [nyla-os, meta]\nsource: nyla-os\nupdated: ${ymd()}\n---\n\n# From Nyla OS\n\nWritten by Nyla OS on ${new Date().toLocaleString()}. **Edits made here are overwritten on the next sync** — if a note matters, move it out of this folder.\n\n`;
        const byFolder={};
        written.filter(w=>w.includes('/Notebook/')).forEach(w=>{ const f=w.split('/')[2]; (byFolder[f]=byFolder[f]||[]).push(w); });
        Object.keys(byFolder).sort().forEach(f=>{
          idx+=`## ${f}\n\n`;
          byFolder[f].forEach(w=>{ idx+=`- ${link(w)}\n`; });
          idx+='\n';
        });
        if(heldBack) idx+=`> [!warning] ${heldBack} page${heldBack===1?'' : 's'} held back\n> ${heldBack===1?'A page that looks like it holds credentials was' : 'Pages that look like they hold credentials were'} not written here. ${heldBack===1?'It is' : 'They are'} still in Nyla OS — keys do not belong in a folder that syncs to iCloud.\n\n`;
        if(written.some(w=>w.endsWith('Idea Bank.md'))) idx+=`## Other\n\n- [[Idea Bank]]\n`;
        if(written.some(w=>w.endsWith('Goals Snapshot.md'))) idx+=`- [[Goals Snapshot]]\n`;
        await Vault.write(`${VAULT_OUT}/From Nyla OS.md`,idx);
        written.push(`${VAULT_OUT}/From Nyla OS.md`);

        // Clear out notes we wrote last time that no longer exist in the app.
        // Scoped to our own manifest, so a note Nyla wrote is never at risk.
        const gone=Vault.manifest().filter(p=>!written.includes(p)&&p.startsWith(VAULT_OUT+'/'));
        for(const p of gone) await Vault.remove(p);
        await Vault.pruneEmpty(VAULT_OUT);
        localStorage.setItem('nylaos_vault_manifest',JSON.stringify(written));
        localStorage.setItem('nylaos_vault_last_sync',String(Date.now()));
        Vault._index=null;
        window.dispatchEvent(new CustomEvent('vault-changed'));
        return {written:written.length,removed:gone.length};
      }catch(e){
        Vault.lastError=e.message||String(e);
        console.warn('Vault sync:',e);
        return null;
      }finally{ Vault.busy=false; }
    },

    // Removing a file leaves its folder behind; an emptied folder is noise in
    // Obsidian's sidebar. Only ever walks inside the folder Nyla OS owns.
    async pruneEmpty(root){
      if(!root.startsWith(VAULT_OUT)) return true;
      let dir;
      try{ dir=await Vault.dir(root,false); }catch(e){ return true; }
      let empty=true;
      const kids=[];
      try{ for await (const [name,h] of dir.entries()) kids.push([name,h]); }catch(e){ return false; }
      for(const [name,h] of kids){
        if(h.kind==='directory'){
          if(await Vault.pruneEmpty(`${root}/${name}`)){ try{ await dir.removeEntry(name); }catch(e){ empty=false; } }
          else empty=false;
        } else empty=false;
      }
      return empty;
    },

    lastSync(){ const t=+(localStorage.getItem('nylaos_vault_last_sync')||0); return t||null; },
  };

  Vault.htmlToMd=vaultHtmlToMd;
  Vault.safeName=safeName;
  window.Vault=Vault;

  // Restore the folder link on boot.
  _vGet('vault_dir_handle').then(async h=>{
    if(!h) return;
    try{
      if(await h.queryPermission({mode:'readwrite'})==='granted'){
        Vault.handle=h; Vault.name=h.name;
        window.dispatchEvent(new CustomEvent('vault-changed'));
        Vault.refreshPinCache();
      } else {
        // Held but not yet granted this session — keep it so one click re-grants.
        Vault.handle=h; Vault.name=h.name;
        window.dispatchEvent(new CustomEvent('vault-changed'));
      }
    }catch(e){}
  });
})();
