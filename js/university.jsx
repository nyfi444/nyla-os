/* Moved out of nyla-os.html unchanged (Nov 30, 2026), so the main file shrinks
   before new hubs are added. Loads BEFORE the main script: everything here is a
   function or a literal, and app globals (C, Card, dayDiff…) are only read when
   a component renders. Used by the School hub (js/school.jsx). */
/* ── University ─────────────────────────────────────────────────── */
const COURSE_COLORS = ['#c4607a','#9080d8','#5b8ed6','#4f9d8a','#c4904a','#a8467a','#d0843e'];
const courseColor = (c, i=0) => c?.color || COURSE_COLORS[(c?.id ? Math.abs(String(c.id).split('').reduce((a,ch)=>a+ch.charCodeAt(0),0)) : i) % COURSE_COLORS.length];
const findCourse = (courses, label) => courses.find(c=>c.code===label || c.name===label);
const dueLabel = k => { if (!k) return { text:'No due date', tone:C.textMuted }; const d = dayDiff(toDateKey(), k); return d<0 ? { text:`${Math.abs(d)}d overdue`, tone:'#d05a5a' } : d===0 ? { text:'Due today', tone:'#d05a5a' } : d===1 ? { text:'Due tomorrow', tone:'#c4904a' } : d<=7 ? { text:`Due ${keyToDate(k).toLocaleDateString('en-US',{weekday:'long'})}`, tone:'#c4904a' } : { text:`Due ${keyToDate(k).toLocaleDateString('en-US',{month:'short',day:'numeric'})}`, tone:C.textLight }; };

const CourseList = () => {
  const key = 'nylaos_courses';
  const isMobile = useIsMobile();
  const [courses, setCourses] = useState(()=>JSON.parse(localStorage.getItem(key)||'[]'));
  const [form, setForm] = useState(null);
  const assignments = JSON.parse(localStorage.getItem('nylaos_assignments')||'[]');
  const save = c => { setCourses(c); localStorage.setItem(key,JSON.stringify(c)); };
  const submit = () => {
    if (!form.name?.trim()) { toast('Add the course name','error'); return; }
    const clean = { ...form, name:form.name.trim(), credits:parseInt(form.credits)||3 };
    save(clean.id ? courses.map(c=>c.id===clean.id?clean:c) : [...courses, { ...clean, id:Date.now() }]);
    setForm(null);
  };
  const remove = c => { addToTrash('course', c.name, c, key); save(courses.filter(x=>x.id!==c.id)); setForm(null); };
  const blank = { code:'', name:'', credits:'3', grade:'', semester:'', instructor:'', instructorEmail:'', officeHours:'', meets:'', room:'', color:'' };
  return (
    <div className="fade-in" style={{ maxWidth:1000 }}>
      <PageTitle subtitle={`${courses.length} course${courses.length===1?'':'s'} · ${courses.reduce((s,c)=>s+(c.credits||0),0)} credits`} right={<button onClick={()=>setForm(blank)} style={{ padding:'8px 18px', borderRadius:20, background:C.rose, color:'#fff', border:'none', fontSize:13, cursor:'pointer' }}>+ Add course</button>}>Courses</PageTitle>
      {courses.length===0 && <EmptyState icon="🎓" title="No courses yet" text="Add a course, or upload a syllabus and it's filled in for you." action={<button onClick={()=>window._navigateTo('university','Upload Syllabus')} style={{ padding:'8px 16px', borderRadius:20, border:`0.5px solid ${C.border}`, background:C.card, color:C.rose, cursor:'pointer' }}>Upload a syllabus</button>}/>}
      <div style={{ display:'grid', gridTemplateColumns: isMobile?'1fr':'repeat(auto-fill,minmax(300px,1fr))', gap:14 }}>
        {courses.map((c,i)=>{ const col = courseColor(c,i); const open = assignments.filter(a=>a.status!=='completed' && (a.course===c.code||a.course===c.name)); return (
          <Card key={c.id} onClick={()=>setForm({ ...blank, ...c })} className="card-hover" style={{ padding:0, overflow:'hidden', cursor:'pointer' }}>
            <div style={{ padding:'16px 18px', background:`linear-gradient(135deg, ${col}, ${col}bb)`, color:'#fff' }}>
              <div style={{ fontSize:11, letterSpacing:1, opacity:.85 }}>{c.code || 'COURSE'}{c.semester?` · ${c.semester}`:''}</div>
              <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:19, lineHeight:1.2, marginTop:2 }}>{c.name}</div>
            </div>
            <div style={{ padding:'12px 18px', fontSize:12.5, color:C.text, lineHeight:1.7 }}>
              {c.instructor && <div>👩‍🏫 {c.instructor}{c.instructorEmail && <a href={`mailto:${c.instructorEmail}`} onClick={e=>e.stopPropagation()} style={{ color:C.accent, marginLeft:6 }}>email</a>}</div>}
              {c.meets && <div>🕘 {c.meets}{c.room?` · ${c.room}`:''}</div>}
              {c.officeHours && <div style={{ color:C.textLight }}>Office hours: {c.officeHours}</div>}
              <div style={{ display:'flex', gap:8, marginTop:6, fontSize:11.5, color:C.textMuted }}>
                <span>{c.credits||3} credits</span>{c.grade && <span>· grade {c.grade}</span>}<span>· {open.length} open assignment{open.length===1?'':'s'}</span>
              </div>
            </div>
          </Card>
        ); })}
      </div>
      {form && (
        <Modal onClose={()=>setForm(null)} width={560}>
          <div style={{ padding:'20px 22px' }}>
            <input autoFocus value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Course name" style={{ width:'100%', border:'none', background:'transparent', fontFamily:"'DM Serif Display',serif", fontSize:22, color:C.rose, marginBottom:14 }}/>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:10 }}>
              {[['code','Code','PSY 101'],['semester','Semester','Fall 2026'],['instructor','Instructor',''],['instructorEmail','Instructor email',''],['meets','Meets','Mon/Wed 10:00–11:15'],['room','Room',''],['officeHours','Office hours','']].map(([k,l,ph])=>(
                <div key={k}><FieldLabel>{l}</FieldLabel><input value={form[k]||''} onChange={e=>setForm({...form,[k]:e.target.value})} placeholder={ph} style={socialField}/></div>
              ))}
              <div><FieldLabel>Credits</FieldLabel><select value={form.credits} onChange={e=>setForm({...form,credits:e.target.value})} style={socialField}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n}</option>)}</select></div>
              <div><FieldLabel>Grade</FieldLabel><select value={form.grade||''} onChange={e=>setForm({...form,grade:e.target.value})} style={socialField}><option value="">In progress</option>{Object.keys(GRADE_POINTS).map(g=><option key={g}>{g}</option>)}</select></div>
            </div>
            <FieldLabel>Color</FieldLabel>
            <div style={{ display:'flex', gap:8, marginBottom:16 }}>{COURSE_COLORS.map(c=><button key={c} onClick={()=>setForm({...form,color:c})} style={{ width:24, height:24, borderRadius:'50%', background:c, border:(form.color||courseColor(form))===c?`2px solid ${C.text}`:'2px solid transparent', cursor:'pointer' }}/>)}</div>
            <div style={{ display:'flex', gap:8, alignItems:'center' }}>
              {form.id && <button onClick={()=>remove(form)} style={{ fontSize:12.5, color:'#d05a5a', background:'none', border:'none', cursor:'pointer' }}>Delete</button>}
              <div style={{ flex:1 }}/>
              <button onClick={()=>setForm(null)} style={{ padding:'9px 18px', borderRadius:20, background:'transparent', color:C.textMuted, border:`0.5px solid ${C.border}`, cursor:'pointer' }}>Cancel</button>
              <button onClick={submit} style={{ padding:'9px 22px', borderRadius:20, background:C.rose, color:'#fff', border:'none', cursor:'pointer' }}>Save</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

const AssignmentTracker = () => {
  const key = 'nylaos_assignments';
  const [assignments, setAssignments] = useState(()=>JSON.parse(localStorage.getItem(key)||'[]'));
  const courses = JSON.parse(localStorage.getItem('nylaos_courses')||'[]');
  const [form, setForm] = useState({ title:'', course:'', dueDate:'', priority:'medium' });
  const [showDone, setShowDone] = useState(false);
  const save = a => { setAssignments(a); localStorage.setItem(key,JSON.stringify(a)); };
  const add = () => { if (!form.title.trim()) return; save([...assignments,{ id:Date.now(), ...form, title:form.title.trim(), status:'pending' }]); setForm({ ...form, title:'', dueDate:'' }); toast('Assignment added','success',1100); };
  const toggle = id => save(assignments.map(a=>a.id===id?{...a,status:a.status==='completed'?'pending':'completed',completedDate:a.status==='completed'?null:toDateKey()}:a));
  const remove = id => { const a = assignments.find(x=>x.id===id); if (a) addToTrash('assignment', a.title, a, key); save(assignments.filter(x=>x.id!==id)); };
  const today = toDateKey(), week = addDaysKey(7);
  const open = assignments.filter(a=>a.status!=='completed').sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
  const groups = [['Overdue', open.filter(a=>a.dueDate && a.dueDate<today)], ['This week', open.filter(a=>a.dueDate && a.dueDate>=today && a.dueDate<=week)], ['Later', open.filter(a=>!a.dueDate || a.dueDate>week)]];
  const done = assignments.filter(a=>a.status==='completed');
  const reportText = [...open,...done].map(a=>`${a.title} — ${a.course||'No course'}${a.dueDate?` — due ${a.dueDate}`:''} (${a.status})`).join('\n');
  const row = a => { const c = findCourse(courses, a.course); const col = c ? courseColor(c) : C.accent; const due = dueLabel(a.dueDate); const doneA = a.status==='completed'; return (
    <div key={a.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 14px', borderRadius:14, background:C.card, border:`0.5px solid ${C.border}`, borderLeft:`4px solid ${col}` }}>
      <Checkbox checked={doneA} onChange={()=>toggle(a.id)}/>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:14, color:doneA?C.textMuted:C.text, textDecoration:doneA?'line-through':'none' }}>{a.title}</div>
        <div style={{ fontSize:11.5, color:C.textMuted, marginTop:2 }}>{a.course && <span style={{ color:col, fontWeight:600 }}>{a.course} · </span>}<span style={{ color: doneA?C.textMuted:due.tone }}>{due.text}</span>{a.priority==='high' && !doneA ? ' · 🔥 high priority' : ''}</div>
      </div>
      <button onClick={()=>remove(a.id)} style={{ background:'none', border:'none', cursor:'pointer', color:C.textMuted, fontSize:17 }}>×</button>
    </div>
  ); };
  return (
    <div className="fade-in" style={{ maxWidth:780 }}>
      <PageTitle subtitle={`${open.length} to do · ${done.length} done`} right={assignments.length>0 && <ExportMenu title="Assignments Report" content={reportText} csvData={[['Title','Course','Due Date','Status'],...[...open,...done].map(a=>[a.title,a.course||'',a.dueDate||'',a.status])]} />}>Assignments</PageTitle>
      <Card style={{ padding:'12px 14px', marginBottom:18 }}>
        <input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} onKeyDown={e=>e.key==='Enter'&&add()} placeholder="Add an assignment…" style={{ width:'100%', border:'none', background:'transparent', fontSize:15, color:C.text, fontFamily:'inherit', padding:'6px 2px 10px' }}/>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          <select value={form.course} onChange={e=>setForm({...form,course:e.target.value})} style={{ ...socialField, width:'auto' }}><option value="">No course</option>{courses.map(c=><option key={c.id} value={c.code||c.name}>{c.code||c.name}</option>)}</select>
          <input type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})} style={{ ...socialField, width:'auto' }}/>
          <select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})} style={{ ...socialField, width:'auto' }}><option value="high">High priority</option><option value="medium">Medium</option><option value="low">Low</option></select>
          <div style={{ flex:1 }}/>
          <button onClick={add} style={{ padding:'8px 20px', borderRadius:12, background:C.rose, color:'#fff', border:'none', cursor:'pointer' }}>Add</button>
        </div>
      </Card>
      {open.length===0 && done.length===0 && <EmptyState icon="📝" title="No assignments" text="Add one above, or upload a syllabus to pull them all in."/>}
      {groups.map(([label, list])=>list.length>0 && (
        <div key={label} style={{ marginBottom:18 }}>
          <div style={{ fontSize:11, fontWeight:600, letterSpacing:.8, textTransform:'uppercase', color: label==='Overdue'?'#d05a5a':C.textMuted, marginBottom:8 }}>{label} · {list.length}</div>
          <div style={{ display:'flex', flexDirection:'column', gap:7 }}>{list.map(row)}</div>
        </div>
      ))}
      {done.length>0 && <>
        <button onClick={()=>setShowDone(v=>!v)} style={{ fontSize:12, color:C.rose, background:'none', border:'none', cursor:'pointer', padding:0, marginBottom:8 }}>{showDone?'Hide':'Show'} completed ({done.length})</button>
        {showDone && <div style={{ display:'flex', flexDirection:'column', gap:7 }}>{done.map(row)}</div>}
      </>}
    </div>
  );
};

const GPACalculator = () => {
  const key = 'nylaos_gpa_entries';
  const [entries, setEntries] = useState(()=>JSON.parse(localStorage.getItem(key)||'[]'));
  const [form, setForm] = useState({course:'',credits:'3',grade:'A'});
  const save = e => { setEntries(e); localStorage.setItem(key,JSON.stringify(e)); };
  const add = () => {
    if (!form.course.trim()) return;
    save([...entries,{id:Date.now(),...form,credits:parseInt(form.credits)||3,points:GRADE_POINTS[form.grade]??0}]);
    setForm({course:'',credits:'3',grade:'A'});
  };
  const validEntries = entries.filter(e=>e.points!=null);
  const totalCredits = validEntries.reduce((s,e)=>s+e.credits,0);
  const totalPoints = validEntries.reduce((s,e)=>s+e.points*e.credits,0);
  const gpa = totalCredits>0 ? (totalPoints/totalCredits).toFixed(2) : '—';
  const gpaColor = parseFloat(gpa)>=3.7?'#4CAF77':parseFloat(gpa)>=3.0?C.accent:C.rose;
  const gpaReportText = `Cumulative GPA: ${gpa} (${totalCredits} credit hours)\n\n` + entries.map(e=>`${e.course} — ${e.grade} (${e.credits} cr)`).join('\n');
  return (
    <div className="fade-in" style={{ maxWidth:580 }}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <PageTitle>GPA Calculator</PageTitle>
        {entries.length>0 && <ExportMenu title="GPA Report" content={gpaReportText} csvData={[['Course','Grade','Credits'],...entries.map(e=>[e.course,e.grade,e.credits])]} />}
      </div>
      <Card style={{ textAlign:'center', marginBottom:16, background:C.gradA, padding:'24px' }}>
        <div style={{ fontFamily:"'DM Serif Display',serif", fontSize:48, color:gpaColor, fontWeight:600 }}>{gpa}</div>
        <div style={{ fontSize:13, color:C.textLight, marginTop:4 }}>Cumulative GPA · {totalCredits} credit hours</div>
      </Card>
      <Card style={{ marginBottom:14, padding:'14px 16px' }}>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          <input value={form.course} onChange={e=>setForm(f=>({...f,course:e.target.value}))} placeholder="Course name"
            style={{ flex:'1 1 160px', padding:'8px 12px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.rose, fontSize:13 }}/>
          <select value={form.credits} onChange={e=>setForm(f=>({...f,credits:e.target.value}))}
            style={{ padding:'8px 10px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.rose, fontSize:13 }}>
            {[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} cr</option>)}
          </select>
          <select value={form.grade} onChange={e=>setForm(f=>({...f,grade:e.target.value}))}
            style={{ padding:'8px 10px', borderRadius:10, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.rose, fontSize:13 }}>
            {Object.keys(GRADE_POINTS).map(g=><option key={g} value={g}>{g} ({GRADE_POINTS[g]??'—'})</option>)}
          </select>
          <button onClick={add} style={{ padding:'8px 18px', borderRadius:10, background:C.rose, color:'#fff', border:'none', fontSize:13, cursor:'pointer' }}>Add</button>
        </div>
      </Card>
      <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
        {entries.map(e=>(
          <Card key={e.id} style={{ padding:'10px 14px', display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ width:36, height:36, borderRadius:9, background:`${C.lavender}80`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:600, color:C.rose, flexShrink:0 }}>{e.grade}</div>
            <span style={{ flex:1, fontSize:13.5, color:C.text }}>{e.course}</span>
            <span style={{ fontSize:12, color:C.textLight }}>{e.credits} cr</span>
            <span style={{ fontSize:13, fontWeight:500, color:C.rose }}>{e.points?.toFixed(1)}</span>
            <button onClick={()=>save(entries.filter(x=>x.id!==e.id))} style={{ background:'none', border:'none', cursor:'pointer', color:C.textMuted, fontSize:18, opacity:0.6 }}>×</button>
          </Card>
        ))}
        {entries.length===0 && <div style={{ fontSize:13.5, color:C.textMuted, fontStyle:'italic', padding:'12px 4px' }}>Add courses to calculate your GPA.</div>}
      </div>
    </div>
  );
};

/* ── Syllabus Upload / Extraction Pipeline ──────────────────────── */
const SYLLABUS_EXTRACT_SYSTEM = `You extract structured data from a college syllabus. Reply with ONLY a single JSON object, no markdown fences, no commentary, matching exactly this shape (use "" or [] for anything not present in the text — never invent information):
{
  "courseName": "", "courseCode": "", "instructor": "", "instructorEmail": "", "officeHours": "",
  "location": "", "semester": "", "creditHours": 3,
  "schedule": [{"days": "e.g. Mon/Wed/Fri", "time": "e.g. 10:00 AM–10:50 AM"}],
  "textbooks": [""],
  "assignments": [{"title": "", "dueDate": "YYYY-MM-DD or ''"}],
  "exams": [{"title": "", "date": "YYYY-MM-DD or ''"}],
  "attendancePolicy": "", "lateWorkPolicy": "", "rules": ""
}`;

const parseSyllabusText = async text => {
  if(!_fbUser) throw new Error('Sign in (top right) to use AI');
  const raw = await callClaude({ system:SYLLABUS_EXTRACT_SYSTEM, messages:[{role:'user', content:text}], maxTokens:12000, effort:'low' });
  const jsonStr = raw.match(/\{[\s\S]*\}/)?.[0] || '{}';
  return JSON.parse(jsonStr);
};

const SyllabusUploader = () => {
  const [step, setStep] = useState('input'); // input | extracting | review | done
  const [pastedText, setPastedText] = useState('');
  const [extracted, setExtracted] = useState(null);
  const [semesterStart, setSemesterStart] = useState('');
  const [semesterEnd, setSemesterEnd] = useState('');
  const [error, setError] = useState('');
  const [createdSummary, setCreatedSummary] = useState(null);
  const fileRef = useRef(null);

  const handleFile = file => {
    if(!file.name.match(/\.(txt|md)$/i)){ setError('Only pasted text or .txt files are supported right now — PDF/DOCX/image/Google Drive/Canvas import need OCR or file-parsing support that isn\'t built yet.'); return; }
    const reader = new FileReader();
    reader.onload = e => setPastedText(e.target.result);
    reader.readAsText(file);
  };

  const extract = async () => {
    if(!pastedText.trim()) return;
    setStep('extracting'); setError('');
    try {
      const data = await parseSyllabusText(pastedText);
      setExtracted(data);
      const now = new Date();
      setSemesterStart(now.toISOString().slice(0,10));
      const end = new Date(now); end.setMonth(end.getMonth()+4);
      setSemesterEnd(end.toISOString().slice(0,10));
      setStep('review');
    } catch(e) {
      setError(e.message || 'Could not extract this syllabus — try again.');
      setStep('input');
    }
  };

  const updateField = (field, val) => setExtracted(e=>({...e, [field]:val}));
  const updateListItem = (listField, i, key, val) => setExtracted(e=>({...e, [listField]: e[listField].map((item,idx)=>idx===i?{...item,[key]:val}:item)}));
  const removeListItem = (listField, i) => setExtracted(e=>({...e, [listField]: e[listField].filter((_,idx)=>idx!==i)}));

  const approve = () => {
    const created = { course:null, events:0, assignments:0, notebookPageId:null };
    // 1. Course
    const coursesKey='nylaos_courses';
    const courses = JSON.parse(localStorage.getItem(coursesKey)||'[]');
    const courseId = Date.now();
    const course = {
      id:courseId, code:extracted.courseCode||'', name:extracted.courseName||'Untitled Course', credits:parseInt(extracted.creditHours)||3, grade:'A',
      semester:extracted.semester||'', instructor:extracted.instructor||'', instructorEmail:extracted.instructorEmail||'', officeHours:extracted.officeHours||'',
      location:extracted.location||'', textbooks:extracted.textbooks||[], attendancePolicy:extracted.attendancePolicy||'', lateWorkPolicy:extracted.lateWorkPolicy||'',
      semesterStart, semesterEnd, created:new Date().toISOString(),
    };
    courses.push(course);
    localStorage.setItem(coursesKey, JSON.stringify(courses));
    created.course = JSON.parse(localStorage.getItem(coursesKey)||'[]').some(c=>c.id===courseId) ? course : null;

    // 2. Recurring class meetings on the calendar, one event series per schedule row
    const eventsKey='nylaos_events';
    let events = JSON.parse(localStorage.getItem(eventsKey)||'[]');
    (extracted.schedule||[]).forEach(row=>{
      const dayMap = {mon:1,tue:2,wed:3,thu:4,fri:5,sat:6,sun:0};
      const dayTokens = (row.days||'').toLowerCase().match(/mon|tue|wed|thu|fri|sat|sun/g) || [];
      const start = new Date(semesterStart+'T00:00:00'), end = new Date(semesterEnd+'T00:00:00');
      const groupId = Date.now()+Math.floor(Math.random()*1000);
      let n=0;
      for(let d=new Date(start); d<=end; d.setDate(d.getDate()+1)){
        if(dayTokens.some(t=>dayMap[t]===d.getDay())){
          const dateStr=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
          events.push({id:groupId+n, date:dateStr, text:`${extracted.courseName}${row.time?` (${row.time})`:''}`, recurringGroupId:groupId, courseId});
          n++;
        }
      }
      created.events += n;
    });
    // 3. Assignments + exams, each also gets a calendar reminder on its due date
    const assignKey='nylaos_assignments';
    const assignments = JSON.parse(localStorage.getItem(assignKey)||'[]');
    [...(extracted.assignments||[]).map(a=>({...a,kind:'Assignment'})), ...(extracted.exams||[]).map(a=>({title:a.title,dueDate:a.date,kind:'Exam'}))].forEach(item=>{
      if(!item.title) return;
      const id=Date.now()+Math.floor(Math.random()*10000);
      assignments.push({id, title:`${item.kind==='Exam'?'📝 ':''}${item.title}`, course:extracted.courseCode||extracted.courseName, dueDate:item.dueDate||'', priority: item.kind==='Exam'?'high':'medium', status:'pending'});
      if(item.dueDate) events.push({id:id+1, date:item.dueDate, text:`${item.kind}: ${item.title} (${extracted.courseName})`});
      created.assignments++;
    });
    localStorage.setItem(eventsKey, JSON.stringify(events));
    localStorage.setItem(assignKey, JSON.stringify(assignments));

    // 4. Course notebook page with the original syllabus + a suggested study plan
    const foldersKey='nylaos_nb_folders';
    let folders = JSON.parse(localStorage.getItem(foldersKey)||'[]');
    if(folders.length===0) folders=[{id:1,name:'All Notes',icon:'📝',parentId:null},{id:2,name:'Journal',icon:'📖',parentId:null},{id:3,name:'Ideas',icon:'💡',parentId:null},{id:4,name:'Bookmarks',icon:'🔖',parentId:null}];
    let coursesFolder = folders.find(f=>f.name==='Courses');
    if(!coursesFolder){ coursesFolder={id:Date.now(), name:'Courses', icon:'🎓', parentId:null}; folders.push(coursesFolder); localStorage.setItem(foldersKey, JSON.stringify(folders)); }
    const pagesKey='nylaos_nb_pages';
    const pages = JSON.parse(localStorage.getItem(pagesKey)||'[]');
    const pageId = Date.now()+1;
    const studyPlan = `Review ${extracted.courseName} material weekly rather than cramming before exams. Prioritize assignments due within the next 7 days, and revisit lecture notes within 48 hours of class while they're fresh.`;
    const content = `<h2>${extracted.courseName} — Course Notebook</h2>`
      + `<p><strong>Instructor:</strong> ${extracted.instructor||'—'} ${extracted.instructorEmail?`(${extracted.instructorEmail})`:''}</p>`
      + `<p><strong>Office Hours:</strong> ${extracted.officeHours||'—'}</p>`
      + `<p><strong>Location:</strong> ${extracted.location||'—'}</p>`
      + `<h3>Suggested Study Plan</h3><p>${studyPlan}</p>`
      + `<h3>Attendance Policy</h3><p>${extracted.attendancePolicy||'—'}</p>`
      + `<h3>Late Work Policy</h3><p>${extracted.lateWorkPolicy||'—'}</p>`
      + `<h3>Original Syllabus (pasted text)</h3><p style="white-space:pre-wrap;">${pastedText.replace(/</g,'&lt;')}</p>`;
    pages.push({id:pageId, name:`${extracted.courseName} — Syllabus`, folderId:coursesFolder.id, content, created:new Date().toISOString(), updated:new Date().toISOString(), courseId});
    localStorage.setItem(pagesKey, JSON.stringify(pages));
    created.notebookPageId = JSON.parse(localStorage.getItem(pagesKey)||'[]').some(p=>p.id===pageId) ? pageId : null;

    setCreatedSummary(created);
    setStep('done');
  };

  if(step==='done' && createdSummary) return (
    <div className="fade-in" style={{maxWidth:600}}>
      <PageTitle>Syllabus Processed ✓</PageTitle>
      <Card style={{padding:'16px 18px'}}>
        <div style={{fontSize:13,color:C.text,lineHeight:2}}>
          {createdSummary.course && <div>✅ Created course: <strong>{createdSummary.course.name}</strong></div>}
          <div>✅ Added {createdSummary.events} class/exam calendar events</div>
          <div>✅ Added {createdSummary.assignments} assignments/exams to your tracker</div>
          {createdSummary.notebookPageId && <div>✅ Created a course Notebook page with the syllabus and a suggested study plan</div>}
        </div>
        <div style={{display:'flex',gap:8,marginTop:14}}>
          <button onClick={()=>window._navigateTo&&window._navigateTo('university','Courses')} style={{padding:'8px 16px',borderRadius:10,background:C.rose,color:'#fff',border:'none',fontSize:12.5,cursor:'pointer'}}>View Courses</button>
          <button onClick={()=>window._navigateTo&&window._navigateTo('calendar','Monthly')} style={{padding:'8px 16px',borderRadius:10,background:'transparent',border:`0.5px solid ${C.border}`,color:C.text,fontSize:12.5,cursor:'pointer'}}>View Calendar</button>
          {createdSummary.notebookPageId && <button onClick={()=>{localStorage.setItem('nylaos_nb_open_request',String(createdSummary.notebookPageId));window._navigateTo&&window._navigateTo('notebook','Courses');}} style={{padding:'8px 16px',borderRadius:10,background:'transparent',border:`0.5px solid ${C.border}`,color:C.text,fontSize:12.5,cursor:'pointer'}}>View Notebook Page</button>}
        </div>
        <button onClick={()=>{setStep('input');setPastedText('');setExtracted(null);setCreatedSummary(null);}} style={{marginTop:12,background:'none',border:'none',color:C.textMuted,fontSize:12,cursor:'pointer',textDecoration:'underline'}}>Process another syllabus</button>
      </Card>
    </div>
  );

  if(step==='review' && extracted) return (
    <div className="fade-in" style={{maxWidth:660}}>
      <PageTitle>Review Before Creating</PageTitle>
      <Card style={{padding:'16px 18px',marginBottom:14}}>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:10}}>
          <LabeledInput label="Course name" value={extracted.courseName} onChange={v=>updateField('courseName',v)}/>
          <LabeledInput label="Course code" value={extracted.courseCode} onChange={v=>updateField('courseCode',v)}/>
          <LabeledInput label="Instructor" value={extracted.instructor} onChange={v=>updateField('instructor',v)}/>
          <LabeledInput label="Instructor email" value={extracted.instructorEmail} onChange={v=>updateField('instructorEmail',v)}/>
          <LabeledInput label="Office hours" value={extracted.officeHours} onChange={v=>updateField('officeHours',v)}/>
          <LabeledInput label="Location" value={extracted.location} onChange={v=>updateField('location',v)}/>
          <LabeledInput label="Semester" value={extracted.semester} onChange={v=>updateField('semester',v)}/>
          <LabeledInput label="Credit hours" value={extracted.creditHours} onChange={v=>updateField('creditHours',v)}/>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:4}}>
          <div>
            <div style={{fontSize:10.5,color:C.textMuted,marginBottom:3}}>Semester start (for recurring classes)</div>
            <input type="date" value={semesterStart} onChange={e=>setSemesterStart(e.target.value)} style={{width:'100%',padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12}}/>
          </div>
          <div>
            <div style={{fontSize:10.5,color:C.textMuted,marginBottom:3}}>Semester end</div>
            <input type="date" value={semesterEnd} onChange={e=>setSemesterEnd(e.target.value)} style={{width:'100%',padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12}}/>
          </div>
        </div>
      </Card>

      <Card style={{padding:'16px 18px',marginBottom:14}}>
        <SectionHeading>Class Schedule</SectionHeading>
        {(extracted.schedule||[]).length===0 && <div style={{fontSize:12,color:C.textMuted,fontStyle:'italic'}}>No recurring meeting times detected — you can add them manually after.</div>}
        {(extracted.schedule||[]).map((row,i)=>(
          <div key={i} style={{display:'flex',gap:6,marginBottom:6,alignItems:'center'}}>
            <input value={row.days||''} onChange={e=>updateListItem('schedule',i,'days',e.target.value)} placeholder="Days (e.g. Mon/Wed/Fri)" style={{flex:1,padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12}}/>
            <input value={row.time||''} onChange={e=>updateListItem('schedule',i,'time',e.target.value)} placeholder="Time" style={{flex:1,padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12}}/>
            <button onClick={()=>removeListItem('schedule',i)} style={{background:'none',border:'none',color:C.textMuted,cursor:'pointer',fontSize:14}}>×</button>
          </div>
        ))}
      </Card>

      <Card style={{padding:'16px 18px',marginBottom:14}}>
        <SectionHeading>Assignments & Exams ({(extracted.assignments||[]).length + (extracted.exams||[]).length})</SectionHeading>
        {(extracted.assignments||[]).map((a,i)=>(
          <div key={'a'+i} style={{display:'flex',gap:6,marginBottom:6,alignItems:'center'}}>
            <input value={a.title||''} onChange={e=>updateListItem('assignments',i,'title',e.target.value)} placeholder="Assignment title" style={{flex:2,padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12}}/>
            <input type="date" value={a.dueDate||''} onChange={e=>updateListItem('assignments',i,'dueDate',e.target.value)} style={{flex:1,padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12}}/>
            <button onClick={()=>removeListItem('assignments',i)} style={{background:'none',border:'none',color:C.textMuted,cursor:'pointer',fontSize:14}}>×</button>
          </div>
        ))}
        {(extracted.exams||[]).map((a,i)=>(
          <div key={'e'+i} style={{display:'flex',gap:6,marginBottom:6,alignItems:'center'}}>
            <input value={a.title||''} onChange={e=>updateListItem('exams',i,'title',e.target.value)} placeholder="Exam title" style={{flex:2,padding:'6px 9px',borderRadius:8,border:`0.5px solid #F4A261`,background:C.pinkLight,color:C.text,fontSize:12}}/>
            <input type="date" value={a.date||''} onChange={e=>updateListItem('exams',i,'date',e.target.value)} style={{flex:1,padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12}}/>
            <button onClick={()=>removeListItem('exams',i)} style={{background:'none',border:'none',color:C.textMuted,cursor:'pointer',fontSize:14}}>×</button>
          </div>
        ))}
      </Card>

      <div style={{display:'flex',gap:8}}>
        <button onClick={approve} style={{padding:'9px 20px',borderRadius:10,background:C.rose,color:'#fff',border:'none',fontSize:13,fontWeight:500,cursor:'pointer'}}>Approve & Create Everything</button>
        <button onClick={()=>{setStep('input');setExtracted(null);}} style={{padding:'9px 16px',borderRadius:10,background:'transparent',border:`0.5px solid ${C.border}`,color:C.textMuted,fontSize:13,cursor:'pointer'}}>Start Over</button>
      </div>
    </div>
  );

  return (
    <div className="fade-in" style={{maxWidth:600}}>
      <PageTitle>Upload Syllabus</PageTitle>
      <Card style={{padding:'16px 18px',marginBottom:14}}>
        <div style={{fontSize:12.5,color:C.textLight,marginBottom:10,lineHeight:1.6}}>
          Paste your syllabus text below, or upload a .txt file. <strong>PDF, DOCX, image, Google Drive file, and Canvas export</strong> aren't supported yet — those need file-parsing/OCR support this app doesn't have built in.
        </div>
        <textarea value={pastedText} onChange={e=>setPastedText(e.target.value)} placeholder="Paste the full syllabus text here..."
          style={{width:'100%',height:180,padding:'10px 12px',borderRadius:10,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12.5,fontFamily:'inherit',resize:'vertical',marginBottom:10}}/>
        {error && <div style={{fontSize:12,color:'#e57373',marginBottom:10}}>{error}</div>}
        <div style={{display:'flex',gap:8}}>
          <button onClick={extract} disabled={!pastedText.trim()||step==='extracting'} style={{padding:'9px 20px',borderRadius:10,background:pastedText.trim()?C.rose:C.textMuted,color:'#fff',border:'none',fontSize:13,fontWeight:500,cursor:pastedText.trim()?'pointer':'not-allowed'}}>
            {step==='extracting'?'Extracting…':'Extract Syllabus Info'}
          </button>
          <button onClick={()=>fileRef.current?.click()} style={{padding:'9px 16px',borderRadius:10,background:'transparent',border:`0.5px solid ${C.border}`,color:C.text,fontSize:13,cursor:'pointer'}}>📁 Upload .txt file</button>
          <input ref={fileRef} type="file" accept=".txt,.md" hidden onChange={e=>e.target.files[0]&&handleFile(e.target.files[0])}/>
        </div>
      </Card>
    </div>
  );
};

const LabeledInput = ({label, value, onChange}) => (
  <div>
    <div style={{fontSize:10.5,color:C.textMuted,marginBottom:3}}>{label}</div>
    <input value={value||''} onChange={e=>onChange(e.target.value)} style={{width:'100%',padding:'6px 9px',borderRadius:8,border:`0.5px solid ${C.border}`,background:C.pinkLight,color:C.text,fontSize:12,fontFamily:'inherit'}}/>
  </div>
);

const UniversityDashboard = () => {
  const isMobile = useIsMobile();
  const courses = JSON.parse(localStorage.getItem('nylaos_courses')||'[]');
  const [assignments, setAssignments] = useState(()=>JSON.parse(localStorage.getItem('nylaos_assignments')||'[]'));
  const gpaEntries = JSON.parse(localStorage.getItem('nylaos_gpa_entries')||'[]');
  const events = JSON.parse(localStorage.getItem('nylaos_events')||'[]');
  const focus = JSON.parse(localStorage.getItem('nylaos_focus_sessions')||'[]');
  const [targetCredits, setTargetCredits] = useState(()=>parseInt(localStorage.getItem('nylaos_credit_target')||'120'));
  const [attendance, setAttendance] = useState(()=>JSON.parse(localStorage.getItem('nylaos_attendance')||'{}'));
  const today = toDateKey();
  const setCreditTarget = v => { setTargetCredits(v); localStorage.setItem('nylaos_credit_target',String(v)); };
  const markAttendance = (courseId, present) => {
    const cur = attendance[courseId]||{present:0,absent:0};
    const updated = {...attendance, [courseId]: {...cur, [present?'present':'absent']: cur[present?'present':'absent']+1}};
    setAttendance(updated); localStorage.setItem('nylaos_attendance', JSON.stringify(updated)); toast(present?'Marked present':'Marked absent','info',1000);
  };
  const toggle = id => { const next = assignments.map(a=>a.id===id?{...a,status:a.status==='completed'?'pending':'completed'}:a); setAssignments(next); localStorage.setItem('nylaos_assignments', JSON.stringify(next)); };

  const validEntries = gpaEntries.filter(e=>e.points!=null);
  const totalCredits = validEntries.reduce((s,e)=>s+e.credits,0);
  const gpa = totalCredits>0 ? validEntries.reduce((s,e)=>s+e.points*e.credits,0)/totalCredits : null;
  const graded = courses.filter(c=>c.grade&&GRADE_POINTS[c.grade]!=null);
  const projCredits = totalCredits + graded.reduce((s,c)=>s+(c.credits||3),0);
  const projectedGpa = projCredits>0 ? (validEntries.reduce((s,e)=>s+e.points*e.credits,0) + graded.reduce((s,c)=>s+GRADE_POINTS[c.grade]*(c.credits||3),0))/projCredits : null;
  const creditsEarned = totalCredits + courses.reduce((s,c)=>s+(c.credits||3),0);
  const open = assignments.filter(a=>a.status!=='completed').sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
  const overdue = open.filter(a=>a.dueDate && a.dueDate<today);
  const thisWeek = open.filter(a=>a.dueDate && a.dueDate>=today && a.dueDate<=addDaysKey(7));
  const classesToday = events.filter(e=>e.date===today && e.courseId).map(e=>({ e, c:courses.find(c=>c.id===e.courseId) }));
  const weekStudy = focus.filter(s=>s.date>=addDaysKey(-6)).reduce((s,x)=>s+x.minutes,0);
  const latestEnd = courses.map(c=>c.semesterEnd).filter(Boolean).sort().pop();
  const daysLeft = latestEnd ? Math.ceil((new Date(latestEnd+'T00:00:00')-new Date())/86400000) : null;
  return (
    <div className="fade-in" style={{ maxWidth:1050 }}>
      <PageTitle subtitle={daysLeft!=null ? `${daysLeft} days left in the semester` : 'Your semester at a glance'} right={<button onClick={()=>window._navigateTo('university','Upload Syllabus')} style={{ padding:'8px 16px', borderRadius:20, border:`0.5px solid ${C.border}`, background:C.card, color:C.rose, fontSize:13, cursor:'pointer' }}>⬆ Upload syllabus</button>}>University</PageTitle>
      <div style={{ display:'grid', gridTemplateColumns: isMobile?'1fr 1fr':'repeat(4,1fr)', gap:12, marginBottom:14 }}>
        <StatTile icon="🎓" label="GPA" value={gpa?gpa.toFixed(2):'—'} sub={projectedGpa?`projected ${projectedGpa.toFixed(2)}`:`${totalCredits} credits graded`}/>
        <StatTile icon="📚" label="Credits" value={`${creditsEarned}/${targetCredits}`} sub={`${Math.min(100,Math.round(creditsEarned/Math.max(1,targetCredits)*100))}% to graduation`} color={C.accent}/>
        <StatTile icon="📝" label="Due this week" value={thisWeek.length} sub={overdue.length?`${overdue.length} overdue`:'nothing overdue'} color={overdue.length?'#d05a5a':'#c4904a'}/>
        <StatTile icon="⏱" label="Focus this week" value={`${Math.floor(weekStudy/60)}h ${weekStudy%60}m`} sub="from Focus Mode" color="#4f9d8a"/>
      </div>
      <div style={{ display:'grid', gridTemplateColumns: isMobile?'1fr':'minmax(0,1.3fr) minmax(0,1fr)', gap:14, marginBottom:14 }}>
        <Card>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
            <SectionHeading style={{ marginBottom:0 }}>Coming up</SectionHeading>
            <button onClick={()=>window._navigateTo('university','Assignments')} style={{ fontSize:12, color:C.rose, background:'none', border:'none', cursor:'pointer' }}>All assignments →</button>
          </div>
          {open.length===0 && <div style={{ fontSize:13, color:C.textMuted }}>Nothing due — you're clear. 🎉</div>}
          {open.slice(0,7).map(a=>{ const c = findCourse(courses, a.course); const due = dueLabel(a.dueDate); return (
            <div key={a.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 0', borderBottom:`0.5px solid ${C.border}70` }}>
              <Checkbox size={18} checked={false} onChange={()=>toggle(a.id)}/>
              <span style={{ width:4, alignSelf:'stretch', borderRadius:2, background: c?courseColor(c):C.accent }}/>
              <div style={{ flex:1, minWidth:0 }}><div style={{ fontSize:13.5, color:C.text }}>{a.title}</div><div style={{ fontSize:11.5, color:C.textMuted }}>{a.course||'No course'}</div></div>
              <span style={{ fontSize:11.5, color:due.tone, whiteSpace:'nowrap' }}>{due.text}</span>
            </div>
          ); })}
        </Card>
        <Card>
          <SectionHeading>Today's classes</SectionHeading>
          {classesToday.length===0 ? <div style={{ fontSize:13, color:C.textMuted }}>No classes on the calendar today.</div> : classesToday.map(({e,c})=>(
            <div key={e.id} style={{ display:'flex', gap:10, alignItems:'center', padding:'8px 10px', borderRadius:12, marginBottom:6, background:`${courseColor(c)}14` }}>
              <span style={{ width:10, height:10, borderRadius:'50%', background:courseColor(c) }}/>
              <div style={{ flex:1 }}><div style={{ fontSize:13.5, color:C.text, fontWeight:500 }}>{c?.name||e.text}</div><div style={{ fontSize:11.5, color:C.textMuted }}>{e.time?fmtTime(e.time):e.text}{c?.room?` · ${c.room}`:''}</div></div>
              {c && <><button onClick={()=>markAttendance(c.id,true)} title="Present" style={{ padding:'3px 9px', borderRadius:10, border:'none', background:'#4CAF7725', color:'#3f9a6a', cursor:'pointer', fontSize:11 }}>✓</button><button onClick={()=>markAttendance(c.id,false)} title="Absent" style={{ padding:'3px 9px', borderRadius:10, border:'none', background:'#e5737325', color:'#d05a5a', cursor:'pointer', fontSize:11 }}>✕</button></>}
            </div>
          ))}
          {courses.length>0 && <>
            <div style={{ fontSize:10.5, fontWeight:600, letterSpacing:.8, textTransform:'uppercase', color:C.textMuted, margin:'14px 0 6px' }}>Attendance</div>
            {courses.map(c=>{ const att = attendance[c.id]||{present:0,absent:0}; const tot = att.present+att.absent; const pct = tot ? Math.round(att.present/tot*100) : null; return (
              <div key={c.id} style={{ display:'flex', alignItems:'center', gap:8, padding:'3px 0', fontSize:12.5 }}>
                <span style={{ width:8, height:8, borderRadius:'50%', background:courseColor(c) }}/><span style={{ flex:1, color:C.text }}>{c.code||c.name}</span>
                <span style={{ color: pct===null?C.textMuted:pct>=90?'#3f9a6a':pct>=75?'#c4904a':'#d05a5a' }}>{pct===null?'—':`${pct}%`}</span>
                <button onClick={()=>markAttendance(c.id,true)} style={{ padding:'1px 7px', borderRadius:8, border:'none', background:'#4CAF7720', color:'#3f9a6a', cursor:'pointer', fontSize:10.5 }}>+ present</button>
                <button onClick={()=>markAttendance(c.id,false)} style={{ padding:'1px 7px', borderRadius:8, border:'none', background:'#e5737320', color:'#d05a5a', cursor:'pointer', fontSize:10.5 }}>+ absent</button>
              </div>
            ); })}
          </>}
        </Card>
      </div>
      {courses.length>0 && (
        <Card>
          <SectionHeading>Your courses</SectionHeading>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))', gap:10 }}>
            {courses.map((c,i)=>(
              <div key={c.id} onClick={()=>window._navigateTo('university','Courses')} style={{ padding:'12px 14px', borderRadius:14, cursor:'pointer', background:`${courseColor(c,i)}14`, borderLeft:`4px solid ${courseColor(c,i)}` }}>
                <div style={{ fontSize:13.5, fontWeight:600, color:C.text }}>{c.name}</div>
                <div style={{ fontSize:11.5, color:C.textMuted }}>{[c.code, c.instructor, c.officeHours&&`OH ${c.officeHours}`].filter(Boolean).join(' · ')}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <div style={{ marginTop:12, fontSize:11.5, color:C.textMuted }}>Graduation credit target: <input type="number" defaultValue={targetCredits} onBlur={e=>setCreditTarget(parseInt(e.target.value)||120)} style={{ width:64, padding:'3px 6px', borderRadius:8, border:`0.5px solid ${C.border}`, background:C.pinkLight, color:C.text, fontSize:11.5 }}/></div>
    </div>
  );
};

const UniversityPanel = ({ sub }) => {
  if (sub==='Dashboard')       return <UniversityDashboard />;
  if (sub==='Upload Syllabus') return <SyllabusUploader />;
  if (sub==='Courses')        return <CourseList />;
  if (sub==='Assignments')    return <AssignmentTracker />;
  if (sub==='GPA Calculator') return <GPACalculator />;
  if (sub==='Recently Deleted') return <TrashPanel type={['course','assignment']} />;
  return <SimpleEditor sub="Resources" />;
};
