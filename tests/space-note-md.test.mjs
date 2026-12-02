// Second Brain > Space: reading a note (space/js/note-md.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { noteToHtml } from '../space/js/note-md.js';

test('nothing in a note can make its own tags or scripts', () => {
  const html = noteToHtml('<img src=x onerror=alert(1)> "quoted" [x](javascript:alert(1)) [[a" onclick="x]]');
  assert.ok(!html.includes('<img'));
  assert.ok(!/onclick="x/.test(html));
  assert.ok(!html.includes('href="javascript'));
  assert.ok(html.includes('&lt;img'));
});

test('wiki links become buttons that name their target, with alias, heading and block dropped', () => {
  const html = noteToHtml('See [[Plan]], [[Goals#2027|my goals]] and [[Log^abc]].');
  assert.ok(html.includes('<button class="wl" data-note="Plan">Plan</button>'));
  assert.ok(html.includes('<button class="wl" data-note="Goals">my goals</button>'));
  assert.ok(html.includes('<button class="wl" data-note="Log">Log</button>'));
});

test('frontmatter is hidden and headings, lists, tasks, quotes, code and tables render', () => {
  const html = noteToHtml('---\ntags: x\n---\n# Title\n\nSome **bold** text\nnext line\n\n- one\n- [x] done\n1. first\n> quote\n```\n<b>code</b>\n```\n| a | b |\n|---|---|\n| 1 | 2 |\n');
  assert.ok(!html.includes('tags: x'));
  assert.ok(html.includes('<h3>Title</h3>'));
  assert.ok(html.includes('<p>Some <strong>bold</strong> text<br>next line</p>'));
  assert.ok(html.includes('<ul><li>one</li><li class="task done">done</li></ul><ol><li>first</li></ol>'));
  assert.ok(html.includes('<blockquote>quote</blockquote>'));
  assert.ok(html.includes('<pre><code>&lt;b&gt;code&lt;/b&gt;\n</code></pre>'));
  assert.ok(html.includes('<th>a</th>') && html.includes('<td>2</td>'));
});

test('only http(s) links become links and they open safely in a new tab', () => {
  const html = noteToHtml('[site](https://semester-hq.com) [bad](ftp://x)');
  assert.ok(html.includes('<a href="https://semester-hq.com" target="_blank" rel="noopener noreferrer">site</a>'));
  assert.ok(!html.includes('ftp://x"'));
});
