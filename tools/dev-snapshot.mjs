// Takes the picture the Developer section shows (Nyla OS › Developer).
//
//   node tools/dev-snapshot.mjs            write dev-data/snapshot.json, and a copy in the vault
//   node tools/dev-snapshot.mjs --print    print it, write nothing
//
// It looks at every project folder in ~/claude (DEV_ROOT to change) and asks
// git where each one stands: changed files, saves not sent to GitHub, the
// branch it is on, and the task copies (worktrees) still open. It also lists
// the Claude skills installed on this Mac. It only reads. It never fetches,
// commits, pushes or changes a project.
//
// The result holds project and branch names and the last save's title, so it
// is private: dev-data/ is git-ignored and this repo is public. The page
// copies it into nylaos_dev_snapshot, which syncs like the rest of her data.
// The rules that read it are in js/developer-core.js.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.env.DEV_ROOT || join(homedir(), 'claude'));
const OUT = join(HERE, '..', 'dev-data', 'snapshot.json');

// Friendly names: dev-data/projects.json maps a folder to [name, business],
// for example { "sample-app": ["Sample App", "Sample Co"] }. '.' is the root
// folder. The list of her projects is private, so it lives beside the snapshot
// and is never committed. Without it each project shows its folder name.
let PROJECTS = {};
try { PROJECTS = JSON.parse(readFileSync(join(HERE, '..', 'dev-data', 'projects.json'), 'utf8')); } catch (e) {}

// gitRaw keeps the output as it is (status lines start with a space that matters).
const gitRaw = (cwd, ...args) => {
  try { return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000 }); }
  catch (e) { return null; }
};
const git = (cwd, ...args) => { const out = gitRaw(cwd, ...args); return out == null ? null : out.trim(); };
const count = (text) => (text ? text.split('\n').filter(Boolean).length : 0);

function mainBranch(dir) {
  const head = git(dir, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD');
  if (head) return head.replace(/^origin\//, '');
  for (const b of ['main', 'master']) if (git(dir, 'rev-parse', '--verify', '--quiet', 'refs/remotes/origin/' + b)) return b;
  return 'main';
}
function lastSave(dir) {
  const line = git(dir, 'log', '-1', '--format=%cI%x09%s');
  if (!line) return null;
  const [at, ...rest] = line.split('\t');
  return { at, subject: rest.join('\t').slice(0, 90) };
}
// What is not saved in this checkout: files git knows that changed, and new
// files git has never seen. Tool folders (.claude, .wrangler and other dot
// folders) are not her work and are left out. In the root repo every other
// project is an untracked folder, so only changed files count there.
function unsaved(dir, isRoot) {
  const lines = (gitRaw(dir, 'status', '--porcelain', ...(isRoot ? ['--untracked-files=no'] : [])) || '').split('\n').filter(Boolean);
  const changed = [], fresh = [];
  for (const l of lines) {
    const file = l.slice(3).replace(/^"|"$/g, '');
    if (l.startsWith('??')) { if (!file.startsWith('.')) fresh.push(file); } else changed.push(file);
  }
  return { dirty: changed.length, fresh: fresh.length, files: changed.concat(fresh).slice(0, 3) };
}

function project(folder) {
  const dir = folder === '.' ? ROOT : join(ROOT, folder);
  const [name, business] = PROJECTS[folder] || [folder, ''];
  const main = mainBranch(dir);
  const branch = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD') || '';
  const upstream = git(dir, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}');
  let ahead = null, behind = 0;
  if (upstream) {
    const [b, a] = (git(dir, 'rev-list', '--left-right', '--count', '@{u}...HEAD') || '0\t0').split(/\s+/).map(Number);
    ahead = a || 0; behind = b || 0;
  } else {
    // GitHub has no branch by this name. Count the saves no GitHub branch holds.
    ahead = git(dir, 'remote') ? Number(git(dir, 'rev-list', '--count', 'HEAD', '--not', '--remotes')) || 0 : 0;
  }
  const side = count(git(dir, 'branch', '--format=%(refname:short)', '--no-merged', 'origin/' + main));
  return { name, folder, business, branch, main, ...unsaved(dir, folder === '.'), ahead, behind, sideBranches: side, last: lastSave(dir) };
}

function copies(folder) {
  const dir = folder === '.' ? ROOT : join(ROOT, folder);
  const text = git(dir, 'worktree', 'list', '--porcelain');
  if (!text) return [];
  const main = mainBranch(dir);
  const repo = (PROJECTS[folder] || [folder])[0];
  return text.split('\n\n').slice(1).map((block) => {
    const get = (key) => (block.split('\n').find((l) => l.startsWith(key + ' ')) || '').slice(key.length + 1);
    const path = get('worktree');
    if (!path || path.includes('/_archive/') || !existsSync(path) || /^prunable/m.test(block)) return null;
    const branch = get('branch').replace('refs/heads/', '');
    // A copy a Claude session made for itself is only counted, so it is not inspected.
    if (path.includes('/.claude/worktrees/')) return { folder: basename(path), repo, branch, at: '', dirty: 0, merged: false, where: 'session' };
    const merged = git(path, 'merge-base', '--is-ancestor', 'HEAD', 'origin/' + main) !== null;
    const last = lastSave(path);
    const u = unsaved(path, false);
    return { folder: basename(path), repo, branch, at: last ? last.at : '', dirty: u.dirty + u.fresh, merged, where: 'open' };
  }).filter(Boolean);
}

/* ── Skills ─────────────────────────────────────────────────────── */
function readSkill(file) {
  let text; try { text = readFileSync(file, 'utf8'); } catch (e) { return null; }
  const fm = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!fm) return null;
  const lines = fm[1].split('\n');
  const field = (key) => {
    const i = lines.findIndex((l) => l.startsWith(key + ':'));
    if (i < 0) return '';
    let v = lines[i].slice(key.length + 1).trim();
    if (/^[>|][+-]?$/.test(v) || v === '') {   // a folded block: the indented lines that follow
      const more = [];
      for (let j = i + 1; j < lines.length && /^\s+\S/.test(lines[j]); j++) more.push(lines[j].trim());
      v = more.join(' ');
    }
    return v.replace(/^["']|["']$/g, '');
  };
  const name = field('name');
  if (!name) return null;
  let about = field('description').replace(/\s+/g, ' ');
  if (about.length > 180) about = about.slice(0, 180).replace(/\s+\S*$/, '') + '…';
  return { name, about };
}
const skillFiles = (dir) => {
  try { return readdirSync(dir).map((d) => join(dir, d, 'SKILL.md')).filter((f) => existsSync(f)); } catch (e) { return []; }
};
function skills() {
  const home = homedir();
  const out = new Map();
  const fromPlugins = new Set();
  let plugins = {};
  try { plugins = JSON.parse(readFileSync(join(home, '.claude/plugins/installed_plugins.json'), 'utf8')).plugins || {}; } catch (e) {}
  for (const [id, installs] of Object.entries(plugins)) {
    const plugin = id.split('@')[0];
    for (const inst of Array.isArray(installs) ? installs : []) {
      for (const f of skillFiles(join(inst.installPath || '', 'skills'))) {
        const s = readSkill(f);
        if (!s) continue;
        fromPlugins.add(s.name);
        out.set(s.name, { ...s, from: 'plugin:' + plugin });
      }
    }
  }
  let locked = {};
  try { locked = JSON.parse(readFileSync(join(home, '.agents/.skill-lock.json'), 'utf8')).skills || {}; } catch (e) {}
  for (const f of skillFiles(join(home, '.claude/skills'))) {
    const s = readSkill(f);
    if (!s) continue;
    const id = basename(dirname(f));
    // Hers: a skill in her own folder that no installer and no plugin brought in.
    const yours = !locked[id] && !locked[s.name] && !fromPlugins.has(s.name);
    out.set(s.name, { ...s, from: yours ? 'yours' : 'installed' });
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/* ── The vault copy ─────────────────────────────────────────────────
   The published site cannot read dev-data/. It can read the Obsidian vault
   she linked in Chrome, so a copy goes into a hidden folder there (Obsidian
   does not show dot folders, and the vault is private). DEV_VAULT picks the
   folder; otherwise it is the vault Obsidian has open. */
const VAULT_DIR = '.nyla-os', VAULT_FILE = 'dev-snapshot.json';
function vaultFolder() {
  if (process.env.DEV_VAULT) return existsSync(process.env.DEV_VAULT) ? process.env.DEV_VAULT : null;
  try {
    const vaults = Object.values(JSON.parse(readFileSync(join(homedir(), 'Library/Application Support/obsidian/obsidian.json'), 'utf8')).vaults || {});
    const v = vaults.find((x) => x.open && existsSync(x.path)) || vaults.find((x) => existsSync(x.path));
    return v ? v.path : null;
  } catch (e) { return null; }
}

/* ── Run ────────────────────────────────────────────────────────── */
const isRepo = (dir) => { try { return statSync(join(dir, '.git')).isDirectory(); } catch (e) { return false; } };
const folders = ['.'].concat(readdirSync(ROOT).filter((f) => !f.startsWith('.') && !f.startsWith('_') && isRepo(join(ROOT, f))).sort());
const snapshot = { v: 1, at: new Date().toISOString(), projects: [], copies: [], skills: skills() };
for (const f of folders.filter((x) => x === '.' ? isRepo(ROOT) : true)) {
  snapshot.projects.push(project(f));
  snapshot.copies.push(...copies(f));
}
if (process.argv.includes('--print')) {
  console.log(JSON.stringify(snapshot, null, 1));
} else {
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(snapshot));
  const vault = vaultFolder();
  if (vault) {
    try { mkdirSync(join(vault, VAULT_DIR), { recursive: true }); writeFileSync(join(vault, VAULT_DIR, VAULT_FILE), JSON.stringify(snapshot)); console.log('Copied to the vault for the live site.'); }
    catch (e) { console.log('Could not copy to the vault: ' + e.message); }
  } else console.log('No Obsidian vault found, so the live site will not get this picture.');
  const unfinished = snapshot.projects.filter((p) => p.dirty || p.fresh || p.ahead !== 0 || p.branch !== p.main).length;
  console.log(`Saved ${snapshot.projects.length} projects (${unfinished} unfinished), ${snapshot.copies.length} task copies and ${snapshot.skills.length} skills to dev-data/snapshot.json`);
}
