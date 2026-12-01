// Overlay: greeting, search, planet list, note card, dock and replay chip.
import { createSpace } from './space.js';
import { buildGraph, readThroughBridge } from './graph.js';
import { noteToHtml } from './note-md.js';

// Where the notes come from, in order:
// 1. Inside Nyla OS: the vault folder linked in Second Brain (window.Vault in the parent page).
// 2. On its own on this Mac: data/vault.js from scan.mjs (git-ignored, never published).
const $e = id => document.getElementById(id);
let bridge = null;   // window.Vault in Nyla OS, for reading a note fresh when it is opened
const say = (text, btn, onClick) => {
  $e('empty').hidden = false; $e('emptyText').textContent = text;
  const b = $e('emptyBtn'); b.hidden = !btn; b.textContent = btn || ''; b.onclick = onClick || null;
};

async function load() {
  let V = null;
  try { V = window.parent !== window ? window.parent.Vault : null; } catch (e) { /* not same-origin */ }
  if (V && V.linked()) {
    if (!await V.ready()) {
      say(`Your browser needs permission again for "${V.name}".`, 'Reconnect', async () => { if (await V.ready(true)) load(); });
      return;
    }
    say('Reading your vault…');
    const files = await readThroughBridge(V, (n, total) => { if (n % 50 === 0 || n === total) say(`Reading your vault… ${n} of ${total} notes`); });
    bridge = V;
    // Note text stays in this page's memory only, for the reader; it is never stored.
    return { vault: V.name, ...buildGraph(files), texts: files.map(f => f.text) };
  }
  if (V) { say('Link your Obsidian vault in Second Brain first, then come back here.'); return; }
  await new Promise(res => { const s = document.createElement('script'); s.src = 'data/vault.js'; s.onload = s.onerror = res; document.head.appendChild(s); });
  if (window.VAULT) return window.VAULT;
  say('No notes to show. Open this inside Nyla OS (Second Brain → Space), or run node scan.mjs in this folder.');
}

load().then(data => {
  if (!data) return;
  if (!data.notes.length) { say('Your vault has no notes yet.'); return; }
  $e('empty').hidden = true;
  start(data);
}).catch(e => say('Could not read the vault: ' + (e.message || e)));

function start(data) {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => n.toLocaleString('en-US');

  const now = new Date(), h = now.getHours();
  $('date').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  $('greet').innerHTML = `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, <em>Nyla.</em>`;

  const tip = $('tip'), card = $('card'), chip = $('chip');
  const space = createSpace($('space'), $('labels'), data, {
    onHover(hit, x, y) {
      if (hit.note == null && hit.planet == null) { tip.hidden = true; return; }
      tip.hidden = false; tip.style.left = x + 'px'; tip.style.top = y + 'px';
      if (hit.note != null) { const n = data.notes[hit.note]; tip.innerHTML = `${esc(n.name)}<small>${esc(n.path.split('/').slice(0, -1).join(' / ') || 'Vault root')}</small>`; }
      else { const p = space.planets[hit.planet]; tip.innerHTML = `${esc(p.label)}<small>${p.idx.length} notes · click to visit</small>`; }
    },
    onSelect: showCard,
    onPlanet(pi) { markPlanet(pi); card.hidden = true; document.body.classList.remove('reading'); showing = -1; },
  });

  const week = Date.now() / 1000 - 7 * 86400;
  const fresh = data.notes.filter(n => n.mtime > week).length;
  $('stats').innerHTML = [
    [fmt(data.notes.length), 'notes'], [fmt(data.links.length), 'links'],
    [space.planets.length, 'planets'], [fmt(fresh), 'touched this week'],
  ].map(([v, l]) => `<span><b>${v}</b> ${l}</span>`).join('');

  // Planet list
  const legend = $('legend');
  const pBtns = space.planets.map((p, pi) => {
    const b = document.createElement('button');
    b.innerHTML = `<span class="dot" style="color:${p.pal[2]}"></span>${esc(p.label)}<small>${p.idx.length}</small>`;
    b.onclick = () => space.flyToPlanet(pi); legend.appendChild(b); return b;
  });
  const markPlanet = pi => pBtns.forEach((b, k) => b.classList.toggle('on', k === pi));

  // Note reader: click a note and it opens here, readable, with its links clickable.
  const obsidianUrl = n => `obsidian://open?vault=${encodeURIComponent(data.vault)}&file=${encodeURIComponent(n.path.replace(/\.md$/, ''))}`;
  const byName = new Map();
  data.notes.forEach((n, i) => { const k = n.name.toLowerCase(); if (!byName.has(k)) byName.set(k, i); byName.set(n.path.replace(/\.md$/, '').toLowerCase(), i); });
  const findNote = name => byName.get(name.toLowerCase()) ?? byName.get(name.toLowerCase().split('/').pop());
  async function readText(i) {
    if (bridge) { try { return await bridge.read(data.notes[i].path); } catch (e) { /* fall back to the copy read at open */ } }
    return data.texts ? data.texts[i] : null;
  }
  let showing = -1;
  function closeCard() { card.hidden = true; document.body.classList.remove('reading'); showing = -1; space.deselect(); }
  async function showCard(i) {
    const n = data.notes[i], nb = space.neighbors[i];
    showing = i;
    markPlanet(space.planetOf[i]);
    document.body.classList.add('reading');
    const edited = new Date(n.mtime * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    card.innerHTML = `<button class="x" aria-label="Close">×</button>
      <div class="cap">${esc(n.path.split('/').slice(0, -1).join(' / ') || 'Vault root')}</div>
      <h2>${esc(n.name)}</h2>
      <div class="meta"><span>${fmt(n.words)} words</span><span>${nb.length} links</span><span>edited ${edited}</span></div>
      <a class="open" href="${obsidianUrl(n)}">Open in Obsidian ↗</a>
      <article class="note"><p class="muted">Opening…</p></article>
      ${nb.length ? `<div class="cap linked">Linked notes</div><ul>${nb.slice(0, 60).map(j => `<li data-i="${j}"><span class="dot" style="color:${space.colorOf(j)}"></span>${esc(data.notes[j].name)}</li>`).join('')}</ul>` : ''}`;
    card.hidden = false; card.scrollTop = 0;
    card.querySelector('.x').onclick = closeCard;
    card.querySelectorAll('li[data-i]').forEach(li => li.onclick = () => selectNote(+li.dataset.i));
    const text = await readText(i);
    if (showing !== i) return;   // she clicked another note while this one was loading
    const art = card.querySelector('.note');
    art.innerHTML = text == null ? '<p class="muted">Open this inside Nyla OS to read notes here.</p>'
      : text.trim() ? noteToHtml(text) : '<p class="muted">This note is empty.</p>';
    art.querySelectorAll('button.wl').forEach(b => {
      const j = findNote(b.dataset.note);
      if (j == null) { b.classList.add('missing'); b.title = 'No note with this name yet'; return; }
      b.onclick = () => selectNote(j);
    });
  }
  function selectNote(i) { space.select(i); showCard(i); }

  // Search
  const q = $('q'), results = $('results');
  let matches = [], cursor = 0;
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    if (!s) { matches = []; results.innerHTML = ''; space.setFilter(null); return; }
    matches = data.notes.map((n, i) => [n, i]).filter(([n]) => n.name.toLowerCase().includes(s) || n.path.toLowerCase().includes(s))
      .sort((a, b) => (a[0].name.toLowerCase().startsWith(s) ? -1 : 0) - (b[0].name.toLowerCase().startsWith(s) ? -1 : 0) || space.deg[b[1]] - space.deg[a[1]])
      .map(([, i]) => i);
    space.setFilter(new Set(matches)); cursor = 0; drawResults();
  });
  function drawResults() {
    results.innerHTML = matches.slice(0, 8).map((i, k) => `<li data-i="${i}" class="${k === cursor ? 'on' : ''}">
      <span class="dot" style="color:${space.colorOf(i)}"></span>${esc(data.notes[i].name)}<small>${esc(data.notes[i].planet.replace(/^\d+\s+/, ''))}</small></li>`).join('')
      + (matches.length > 8 ? `<li style="color:var(--faint);cursor:default">+ ${matches.length - 8} more lit up in space</li>` : '');
    results.querySelectorAll('li[data-i]').forEach(li => li.onclick = () => { selectNote(+li.dataset.i); results.innerHTML = ''; });
  }
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { cursor = Math.max(0, Math.min(Math.min(7, matches.length - 1), cursor + (e.key === 'ArrowDown' ? 1 : -1))); drawResults(); e.preventDefault(); }
    if (e.key === 'Enter' && matches.length) { selectNote(matches[cursor]); results.innerHTML = ''; q.blur(); }
    if (e.key === 'Escape') { q.value = ''; q.dispatchEvent(new Event('input')); q.blur(); }
  });

  // Dock
  let paused = false;
  const pauseBtn = $('pause');
  const togglePause = () => { paused = !paused; space.setPaused(paused); pauseBtn.textContent = paused ? 'Resume orbits' : 'Pause orbits'; pauseBtn.classList.toggle('on', paused); };
  pauseBtn.onclick = togglePause;
  document.querySelectorAll('[data-links]').forEach(b => b.onclick = () => {
    space.setLinks(b.dataset.links);
    document.querySelectorAll('[data-links]').forEach(x => x.classList.toggle('on', x === b));
  });
  const goHome = () => { card.hidden = true; document.body.classList.remove('reading'); showing = -1; markPlanet(-1); space.overview(); };
  $('home').onclick = goHome;
  $('replay').onclick = () => {
    card.hidden = true; chip.hidden = false;
    space.replay((d, count) => {
      chip.innerHTML = `<b>${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</b><span>${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${fmt(count)} notes</span>`;
    }, () => setTimeout(() => { chip.hidden = true; }, 2500));
  };

  addEventListener('keydown', e => {
    if (document.activeElement === q) return;
    if (e.key === '/') { q.focus(); e.preventDefault(); }
    else if (e.key === ' ') { togglePause(); e.preventDefault(); }
    else if (e.key === 'Escape') { if (!card.hidden) closeCard(); else goHome(); }
  });
}
