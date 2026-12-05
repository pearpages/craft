// check.mjs on the command line: the structure facts a skill reads, for a root and a folder layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHECK = fileURLToPath(new URL('./check.mjs', import.meta.url));
const check = (root) => JSON.parse(spawnSync(process.execPath, [CHECK, root], { encoding: 'utf8' }).stdout);

function folder(files) {
  const root = mkdtempSync(join(tmpdir(), 'check-'));
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(join(root, p, '..'), { recursive: true });
    writeFileSync(join(root, p), t);
  }
  return root;
}

const KNOWLEDGE = (dir, adrDir) => ({
  [`${dir}principles.md`]: '# P',
  [`${dir}architecture.md`]: '# A\n\n## How it is tested\n',
  [`${dir}decisions.md`]: `[0001](${adrDir}0001-a.md)`,
  [`${dir}security.md`]: '# S',
  [`${dir}${adrDir}0001-a.md`]: '- **Status:** Accepted',
});

test('files at the root: found, ADRs indexed', () => {
  const root = folder({ 'AGENTS.md': '[p](principles.md)', 'CLAUDE.md': '@AGENTS.md\n@principles.md', ...KNOWLEDGE('', 'docs/adr/') });
  const out = check(root);
  assert.equal(out.knowledgeDir, '');
  assert.equal(out.files['principles.md'].exists, true);
  assert.equal(out.files['architecture.md'].testingSection, true);
  assert.deepEqual([out.adrs.count, out.adrs.unindexed, out.adrs.dangling, out.adrs.missingStatus], [1, [], [], []]);
  assert.equal(out.entry.claudeImportsPrinciples, true);
  assert.equal(out.entry.agentsLinks['principles.md'], true);
  rmSync(root, { recursive: true });
});

test('files in the folder AGENTS.md names: found there, with ADRs in its adr/', () => {
  const root = folder({
    'AGENTS.md': 'Knowledge files: `project-docs/`\n\n[p](project-docs/principles.md)',
    'CLAUDE.md': '@AGENTS.md\n@project-docs/principles.md',
    ...KNOWLEDGE('project-docs/', 'adr/'),
  });
  const out = check(root);
  assert.equal(out.knowledgeDir, 'project-docs/');
  for (const f of ['principles.md', 'architecture.md', 'decisions.md', 'security.md']) assert.equal(out.files[f].exists, true, f);
  assert.deepEqual([out.adrs.dir, out.adrs.count, out.adrs.unindexed, out.adrs.dangling, out.adrs.missingStatus], [true, 1, [], [], []]);
  assert.equal(out.entry.claudeImportsPrinciples, true);
  assert.equal(out.entry.agentsLinks['principles.md'], true);
  rmSync(root, { recursive: true });
});
