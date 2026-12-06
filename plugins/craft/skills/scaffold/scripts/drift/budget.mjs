// Drift check: what an agent pays to read the knowledge, and history kept where only rules belong.
// Word budgets for the always-loaded files, architecture.md and security.md; dates and "used to"
// anywhere in a principle or in a heading. Pure.

/** Default budgets, in words. A `Word budget:` line in AGENTS.md raises or lowers any of them. */
const BUDGETS = { 'always-loaded': 1200, 'architecture.md': 2500, 'security.md': 1500 };

const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
/** A date, or words that tell how a rule got here rather than why it holds. */
const HISTORY = new RegExp(
  `\\b\\d{4}-\\d{2}(?:-\\d{2})?\\b|\\b${MONTH} \\d{4}\\b|\\brewritten on\\b|(?<!\\b(?:is|are|was|were|be|been|being|gets?|got) )\\bused to\\b`,
  'i',
);
const RULE_START = /^\s*(?:[-*]\s+)?\*\*(P\d+)\b/;
const HEADING = /^#{1,6}\s/;

const count = (text) => text.split(/\s+/).filter(Boolean).length;
const n = (x) => x.toLocaleString('en-US');
/** Links, URLs and code carry dates that aren't history (an ADR's title, a blog post's path). */
const prose = (text) => text.replace(/\[[^\]]*\]\([^)]*\)/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/`[^`]*`/g, ' ');

/** The budgets after AGENTS.md's `Word budget:` line, e.g. `Word budget: 1,800 always-loaded, 3,000 architecture.md`. */
function budgets(agents = '') {
  const out = { ...BUDGETS };
  const line = agents.match(/Word budget:([^\n]*)/i)?.[1] ?? '';
  for (const [, num, what] of line.matchAll(/(\d[\d,]*)\s+(always-loaded|architecture(?:\.md)?|security(?:\.md)?)/gi)) {
    const key = what.toLowerCase() === 'always-loaded' ? what.toLowerCase() : `${what.toLowerCase().replace(/\.md$/, '')}.md`;
    out[key] = Number(num.replace(/,/g, ''));
  }
  return out;
}

/** Every line of every principle in principles.md, from its `**Pn.` to the next rule or heading, with its P number. */
function ruleLines(text) {
  const found = [];
  let rule = null;
  text.split('\n').forEach((line, i) => {
    if (HEADING.test(line)) rule = null;
    rule = line.match(RULE_START)?.[1] ?? rule;
    if (rule) found.push({ rule, line: i + 1, text: line });
  });
  return found;
}

/**
 * Knowledge files over their word budget, and history anywhere in a principle or in a heading.
 * @param {import('./read.mjs').Snapshot} snapshot
 * @returns {import('./finding.mjs').Finding[]} reports, fixed with `/craft:wrap-up`: it routes what
 *   doesn't belong in the always-loaded files to the file it belongs in, and history to git or an ADR
 * @example budget(readRepo('.')) // → [{ check: 'budget', file: 'CLAUDE.md', message: 'every session loads 1,301 words …' }]
 */
export function budget(snapshot) {
  const { docs, alwaysLoaded } = snapshot;
  const at = (f) => snapshot.where?.[f] ?? f;
  const limit = budgets(docs['AGENTS.md']);
  const findings = [];
  const found = (file, line, message) => findings.push({ check: 'budget', level: 'report', file, line, message, fixWith: '/craft:wrap-up' });

  const loaded = alwaysLoaded.filter((f) => docs[f] != null);
  const total = loaded.reduce((sum, f) => sum + count(docs[f]), 0);
  if (loaded.length && total > limit['always-loaded']) {
    found(loaded[0], 1, `every session loads ${n(total)} words (${loaded.join(', ')}), over the ${n(limit['always-loaded'])} budget: move what isn't needed every session to the file it belongs in, or raise the budget with a \`Word budget:\` line in AGENTS.md`);
  }
  for (const file of ['architecture.md', 'security.md']) {
    if (docs[file] == null || count(docs[file]) <= limit[file]) continue;
    found(at(file), 1, `has ${n(count(docs[file]))} words, over the ${n(limit[file])} budget: cut what the code or an ADR already says, or raise the budget with a \`Word budget:\` line in AGENTS.md`);
  }

  let last = { rule: null, line: 0 }; // a note wrapped over consecutive lines is one finding
  for (const r of ruleLines(docs['principles.md'] ?? '')) {
    const hit = prose(r.text).match(HISTORY);
    if (!hit) continue;
    const same = r.rule === last.rule && r.line === last.line + 1;
    last = r;
    if (!same) found(at('principles.md'), r.line, `${r.rule} keeps history ("${hit[0]}"): say what holds now, and leave how it got here to git or an ADR`);
  }
  for (const file of [...new Set([...loaded, 'architecture.md', 'security.md'])]) {
    (docs[file] ?? '').split('\n').forEach((line, i) => {
      if (HEADING.test(line) && HISTORY.test(prose(line))) {
        found(at(file), i + 1, `the heading "${line.trim()}" is dated, a session log's mark: route what it holds to its file, and drop the heading`);
      }
    });
  }
  return findings;
}
