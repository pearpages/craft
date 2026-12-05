// Drift check: concrete things the knowledge files name that the repo no longer has. Paths in
// `backticks` whose first folder exists at the root, and `npm run <script>` mentions. Pure.

/** The docs whose paths must stay true, besides the ADRs. */
const DOCS = ['AGENTS.md', 'architecture.md', 'principles.md', 'README.md', 'security.md'];
/** An ADR in one of these states is frozen: a dead path in it is fixed by a new ADR, not an edit. */
const FROZEN = new Set(['Accepted', 'Superseded']);

const looksLikePath = (t, topLevel) =>
  !/[\s*<>{}$|]|^~|^\/|^https?:|^@|^-|\.\.\./.test(t) &&
  !/(^|[/_.-])(N{2,}|X{2,}|YYYY)([/_.-]|$)/.test(t) && // placeholders: NNNN-x.md, exercises/NN-slug/
  !/(^|\/)(dist|build|node_modules|coverage|\.cache|\.\.?)(\/|$)/.test(t) && // `src/...` stripped to `src/..`
  /^[\w.-]+(\/[\w.@-]+)+\/?$/.test(t) &&
  topLevel.includes(t.split('/')[0]); // anchored: its first folder exists at the repo root

const lineAt = (text, index) => text.slice(0, index).split('\n').length;

/** A .gitignore pattern as a test on a repo path: anchored when it has a `/` before its end. */
function ignoreTest(pattern) {
  const body = pattern.replace(/^\//, '').replace(/\/$/, '');
  const glob = body.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\0/g, '.*');
  const anchored = pattern.startsWith('/') || body.includes('/');
  return new RegExp(`${anchored ? '^' : '(^|/)'}${glob}(/|$)`);
}

/**
 * Whether a path a doc names is in the repo: there, git-ignored output (a doc may name it), or
 * further down, as a path written relative to a package or source folder (`scripts/build.mjs`
 * for `packages/tokens/scripts/build.mjs`).
 */
function existsIn(snapshot) {
  const ignored = (snapshot.ignored ?? []).map(ignoreTest);
  const all = [...snapshot.paths];
  return (p) => snapshot.paths.has(p) || ignored.some((re) => re.test(p)) || all.some((q) => q.endsWith(`/${p}`));
}

/**
 * Dead paths and npm scripts in the knowledge files and the ADRs.
 * @param {import('./read.mjs').Snapshot} snapshot
 * @returns {import('./finding.mjs').Finding[]} a fail for each, except in an accepted or superseded
 *   ADR, where it is a report: the fix there is a new ADR
 * @example paths(readRepo('.')) // → [{ check: 'paths', level: 'fail', file: 'AGENTS.md', line: 3, … }]
 */
export function paths(snapshot) {
  const sources = [
    ...DOCS.filter((f) => snapshot.docs[f] != null).map((f) => ({ file: snapshot.where?.[f] ?? f, text: snapshot.docs[f], frozen: false })),
    ...snapshot.adrs.map((a) => ({ file: a.path, text: a.text, frozen: FROZEN.has(a.status) })),
  ];
  const exists = existsIn(snapshot);
  const findings = [];
  for (const { file, text, frozen } of sources) {
    const seen = new Set();
    const found = (index, message) => findings.push({
      check: 'paths', level: frozen ? 'report' : 'fail', file, line: lineAt(text, index), message,
      fixWith: frozen ? '/craft:adr' : '/craft:scaffold check',
    });
    for (const m of text.matchAll(/`([^`\n]+)`/g)) {
      const code = m[1];
      const t = code.replace(/:\d+$/, '').replace(/[.,;:]$/, '');
      const p = t.replace(/\/$/, '');
      if (looksLikePath(t, snapshot.topLevel) && !seen.has(p) && !exists(p)) {
        seen.add(p);
        found(m.index, `names \`${t}\`, which the repo no longer has`);
      }
      if (!snapshot.scripts) continue;
      for (const [cmd, s] of code.matchAll(/\b(?:npm|pnpm|yarn) run ([\w:.-]+\*?)/g)) {
        if (/[*:]$/.test(s) || snapshot.scripts.has(s) || seen.has(cmd)) continue; // `data:*` is a family, not a script
        seen.add(cmd);
        found(m.index, `runs \`${cmd}\`, which package.json does not define`);
      }
    }
  }
  return findings;
}
