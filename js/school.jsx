/* ── School hub (Nov 30, 2026) ─────────────────────────────────────────
   One place for classes, deadlines, exams and grades. The Classes,
   Assignments & Exams, GPA and Syllabus pages are the University components
   in js/university.jsx, unchanged; this file adds the Overview and the
   Semester HQ import.

   Globals the app is wired to
     SchoolPanel({ sub })   sub: 'Overview' | 'Classes' | 'Assignments & Exams'
                            | 'GPA' | 'Syllabus' | 'Semester HQ'
     window.nylaHubs.school.context()   next deadlines + exams for the agents

   Storage (shapes are University's, see js/university.jsx)
     nylaos_courses      [{ id, code, name, credits, grade, semester, instructor,
                          meets, room, color, ... }]
     nylaos_assignments  [{ id, title, course (code or name), dueDate, priority,
                          status 'pending'|'completed', completedDate }]
                          Exams are marked by kind:'exam' (imports) or a title
                          starting with 📝 (the syllabus reader's convention).
     nylaos_gpa_entries  [{ id, course, credits, grade, points }] (GPA page)
     nylaos_school_shq   { lastImport, counts:{ classes, assignments, exams } }

   Semester HQ import
     Semester HQ has no grades or GPA, and its live calendar feed doesn't let
     other sites read it yet, so this reads its backup file (Settings › Data ›
     Export backup), which is its whole plan as JSON. Only the current
     semester's courses and their assignments come across. Every imported
     record carries source:'shq' and shqId (the Semester HQ id), so importing
     again updates those records in place and never touches anything she made
     here by hand. Grades she typed on an imported class are kept.

   Loads BEFORE the main script: the top level only defines things and
   registers with window.nylaHubs. Hooks are React.useX. Names are sch_/Sch. */

const SCH_SHQ_KEY = 'nylaos_school_shq';
const SCH_DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const sch_list = key => { const v = hub_read(key, []); return Array.isArray(v) ? v : null; };
const sch_isExam = a => !!a && (a.kind === 'exam' || /^📝/.test(String(a.title || '')));
const sch_cleanTitle = t => String(t || '').replace(/^📝\s*/, '');
const sch_open = () => (sch_list('nylaos_assignments') || []).filter(a => a && a.status !== 'completed' && hub_isKey(a.dueDate));

// The next n days of open work, soonest first. Overdue ones are included.
const sch_upcoming = (days, today) => {
  const t = today || hub_today(), end = hub_addDays(t, days);
  return sch_open().filter(a => a.dueDate <= end).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
};

// GPA from the entries on the GPA page (same sum the University dashboard uses).
const sch_gpa = () => {
  const entries = (sch_list('nylaos_gpa_entries') || []).filter(e => e && e.points != null && Number(e.credits) > 0);
  const credits = entries.reduce((s, e) => s + Number(e.credits), 0);
  return credits > 0 ? { gpa: entries.reduce((s, e) => s + Number(e.points) * Number(e.credits), 0) / credits, credits } : null;
};

const sch_dueWords = (key, today) => {
  const d = hub_diff(today || hub_today(), key);
  return d < 0 ? `${-d}d overdue` : d === 0 ? 'today' : d === 1 ? 'tomorrow' : `${hub_fmt(key)} (${d}d)`;
};

/* ── Semester HQ backup → University records ─────────────────────── */
const sch_meetsLine = meetings => {
  if (!Array.isArray(meetings) || !meetings.length) return '';
  const byTime = {};
  meetings.forEach(m => {
    if (!m || typeof m.day !== 'number' || !m.start) return;
    const k = `${m.start}–${m.end || ''}`;
    (byTime[k] = byTime[k] || []).push(m.day);
  });
  return Object.keys(byTime).map(k => `${byTime[k].sort().map(d => SCH_DOW[d] || '').join('/')} ${k.replace(/–$/, '')}`).join(', ');
};

// Reads a parsed backup. Returns { ok, error } or { ok, semesterName, courses, assignments, exams }.
const sch_readBackup = data => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'That file isn’t a Semester HQ backup.' };
  const courses = Array.isArray(data.courses) ? data.courses.filter(c => c && c.id != null && (c.name || c.code)) : null;
  const assigns = Array.isArray(data.assignments) ? data.assignments.filter(a => a && a.id != null && a.title) : null;
  if (!courses || !assigns) return { ok: false, error: 'That file isn’t a Semester HQ backup (no classes or assignments in it).' };
  const semId = data.currentSemesterId;
  const sems = Array.isArray(data.semesters) ? data.semesters : [];
  const sem = sems.find(s => s && s.id === semId) || null;
  const current = semId != null && courses.some(c => c.semesterId === semId) ? courses.filter(c => c.semesterId === semId) : courses;
  const ids = new Set(current.map(c => c.id));
  const work = assigns.filter(a => a.courseId == null || ids.has(a.courseId));
  return {
    ok: true, semesterName: sem && sem.name ? String(sem.name) : '', semesterEnd: sem && hub_isKey(sem.endDate) ? sem.endDate : '',
    courses: current, assignments: work.filter(a => a.type !== 'exam'), exams: work.filter(a => a.type === 'exam'),
  };
};

// Merges a read backup into the stored lists. Pure: returns the new lists.
const sch_merge = (read, storedCourses, storedAssigns, today) => {
  const t = today || hub_today();
  const courses = storedCourses.slice(), assigns = storedAssigns.slice();
  const courseLabel = {};
  read.courses.forEach(c => {
    const name = String(c.name || c.code).slice(0, 120), code = String(c.code || '').slice(0, 30);
    courseLabel[c.id] = code || name;
    const fields = {
      name, code, credits: Number(c.credits) > 0 ? Number(c.credits) : 3, instructor: String(c.instructor || ''),
      meets: sch_meetsLine(c.meetings), room: String(c.location || ''), semester: read.semesterName || '',
      ...(read.semesterEnd ? { semesterEnd: read.semesterEnd } : {}), ...(c.color ? { color: String(c.color) } : {}),
      source: 'shq', shqId: String(c.id),
    };
    const i = courses.findIndex(x => x && x.source === 'shq' && x.shqId === String(c.id));
    if (i >= 0) courses[i] = { ...courses[i], ...fields }; // keeps her grade and anything else she added
    else courses.push({ id: Date.now() + Math.floor(Math.random() * 100000), grade: '', instructorEmail: '', officeHours: '', ...fields });
  });
  [...read.assignments, ...read.exams].forEach(a => {
    const exam = a.type === 'exam';
    const done = a.status === 'done' || a.status === 'submitted';
    const fields = {
      title: `${exam ? '📝 ' : ''}${String(a.title).slice(0, 200)}`, course: a.courseId != null ? (courseLabel[a.courseId] || '') : '',
      dueDate: hub_isKey(a.dueDate) ? a.dueDate : '', priority: exam ? 'high' : 'medium', kind: exam ? 'exam' : 'assignment',
      source: 'shq', shqId: String(a.id),
    };
    const i = assigns.findIndex(x => x && x.source === 'shq' && x.shqId === String(a.id));
    if (i >= 0) {
      const prev = assigns[i];
      // Ticking it off in either place counts as done.
      const status = done || prev.status === 'completed' ? 'completed' : 'pending';
      assigns[i] = { ...prev, ...fields, status, completedDate: status === 'completed' ? (prev.completedDate || t) : null };
    } else {
      assigns.push({ id: Date.now() + Math.floor(Math.random() * 100000), ...fields, status: done ? 'completed' : 'pending', completedDate: done ? t : null });
    }
  });
  return { courses, assignments: assigns };
};

/* ── Coach ────────────────────────────────────────────────────────── */
window.nylaHubs = window.nylaHubs || {};
window.nylaHubs.school = {
  context() {
    const t = hub_today();
    const soon = sch_upcoming(7, t);
    if (!soon.length) return '';
    const exams = soon.filter(sch_isExam);
    const next = soon.filter(a => !sch_isExam(a)).slice(0, 3).map(a => `${sch_cleanTitle(a.title)}${a.course ? ` (${a.course})` : ''} ${sch_dueWords(a.dueDate, t)}`);
    const lines = [];
    if (next.length) lines.push(`School — due soon: ${next.join('; ')}`);
    if (exams.length) lines.push(`School — exams this week: ${exams.slice(0, 3).map(a => `${sch_cleanTitle(a.title)} ${sch_dueWords(a.dueDate, t)}`).join('; ')}`);
    return lines.join('\n').slice(0, 400);
  },
};

/* ── Small pieces ─────────────────────────────────────────────────── */
const sch_useRefresh = () => {
  const [, setN] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setN(n => n + 1);
    window.addEventListener('nyla-hub-changed', bump);
    window.addEventListener('nyla:data-changed', bump);
    return () => { window.removeEventListener('nyla-hub-changed', bump); window.removeEventListener('nyla:data-changed', bump); };
  }, []);
};

const sch_btn = primary => ({
  padding: '8px 16px', borderRadius: 20, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
  border: primary ? 'none' : `0.5px solid ${C.border}`, background: primary ? C.rose : C.card, color: primary ? '#fff' : C.rose,
});

const SchRow = ({ a, today }) => {
  const exam = sch_isExam(a);
  const late = a.dueDate < today;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: `0.5px solid ${C.border}`, minWidth: 0 }}>
      <span style={{ fontSize: 15, flexShrink: 0 }}>{exam ? '📝' : '📌'}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sch_cleanTitle(a.title)}</div>
        {a.course && <div style={{ fontSize: 11.5, color: C.textMuted }}>{a.course}</div>}
      </div>
      <span style={{ fontSize: 11.5, color: late ? '#d05a5a' : C.textLight, flexShrink: 0 }}>{sch_dueWords(a.dueDate, today)}</span>
    </div>
  );
};

/* ── Overview ─────────────────────────────────────────────────────── */
const SchOverview = () => {
  sch_useRefresh();
  const today = hub_today();
  const courses = sch_list('nylaos_courses') || [];
  const soon = sch_upcoming(7, today);
  const deadlines = soon.filter(a => !sch_isExam(a));
  const exams = sch_open().filter(sch_isExam).filter(a => a.dueDate >= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6);
  const g = sch_gpa();
  const shq = hub_read(SCH_SHQ_KEY, null);
  const go = sub => window._navigateTo && window._navigateTo('school', sub);
  return (
    <div className="fade-in" style={{ maxWidth: 1000 }}>
      <PageTitle subtitle={shq && shq.lastImport ? `Last brought in from Semester HQ ${hub_fmt(String(shq.lastImport).slice(0, 10))}` : 'Classes, deadlines and exams in one place'}
        right={<button onClick={() => go('Semester HQ')} style={sch_btn(false)}>⬇ From Semester HQ</button>}>School</PageTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 16 }}>
        <StatTile icon="🎓" label="Classes" value={courses.length} sub={`${courses.reduce((s, c) => s + (Number(c.credits) || 0), 0)} credits`} />
        <StatTile icon="📌" label="Due in 7 days" value={deadlines.length} sub={deadlines.some(a => a.dueDate < today) ? 'some are overdue' : 'nothing overdue'} color={C.accent} />
        <StatTile icon="📝" label="Exams ahead" value={exams.length} sub={exams[0] ? `next ${sch_dueWords(exams[0].dueDate, today)}` : 'none on the books'} color="#9080d8" />
        <StatTile icon="✦" label="GPA" value={g ? g.gpa.toFixed(2) : '—'} sub={g ? 'from the grades you entered here' : 'add grades on the GPA page'} color="#4f9d8a" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 14 }}>
        <Card>
          <SectionHeading>Due this week</SectionHeading>
          {deadlines.length ? deadlines.map(a => <SchRow key={a.id} a={a} today={today} />)
            : <div style={{ fontSize: 13, color: C.textLight }}>Nothing due in the next 7 days ✨</div>}
          <button onClick={() => go('Assignments & Exams')} style={{ ...sch_btn(false), marginTop: 12, fontSize: 12 }}>All assignments →</button>
        </Card>
        <Card>
          <SectionHeading>Exams coming up</SectionHeading>
          {exams.length ? exams.map(a => <SchRow key={a.id} a={a} today={today} />)
            : <div style={{ fontSize: 13, color: C.textLight }}>No exams on the calendar.</div>}
        </Card>
        <Card>
          <SectionHeading>Classes</SectionHeading>
          {courses.length === 0 && <EmptyState icon="🎓" title="No classes yet" text="Bring them in from Semester HQ, upload a syllabus, or add one by hand."
            action={<button onClick={() => go('Semester HQ')} style={sch_btn(true)}>Bring in from Semester HQ</button>} />}
          {courses.map((c, i) => (
            <div key={c.id} onClick={() => go('Classes')} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: `0.5px solid ${C.border}`, cursor: 'pointer', minWidth: 0 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, background: typeof courseColor === 'function' ? courseColor(c, i) : C.rose }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                <div style={{ fontSize: 11.5, color: C.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[c.code, c.meets].filter(Boolean).join(' · ')}</div>
              </div>
              {c.source === 'shq' && <span title="From Semester HQ" style={{ fontSize: 10.5, color: C.accent, flexShrink: 0 }}>SHQ</span>}
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

/* ── Semester HQ import ───────────────────────────────────────────── */
const SchShqImport = () => {
  sch_useRefresh();
  const [read, setRead] = React.useState(null);
  const [error, setError] = React.useState('');
  const [fileName, setFileName] = React.useState('');
  const inputRef = React.useRef(null);
  const status = hub_read(SCH_SHQ_KEY, null);

  const pick = async e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setError(''); setRead(null); setFileName(file.name);
    if (file.size > 50 * 1024 * 1024) { setError('That file is too big to be a Semester HQ backup.'); return; }
    let data;
    try { data = JSON.parse(await file.text()); } catch (x) { setError('That file isn’t a Semester HQ backup (it isn’t JSON).'); return; }
    const r = sch_readBackup(data);
    if (!r.ok) { setError(r.error); return; }
    if (!r.courses.length && !r.assignments.length && !r.exams.length) { setError('That backup has no classes or assignments in it yet.'); return; }
    setRead(r);
  };

  const bringIn = () => {
    const courses = sch_list('nylaos_courses'), assigns = sch_list('nylaos_assignments');
    if (!courses || !assigns) { toast('Could not read your saved classes, so nothing was changed.', 'error', 4000); return; }
    const merged = sch_merge(read, courses, assigns);
    const counts = { classes: read.courses.length, assignments: read.assignments.length, exams: read.exams.length };
    if (!hub_write('nylaos_courses', merged.courses)) return;
    if (!hub_write('nylaos_assignments', merged.assignments)) return;
    hub_write(SCH_SHQ_KEY, { lastImport: new Date().toISOString(), counts, semester: read.semesterName || '' });
    try { window.dispatchEvent(new CustomEvent('nyla:data-changed', { detail: { keys: ['nylaos_courses', 'nylaos_assignments'], source: 'school' } })); } catch (x) {}
    toast(`Brought in ${counts.classes} classes, ${counts.assignments} assignments and ${counts.exams} exams 🎓`, 'success', 2600);
    setRead(null); setFileName('');
  };

  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  return (
    <div className="fade-in" style={{ maxWidth: 720 }}>
      <PageTitle subtitle="Your classes, assignments and exams, straight from your planner">Bring in from Semester HQ</PageTitle>
      <Card style={{ marginBottom: 14 }}>
        <SectionHeading>How it works</SectionHeading>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: C.text, lineHeight: 1.8 }}>
          <li>In Semester HQ, open <b>Settings › Data › Export backup</b>. It downloads one file.</li>
          <li>Choose that file here. You’ll see what’s in it before anything is saved.</li>
          <li>Do it again any time: classes and assignments update in place, and anything you added here by hand is left alone.</li>
        </ol>
        <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input ref={inputRef} type="file" onChange={pick} style={{ display: 'none' }} />
          <button onClick={() => inputRef.current && inputRef.current.click()} style={sch_btn(true)}>Choose backup file</button>
          {fileName && <span style={{ fontSize: 12, color: C.textLight, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{fileName}</span>}
        </div>
        {error && <div style={{ marginTop: 12, fontSize: 12.5, color: '#d05a5a' }}>{error}</div>}
      </Card>
      {read && (
        <Card style={{ marginBottom: 14, border: `1px solid ${C.rose}55` }}>
          <SectionHeading>{read.semesterName ? `${read.semesterName}` : 'Ready to bring in'}</SectionHeading>
          <div style={{ fontSize: 13.5, color: C.text, marginBottom: 10 }}>
            {n(read.courses.length, 'class', 'classes')}, {n(read.assignments.length, 'assignment', 'assignments')}, {n(read.exams.length, 'exam', 'exams')}
          </div>
          <div style={{ fontSize: 12, color: C.textLight, marginBottom: 12, lineHeight: 1.6 }}>
            {read.courses.slice(0, 8).map(c => c.code || c.name).join(' · ')}{read.courses.length > 8 ? ' …' : ''}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={bringIn} style={sch_btn(true)}>Bring in</button>
            <button onClick={() => { setRead(null); setFileName(''); }} style={sch_btn(false)}>Cancel</button>
          </div>
        </Card>
      )}
      {status && status.lastImport && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12.5, color: C.textLight }}>
            Last brought in {new Date(status.lastImport).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
            {status.counts ? ` · ${status.counts.classes || 0} classes, ${status.counts.assignments || 0} assignments, ${status.counts.exams || 0} exams` : ''}
          </div>
        </Card>
      )}
      <div style={{ fontSize: 12, color: C.textLight, lineHeight: 1.6, padding: '4px 4px' }}>
        Semester HQ doesn’t keep grades, so your GPA here comes from the grades you enter on the GPA page.
        A live link (always up to date) needs one small change on the Semester HQ server; ask Claude when you want it.
      </div>
    </div>
  );
};

const SchoolPanel = ({ sub }) => {
  if (sub === 'Classes') return <CourseList />;
  if (sub === 'Assignments & Exams') return <AssignmentTracker />;
  if (sub === 'GPA') return <GPACalculator />;
  if (sub === 'Syllabus') return <SyllabusUploader />;
  if (sub === 'Semester HQ') return <SchShqImport />;
  return <SchOverview />;
};
