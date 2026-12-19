/* ── Notebook templates ──────────────────────────────────────────────
   The pages "New from template" makes. Moved out of nyla-os.html on
   Dec 18 2026 (no change to the pages). templates(date) gives each
   template's HTML for that day.

   Paper (Dec 18 2026): each page can be plain, lined, dots or grid, saved
   as page.paper. css/notebook-paper.css draws it; js/notebook-paper.jsx is
   the picker. The Daily Page is a planner page inspired by Nyla's candle
   photo, in her own words, and opens on lined paper.

   Global: window.nylaNotebook only. */
(function (root) {
  const templates = (date) => {
    const d = date instanceof Date ? date : new Date();
    return {
    'Meeting Notes': `<h2>Meeting Notes</h2><p><strong>Date:</strong> ${d.toLocaleDateString()}</p><p><strong>Attendees:</strong></p><ul><li></li></ul><h3>Agenda</h3><ul><li></li></ul><h3>Discussion</h3><p><br></p><h3>Action Items</h3><ul><li></li></ul>`,
    'Business Idea': `<h2>Business Idea</h2><h3>Concept</h3><p><br></p><h3>Target Audience</h3><p><br></p><h3>Revenue Model</h3><p><br></p><h3>Competitive Advantage</h3><p><br></p><h3>Next Steps</h3><ul><li></li></ul>`,
    'Daily Journal': `<h2>${d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</h2><h3>How I'm Feeling</h3><p><br></p><h3>Wins Today</h3><ul><li></li></ul><h3>Challenges</h3><p><br></p><h3>Gratitude</h3><ul><li></li></ul><h3>Tomorrow's Intention</h3><p><br></p>`,
    'Course Notes': `<h2>Course Notes</h2><p><strong>Course:</strong></p><p><strong>Date:</strong> ${d.toLocaleDateString()}</p><h3>Key Concepts</h3><ul><li></li></ul><h3>Notes</h3><p><br></p><h3>Questions</h3><ul><li></li></ul><h3>Summary</h3><p><br></p>`,
    'Project Plan': `<h2>Project Plan</h2><h3>Objective</h3><p><br></p><h3>Timeline</h3><ul><li><strong>Phase 1:</strong></li><li><strong>Phase 2:</strong></li><li><strong>Phase 3:</strong></li></ul><h3>Resources Needed</h3><ul><li></li></ul><h3>Success Metrics</h3><p><br></p>`,
    'Weekly Review': `<h2>Weekly Review</h2><p><strong>Week of:</strong> ${d.toLocaleDateString()}</p><h3>Wins This Week</h3><ul><li></li></ul><h3>What Didn't Work</h3><ul><li></li></ul><h3>What I'm Avoiding</h3><p><br></p><h3>Next Week's #1 Priority</h3><p><br></p><h3>Energy Check</h3><p>How am I feeling? What do I need more/less of?</p>`,
    'Scripting': `<h2>My Dream Life ✦</h2><p><em>Write in present tense as if it's already real...</em></p><p><br></p><p>I wake up in...</p><p>My morning looks like...</p><p>My business is...</p><p>I feel...</p><p>My relationships are...</p><p>My bank account shows...</p><p>I am so grateful for...</p>`,
    'Brain Dump': `<h2>Brain Dump</h2><p><em>Get everything out of your head. No filter, no structure, just dump.</em></p><p><br></p><p><br></p><p><br></p><hr/><h3>After dumping — sort into:</h3><ul><li><strong>Tasks:</strong></li><li><strong>Ideas:</strong></li><li><strong>Worries to release:</strong></li><li><strong>Things to research:</strong></li></ul>`,
    'Content Ideas': `<h2>Content Ideas</h2><h3>Instagram</h3><ul><li></li></ul><h3>TikTok</h3><ul><li></li></ul><h3>Blog / Long-form</h3><ul><li></li></ul><h3>Captions / Hooks</h3><p><br></p><h3>Content Pillars</h3><ul><li>Educational:</li><li>Inspirational:</li><li>Behind the scenes:</li><li>Promotional:</li></ul>`,
    'Book Notes': `<h2>Book Notes</h2><p><strong>Title:</strong></p><p><strong>Author:</strong></p><p><strong>Rating:</strong> /10</p><h3>Key Ideas</h3><ul><li></li></ul><h3>Favorite Quotes</h3><blockquote><p></p></blockquote><h3>How This Applies to My Life</h3><p><br></p><h3>Action Items</h3><ul><li></li></ul>`,
    'Letter to Future Self': `<h2>Dear Future Nyla,</h2><p><em>${d.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}</em></p><p><br></p><p>Right now I'm feeling...</p><p>I'm working on...</p><p>I'm dreaming about...</p><p>I hope by the time you read this...</p><p>Don't forget...</p><p><br></p><p>With love,</p><p>Present You ✦</p>`,
    'Shadow Work': `<h2>Shadow Work</h2><p><em>${d.toLocaleDateString()}</em></p><h3>What triggered me today?</h3><p><br></p><h3>What pattern does this remind me of?</h3><p><br></p><h3>What am I afraid of underneath this?</h3><p><br></p><h3>What would my highest self say?</h3><p><br></p><h3>Affirmation to release this:</h3><p><br></p>`,
  };
  };
  const PAPERS = [
    { id: 'plain', label: 'Plain' },
    { id: 'lined', label: 'Lined' },
    { id: 'dots', label: 'Dots' },
    { id: 'grid', label: 'Grid' },
  ];
  const paperOf = page => (page && PAPERS.some(p => p.id === page.paper) ? page.paper : 'plain');
  const TEMPLATE_PAPER = { 'Daily Page': 'lined' };
  const paperForTemplate = name => TEMPLATE_PAPER[name] || 'plain';

  // One line per hour, 8 am to 9 pm.
  const hours = () => Array.from({ length: 14 }, (_, i) => {
    const h = 8 + i, label = (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
    return `<p><span class="nb-time">${label}</span>&nbsp;</p>`;
  }).join('');

  const dailyPage = d => `<h2>${d.toLocaleDateString('en-US', { weekday: 'long' })}</h2>`
    + `<p><span class="nb-time">${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span></p>`
    + `<h3>Today I am focused on</h3><p><br></p>`
    + `<h3>Big three</h3><ol><li></li><li></li><li></li></ol>`
    + `<h3>Move my body</h3><p><br></p>`
    + `<h3>Take care of me</h3><p><br></p>`
    + `<h3>Schedule</h3>${hours()}`
    + `<h3>To do</h3><ul><li></li><li></li><li></li></ul>`
    + `<h3>If there's time</h3><ul><li></li></ul>`
    + `<h3>Little reminders</h3><p><br></p>`
    + `<h3>Tonight I'm grateful for</h3><p><br></p>`;

  const withDaily = date => {
    const d = date instanceof Date ? date : new Date();
    return { 'Daily Page': dailyPage(d), ...templates(d) };
  };

  // What the Daily Note button makes: today's Daily Page on lined paper,
  // named by her local date (the old code used the UTC date, which turned
  // over to tomorrow in the evening).
  const dailyNote = date => {
    const d = date instanceof Date ? date : new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { name: `Daily · ${key}`, content: dailyPage(d), paper: 'lined' };
  };

  root.nylaNotebook = Object.assign(root.nylaNotebook || {}, { templates: withDaily, dailyNote, PAPERS, paperOf, paperForTemplate });
})(typeof window !== 'undefined' ? window : globalThis);
