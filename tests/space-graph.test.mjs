// Second Brain > Space: the note graph built from vault files (space/js/graph.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, readThroughBridge } from '../space/js/graph.js';

const f = (path, text, mtime = 100) => ({ path, text, mtime });

test('folders become planets and subfolders regions', () => {
  const g = buildGraph([f('03 Projects/Lunar Love/Plan.md', 'hi'), f('03 Projects/Ideas.md', ''), f('Loose.md', '')]);
  assert.deepEqual(g.notes.map(n => [n.planet, n.region]), [['03 Projects', 'Lunar Love'], ['03 Projects', ''], ['Loose notes', '']]);
});

test('wiki links resolve by name or path, with aliases, headings and blocks, once per pair', () => {
  const g = buildGraph([
    f('A/One.md', 'see [[Two]] and [[B/Two|alias]] and [[two#Heading]] and [[One]] and [[Missing]]'),
    f('B/Two.md', 'back to [[One^block]]'),
  ]);
  assert.deepEqual(g.links, [[0, 1]]);
});

test('words are counted and created frontmatter wins over the file date', () => {
  const g = buildGraph([f('A/x.md', '---\ncreated: 2026-09-22\n---\none two three', 999), f('A/y.md', 'plain', 500)]);
  assert.equal(g.notes[0].ctime, Math.round(Date.parse('2026-09-22T12:00:00') / 1000));
  assert.equal(g.notes[1].ctime, 500);
  assert.equal(g.notes[1].words, 1);
});

test('reads every note through the vault bridge, and an unreadable note still appears', async () => {
  const index = Array.from({ length: 40 }, (_, i) => ({ path: `P/n${i}.md`, mtime: 1000 * i }));
  const V = { index: async () => index, read: async p => { if (p === 'P/n3.md') throw new Error('gone'); return `[[n${(+p.match(/\d+/)[0] + 1) % 40}]]`; } };
  const seen = [];
  const files = await readThroughBridge(V, n => seen.push(n));
  assert.equal(files.length, 40);
  assert.equal(files[3].text, '');
  assert.equal(seen.at(-1), 40);
  assert.equal(buildGraph(files).links.length, 39);
});

test('Semester HQ is one planet, gathered from every folder that holds it', () => {
  const g = buildGraph([
    f('07 From Business OS/03 Roadmap/2026-11-02 Launch.md', ''),
    f('07 From Business OS/Business OS.md', ''),
    f('03 Projects/SemesterHQ/Pricing.md', ''),
    f('09 AI Prompts/Semester HQ/Reel prompt.md', ''),
    f('06 From Nyla OS/Notebook/Semester HQ/Ideas.md', ''),
    f('Business OS/Semester HQ/Daily/2026-12-04.md', ''),
    f('03 Projects/Nyla OS/Plan.md', ''),
  ]);
  assert.deepEqual(g.notes.map(n => [n.planet, n.region]), [
    ['Semester HQ', 'Business OS · Roadmap'],
    ['Semester HQ', 'Business OS'],
    ['Semester HQ', 'Projects'],
    ['Semester HQ', 'AI Prompts'],
    ['Semester HQ', 'From Nyla OS'],
    ['Semester HQ', 'Business OS · Daily'],
    ['03 Projects', 'Nyla OS'],
  ]);
});
