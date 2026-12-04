#!/usr/bin/env node
// Is a repository's knowledge still true? Reads the repo once (read.mjs), runs the checks (each a
// pure module) and prints what it found; it changes nothing. /craft:scaffold check and
// /craft:wrap-up run it; so can a person.
//
//   node drift.mjs [repo]                     # every check, as text
//   node drift.mjs [repo] --only paths,adrs   # just those checks
//   node drift.mjs [repo] --json              # { root, checks, counts, perCheck, findings } for a skill
//
// Exits 0 when nothing fails, 1 on any fail finding (reports never fail), 2 on a bad argument.

import { checks } from './checks.mjs';
import { paths } from './paths.mjs';
import { readRepo } from './read.mjs';

/**
 * One thing a check found.
 * @typedef {{
 *   check: string,
 *   level: 'fail' | 'report',
 *   file: string,
 *   line: number,
 *   message: string,
 *   fixWith: string,
 * }} Finding
 *   `fail` is a fact (a path that isn't there); `report` needs a person's judgement.
 *   `fixWith` is the craft skill that fixes it.
 */

/** Every check, by the name --only takes. Each is `(snapshot, { now }) => Finding[]`. */
const CHECKS = { paths, checks };

const args = process.argv.slice(2);
const only = args.includes('--only') ? (args[args.indexOf('--only') + 1] ?? '').split(',').filter(Boolean) : Object.keys(CHECKS);
const unknown = only.find((c) => !CHECKS[c]);
if (unknown || !only.length) {
  console.error(`Unknown check "${unknown ?? ''}". Name one or more of: ${Object.keys(CHECKS).join(', ')}.`);
  process.exit(2);
}
const root = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--only') ?? '.';

let snapshot;
try {
  snapshot = readRepo(root);
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
const now = new Date();
const findings = only.flatMap((c) => CHECKS[c](snapshot, { now }));
const counts = { fail: findings.filter((f) => f.level === 'fail').length, report: findings.filter((f) => f.level === 'report').length };
// Findings per check: the numbers a repo wants falling (`checks` is its review-only rules).
const perCheck = Object.fromEntries(only.map((c) => [c, findings.filter((f) => f.check === c).length]));

if (args.includes('--json')) {
  console.log(JSON.stringify({ root: snapshot.root, checks: only, counts, perCheck, findings }, null, 2));
} else {
  for (const f of findings) console.log(`${f.level.padEnd(6)} ${f.file}:${f.line}  ${f.message}  → ${f.fixWith}`);
  const by = Object.entries(perCheck).filter(([, n]) => n).map(([c, n]) => `${c} ${n}`).join(', ');
  console.log(findings.length ? `${counts.fail} fail, ${counts.report} report (${by}).` : 'No drift found.');
}
process.exit(counts.fail ? 1 : 0);
