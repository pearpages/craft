// The skills check: a skill cites the project's rules; it doesn't keep rules of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skills } from './skills.mjs';

const PRINCIPLES = '# Principles\n\n**P1. One.** a\n\n- **P2 Two.** b\n';
const snap = (text, principles = PRINCIPLES) => ({
  root: '/r', git: true, docs: principles == null ? {} : { 'principles.md': principles }, adrs: [], paths: new Set(), topLevel: [], scripts: null,
  alwaysLoaded: [], skills: [{ path: '.claude/skills/ship/SKILL.md', text }],
});
const run = (text, principles) => skills(snap(text, principles)).map((f) => [f.level, f.line, f.message.slice(0, 30)]);

test('a rule that cites a principle the project has is fine, even when the citation wraps', () => {
  assert.deepEqual(run('# Ship\n\nNever push without the OK (P1).\n\n- Always run the tests first, as the project\n  asks (principles.md P2).'), []);
});

test('a citation principles.md does not have fails, with the skill that fixes it', () => {
  assert.deepEqual(skills(snap('# Ship\n\nKeep the log short (P7).')), [{
    check: 'skills', level: 'fail', file: '.claude/skills/ship/SKILL.md', line: 3,
    message: 'cites P7, which principles.md does not have', fixWith: '/craft:scaffold check',
  }]);
});

test('a rule-like line that cites nothing is a report, once per paragraph or list item', () => {
  assert.deepEqual(run('# Ship\n\nTag the release\nbefore you push, and never force.\n\n- Do not skip CI.\n- Run it twice.'), [
    ['report', 3, 'a rule only this skill has? It'],
    ['report', 6, 'a rule only this skill has? It'],
  ]);
});

test('code blocks and the frontmatter are not rules', () => {
  const text = '---\nname: ship\ndescription: never used by hand; must be invoked\n---\n# Ship\n\n```bash\n# never run this as root\ngit push\n```\n';
  assert.deepEqual(run(text), []);
});

test('the words only count as whole words', () => {
  assert.deepEqual(run('Mustard, nevertheless and never-ending are not rules: neverOn.'), [['report', 1, 'a rule only this skill has? It']].slice(1));
});

test('only formal prohibitions read as rules: must, always and don\'t mostly describe steps (#44)', () => {
  assert.deepEqual(run('The last line must print `success`.\n\nAlways run it twice.\n\nDon\'t change any wording.\n\nDo not rename publish.yml.'), [['report', 7, 'a rule only this skill has? It']]);
});

test('no principles.md: citations are not checked, rules still are', () => {
  assert.deepEqual(run('Never push (P9).', null), [['report', 1, 'a rule only this skill has? It']]);
});
