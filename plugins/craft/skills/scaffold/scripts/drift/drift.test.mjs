// The command line: what a skill or a person runs, and the exit codes they rely on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DRIFT = fileURLToPath(new URL('./drift.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [DRIFT, ...args], { encoding: 'utf8' });

function folder(files) {
  const root = mkdtempSync(join(tmpdir(), 'drift-cli-'));
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(join(root, p, '..'), { recursive: true });
    writeFileSync(join(root, p), t);
  }
  return root;
}

test('clean repo: exit 0', () => {
  const root = folder({ 'AGENTS.md': '`src/a.js`', 'src/a.js': '' });
  const r = run(root);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /No drift/);
  rmSync(root, { recursive: true });
});

test('a fail finding: exit 1, and --json gives the findings and the counts', () => {
  const root = folder({ 'AGENTS.md': '`src/gone.js`', 'src/a.js': '' });
  const r = run(root, '--json');
  assert.equal(r.status, 1);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.counts, { fail: 1, report: 0 });
  assert.equal(out.findings[0].fixWith, '/craft:scaffold check');
  assert.deepEqual(out.checks, ['paths', 'adrs', 'checks', 'budget', 'skills']);
  assert.deepEqual(out.perCheck, { paths: 1, adrs: 0, checks: 0, budget: 0, skills: 0 });
  rmSync(root, { recursive: true });
});

test('text output names the level, the place and the fix', () => {
  const root = folder({ 'AGENTS.md': '`src/gone.js`', 'src/a.js': '' });
  assert.match(run(root).stdout, /^fail\s+AGENTS\.md:1\s+names `src\/gone\.js`.*→ \/craft:scaffold check$/m);
  rmSync(root, { recursive: true });
});

test('the summary counts findings per check, so the review-only number is visible', () => {
  const root = folder({ 'principles.md': '**P1. R.** *Check:* review.\n**P2. S.** *Check:* review.', 'AGENTS.md': '`src/gone.js`', 'src/a.js': '' });
  assert.match(run(root).stdout, /^1 fail, 2 report \(paths 1, checks 2\)\.$/m);
  rmSync(root, { recursive: true });
});

test('--only runs just the named checks', () => {
  const root = folder({ 'AGENTS.md': '`src/gone.js`', 'src/a.js': '' });
  assert.deepEqual(JSON.parse(run(root, '--only', 'paths', '--json').stdout).checks, ['paths']);
  rmSync(root, { recursive: true });
});

test('an unknown check or a missing folder: exit 2, saying what to do', () => {
  const unknown = run('.', '--only', 'nope');
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /Unknown check "nope".*paths/);
  const missing = run('/no/such/repo');
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /not a folder/);
});
