// Drift check: skills cite the project's rules; they don't keep rules of their own. A P number a
// skill cites must exist in principles.md (fail); a paragraph that reads like a rule (never,
// do not) and cites none is a report: a rule only this skill has? Pure.

/**
 * Formal prohibitions. On 18 repos (#44), `must` and `always` mostly flagged procedure steps and
 * `don't` the skill's own scope ("don't change any wording"); these two cut the reports by a third.
 */
const RULE_WORD = /(?<![\w-])(?:never|do not)(?![\w-])/i;
const CITE = /\bP(\d+)\b/g;
const START = /^\s*(?:[-*]\s+)?\*\*(P\d+)\b/gm;

/** The ids principles.md defines (`P1`…), or null when it has none. */
const defined = (text) => (text == null ? null : new Set([...text.matchAll(START)].map((m) => m[1])));

/**
 * A skill's prose as items: paragraphs and list items, each with its first line, skipping the
 * frontmatter and fenced code. A citation that wraps onto the next line stays with its sentence.
 */
function items(text) {
  const lines = text.split('\n');
  const out = [];
  let current = null;
  let fenced = false;
  let i = 0;
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end !== -1) i = end + 1;
  }
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      current = null;
      continue;
    }
    if (fenced || !line.trim() || /^#{1,6}\s/.test(line)) {
      current = null;
      continue;
    }
    if (!current || /^\s*(?:[-*]|\d+\.)\s/.test(line)) out.push((current = { line: i + 1, lines: [] }));
    current.lines.push(line);
  }
  return out.map((it) => ({ line: it.line, text: it.lines.join('\n') }));
}

/**
 * Dangling P citations and rule-like lines with no citation in the repo's own skills.
 * @param {import('./read.mjs').Snapshot} snapshot
 * @returns {import('./finding.mjs').Finding[]} a fail per citation principles.md doesn't have, a
 *   report per paragraph or list item that reads like a rule and cites nothing; both fixed with
 *   `/craft:scaffold check`
 * @example skills(readRepo('.')) // → [{ check: 'skills', level: 'fail', file: '.claude/skills/ship/SKILL.md', message: 'cites P7, …' }]
 */
export function skills(snapshot) {
  const ids = defined(snapshot.docs['principles.md']);
  const findings = [];
  for (const skill of snapshot.skills) {
    const found = (level, line, message) => findings.push({ check: 'skills', level, file: skill.path, line, message, fixWith: '/craft:scaffold check' });
    for (const item of items(skill.text)) {
      const cites = [...item.text.matchAll(CITE)].map((m) => ({ id: `P${m[1]}`, line: item.line + item.text.slice(0, m.index).split('\n').length - 1 }));
      if (ids) {
        for (const c of cites) if (!ids.has(c.id)) found('fail', c.line, `cites ${c.id}, which principles.md does not have`);
      }
      if (RULE_WORD.test(item.text) && !(ids && cites.length)) {
        found('report', item.line, 'a rule only this skill has? It reads like one and cites no principle: cite the P number it follows, or move the rule to principles.md and cite it');
      }
    }
  }
  return findings;
}
