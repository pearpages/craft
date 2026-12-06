// Drift check: rules only a reviewer enforces. Each principle's *Check* should name what fails
// when the rule breaks (a command, a test file, a lint rule, CI, an eval, a hook), link the issue
// that will add one, or say `No script: <reason>`. Anything else is a report. Pure.

const START = /^\s*(?:[-*]\s+)?\*\*(P\d+)\b/;
const HEADING = /^#{1,6}\s/;
/** The *Check* label, in the house styles seen so far, and in Catalan and Spanish. */
const CHECK = /[*_]{1,2}(?:Check|Comprovació|Comprobación)(?::[*_]{1,2}|[*_]{1,2}:)/;

/** A command someone runs, or a file whose only job is to fail when a rule breaks. */
const COMMAND = /^(?:npm|pnpm|yarn|npx|node|claude|make|just|cargo|go|uvx?|pytest|python3?|bash|sh|deno|bun|mise)\b/;
const CHECK_FILE = /\.test\.|\.spec\.|_test\.|(^|\/)test_|(^|\/)tests?\/|\.github\/workflows\/|\.ya?ml$|githooks|\.husky\/|eslint|ruff|\.sh$/;
const CHECK_WORD = /\bCI\b|\b(?:lint|linter|typecheck|type check|tests?|evals?|hook)\b|\bexits? (?:1|non-zero)\b/i;
const ISSUE = /(?:^|[\s(;,])#\d+\b|github\.com\/[^/\s]+\/[^/\s]+\/(?:issues|pull)\/\d+/;
const NO_SCRIPT = /No script:\s*\S/;

const ASK = 'name the test, lint rule or command that enforces it, link the issue that will add one, or write `No script: <reason>`';

/** Whether a *Check* text names a mechanism, an issue, or a reason there is none. */
function enforced(check) {
  if (NO_SCRIPT.test(check) || ISSUE.test(check)) return true;
  const code = [...check.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
  if (code.some((c) => COMMAND.test(c) || CHECK_FILE.test(c))) return true;
  return CHECK_WORD.test(check.replace(/`[^`]*`/g, ''));
}

/** Each principle in principles.md: its id, first line and text, up to the next one or a heading. */
function principles(text) {
  const lines = text.split('\n');
  const found = [];
  let current = null;
  lines.forEach((line, i) => {
    const start = line.match(START);
    if (start || HEADING.test(line)) current = null;
    if (start) found.push((current = { id: start[1], line: i + 1, lines: [] }));
    if (current) current.lines.push(line);
  });
  return found;
}

/**
 * Principles that only a reviewer enforces, and those with no *Check* at all.
 * @param {import('./read.mjs').Snapshot} snapshot
 * @returns {import('./finding.mjs').Finding[]} one report per such principle, at its *Check* line (or
 *   its first line when it has none), fixed with `/craft:issue`; their number is the review-only count
 * @example checks(readRepo('.')) // → [{ check: 'checks', level: 'report', file: 'principles.md', line: 18, message: 'P3 is checked only by review: …' }]
 */
export function checks(snapshot) {
  const text = snapshot.docs['principles.md'];
  if (text == null) return [];
  const findings = [];
  for (const p of principles(text)) {
    const at = p.lines.findIndex((l) => CHECK.test(l));
    const found = (line, message) => findings.push({ check: 'checks', level: 'report', file: snapshot.where?.['principles.md'] ?? 'principles.md', line, message, fixWith: '/craft:issue' });
    if (at === -1) {
      found(p.line, `${p.id} has no *Check* line: ${ASK}`);
      continue;
    }
    const block = p.lines.slice(at).join(' ');
    const check = block.slice(block.search(CHECK)).replace(CHECK, '').replace(/\s+/g, ' ').trim();
    if (!enforced(check)) found(p.line + at, `${p.id} is checked only by review: ${ASK}`);
  }
  return findings;
}
