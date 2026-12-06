// The only part of the drift checks that touches the disk or git: one snapshot of a repository,
// read with two git calls however many ADRs it has. The checks (paths.mjs, …) are pure.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';

/** The knowledge files a check may read, when they exist. */
export const KNOWLEDGE = ['README.md', 'AGENTS.md', 'CLAUDE.md', 'principles.md', 'architecture.md', 'decisions.md', 'security.md'];
/** These stay at the root even when the rest live in a knowledge folder (ADR-0007). */
const AT_ROOT = new Set(['README.md', 'AGENTS.md', 'CLAUDE.md']);

/**
 * The folder AGENTS.md's `Knowledge files:` line names, with a trailing `/`, or `''` for the root.
 * A folder outside the repository (`../`, `/`, `~`) is ignored. Shared by check.mjs.
 * @param {string | null} agents AGENTS.md's text
 * @example knowledgeDir('Knowledge files: `project-docs/`') // → 'project-docs/'
 */
export function knowledgeDir(agents) {
  const dir = (agents ?? '').match(/^[-*\s]*Knowledge files:\s*`?([^`\s]+)`?\s*$/im)?.[1];
  if (!dir || /^[/~]|(^|\/)\.\.(\/|$)/.test(dir)) return '';
  return `${dir.replace(/^\.\//, '').replace(/\/+$/, '')}/`;
}
/** A skill the repository keeps for itself or ships in a plugin. */
const SKILL_FILE = /^(?:\.claude\/skills|plugins\/[^/]+\/skills)\/.+\/SKILL\.md$/;
const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', '.cache']);

/** Status words in Catalan and Spanish, by their house spelling. */
const STATUS = {
  accepted: 'Accepted', acceptada: 'Accepted', acceptat: 'Accepted', aceptada: 'Accepted', aceptado: 'Accepted',
  proposed: 'Proposed', proposada: 'Proposed', proposat: 'Proposed', propuesta: 'Proposed', propuesto: 'Proposed',
  superseded: 'Superseded', substituïda: 'Superseded', substituït: 'Superseded', sustituida: 'Superseded', sustituido: 'Superseded',
};
/** The first word after **Status:** (or **Estat:**, **Estado:**), in the house spelling, so checks compare one. */
function statusOf(text) {
  const word = text.match(/\*\*(?:Status|Estat|Estado):\*\*\s*(\p{L}+)/iu)?.[1];
  if (!word) return null;
  return STATUS[word.toLowerCase()] ?? word[0].toUpperCase() + word.slice(1).toLowerCase();
}

/** Runs git in `root` with an argument array (no shell) and returns its stdout. */
export const runGit = (root, args) =>
  execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });

/**
 * @typedef {{ path: string, status: string | null, text: string, firstCommit: Date | null }} Adr
 *   `status` is the first word after **Status:**, capitalised (Proposed, Accepted, Superseded…), or null
 * @typedef {{
 *   root: string,
 *   git: boolean,
 *   docs: Record<string, string>,
 *   where: Record<string, string>,
 *   adrs: Adr[],
 *   paths: Set<string>,
 *   topLevel: string[],
 *   scripts: Set<string> | null,
 *   alwaysLoaded: string[],
 *   skills: { path: string, text: string }[],
 *   ignored: string[],
 * }} Snapshot
 *   `docs`: the knowledge files that exist, by name. `where`: each one's path, in the knowledge
 *   folder AGENTS.md names (ADR-0007) or at the root; checks report findings there. `paths`: every file and folder in the working
 *   tree, relative to root (git's tracked and untracked-but-not-ignored files that still exist, or
 *   a walk outside git). `scripts`: package.json's scripts and its workspaces', null with no package.json.
 *   `alwaysLoaded`: what an agent reads every session, in load order: CLAUDE.md, AGENTS.md, and every
 *   file CLAUDE.md imports (`@path`), followed down; each is also in `docs`. `skills`: the repo's own
 *   SKILL.md files, under `.claude/skills/` or a `plugins/<name>/skills/`, sorted by path. `ignored`:
 *   the root .gitignore's patterns (no comments, no `!` negations), so a doc may name output.
 */

/**
 * Reads a repository once, for every drift check.
 * @param {string} root the repository's folder
 * @param {{ git?: (root: string, args: string[]) => string }} [deps] how to run git; tests count its calls
 * @returns {Snapshot}
 * @throws {Error} when root is not a folder
 * @example readRepo('.').paths.has('src/index.js') // → true
 */
export function readRepo(root, { git = runGit } = {}) {
  root = resolve(root);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Error(`${root} is not a folder. Pass the repository's path.`);
  const read = (p) => {
    try {
      return readFileSync(join(root, p), 'utf8');
    } catch {
      return null;
    }
  };

  const dir = knowledgeDir(read('AGENTS.md'));
  const docs = {};
  const where = {};
  for (const f of KNOWLEDGE) {
    where[f] = AT_ROOT.has(f) ? f : dir + f;
    const text = read(where[f]);
    if (text != null) docs[f] = text;
  }

  const alwaysLoaded = loaded(docs, read);

  const inGit = existsSync(join(root, '.git'));
  let files = null;
  if (inGit) {
    try {
      files = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])
        .split('\0')
        .filter((f) => f && existsSync(join(root, f))); // a tracked file deleted in the working tree is gone
    } catch {
      files = null;
    }
  }
  const usedGit = files != null;
  if (!usedGit) files = walk(root);
  const paths = new Set();
  for (const f of files) {
    const parts = f.split('/');
    for (let i = 1; i <= parts.length; i++) paths.add(parts.slice(0, i).join('/'));
  }

  const adrIn = (d) => files.filter((f) => f.startsWith(d) && /^\d{4}-[^/]*\.md$/.test(f.slice(d.length))).sort();
  const adrDir = [`${dir}docs/adr/`, `${dir}adr/`].find((d) => adrIn(d).length) ?? `${dir}docs/adr/`;
  const adrFiles = adrIn(adrDir);
  const added = usedGit && adrFiles.length ? firstCommits(root, git, adrDir) : new Map();
  const adrs = adrFiles.map((path) => {
    const text = read(path) ?? '';
    return { path, text, status: statusOf(text), firstCommit: added.get(path) ?? null };
  });

  return { root, git: usedGit, docs, where, adrs, paths, topLevel: readdirSync(root), scripts: npmScripts(root, read), alwaysLoaded,
    skills: files.filter((f) => SKILL_FILE.test(f)).sort().map((path) => ({ path, text: read(path) ?? '' })),
    ignored: (read('.gitignore') ?? '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('!')) };
}

/**
 * CLAUDE.md, AGENTS.md and the files CLAUDE.md imports, followed down (Claude Code's `@path`,
 * relative to the importing file). Imports outside the repo (`@~/…`, `../`) and ones that don't
 * exist are skipped. Adds each file it reads to `docs`.
 */
function loaded(docs, read) {
  const order = [];
  const visit = (file, depth) => {
    if (order.includes(file) || depth > 5) return;
    const text = docs[file] ?? read(file);
    if (text == null) return;
    docs[file] = text;
    order.push(file);
    if (file === 'AGENTS.md' && depth === 0) return; // not imported by CLAUDE.md: its @ mentions aren't imports
    for (const [, target] of text.replace(/`[^`]*`/g, '').matchAll(/(?:^|\s)@([\w./-]+)/g)) {
      const path = normalize(join(dirname(file), target));
      if (!path.startsWith('..') && !target.startsWith('~')) visit(path, depth + 1);
    }
  };
  visit('CLAUDE.md', 0);
  visit('AGENTS.md', 0);
  return order;
}

/**
 * Every ADR's first-commit date, from one `git log` of adds and renames. Replayed oldest first, a
 * rename carries the date of the file it came from, so a renamed ADR keeps its first add.
 */
function firstCommits(root, git, dir) {
  const dates = new Map();
  let out;
  try {
    out = git(root, ['log', '--diff-filter=AR', '--name-status', '--format=%x00%aI', '--', dir]);
  } catch {
    return dates; // a repo with no commits yet
  }
  for (const chunk of out.split('\0').filter(Boolean).reverse()) {
    const [date, ...changes] = chunk.split('\n').filter(Boolean);
    for (const change of changes) {
      const [kind, from, to] = change.split('\t');
      if (kind === 'A' && !dates.has(from)) dates.set(from, new Date(date));
      if (kind.startsWith('R') && to) {
        dates.set(to, dates.get(from) ?? new Date(date)); // moved in from outside the ADR folder: its date here
        dates.delete(from);
      }
    }
  }
  return dates;
}

/** Files under root outside git, skipping dependencies and build output. */
function walk(root, dir = '') {
  const out = [];
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(root, rel));
    else out.push(rel);
  }
  return out;
}

/** package.json's script names and its workspaces' (`packages/*` globs one level deep). */
function npmScripts(root, read) {
  let pkg;
  try {
    pkg = JSON.parse(read('package.json'));
  } catch {
    return null;
  }
  if (!pkg) return null;
  const names = new Set(Object.keys(pkg.scripts ?? {}));
  const scriptsOf = (dir) => {
    try {
      Object.keys(JSON.parse(read(`${dir}/package.json`)).scripts ?? {}).forEach((s) => names.add(s));
    } catch {}
  };
  for (const ws of [].concat(pkg.workspaces?.packages ?? pkg.workspaces ?? []).map(String)) {
    if (!ws.endsWith('/*')) {
      scriptsOf(ws);
      continue;
    }
    const base = ws.slice(0, -2);
    try {
      for (const d of readdirSync(join(root, base))) scriptsOf(`${base}/${d}`);
    } catch {}
  }
  return names;
}
