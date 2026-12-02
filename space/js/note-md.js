// Markdown → HTML for reading a note inside the space view.
// Same safety rule as Nyla OS's vaultMdToHtml: everything is escaped, quotes included, before
// any tag is made, and only http(s) links survive. [[Wiki links]] become buttons carrying the
// target name in data-note, so the page can fly to that note.

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function inline(s) {
  const links = [];
  const marked = String(s).replace(/\u0000/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/!\[\[[^\]]*\]\]/g, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s"'<>()]+)\)/g, (m, label, url) => { links.push({ label, url }); return `\u0000${links.length - 1}\u0000`; });
  return esc(marked)
    .replace(/\[\[([^\]|#^]+)(?:[#^][^\]|]*)?(?:\|([^\]]+))?\]\]/g, (m, target, label) =>
      `<button class="wl" data-note="${target.trim()}">${label || target}</button>`)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+?)\*/g, '$1<em>$2</em>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/==(.+?)==/g, '<mark>$1</mark>')
    .replace(/`([^`]+?)`/g, '<code>$1</code>')
    .replace(/\u0000(\d+)\u0000/g, (m, i) => { const l = links[+i]; return l ? `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>` : ''; });
}

export function noteToHtml(text) {
  let body = String(text || '').replace(/\r\n/g, '\n');
  const fm = body.match(/^---\n[\s\S]*?\n---\n?/);
  if (fm) body = body.slice(fm[0].length);
  const out = [];
  let list = null, code = false, table = [], para = [];
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
  const flushTable = () => {
    if (!table.length) return;
    const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    const rows = table.slice(table[1] && /^[\s|:-]+$/.test(table[1]) ? 2 : 1).map(cells);
    out.push(`<table><thead><tr>${cells(table[0]).map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    table = [];
  };
  const flush = () => { flushPara(); flushTable(); closeList(); };

  for (const line of body.split('\n')) {
    const t = line.trim();
    if (t.startsWith('```')) { flush(); out.push(code ? '</code></pre>' : '<pre><code>'); code = !code; continue; }
    if (code) { out.push(esc(line) + '\n'); continue; }
    if (t.startsWith('|') && t.endsWith('|')) { flushPara(); closeList(); table.push(t); continue; }
    flushTable();
    if (!t) { flushPara(); closeList(); continue; }
    if (/^#{1,6} /.test(t)) { flush(); const n = t.match(/^#+/)[0].length; out.push(`<h${Math.min(n + 2, 6)}>${inline(t.replace(/^#+ /, ''))}</h${Math.min(n + 2, 6)}>`); continue; }
    if (/^(---|\*\*\*)$/.test(t)) { flush(); out.push('<hr>'); continue; }
    if (t.startsWith('>')) { flush(); out.push(`<blockquote>${inline(t.replace(/^>\s?/, '').replace(/^\[!\w+\]\s*/, ''))}</blockquote>`); continue; }
    const task = t.match(/^[-*] \[([ xX])\] (.*)$/);
    const bullet = t.match(/^[-*+] (.*)$/), num = t.match(/^\d+[.)] (.*)$/);
    if (task || bullet || num) {
      flushPara();
      const kind = num ? 'ol' : 'ul';
      if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
      if (task) out.push(`<li class="task${task[1] !== ' ' ? ' done' : ''}">${inline(task[2])}</li>`);
      else out.push(`<li>${inline((num || bullet)[1])}</li>`);
      continue;
    }
    closeList();
    para.push(t);
  }
  flush();
  if (code) out.push('</code></pre>');
  return out.join('');
}
