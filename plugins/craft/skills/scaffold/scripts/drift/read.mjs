// The only part of the drift checks that touches the disk or git: one snapshot of a repository,
// read with two git calls however many ADRs it has. The checks (paths.mjs, …) are pure.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** The knowledge files a check may read, when they exist. */
export const KNOWLEDGE = ['README.md', 'AGENTS.md', 'CLAUDE.md', 'principles.md', 'architecture.md', 'decisions.md', 'security.md'];
const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', '.cache']);

/** Runs git in `root` with an argument array (no shell) and returns its stdout. */
export const runGit = (root, args) =>
  execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });

/**
 * @typedef {{ path: string, status: string | null, text: string, firstCommit: Date | null }} Adr
 *   `status` is the first word after **Status:** (Proposed, Accepted, Superseded…)
 * @typedef {{
 *   root: string,
 *   git: boolean,
 *   docs: Record<string, string>,
 *   adrs: Adr[],
 *   paths: Set<string>,
 *   topLevel: string[],
 *   scripts: Set<string> | null,
 * }} Snapshot
 *   `docs`: the knowledge files that exist, by name. `paths`: every file and folder in the working
 *   tree, relative to root (git's tracked and untracked-but-not-ignored files that still exist, or
 *   a walk outside git). `scripts`: package.json's scripts and its workspaces', null with no package.json.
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

  const docs = {};
  for (const f of KNOWLEDGE) {
    const text = read(f);
    if (text != null) docs[f] = text;
  }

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

  const adrFiles = files.filter((f) => /^docs\/adr\/\d{4}-[^/]*\.md$/.test(f)).sort();
  const added = usedGit && adrFiles.length ? firstCommits(root, git) : new Map();
  const adrs = adrFiles.map((path) => {
    const text = read(path) ?? '';
    return { path, text, status: text.match(/\*\*Status:\*\*\s*([A-Za-z]+)/)?.[1] ?? null, firstCommit: added.get(path) ?? null };
  });

  return { root, git: usedGit, docs, adrs, paths, topLevel: readdirSync(root), scripts: npmScripts(root, read) };
}

/** Every ADR's first-commit date, from one `git log`. Newest commits come first, so the oldest add wins. */
function firstCommits(root, git) {
  const dates = new Map();
  let out;
  try {
    out = git(root, ['log', '--diff-filter=A', '--format=%x00%aI', '--name-only', '--', 'docs/adr']);
  } catch {
    return dates; // a repo with no commits yet
  }
  for (const chunk of out.split('\0').filter(Boolean)) {
    const [date, ...names] = chunk.split('\n').filter(Boolean);
    for (const n of names) dates.set(n, new Date(date));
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
