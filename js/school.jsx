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
// Look: the shared hub kit in js/hub-ui.jsx — editorial, hairlines, ink buttons,
// no emoji (Nov 30 round 3). Exams are flagged with a small-caps tag, not an icon.
const sch_useRefresh = () => {
  const [, setN] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setN(n => n + 1);
    window.addEventListener('nyla-hub-changed', bump);
    window.addEventListener('nyla:data-changed', bump);
    return () => { window.removeEventListener('nyla-hub-changed', bump); window.removeEventListener('nyla:data-changed', bump); };
  }, []);
};

const sch_go = sub => window._navigateTo && window._navigateTo('school', sub);
const sch_ink = () => (hub_isDark() ? '#f0dce6' : (typeof HUB_INK !== 'undefined' ? HUB_INK : '#4a1f33'));
const sch_line = () => (hub_isDark() ? 'rgba(255,255,255,.08)' : C.border);
const sch_muted = () => (hub_isDark() ? C.textLight : '#8a6a78');
const SCH_LATE = '#9a3b3b';

const sch_btn = primary => ({
  padding: '8px 18px', borderRadius: 999, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 500, letterSpacing: .2,
  border: primary ? 'none' : `1px solid ${sch_ink()}33`, background: primary ? sch_ink() : 'transparent',
  color: primary ? (hub_isDark() ? '#2a1620' : '#fff8f4') : sch_ink(),
});

// A small-caps text tag (EXAM, SHQ…).
const SchTag = ({ children, color }) => (
  <span style={{ ...hub_label, fontSize: 9, letterSpacing: 1.3, padding: '2px 7px', borderRadius: 3, flexShrink: 0,
    color: color || hub_mood('school').a, border: `1px solid ${(color || hub_mood('school').a)}55` }}>{children}</span>
);

// "2 things due this week · exam Thursday"
const sch_stateLine = (deadlines, exams, today) => {
  const bits = [];
  if (deadlines.length) bits.push(`${deadlines.length} ${deadlines.length === 1 ? 'thing' : 'things'} due this week`);
  const ex = exams[0];
  if (ex) {
    const d = hub_diff(today, ex.dueDate);
    bits.push(d === 0 ? 'exam today' : d === 1 ? 'exam tomorrow' : d < 7 ? `exam ${hub_keyDate(ex.dueDate).toLocaleDateString('en-US', { weekday: 'long' })}` : `next exam ${hub_fmt(ex.dueDate)}`);
  }
  return bits.length ? bits.join(' · ') : 'A clear week. A good time to get ahead.';
};

const SchRow = ({ a, today, first }) => {
  const exam = sch_isExam(a);
  const late = a.dueDate < today;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0 10px 12px', minWidth: 0, borderTop: first ? 'none' : `1px solid ${sch_line()}`,
      borderLeft: `2px solid ${exam ? hub_mood('school').a : 'transparent'}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sch_cleanTitle(a.title)}</div>
        {a.course && <div style={{ fontSize: 11.5, color: sch_muted(), marginTop: 1 }}>{a.course}</div>}
      </div>
      {exam && <SchTag>Exam</SchTag>}
      <span style={{ fontSize: 12, color: late ? SCH_LATE : sch_muted(), flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{sch_dueWords(a.dueDate, today)}</span>
    </div>
  );
};

// Seven day columns; each shows how much is due, exams marked.
const SchWeek = ({ items, today }) => {
  const m = hub_mood('school');
  const days = Array.from({ length: 7 }, (_, i) => hub_addDays(today, i));
  const [pick, setPick] = React.useState(null);
  const shown = pick ? items.filter(a => a.dueDate === pick) : items;
  const ink = sch_ink();
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', marginBottom: 14, border: `1px solid ${sch_line()}`, borderRadius: 12, overflow: 'hidden' }}>
        {days.map((d, i) => {
          const due = items.filter(a => a.dueDate === d);
          const exam = due.some(sch_isExam);
          const on = pick === d;
          const dt = hub_keyDate(d);
          return (
            <button key={d} onClick={() => setPick(on ? null : d)} style={{ padding: '9px 2px 8px', cursor: 'pointer', fontFamily: 'inherit', minWidth: 0, border: 'none',
              borderLeft: i ? `1px solid ${sch_line()}` : 'none', background: on ? ink : 'transparent', color: on ? (hub_isDark() ? '#2a1620' : '#fff8f4') : ink }}>
              <div style={{ ...hub_label, fontSize: 9, letterSpacing: 1, opacity: .75 }}>{d === today ? 'Today' : SCH_DOW[dt.getDay()]}</div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 19, lineHeight: 1.25 }}>{dt.getDate()}</div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 3, minHeight: 6, marginTop: 2 }}>
                {exam ? <span style={{ width: 14, height: 2, background: on ? 'currentColor' : m.a }} />
                  : due.slice(0, 3).map((_, j) => <span key={j} style={{ width: 4, height: 4, borderRadius: 2, background: on ? 'currentColor' : `${ink}88` }} />)}
              </div>
            </button>
          );
        })}
      </div>
      {items.some(a => a.dueDate < today) && !pick && (
        <div style={{ ...hub_label, fontSize: 9.5, color: SCH_LATE, marginBottom: 6 }}>Includes overdue work</div>
      )}
      {shown.length ? shown.map((a, i) => <SchRow key={a.id} a={a} today={today} first={i === 0} />)
        : <div style={{ fontSize: 13, color: sch_muted(), padding: '6px 2px' }}>{pick ? 'Nothing due that day.' : 'Nothing due in the next seven days.'}</div>}
    </div>
  );
};

// Compact hero above the reused University pages.
// The University pages below each hero keep their own title row (its right side holds their
// buttons, e.g. "+ Add course"), so inside .sch-under only that row's title text is hidden:
// one title per page, the buttons stay.
const SCH_UNDER_CSS = '.sch-under > .fade-in > div:first-child:has(> div > div[style*="DM Serif"]) > div:first-child { display:none }'
  + ' .sch-under > .fade-in > div:first-child:has(> div > div[style*="DM Serif"]) { justify-content:flex-end }';
const SchHeader = ({ title, line, chips }) => <><style>{SCH_UNDER_CSS}</style><HubHero hub="school" compact eyebrow="School" title={title} line={line} chips={chips} /></>;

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
  const all = sch_list('nylaos_assignments') || [];
  const doneCount = all.filter(a => a && a.status === 'completed').length;
  const credits = courses.reduce((s, c) => s + (Number(c.credits) || 0), 0);
  const overdue = soon.filter(a => a.dueDate < today).length;
  return (
    <div className="fade-in" style={{ maxWidth: 1000 }}>
      <HubHero hub="school" eyebrow={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        title="School" line={sch_stateLine(deadlines, exams, today)}
        chips={[
          { text: `${courses.length} ${courses.length === 1 ? 'class' : 'classes'} · ${credits} credits`, onClick: () => sch_go('Classes') },
          overdue ? { text: `${overdue} overdue`, tone: SCH_LATE, onClick: () => sch_go('Assignments & Exams') } : null,
          exams[0] ? { text: `Next exam ${sch_dueWords(exams[0].dueDate, today)}`, onClick: () => sch_go('Assignments & Exams') } : null,
          g ? { text: `GPA ${g.gpa.toFixed(2)}`, onClick: () => sch_go('GPA') } : null,
          shq && shq.lastImport ? { text: `Semester HQ · ${hub_fmt(String(shq.lastImport).slice(0, 10))}`, onClick: () => sch_go('Semester HQ') } : null,
        ]}
        actions={[
          { label: 'From Semester HQ', primary: true, onClick: () => sch_go('Semester HQ') },
          { label: 'Add a class', onClick: () => sch_go('Classes') },
        ]} />
      <HubStats hub="school" items={[
        { label: 'Classes', value: courses.length, sub: `${credits} credits`, onClick: () => sch_go('Classes') },
        { label: 'Due in 7 days', value: deadlines.length, sub: overdue ? `${overdue} overdue` : 'Nothing overdue', onClick: () => sch_go('Assignments & Exams') },
        { label: 'Exams ahead', value: exams.length, sub: exams[0] ? `Next ${sch_dueWords(exams[0].dueDate, today)}` : 'None on the books' },
        { label: 'GPA', value: g ? g.gpa.toFixed(2) : '—', sub: g ? 'From the grades you entered here' : 'Add grades on the GPA page',
          pct: g ? Math.round(g.gpa / 4 * 100) : undefined, onClick: () => sch_go('GPA') },
        all.length ? { label: 'Done', value: doneCount, sub: `Of ${all.length} assignments`, pct: Math.round(doneCount / all.length * 100) } : null,
      ]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: 16, alignItems: 'start' }}>
        <HubSection hub="school" title="This week" sub="Choose a day to see what's due."
          right={<button onClick={() => sch_go('Assignments & Exams')} style={{ ...sch_btn(false), fontSize: 12, padding: '5px 12px' }}>All work</button>}>
          <SchWeek items={soon} today={today} />
        </HubSection>
        <HubSection hub="school" title="Exams ahead" sub={exams.length ? 'In date order.' : ''}>
          {exams.length ? exams.map((a, i) => <SchRow key={a.id} a={a} today={today} first={i === 0} />)
            : <div style={{ fontSize: 13, color: sch_muted() }}>No exams on the calendar.</div>}
        </HubSection>
        <HubSection hub="school" title="Classes" sub={courses.length ? `${credits} credits this semester` : ''}>
          {courses.length === 0 && <HubEmpty hub="school" title="No classes yet"
            text="Bring them in from Semester HQ, upload a syllabus, or add one by hand."
            starters={['From Semester HQ', 'Upload a syllabus', 'Add a class by hand']}
            onStarter={s => sch_go(s === 'Upload a syllabus' ? 'Syllabus' : s === 'From Semester HQ' ? 'Semester HQ' : 'Classes')} />}
          {courses.map((c, i) => {
            const col = typeof courseColor === 'function' ? courseColor(c, i) : sch_ink();
            return (
              <div key={c.id} onClick={() => sch_go('Classes')} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0 10px 12px', cursor: 'pointer', minWidth: 0,
                borderTop: i ? `1px solid ${sch_line()}` : 'none', borderLeft: `2px solid ${col}` }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                  <div style={{ fontSize: 11.5, color: sch_muted(), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[c.code, c.meets].filter(Boolean).join(' · ')}</div>
                </div>
                {c.source === 'shq' && <span title="From Semester HQ"><SchTag color={sch_muted()}>SHQ</SchTag></span>}
              </div>
            );
          })}
        </HubSection>
      </div>
    </div>
  );
};

/* ── Semester HQ import ───────────────────────────────────────────── */
const SchStep = ({ n, title, children, done, last }) => {
  const ink = sch_ink();
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0, paddingBottom: last ? 0 : 16, borderBottom: last ? 'none' : `1px solid ${sch_line()}` }}>
      <span style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', fontFamily: "'DM Serif Display',serif", fontSize: 14,
        background: done ? ink : 'transparent', color: done ? (hub_isDark() ? '#2a1620' : '#fff8f4') : ink, border: `1px solid ${ink}55` }}>
        {done ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg> : n}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, color: ink, marginBottom: 3 }}>{title}</div>
        <div style={{ fontSize: 13, color: sch_muted(), lineHeight: 1.65 }}>{children}</div>
      </div>
    </div>
  );
};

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
    toast(`Brought in ${counts.classes} classes, ${counts.assignments} assignments and ${counts.exams} exams`, 'success', 2600);
    setRead(null); setFileName('');
  };

  const last = status && status.lastImport
    ? new Date(status.lastImport).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  return (
    <div className="fade-in" style={{ maxWidth: 760 }}>
      <HubHero hub="school" eyebrow="School · Semester HQ" title="Bring in from Semester HQ"
        line="Your classes, assignments and exams, straight from your planner."
        chips={[last ? { text: `Last brought in ${last}` } : { text: 'Nothing brought in yet' },
          status && status.counts ? { text: `${status.counts.classes || 0} classes · ${status.counts.assignments || 0} assignments · ${status.counts.exams || 0} exams` } : null]} />
      <HubSection hub="school" title="Three steps" sub="Nothing is saved until you say so.">
        <div style={{ display: 'grid', gap: 16 }}>
          <SchStep n={1} title="Export from Semester HQ" done={!!fileName}>
            In Semester HQ, open <b>Settings › Data › Export backup</b>. It downloads one file.
          </SchStep>
          <SchStep n={2} title="Choose the file" done={!!read}>
            You’ll see what’s in it before anything is saved.
            <div style={{ marginTop: 10, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', minWidth: 0 }}>
              <input ref={inputRef} type="file" onChange={pick} style={{ display: 'none' }} />
              <button onClick={() => inputRef.current && inputRef.current.click()} style={sch_btn(true)}>Choose backup file</button>
              {fileName && <span style={{ fontSize: 12, color: sch_muted(), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%', minWidth: 0 }}>{fileName}</span>}
            </div>
            {error && <div style={{ marginTop: 10, fontSize: 12.5, color: SCH_LATE }}>{error}</div>}
          </SchStep>
          <SchStep n={3} title="Bring it in" last>
            Do it again any time: classes and assignments update in place, and anything you added here by hand is left alone.
          </SchStep>
        </div>
      </HubSection>
      {read && (
        <HubSection hub="school" title={read.semesterName || 'Ready to bring in'} sub="What’s in the file">
          <HubStats hub="school" items={[
            { label: 'Classes', value: read.courses.length },
            { label: 'Assignments', value: read.assignments.length },
            { label: 'Exams', value: read.exams.length },
          ]} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
            {read.courses.slice(0, 10).map(c => <SchTag key={c.id} color={sch_ink()}>{c.code || c.name}</SchTag>)}
            {read.courses.length > 10 && <SchTag color={sch_muted()}>{`+${read.courses.length - 10} more`}</SchTag>}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={bringIn} style={sch_btn(true)}>Bring in</button>
            <button onClick={() => { setRead(null); setFileName(''); }} style={sch_btn(false)}>Cancel</button>
          </div>
        </HubSection>
      )}
      <div style={{ fontSize: 12, color: sch_muted(), lineHeight: 1.65, padding: '4px 4px' }}>
        Semester HQ doesn’t keep grades, so your GPA here comes from the grades you enter on the GPA page.
        A live link (always up to date) needs one small change on the Semester HQ server; ask Claude when you want it.
      </div>
    </div>
  );
};

const SchoolPanel = ({ sub }) => {
  const today = hub_today();
  if (sub === 'Classes') {
    const cs = sch_list('nylaos_courses') || [];
    return <div className="fade-in sch-under"><SchHeader title="Classes" line="Every class, its time and its room." chips={[{ text: `${cs.length} ${cs.length === 1 ? 'class' : 'classes'}` }, { text: 'From Semester HQ', onClick: () => sch_go('Semester HQ') }]} /><CourseList /></div>;
  }
  if (sub === 'Assignments & Exams') {
    const soon = sch_upcoming(7, today);
    return <div className="fade-in sch-under"><SchHeader title="Assignments & Exams" line={sch_stateLine(soon.filter(a => !sch_isExam(a)), sch_open().filter(sch_isExam).filter(a => a.dueDate >= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate)), today)} /><AssignmentTracker /></div>;
  }
  if (sub === 'GPA') {
    const g = sch_gpa();
    return <div className="fade-in sch-under"><SchHeader title="GPA" line="From the grades you enter here. Semester HQ doesn’t keep grades." chips={g ? [{ text: `${g.gpa.toFixed(2)} · ${g.credits} credits` }] : []} /><GPACalculator /></div>;
  }
  if (sub === 'Syllabus') return <div className="fade-in sch-under"><SchHeader title="Syllabus" line="Paste or upload a syllabus, and the dates fill themselves in." /><SyllabusUploader /></div>;
  if (sub === 'Semester HQ') return <SchShqImport />;
  return <SchOverview />;
};
