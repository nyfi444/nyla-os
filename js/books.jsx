/* Moved out of nyla-os.html unchanged (Nov 30, 2026). Loads BEFORE the main
   script: everything here is a function or a literal; app globals are only read
   when a component renders. Used by the Learning Library (js/learning.jsx). */
/* ── Books ──────────────────────────────────────────────────────────── */
const BOOK_STATUSES = [
  { key:'want',     label:'Want to Read', color:'#9080d8' },
  { key:'reading',  label:'Reading',      color:'#F4A261' },
  { key:'finished', label:'Finished',     color:'#4CAF77' },
];
const BOOKS_KEY = 'nylaos_books';

const StarRating = ({ value=0, onChange, size=16, readOnly=false }) => (
  <div style={{ display:'flex', gap:2 }} onClick={e=>e.stopPropagation()}>
    {[1,2,3,4,5].map(n=>(
      <span key={n} onClick={()=>!readOnly&&onChange&&onChange(n===value?0:n)}
        style={{ fontSize:size, cursor:readOnly?'default':'pointer', color:n<=value?'#F4A261':C.border, lineHeight:1 }}>★</span>
    ))}
  </div>
);

const BookDetailModal = ({ book, onClose, onUpdate, onDelete, onEdit }) => {
  const [notes, setNotes] = useState(book.notes||'');
  useEffect(()=>{ setNotes(book.notes||''); }, [book.id]);
  const commit = () => { if(notes !== (book.notes||'')) onUpdate(book.id, {notes}); };
  const statusInfo = BOOK_STATUSES.find(s=>s.key===book.status) || BOOK_STATUSES[0];

  return (
    <div style={{ position:'fixed', inset:0, zIndex:9998, background:C.cream, display:'flex', flexDirection:'column' }}>
      <div style={{ padding:'12px 24px', borderBottom:`0.5px solid ${C.border}`, display:'flex', alignItems:'center', gap:12, background:C.sidebarBg, flexShrink:0 }}>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:16, color:C.rose, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{book.title}</div>
          <div style={{ fontSize:11.5, color:C.textMuted }}>{book.author}</div>
        </div>
        <select value={book.status} onChange={e=>onUpdate(book.id,{ status:e.target.value })} style={{ fontSize:11.5, fontWeight:600, padding:'4px 8px', borderRadius:10, background:`${statusInfo.color}20`, color:statusInfo.color, border:'none', flexShrink:0, cursor:'pointer' }}>
          {BOOK_STATUSES.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        {onEdit && <button onClick={()=>{commit();onEdit(book);}} style={{ padding:'6px 12px', borderRadius:8, background:'transparent', border:`0.5px solid ${C.border}`, color:C.textMuted, fontSize:11.5, cursor:'pointer' }}>Edit</button>}
        <ExportMenu title={book.title} content={`<h3>${book.title}</h3><p><em>${book.author||''}</em></p><h3>Notes</h3><p>${(notes||'').replace(/\n/g,'<br/>')||'<br/>'}</p>`} meta={book.author}/>
        <button onClick={()=>{ if(window.confirm(`Delete "${book.title}"? It'll move to Recently Deleted.`)){ onDelete(book.id); onClose(); } }}
          style={{ padding:'6px 12px', borderRadius:8, background:'transparent', border:`0.5px solid ${C.border}`, color:C.textMuted, fontSize:11.5, cursor:'pointer' }}>Delete</button>
        <button onClick={()=>{commit();onClose();}} style={{ background:'none', border:'none', fontSize:22, color:C.textMuted, cursor:'pointer', lineHeight:1 }}>✕</button>
      </div>
      <div style={{ flex:1, overflowY:'auto', padding:'36px 20px' }}>
        <div style={{ maxWidth:680, margin:'0 auto' }}>
          <div style={{ display:'flex', alignItems:'center', gap:18, marginBottom:26, flexWrap:'wrap' }}>
            <BookCover book={book} width={96}/>
            <StarRating value={book.rating||0} onChange={v=>onUpdate(book.id,{rating:v})} size={22}/>
            {book.pages ? (
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <div style={{ fontSize:12, color:C.textMuted }}>{book.currentPage||0} / {book.pages} pages</div>
                <div style={{ width:100, height:6, borderRadius:3, background:`${C.pink}40`, overflow:'hidden' }}>
                  <div style={{ height:'100%', borderRadius:3, background:C.rose, width:`${Math.min(100,Math.round((book.currentPage||0)/book.pages*100))}%` }}/>
                </div>
              </div>
            ) : null}
          </div>
          <textarea value={notes} onChange={e=>setNotes(e.target.value)} onBlur={commit} placeholder="Notes, favorite quotes, key takeaways..."
            style={{ width:'100%', minHeight:340, border:'none', background:'transparent', resize:'none', fontSize:15, lineHeight:1.9, color:C.text, fontFamily:'inherit', outline:'none' }}/>
        </div>
      </div>
    </div>
  );
};

const BookForm = ({ initial, onSave, onCancel }) => {
  const [form, setForm] = useState(initial || { title:'', author:'', status:'want', rating:0, genre:'', pages:'', currentPage:'', notes:'' });
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  return (
    <Modal onClose={onCancel} width={520}>
      <div style={{ padding:'20px 22px' }}>
        <input autoFocus value={form.title} onChange={e=>set('title',e.target.value)} placeholder="Book title" style={{ width:'100%', border:'none', background:'transparent', fontFamily:"'DM Serif Display',serif", fontSize:22, color:C.rose, marginBottom:4 }}/>
        <input value={form.author} onChange={e=>set('author',e.target.value)} placeholder="Author" style={{ width:'100%', border:'none', background:'transparent', fontSize:14, color:C.textLight, marginBottom:16, fontFamily:'inherit' }}/>
        <FieldLabel>Status</FieldLabel>
        <div style={{ display:'flex', gap:6, marginBottom:14 }}>{BOOK_STATUSES.map(s=><button key={s.key} onClick={()=>set('status',s.key)} style={{ flex:1, padding:'8px', borderRadius:12, fontSize:12.5, cursor:'pointer', border:`0.5px solid ${form.status===s.key?s.color:C.border}`, background:form.status===s.key?`${s.color}1f`:'transparent', color:form.status===s.key?s.color:C.textLight }}>{s.label}</button>)}</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:10, marginBottom:14 }}>
          <div><FieldLabel>Genre</FieldLabel><input value={form.genre||''} onChange={e=>set('genre',e.target.value)} style={socialField}/></div>
          <div><FieldLabel>Pages</FieldLabel><input inputMode="numeric" value={form.pages||''} onChange={e=>set('pages',e.target.value.replace(/[^0-9]/g,''))} style={socialField}/></div>
          <div><FieldLabel>On page</FieldLabel><input inputMode="numeric" value={form.currentPage||''} onChange={e=>set('currentPage',e.target.value.replace(/[^0-9]/g,''))} style={socialField}/></div>
        </div>
        <FieldLabel>Rating</FieldLabel>
        <div style={{ marginBottom:14 }}><StarRating value={form.rating||0} onChange={v=>set('rating',v)} size={22}/></div>
        <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
          <button onClick={onCancel} style={{ padding:'9px 18px', borderRadius:20, background:'transparent', color:C.textMuted, border:`0.5px solid ${C.border}`, cursor:'pointer' }}>Cancel</button>
          <button onClick={()=>{ if(!form.title.trim()){ toast('Add a title first','error'); return; } onSave({...form, title:form.title.trim(), pages:parseInt(form.pages)||null, currentPage:parseInt(form.currentPage)||null}); }}
            style={{ padding:'9px 22px', borderRadius:20, background:C.rose, color:'#fff', border:'none', cursor:'pointer' }}>Save</button>
        </div>
      </div>
    </Modal>
  );
};

// A generated cover: a soft gradient picked from the title, with title & author set in type.
const BOOK_COVER_HUES = [['#c4607a','#7a3048'],['#9080d8','#4c3a8a'],['#5b8ed6','#2d4f8a'],['#4f9d8a','#2a5e52'],['#c4904a','#7a5424'],['#a8467a','#5a2044'],['#d08a9a','#8a4a5a']];
const BookCover = ({ book, width=120 }) => {
  const h = [...(book.title||'')].reduce((a,c)=>a+c.charCodeAt(0),0) % BOOK_COVER_HUES.length;
  const [c1,c2] = BOOK_COVER_HUES[h];
  return (
    <div style={{ width, aspectRatio:'2 / 3', borderRadius:'4px 10px 10px 4px', padding: width*0.09, display:'flex', flexDirection:'column', justifyContent:'space-between', color:'#fff', position:'relative', overflow:'hidden',
      background:`linear-gradient(155deg, ${c1}, ${c2})`, boxShadow:'inset 6px 0 0 rgba(0,0,0,.14), 0 8px 18px rgba(64,24,40,.18)' }}>
      <div style={{ position:'absolute', right:-20, top:-20, width:width*0.7, height:width*0.7, borderRadius:'50%', background:'rgba(255,255,255,.1)' }}/>
      <div style={{ fontFamily:"'DM Serif Display',serif", fontSize: width*0.13, lineHeight:1.1, position:'relative', display:'-webkit-box', WebkitLineClamp:4, WebkitBoxOrient:'vertical', overflow:'hidden' }}>{book.title}</div>
      <div style={{ fontSize: width*0.075, opacity:.85, position:'relative', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{book.author}</div>
    </div>
  );
};

const useBooks = () => {
  const [books, setBooks] = useState(()=>JSON.parse(localStorage.getItem(BOOKS_KEY)||'[]'));
  const save = list => { setBooks(list); localStorage.setItem(BOOKS_KEY, JSON.stringify(list)); };
  const add = data => { save([{ id:Date.now(), created:new Date().toISOString(), updated:new Date().toISOString(), ...(data.status==='finished'?{finishedDate:toDateKey()}:{}), ...data }, ...books]); toast('Book added 📚','success',1300); };
  const update = (id, fields) => save(books.map(b=>{ if (b.id!==id) return b; const next = { ...b, ...fields, updated:new Date().toISOString() };
    if (fields.status==='finished' && b.status!=='finished') { next.finishedDate = toDateKey(); if (next.pages) next.currentPage = next.pages; }
    if (fields.status==='reading' && !b.startedDate) next.startedDate = toDateKey();
    return next; }));
  const remove = id => { const book = books.find(b=>b.id===id); if (book) addToTrash('book', book.title, book, BOOKS_KEY); save(books.filter(b=>b.id!==id)); toast('Moved to Recently Deleted','info',1500); };
  return { books, add, update, remove };
};
const bookFinishedYear = b => (b.finishedDate || (b.status==='finished' && b.updated) || '').slice(0,4);

const BookLibrary = () => {
  const { books, add, update, remove } = useBooks();
  const [form, setForm] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const filtered = books.filter(b=>(filter==='all'||b.status===filter) && (!q || `${b.title} ${b.author} ${b.genre}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="fade-in" style={{ maxWidth:1100 }}>
      <PageTitle subtitle={`${books.length} book${books.length===1?'':'s'} on your shelf`} right={<div style={{ display:'flex', gap:8 }}>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search your shelf…" style={{ width:170, padding:'8px 14px', borderRadius:20, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.text, fontSize:12.5, fontFamily:'inherit' }}/>
        <button onClick={()=>setForm({})} style={{ padding:'8px 18px', borderRadius:20, background:C.rose, color:'#fff', border:'none', fontSize:13, cursor:'pointer' }}>+ Add book</button></div>}>My Library</PageTitle>
      <div style={{ display:'flex', gap:6, marginBottom:18, flexWrap:'wrap' }}>
        {['all',...BOOK_STATUSES.map(s=>s.key)].map(k=><Pill key={k} active={filter===k} onClick={()=>setFilter(k)}>{k==='all'?`All (${books.length})`:`${BOOK_STATUSES.find(s=>s.key===k).label} (${books.filter(b=>b.status===k).length})`}</Pill>)}
      </div>
      {filtered.length===0 && <EmptyState icon="📚" title={books.length?'Nothing matches':'Your shelf is empty'} text="Add books you're reading, finished, or want to read." action={<button onClick={()=>setForm({})} style={{ padding:'8px 18px', borderRadius:20, background:C.rose, color:'#fff', border:'none', cursor:'pointer' }}>Add a book</button>}/>}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(150px, 1fr))', gap:'26px 18px' }}>
        {filtered.map(b=>{ const st = BOOK_STATUSES.find(s=>s.key===b.status)||BOOK_STATUSES[0]; const pct = b.pages ? Math.min(100, Math.round((b.currentPage||0)/b.pages*100)) : null; return (
          <div key={b.id} className="book-tile" onClick={()=>setDetailId(b.id)} style={{ cursor:'pointer' }}>
            <div className="book-lift" style={{ display:'flex', justifyContent:'center', marginBottom:10 }}><BookCover book={b} width={128}/></div>
            <div style={{ fontSize:13, fontWeight:600, color:C.text, lineHeight:1.3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{b.title}</div>
            <div style={{ fontSize:11.5, color:C.textMuted, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{b.author||'—'}</div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:5 }}>
              <span style={{ fontSize:10, padding:'1px 7px', borderRadius:10, background:`${st.color}22`, color:st.color, fontWeight:600 }}>{st.label}</span>
              {b.rating>0 && <StarRating value={b.rating} readOnly size={10}/>}
            </div>
            {b.status==='reading' && pct!==null && <div style={{ height:4, borderRadius:2, background:`${C.pink}70`, marginTop:6 }}><div style={{ width:`${pct}%`, height:'100%', borderRadius:2, background:C.rose }}/></div>}
          </div>
        ); })}
      </div>
      {form && <BookForm initial={form.id?form:null} onSave={data=>{ form.id ? update(form.id, data) : add(data); setForm(null); }} onCancel={()=>setForm(null)}/>}
      {detailId && books.find(b=>b.id===detailId) && <BookDetailModal book={books.find(b=>b.id===detailId)} onClose={()=>setDetailId(null)} onUpdate={update} onDelete={remove} onEdit={b=>{ setDetailId(null); setForm(b); }}/>}
    </div>
  );
};

const BooksOverview = () => {
  const { books, update } = useBooks();
  const isMobile = useIsMobile();
  const year = String(new Date().getFullYear());
  const [goal, setGoal] = useState(()=>parseInt(localStorage.getItem(`nylaos_reading_goal_${year}`))||12);
  const finished = books.filter(b=>b.status==='finished' && bookFinishedYear(b)===year);
  const reading = books.filter(b=>b.status==='reading');
  const want = books.filter(b=>b.status==='want');
  const rated = books.filter(b=>b.rating>0);
  const avg = rated.length ? (rated.reduce((s,b)=>s+b.rating,0)/rated.length).toFixed(1) : '—';
  const pagesRead = finished.reduce((s,b)=>s+(b.pages||0),0);
  const monthOfYear = new Date().getMonth()+1; const expected = Math.round(goal*monthOfYear/12);
  const genres = {}; books.forEach(b=>{ if(b.genre) genres[b.genre]=(genres[b.genre]||0)+1; });
  const go = sub => window._navigateTo && window._navigateTo('books', sub);
  return (
    <div className="fade-in" style={{ maxWidth:1000 }}>
      <PageTitle subtitle="What you're reading and how the year is going" right={<button onClick={()=>go('My Library')} style={{ padding:'8px 18px', borderRadius:20, background:C.rose, color:'#fff', border:'none', fontSize:13, cursor:'pointer' }}>Open library</button>}>Books</PageTitle>
      <div style={{ display:'grid', gridTemplateColumns: isMobile?'1fr':'minmax(0,1fr) minmax(0,1.3fr)', gap:14, marginBottom:14 }}>
        <Card style={{ display:'flex', alignItems:'center', gap:18, background:C.gradA, border:'none' }}>
          <ProgressRing pct={Math.min(100, Math.round(finished.length/Math.max(1,goal)*100))} size={96} stroke={8}/>
          <div>
            <div style={{ fontSize:10.5, letterSpacing:1, textTransform:'uppercase', color:C.textMuted }}>{year} reading goal</div>
            <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:30, color:C.rose, lineHeight:1.1 }}>{finished.length} <span style={{ fontSize:17, color:C.textLight }}>of</span> <input inputMode="numeric" value={goal} onChange={e=>{ const v=parseInt(e.target.value.replace(/[^0-9]/g,''))||0; setGoal(v); localStorage.setItem(`nylaos_reading_goal_${year}`, String(v)); }} style={{ width:52, border:'none', borderBottom:`1px dashed ${C.border}`, background:'transparent', fontFamily:"'DM Serif Display',serif", fontSize:26, color:C.rose, textAlign:'center' }}/></div>
            <div style={{ fontSize:12, color:C.textLight }}>{finished.length>=expected ? 'Right on track ✨' : `${expected-finished.length} behind pace`} · {pagesRead.toLocaleString()} pages</div>
          </div>
        </Card>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
          <StatTile label="Reading" value={reading.length} color="#F4A261"/>
          <StatTile label="Want to read" value={want.length} color="#9080d8"/>
          <StatTile label="Avg rating" value={avg} sub={`${rated.length} rated`} color={C.accent}/>
        </div>
      </div>
      <Card style={{ marginBottom:14 }}>
        <SectionHeading>Currently reading</SectionHeading>
        {reading.length===0 && <div style={{ fontSize:13, color:C.textMuted }}>Nothing on the go. {want.length ? 'Pick one from your want-to-read list:' : 'Add a book to your library.'}</div>}
        {reading.length===0 && want.slice(0,4).map(b=><button key={b.id} onClick={()=>update(b.id,{ status:'reading' })} style={{ margin:'8px 8px 0 0', padding:'6px 12px', borderRadius:20, border:`0.5px solid ${C.border}`, background:C.card, color:C.text, fontSize:12.5, cursor:'pointer' }}>Start “{b.title}”</button>)}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))', gap:14 }}>
          {reading.map(b=>{ const pct = b.pages ? Math.min(100, Math.round((b.currentPage||0)/b.pages*100)) : null; return (
            <div key={b.id} style={{ display:'flex', gap:14, alignItems:'center' }}>
              <BookCover book={b} width={70}/>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:14, fontWeight:600, color:C.text }}>{b.title}</div>
                <div style={{ fontSize:12, color:C.textMuted, marginBottom:6 }}>{b.author}</div>
                {pct!==null ? <>
                  <div style={{ height:6, borderRadius:3, background:`${C.pink}70` }}><div style={{ width:`${pct}%`, height:'100%', borderRadius:3, background:`linear-gradient(90deg, ${C.accent}, ${C.rose})` }}/></div>
                  <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:6, fontSize:11.5, color:C.textLight }}>
                    <span>p. {b.currentPage||0} / {b.pages} · {pct}%</span>
                    <button onClick={()=>update(b.id,{ currentPage: Math.min(b.pages, (b.currentPage||0)+10) })} style={{ padding:'2px 8px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.card, color:C.rose, fontSize:11, cursor:'pointer' }}>+10</button>
                    <button onClick={()=>update(b.id,{ status:'finished' })} style={{ padding:'2px 8px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.card, color:'#4CAF77', fontSize:11, cursor:'pointer' }}>Finished ✓</button>
                  </div>
                </> : <button onClick={()=>update(b.id,{ status:'finished' })} style={{ padding:'3px 10px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.card, color:'#4CAF77', fontSize:11.5, cursor:'pointer' }}>Mark finished ✓</button>}
              </div>
            </div>
          ); })}
        </div>
      </Card>
      <div style={{ display:'grid', gridTemplateColumns: isMobile?'1fr':'1.4fr 1fr', gap:14 }}>
        <Card>
          <SectionHeading>Finished in {year}</SectionHeading>
          {finished.length===0 ? <div style={{ fontSize:13, color:C.textMuted }}>Your first finish of the year will show up here.</div> : (
            <div style={{ display:'flex', gap:12, overflowX:'auto', paddingBottom:4 }}>
              {finished.sort((a,b)=>(b.finishedDate||'').localeCompare(a.finishedDate||'')).map(b=><div key={b.id} style={{ flexShrink:0, width:84 }}><BookCover book={b} width={84}/>{b.rating>0 && <div style={{ marginTop:4 }}><StarRating value={b.rating} readOnly size={10}/></div>}</div>)}
            </div>
          )}
        </Card>
        <Card>
          <SectionHeading>Genres</SectionHeading>
          <HBars rows={Object.entries(genres).map(([label,value])=>({ label, value })).sort((a,b)=>b.value-a.value).slice(0,6)} valueFmt={v=>`${v}`} empty="Add a genre to your books to see your mix."/>
        </Card>
      </div>
    </div>
  );
};

const BooksPanel = ({ sub }) => {
  if (sub === 'Recently Deleted') return <TrashPanel type="book" />;
  if (sub === 'My Library') return <BookLibrary />;
  return <BooksOverview />;
};
