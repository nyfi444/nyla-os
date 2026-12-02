// Turns vault notes into the graph the space view draws. Shared by the browser (reading the
// folder Nyla OS has linked) and tools/scan.mjs (reading the vault from disk on this Mac).
//   files: [{ path: '03 Projects/Plan.md', text, mtime (seconds), ctime? (seconds) }]
//   returns { notes: [{ name, path, planet, region, words, mtime, ctime }], links: [[a, b], ...] }

const base = p => p.split('/').pop();

// A note's own created/date frontmatter beats the file date, which iCloud resets on copy.
function createdFrom(text) {
  const fm = text.match(/^---\n([\s\S]*?)\n---/);
  const m = fm && fm[1].match(/^(?:created|date)\s*:\s*["']?(\d{4}-\d{2}-\d{2})/m);
  const t = m ? Date.parse(m[1] + 'T12:00:00') : NaN;
  return Number.isFinite(t) ? Math.round(t / 1000) : null;
}

export function buildGraph(files) {
  const byName = new Map(), byPath = new Map();
  const notes = files.map((f, i) => {
    const parts = f.path.split('/');
    const name = base(f.path).replace(/\.md$/i, '');
    byPath.set(f.path.replace(/\.md$/i, '').toLowerCase(), i);
    if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), i);
    return {
      name, path: f.path,
      planet: parts.length > 1 ? parts[0] : 'Loose notes',
      region: parts.length > 2 ? parts[1] : '',
      words: (f.text.match(/\S+/g) || []).length,
      mtime: f.mtime,
      ctime: createdFrom(f.text) ?? f.ctime ?? f.mtime,
    };
  });

  const edges = new Set();
  files.forEach((f, i) => {
    for (const m of f.text.matchAll(/\[\[([^\]|#^]+)(?:[#^][^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
      const target = m[1].trim().replace(/\.md$/i, '').toLowerCase();
      const j = byPath.get(target) ?? byName.get(base(target));
      if (j === undefined || j === i) continue;
      edges.add(i < j ? `${i},${j}` : `${j},${i}`);
    }
  });
  return { notes, links: [...edges].map(s => s.split(',').map(Number)) };
}

// Reads every note through Nyla OS's vault bridge (window.Vault in the parent page).
export async function readThroughBridge(V, onProgress) {
  const index = await V.index(true);
  const files = new Array(index.length);
  let done = 0;
  const queue = index.map((n, i) => [n, i]);
  const worker = async () => {
    for (let job; (job = queue.shift());) {
      const [n, i] = job;
      let text = '';
      try { text = await V.read(n.path); } catch (e) { /* unreadable note still shows, unlinked */ }
      files[i] = { path: n.path, text, mtime: Math.round((n.mtime || Date.now()) / 1000) };
      onProgress?.(++done, index.length);
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  return files;
}
