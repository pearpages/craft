// Reading a repository for the drift checks: a real temporary git repo, and a counting git.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { knowledgeDir, readRepo, runGit } from './read.mjs';

/** A temporary repo with the given files; committed unless `commit` is false. */
function repo(files, { git = true, commit = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'drift-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  if (git) {
    const g = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: 'pipe' });
    g('init', '-q');
    g('config', 'user.email', 't@example.com');
    g('config', 'user.name', 't');
    if (commit) {
      g('add', '-A');
      g('commit', '-q', '-m', 'init', '--date', '2026-11-01T00:00:00Z');
    }
  }
  return root;
}

const counting = () => {
  const calls = [];
  return { calls, git: (root, args) => (calls.push(args), runGit(root, args)) };
};

test('two git calls for any number of ADRs (no N+1)', () => {
  for (const n of [1, 50]) {
    const files = { 'AGENTS.md': '# a' };
    for (let i = 1; i <= n; i++) files[`docs/adr/${String(i).padStart(4, '0')}-x.md`] = '- **Status:** Accepted';
    const root = repo(files);
    const g = counting();
    const snap = readRepo(root, { git: g.git });
    assert.equal(g.calls.length, 2, `${n} ADRs`);
    assert.equal(snap.adrs.length, n);
    rmSync(root, { recursive: true });
  }
});

test('ADRs carry their first-commit date, oldest add wins', () => {
  const root = repo({ 'docs/adr/0001-a.md': '- **Status:** Proposed' });
  const snap = readRepo(root);
  assert.equal(snap.adrs[0].path, 'docs/adr/0001-a.md');
  assert.equal(snap.adrs[0].status, 'Proposed');
  assert.ok(snap.adrs[0].firstCommit instanceof Date);
  rmSync(root, { recursive: true });
});

test('a renamed ADR keeps the date it was first added, still in two git calls', () => {
  const root = repo({ 'docs/adr/0001-a.md': '- **Status:** Proposed' });
  const g = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: 'pipe' });
  g('mv', 'docs/adr/0001-a.md', 'docs/adr/0001-b.md');
  g('commit', '-q', '-m', 'rename', '--date', '2026-11-20T00:00:00Z');
  const c = counting();
  const [adr] = readRepo(root, { git: c.git }).adrs;
  assert.equal(adr.path, 'docs/adr/0001-b.md');
  assert.equal(adr.firstCommit?.toISOString(), '2026-11-01T00:00:00.000Z');
  assert.equal(c.calls.length, 2);
  rmSync(root, { recursive: true });
});

test('a status written in lower case reads the same as the house spelling', () => {
  const root = repo({ 'docs/adr/0001-a.md': '**Status:** accepted', 'docs/adr/0002-b.md': '# no status' });
  assert.deepEqual(readRepo(root).adrs.map((a) => a.status), ['Accepted', null]);
  rmSync(root, { recursive: true });
});

test('the always-loaded set is CLAUDE.md, AGENTS.md and what CLAUDE.md imports, followed down', () => {
  const root = repo({
    'CLAUDE.md': '@AGENTS.md\n@principles.md\n@docs/rules.md\n@~/personal.md\n@docs/gone.md',
    'AGENTS.md': '# a',
    'principles.md': '# p',
    'docs/rules.md': 'See @more.md',
    'docs/more.md': 'more',
  });
  const snap = readRepo(root);
  assert.deepEqual(snap.alwaysLoaded, ['CLAUDE.md', 'AGENTS.md', 'principles.md', 'docs/rules.md', 'docs/more.md']);
  assert.equal(snap.docs['docs/more.md'], 'more');
  rmSync(root, { recursive: true });
  const bare = repo({ 'AGENTS.md': '# a' });
  assert.deepEqual(readRepo(bare).alwaysLoaded, ['AGENTS.md']);
  rmSync(bare, { recursive: true });
});

test('the repo\'s own skills are read: .claude/skills and plugins/*/skills, nothing else', () => {
  const root = repo({
    '.claude/skills/ship/SKILL.md': 'ship',
    'plugins/kit/skills/plan/SKILL.md': 'plan',
    'docs/SKILL.md': 'not a skill',
    'node_modules/x/skills/y/SKILL.md': 'vendored',
  });
  assert.deepEqual(readRepo(root).skills.map((s) => [s.path, s.text]), [
    ['.claude/skills/ship/SKILL.md', 'ship'],
    ['plugins/kit/skills/plan/SKILL.md', 'plan'],
  ]);
  rmSync(root, { recursive: true });
});

test('statuses in Catalan and Spanish read as the house spelling', () => {
  const root = repo({
    'docs/adr/0001-a.md': '- **Estat:** Acceptada',
    'docs/adr/0002-b.md': '- **Estat:** Proposada',
    'docs/adr/0003-c.md': '- **Estado:** Sustituido por 0004',
    'docs/adr/0004-d.md': '- **Estat:** Substituïda per 0005',
  });
  assert.deepEqual(readRepo(root).adrs.map((a) => a.status), ['Accepted', 'Proposed', 'Superseded', 'Superseded']);
  rmSync(root, { recursive: true });
});

test('the root .gitignore patterns come with the snapshot, without comments or negations', () => {
  const root = repo({ '.gitignore': '# cache\ndata/tiles/\n\n!keep.log\n*.log\n' });
  assert.deepEqual(readRepo(root).ignored, ['data/tiles/', '*.log']);
  rmSync(root, { recursive: true });
});

test('a knowledge folder named in AGENTS.md: docs and ADRs read from it, still two git calls', () => {
  const root = repo({
    'AGENTS.md': '# a\n\nKnowledge standard: craft v4\nKnowledge files: `project-docs/`\n',
    'README.md': '# r',
    'project-docs/principles.md': '**P1. One.**',
    'project-docs/adr/0001-a.md': '- **Status:** Proposed',
  });
  const c = counting();
  const snap = readRepo(root, { git: c.git });
  assert.equal(snap.docs['principles.md'], '**P1. One.**');
  assert.equal(snap.where['principles.md'], 'project-docs/principles.md');
  assert.equal(snap.where['README.md'], 'README.md');
  assert.deepEqual(snap.adrs.map((a) => [a.path, a.status, a.firstCommit instanceof Date]), [['project-docs/adr/0001-a.md', 'Proposed', true]]);
  assert.equal(c.calls.length, 2);
  rmSync(root, { recursive: true });
});

test('the Knowledge files line: a folder inside the repo, or the root', () => {
  assert.equal(knowledgeDir('Knowledge files: `project-docs/`'), 'project-docs/');
  assert.equal(knowledgeDir('- Knowledge files: docs/knowledge'), 'docs/knowledge/');
  assert.equal(knowledgeDir('# no line'), '');
  assert.equal(knowledgeDir(null), '');
  assert.equal(knowledgeDir('Knowledge files: `../elsewhere/`'), '', 'outside the repo is ignored');
  assert.equal(knowledgeDir('Knowledge files: `~/notes/`'), '');
});

test('a file created but not yet added still exists; a deleted tracked file does not', () => {
  const root = repo({ 'src/kept.js': '', 'src/gone.js': '' });
  writeFileSync(join(root, 'src/new.js'), '');
  rmSync(join(root, 'src/gone.js'));
  const snap = readRepo(root);
  assert.ok(snap.paths.has('src/kept.js'));
  assert.ok(snap.paths.has('src/new.js'));
  assert.ok(snap.paths.has('src'), 'folders count as paths');
  assert.ok(!snap.paths.has('src/gone.js'));
  rmSync(root, { recursive: true });
});

test('outside git: walks the folder, no ADR dates, no git calls', () => {
  const root = repo({ 'src/a.js': '', 'node_modules/x/i.js': '', 'docs/adr/0001-a.md': '- **Status:** Accepted' }, { git: false });
  const g = counting();
  const snap = readRepo(root, { git: g.git });
  assert.equal(snap.git, false);
  assert.equal(g.calls.length, 0);
  assert.ok(snap.paths.has('src/a.js'));
  assert.ok(!snap.paths.has('node_modules/x/i.js'));
  assert.equal(snap.adrs[0].firstCommit, null);
  rmSync(root, { recursive: true });
});

test('npm scripts come from package.json and its workspaces; none without a package.json', () => {
  const root = repo({
    'package.json': JSON.stringify({ scripts: { build: 'x' }, workspaces: ['packages/*'] }),
    'packages/web/package.json': JSON.stringify({ scripts: { dev: 'y' } }),
  });
  assert.deepEqual([...readRepo(root).scripts].sort(), ['build', 'dev']);
  rmSync(root, { recursive: true });
  const bare = repo({ 'AGENTS.md': '' });
  assert.equal(readRepo(bare).scripts, null);
  rmSync(bare, { recursive: true });
});

test('a root that does not exist is an error that says so', () => {
  assert.throws(() => readRepo('/no/such/repo'), /not a folder/);
});
