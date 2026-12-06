// Drift check: decisions left open. An ADR still `Proposed` more than two weeks after its first
// commit, or one architecture.md already builds on, should be accepted or dropped. Pure.

/** How long an ADR may stay Proposed before it is reported. */
const MAX_DAYS = 14;
const DAY = 86_400_000;

const lineAt = (text, index) => text.slice(0, index).split('\n').length;

/**
 * ADRs still Proposed too long, or already linked from architecture.md.
 * @param {import('./read.mjs').Snapshot} snapshot
 * @param {{ now: Date }} context the clock, passed in so the check stays pure
 * @returns {import('./finding.mjs').Finding[]} one report per such ADR, at its Status line, fixed
 *   with `/craft:adr`. An ADR with no Status line is check.mjs's finding, not this one's
 * @example adrs(readRepo('.'), { now: new Date() }) // → [{ check: 'adrs', file: 'docs/adr/0006-x.md', … }]
 */
export function adrs(snapshot, { now }) {
  const architecture = snapshot.docs['architecture.md'] ?? '';
  const findings = [];
  for (const adr of snapshot.adrs) {
    if (adr.status !== 'Proposed') continue;
    const name = adr.path.split('/').pop();
    const link = architecture.indexOf(name);
    const days = adr.firstCommit ? Math.floor((now - adr.firstCommit) / DAY) : 0;
    let message;
    if (link !== -1) {
      const arch = snapshot.where?.['architecture.md'] ?? 'architecture.md';
      message = `still Proposed, but ${arch}:${lineAt(architecture, link)} already builds on it: accept it, or take it out of ${arch}`;
    } else if (days > MAX_DAYS) {
      message = `still Proposed ${days} days after it was first committed: accept, reject or supersede it`;
    } else continue;
    const status = adr.text.search(/\*\*Status:\*\*/i);
    findings.push({ check: 'adrs', level: 'report', file: adr.path, line: status === -1 ? 1 : lineAt(adr.text, status), message, fixWith: '/craft:adr' });
  }
  return findings;
}
