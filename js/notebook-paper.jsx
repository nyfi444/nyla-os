/* ── Notebook paper picker ────────────────────────────────────────────
   Four little paper swatches in a page's title bar: plain, lined, dots,
   grid. The choice is saved on the page (page.paper, see
   js/notebook-templates.js) and drawn by css/notebook-paper.css.

   Loads before the main app script: the top level only declares names.
   Every top-level name here starts with Nb / nb_. */

const NbPaperPicker = ({ value, onChange }) => (
  <div role="group" aria-label="Paper" style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
    {window.nylaNotebook.PAPERS.map(p => (
      <button key={p.id} type="button" onClick={() => onChange(p.id)} aria-pressed={value === p.id}
        aria-label={`${p.label} paper`} title={`${p.label} paper`}
        className={'nb-swatch nb-swatch-' + p.id + (value === p.id ? ' on' : '')} />
    ))}
  </div>
);
