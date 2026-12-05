// The stale-ADR check: decisions still Proposed long after they were written, or already in use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adrs } from './adrs.mjs';

const NOW = new Date('2026-12-04T12:00:00Z');
const daysAgo = (n) => new Date(NOW.getTime() - n * 86_400_000);
const adr = (n, status, firstCommit = daysAgo(1)) => ({
  path: `docs/adr/000${n}-x.md`,
  status,
  text: `# ADR-000${n}\n\n${status == null ? '' : `- **Status:** ${status}`}\n`,
  firstCommit,
});
const snap = (list, architecture) => ({
  root: '/r', git: true, docs: architecture == null ? {} : { 'architecture.md': architecture }, adrs: list, paths: new Set(), topLevel: [], scripts: null,
});
const run = (list, architecture) => adrs(snap(list, architecture), { now: NOW });

test('Proposed for 15 days is reported at its Status line, with the skill that fixes it', () => {
  assert.deepEqual(run([adr(1, 'Proposed', daysAgo(15))]), [{
    check: 'adrs', level: 'report', file: 'docs/adr/0001-x.md', line: 3,
    message: 'still Proposed 15 days after it was first committed: accept, reject or supersede it',
    fixWith: '/craft:adr',
  }]);
});

test('Proposed for 13 days, or not committed yet, is fine', () => {
  assert.deepEqual(run([adr(1, 'Proposed', daysAgo(13)), adr(2, 'Proposed', null)]), []);
});

test('Proposed while architecture.md links it is reported, naming the line that links it', () => {
  const [f] = run([adr(1, 'Proposed')], '# Architecture\n\nSee [ADR-0001](docs/adr/0001-x.md).');
  assert.equal(f.file, 'docs/adr/0001-x.md');
  assert.equal(f.message, 'still Proposed, but architecture.md:3 already builds on it: accept it, or take it out of architecture.md');
});

test('old and linked is one finding, not two', () => {
  assert.equal(run([adr(1, 'Proposed', daysAgo(40))], '[x](docs/adr/0001-x.md)').length, 1);
});

test('Accepted, Superseded and a missing Status line are not reported (check.mjs has the last)', () => {
  const linked = '[a](docs/adr/0001-x.md) [b](docs/adr/0002-x.md) [c](docs/adr/0003-x.md)';
  assert.deepEqual(run([adr(1, 'Accepted', daysAgo(90)), adr(2, 'Superseded', daysAgo(90)), adr(3, null, daysAgo(90))], linked), []);
});

test('the line that links it names architecture.md where the repo keeps it', () => {
  const s = { ...snap([adr(1, 'Proposed')], '[x](adr/0001-x.md)'), where: { 'architecture.md': 'project-docs/architecture.md' } };
  assert.match(adrs(s, { now: NOW })[0].message, /project-docs\/architecture\.md:1/);
});
