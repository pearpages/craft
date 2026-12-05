// The review-only check: principles whose *Check* names nothing that enforces them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checks } from './checks.mjs';

const snap = (principles) => ({ root: '/r', git: true, docs: principles == null ? {} : { 'principles.md': principles }, adrs: [], paths: new Set(), topLevel: [], scripts: null });
const rule = (n, check) => `**P${n}. A rule.** Text.\n*Why:* because.${check == null ? '' : ` *Check:* ${check}`}\n`;
const flagged = (...rules) => checks(snap(`# Principles\n\n${rules.join('\n')}`)).map((f) => f.message.slice(0, 3));

test('a Check that names a command, a test file, CI or an eval is enforced', () => {
  assert.deepEqual(flagged(
    rule(1, '`npm test -- --run`.'),
    rule(2, '`packages/core/src/boundary.test.ts` fails on an import.'),
    rule(3, 'CI (`.github/workflows/ci.yml`) runs it.'),
    rule(4, '`claude plugin eval plugins/craft`'),
    rule(5, '`template/githooks/reference-transaction`; review.'),
    rule(6, 'the `@typescript-eslint/no-explicit-any` lint rule.'),
    rule(7, '`desplega.yml` triggers on tags.'),
    rule(8, '`inject.mjs` checks the marker (it exits 1 otherwise).'),
  ), []);
});

test('a Check that links an issue, or says why there is no script, is accounted for', () => {
  assert.deepEqual(flagged(
    rule(1, 'review; #12'),
    rule(2, 'review until https://github.com/o/r/issues/7 lands.'),
    rule(3, 'No script: copy tone can only be judged by a person.'),
  ), []);
});

test('a bare review, or review plus a description, is reported with the skill that fixes it', () => {
  const found = checks(snap(`# Principles\n\n${rule(1, 'review.')}\n${rule(2, 'review; `analyze.ts` / `render.ts` split.')}`));
  assert.deepEqual(found.map((f) => [f.file, f.line, f.level, f.fixWith]), [
    ['principles.md', 4, 'report', '/craft:issue'],
    ['principles.md', 7, 'report', '/craft:issue'],
  ]);
  assert.match(found[0].message, /^P1 is checked only by review/);
});

test('"No script:" needs a reason', () => {
  assert.deepEqual(flagged(rule(1, 'No script:')), ['P1 ']);
});

test('a principle with no Check line is reported at its first line', () => {
  const [f] = checks(snap(`# Principles\n\n${rule(4)}`));
  assert.equal(f.line, 3);
  assert.match(f.message, /^P4 has no \*Check\* line/);
});

test('the other house styles: list items, _Check:_, a Check over two lines, a heading ends a rule', () => {
  const text = [
    '## Code',
    '- **P14 Strict types.** No any.',
    '  _Check:_ the flags in `tsconfig.base.json`',
    '  (`pnpm run typecheck`).',
    '- **P15 Kind words.** Be nice.',
    '  _Check:_ review.',
    '## Process',
    'Some prose that mentions `npm test` but is not part of P15.',
  ].join('\n');
  assert.deepEqual(checks(snap(text)).map((f) => f.message.slice(0, 3)), ['P15']);
});

test('the label in Catalan or Spanish is read too', () => {
  assert.deepEqual(checks(snap('**P1. Regla.** *Comprovació:* revisió.\n**P2. Regla.** *Comprobación:* `npm test`.')).map((f) => f.message.slice(0, 3)), ['P1 ']);
});

test('no principles.md, no findings', () => {
  assert.deepEqual(checks(snap(null)), []);
});

test('a finding names principles.md where the repo keeps it', () => {
  const s = { ...snap(`**P1. R.** *Check:* review.`), where: { 'principles.md': 'project-docs/principles.md' } };
  assert.equal(checks(s)[0].file, 'project-docs/principles.md');
});
