/* ── Internships › Apply Kit (Dec 19, 2026) ────────────────────────────
   What she reuses every time she applies, ready to copy: links (resume,
   LinkedIn, portfolio), the short facts forms ask for, a two-line pitch,
   a base cover letter, and her answers to the questions interviews always
   ask. Also the weekly goal for how many applications to send, which the
   Internships page counts against.

   "Draft a cover letter" sends the kit and one posting she pastes in to
   Claude through the app's own proxy (callClaude), and shows a draft to
   edit and copy. Nothing is sent anywhere else and nothing is applied for.

   Storage
     nylaos_internship_kit  { links:{ resume, linkedin, portfolio },
                              facts:{ school, major, grad, where },
                              pitch, letter, weekly (number, default 3),
                              answers:[{ id, q, a }] }

   Exports: InternKit({ list }), ink_weeklyTarget(), ink_read()
   Loads before the main app script: the top level only declares names.
   Every top-level name starts with ink_ / INK_ / Ink. */

const INK_KEY = 'nylaos_internship_kit';
const INK_QUESTIONS = ['Tell me about yourself.', 'Why this company?', 'Tell me about a time you led something.', 'A time something went wrong, and what you did.', 'Why should we pick you?'];
const ink_blank = () => ({ links: { resume: '', linkedin: '', portfolio: '' }, facts: { school: '', major: '', grad: '', where: '' }, pitch: '', letter: '', weekly: 3,
  answers: INK_QUESTIONS.map((q, i) => ({ id: 'q' + i, q, a: '' })) });
const ink_read = () => {
  const b = ink_blank();
  try {
    const v = JSON.parse(localStorage.getItem(INK_KEY) || 'null');
    if (!v || typeof v !== 'object') return b;
    return { ...b, ...v, links: { ...b.links, ...(v.links || {}) }, facts: { ...b.facts, ...(v.facts || {}) },
      answers: Array.isArray(v.answers) ? v.answers.filter(x => x && x.q != null) : b.answers };
  } catch (e) { return b; }
};
const ink_weeklyTarget = () => { const n = +ink_read().weekly; return n >= 1 && n <= 30 ? Math.round(n) : 3; };
const ink_copy = async (text, what) => {
  try { await navigator.clipboard.writeText(String(text || '')); toast(`${what} copied`, 'success', 1200); }
  catch (e) { toast('Could not copy. Select the text and copy it instead.', 'info', 2500); }
};

// Declared at the top level (not inside InternKit) so the text boxes in it keep focus while typing.
const InkBox = ({ title, sub, right, children }) => (
  <Card style={{ marginBottom: 14 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: sub ? 2 : 10 }}>
      <SectionHeading>{title}</SectionHeading>{right}
    </div>
    {sub && <div style={{ fontSize: 12, color: C.textLight, margin: '-6px 0 12px' }}>{sub}</div>}
    {children}
  </Card>
);

const InternKit = ({ list = [] }) => {
  const isMobile = useIsMobile();
  const [kit, setKit] = useState(ink_read);
  const [pick, setPick] = useState('');
  const [posting, setPosting] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const save = (next) => { setKit(next); try { localStorage.setItem(INK_KEY, JSON.stringify(next)); } catch (e) {} };
  const set = (path, v) => {
    const next = { ...kit };
    if (path.includes('.')) { const [a, b] = path.split('.'); next[a] = { ...kit[a], [b]: v }; } else next[path] = v;
    save(next);
  };
  const setAnswer = (id, patch) => save({ ...kit, answers: kit.answers.map(x => x.id === id ? { ...x, ...patch } : x) });
  const addQuestion = () => save({ ...kit, answers: [...kit.answers, { id: 'q' + Date.now(), q: '', a: '' }] });
  const apps = list.filter(o => !o.archived && (o.type === 'Internship' || o.type === 'Fellowship'));
  const app = apps.find(o => String(o.id) === pick);

  const field = { width: '100%', padding: '9px 12px', borderRadius: 10, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13.5, fontFamily: 'inherit', boxSizing: 'border-box' };
  const label = { fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: C.textLight, marginBottom: 5, display: 'block' };
  const copyBtn = (text, what) => <LinkBtn onClick={() => ink_copy(text, what)}>Copy</LinkBtn>;

  const drafting = async () => {
    if (!posting.trim() && !app) { toast('Pick an application or paste the posting first', 'info', 2200); return; }
    setBusy(true); setDraft('');
    try {
      const about = [kit.facts.school && `School: ${kit.facts.school}`, kit.facts.major && `Major: ${kit.facts.major}`, kit.facts.grad && `Graduating: ${kit.facts.grad}`].filter(Boolean).join('\n');
      const reply = await callClaude({
        system: 'You write cover letters for a 21-year-old entrepreneurship student who runs her own ventures. Warm, direct, specific, grown-up. Short sentences, active voice. No em dashes, no clichés like "I am writing to express", no emoji. 250 words or fewer. Plain text, no placeholders in brackets.',
        messages: [{ role: 'user', content: `About me:\n${about || '(not filled in)'}\n\nMy pitch:\n${kit.pitch || '(not filled in)'}\n\nMy base cover letter:\n${kit.letter || '(none yet)'}\n\nThe role: ${app ? `${app.title}${app.org ? ` at ${app.org}` : ''}` : '(see posting)'}\n\nThe posting:\n${posting.slice(0, 6000) || '(not pasted)'}\n\nWrite the cover letter for this role.` }],
        maxTokens: 1200,
      });
      setDraft(typeof hub_plain === 'function' ? reply.trim() : reply);
    } catch (e) { toast(e.message || 'Could not reach Claude right now.', 'error', 3500); }
    setBusy(false);
  };
  const keepDraft = () => {
    if (!app || !draft) return;
    if (rad_patch(app.id, { notes: `${app.notes ? app.notes + '\n\n' : ''}Cover letter draft:\n${draft}`, steps: { ...(app.steps || {}), cover: true } })) toast('Saved to the application', 'success', 1400);
  };

  const two = { display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0,1fr))', gap: 12 };

  return (
    <div>
      <InkBox title="Your weekly goal" sub="How many applications to send each week. The Internships page counts them.">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={() => set('weekly', Math.max(1, ink_weeklyTarget() - 1))} aria-label="One fewer" style={{ width: 32, height: 32, borderRadius: '50%', border: `1px solid ${C.border}`, background: C.card, cursor: 'pointer', color: C.text }}>−</button>
          <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 30, minWidth: 34, textAlign: 'center', color: C.rose }}>{ink_weeklyTarget()}</span>
          <button onClick={() => set('weekly', Math.min(30, ink_weeklyTarget() + 1))} aria-label="One more" style={{ width: 32, height: 32, borderRadius: '50%', border: `1px solid ${C.border}`, background: C.card, cursor: 'pointer', color: C.text }}>+</button>
          <span style={{ fontSize: 13, color: C.textLight }}>a week</span>
        </div>
      </InkBox>

      <InkBox title="Links" sub="Paste each once. Copy it into any form.">
        <div style={{ display: 'grid', gap: 10 }}>
          {[['resume', 'Resume (a share link)'], ['linkedin', 'LinkedIn'], ['portfolio', 'Portfolio or site']].map(([k, l]) => (
            <div key={k} style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '170px minmax(0,1fr) 50px', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: 12.5, color: C.text }}>{l}</span>
              <input value={kit.links[k]} onChange={e => set(`links.${k}`, e.target.value)} placeholder="https://" style={field} />
              {kit.links[k] ? copyBtn(kit.links[k], l) : <span />}
            </div>
          ))}
        </div>
      </InkBox>

      <InkBox title="The short facts" sub="What every application form asks.">
        <div style={two}>
          {[['school', 'School'], ['major', 'Major'], ['grad', 'Graduation (month and year)'], ['where', 'Where you can work (cities, remote)']].map(([k, l]) => (
            <div key={k}><span style={label}>{l}</span><input value={kit.facts[k]} onChange={e => set(`facts.${k}`, e.target.value)} style={field} /></div>
          ))}
        </div>
      </InkBox>

      <div style={two}>
        <InkBox title="Your pitch" sub="Two lines: who you are and what you bring." right={kit.pitch ? copyBtn(kit.pitch, 'Pitch') : null}>
          <TextArea value={kit.pitch} onChange={e => set('pitch', e.target.value)} height={110} placeholder="I'm an entrepreneurship student who builds and runs..." />
        </InkBox>
        <InkBox title="Base cover letter" sub="The version you tailor. Claude starts from it." right={kit.letter ? copyBtn(kit.letter, 'Cover letter') : null}>
          <TextArea value={kit.letter} onChange={e => set('letter', e.target.value)} height={110} placeholder="Your best cover letter so far" />
        </InkBox>
      </div>

      <InkBox title="Draft a cover letter" sub="Pick the application and paste the posting. Claude writes a draft from your kit; you edit it and copy it.">
        <div style={{ display: 'grid', gap: 10 }}>
          <select value={pick} onChange={e => setPick(e.target.value)} style={field} aria-label="Application">
            <option value="">{apps.length ? 'Choose an application' : 'No internships added yet'}</option>
            {apps.map(o => <option key={o.id} value={String(o.id)}>{o.title}{o.org ? ` at ${o.org}` : ''}</option>)}
          </select>
          <TextArea value={posting} onChange={e => setPosting(e.target.value)} height={90} placeholder="Paste the job posting here" />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={drafting} disabled={busy} style={{ border: 'none', background: C.rose, color: '#fff', borderRadius: 999, padding: '8px 16px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', opacity: busy ? .6 : 1 }}>{busy ? 'Writing…' : draft ? 'Write another' : 'Write a draft'}</button>
          </div>
          {draft && <>
            <TextArea value={draft} onChange={e => setDraft(e.target.value)} height={240} />
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              {copyBtn(draft, 'Draft')}
              {app && <LinkBtn onClick={keepDraft}>Save to the application</LinkBtn>}
            </div>
          </>}
        </div>
      </InkBox>

      <InkBox title="Interview answers" sub="Write each once, out loud in your own words. Read them before every interview." right={<LinkBtn onClick={addQuestion}>Add a question</LinkBtn>}>
        <div style={{ display: 'grid', gap: 14 }}>
          {kit.answers.map(x => (
            <div key={x.id}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input value={x.q} onChange={e => setAnswer(x.id, { q: e.target.value })} placeholder="The question" style={{ ...field, border: 'none', padding: '4px 0', fontFamily: "'DM Serif Display',serif", fontSize: 16, background: 'transparent' }} />
                {x.a ? copyBtn(x.a, 'Answer') : null}
              </div>
              <TextArea value={x.a} onChange={e => setAnswer(x.id, { a: e.target.value })} height={70} placeholder="Your answer" />
            </div>
          ))}
        </div>
      </InkBox>
    </div>
  );
};
