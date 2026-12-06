// The budget check: how much an agent reads every session, and history kept in the rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budget } from './budget.mjs';

const words = (n) => Array.from({ length: n }, () => 'word').join(' ');
const snap = (docs, alwaysLoaded = Object.keys(docs).filter((f) => ['CLAUDE.md', 'AGENTS.md', 'principles.md'].includes(f))) =>
  ({ root: '/r', git: true, docs, alwaysLoaded, adrs: [], paths: new Set(), topLevel: [], scripts: null });
const over = (docs, loaded) => budget(snap(docs, loaded)).filter((f) => f.message.includes('budget'));

test('always-loaded under its budget is fine; over it is reported once, naming the files and the fix', () => {
  assert.deepEqual(over({ 'AGENTS.md': words(600), 'principles.md': words(600) }), []);
  assert.deepEqual(over({ 'CLAUDE.md': '@AGENTS.md', 'AGENTS.md': words(700), 'principles.md': words(600) }), [{
    check: 'budget', level: 'report', file: 'CLAUDE.md', line: 1,
    message: 'every session loads 1,301 words (CLAUDE.md, AGENTS.md, principles.md), over the 1,200 budget: move what isn\'t needed every session to the file it belongs in, or raise the budget with a `Word budget:` line in AGENTS.md',
    fixWith: '/craft:wrap-up',
  }]);
});

test('the always-loaded set is whatever the reader says CLAUDE.md pulls in', () => {
  const docs = { 'CLAUDE.md': '@AGENTS.md\n@docs/big.md', 'AGENTS.md': words(10), 'docs/big.md': words(1300) };
  assert.equal(over(docs, ['CLAUDE.md', 'AGENTS.md']).length, 0);
  assert.match(over(docs, ['CLAUDE.md', 'AGENTS.md', 'docs/big.md'])[0].message, /docs\/big\.md\), over the 1,200/);
});

test('architecture.md and security.md have budgets of their own', () => {
  const found = over({ 'AGENTS.md': 'a', 'architecture.md': words(2501), 'security.md': words(1500) });
  assert.deepEqual(found.map((f) => [f.file, f.message.slice(0, 40)]), [['architecture.md', 'has 2,501 words, over the 2,500 budget: ']]);
});

test('a Word budget: line in AGENTS.md raises a budget, and names the one it raises', () => {
  const agents = `# A\n\n- Word budget: 1,800 always-loaded, 3,000 architecture.md\n\n${words(1500)}`;
  assert.deepEqual(over({ 'AGENTS.md': agents, 'architecture.md': words(2800) }), []);
  assert.equal(over({ 'AGENTS.md': agents, 'security.md': words(1600) }).length, 1, 'security keeps its default');
});

const dated = (docs) => budget(snap(docs)).filter((f) => !f.message.includes('budget')).map((f) => [f.file, f.line]);

test('a dated Why is reported at its line; an undated one is not', () => {
  const text = [
    '# Principles',
    '**P1. Keep it short.** Text.',
    '*Why:* rewritten on 2026-11-02 after the audit. *Check:* review.',
    '**P2. Test first.** Text.',
    '*Why:* bugs come back. *Check:* `npm test`.',
    '**P3. One way.** Text.',
    '*Why:* the old loader used to load twice.',
    '**P4. Measured.** Text.',
    '*Why:* a regex is used to find it.',
  ].join('\n');
  assert.deepEqual(dated({ 'AGENTS.md': '', 'principles.md': text }), [['principles.md', 3], ['principles.md', 7]]);
});

test('history anywhere in a principle is reported at its line, naming the principle (my-blog-v3, #45)', () => {
  const text = [
    'Notes from 2026-01-01 before the first rule are not a rule.',
    '**P1. Plain English.** Write for B1 readers.',
    '- Worked example: on 2026-09-22 a post',
    '  (`tech-blog/2026-09-21-slug/`) was rewritten.',
    '- Posts written before 2026-09-22 haven\'t had a pass yet.',
    '*Why:* readers read English as a second language. *Check:* review.',
    '## Images',
    'Since March 2026 every section intro is free text.',
    '**P2. A real photo.**',
    'Since the 2026-06-04 redesign the page is typography-led.',
    '*Why:* a professional first impression. *Check:* review.',
  ].join('\n');
  const found = budget(snap({ 'AGENTS.md': '', 'principles.md': text })).filter((f) => !f.message.includes('budget'));
  assert.deepEqual(found.map((f) => f.line), [3, 5, 10]);
  assert.match(found[0].message, /^P1 keeps history \("2026-09-22"\)/);
  assert.match(found[2].message, /^P2 keeps history/);
});

test('a note wrapped over two lines is one finding, at its first line', () => {
  const text = '**P1. Plain data.** Text.\n*Why:* this was rewritten on\n2026-03-02 after v1. *Check:* review.\n\nUsed to be classes in March 2026.';
  assert.deepEqual(dated({ 'AGENTS.md': '', 'principles.md': text }), [['principles.md', 2], ['principles.md', 5]]);
});

test('a date inside a link is not history', () => {
  const text = '**P1. Rule.** Text.\n*Why:* [ADR-0003 (2026-11-02)](docs/adr/0003-x.md) and [the post](https://x.com/blog/2026/11/30/y). *Check:* review.';
  assert.deepEqual(dated({ 'AGENTS.md': '', 'principles.md': text }), []);
});

test('a dated heading in a knowledge file is reported (the session-log smell check.mjs had)', () => {
  assert.deepEqual(dated({ 'CLAUDE.md': '@AGENTS.md\n\n## Session 2026-11-30\n\nnotes', 'AGENTS.md': '## Setup\n\n## Changes, November 2026' }),
    [['CLAUDE.md', 3], ['AGENTS.md', 3]]);
});

test('a dated Why is reported in principles.md where the repo keeps it', () => {
  const s = { ...snap({ 'AGENTS.md': '', 'principles.md': '**P1. R.**\n*Why:* rewritten on 2026-11-02.' }), where: { 'principles.md': 'project-docs/principles.md' } };
  assert.deepEqual(budget(s).map((f) => [f.file, f.line]), [['project-docs/principles.md', 2]]);
});
