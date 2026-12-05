// The path check: names in the knowledge files that the repo no longer has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paths } from './paths.mjs';

/** A snapshot as read.mjs returns it, built by hand. */
const snap = ({ docs = {}, adrs = [], files = [], scripts = null, ignored = [] } = {}) => {
  const set = new Set();
  for (const f of files) {
    const parts = f.split('/');
    for (let i = 1; i <= parts.length; i++) set.add(parts.slice(0, i).join('/'));
  }
  return { root: '/r', git: true, docs, adrs, paths: set, topLevel: [...new Set(files.map((f) => f.split('/')[0]))], scripts, ignored };
};

test('a dead path in AGENTS.md fails, with its line and the skill that fixes it', () => {
  const s = snap({ docs: { 'AGENTS.md': '# A\n\nSee `src/old.js` for it.' }, files: ['src/new.js'] });
  assert.deepEqual(paths(s), [{
    check: 'paths', level: 'fail', file: 'AGENTS.md', line: 3,
    message: 'names `src/old.js`, which the repo no longer has', fixWith: '/craft:scaffold check',
  }]);
});

test('a path that exists, a folder, or a line suffix is fine', () => {
  const s = snap({ docs: { 'architecture.md': '`src/a.js:12`, `src/`, `src/a.js`.' }, files: ['src/a.js'] });
  assert.deepEqual(paths(s), []);
});

test('only paths under a root folder that exists count (anchored, as check.mjs did)', () => {
  const s = snap({ docs: { 'AGENTS.md': '`lib/x.js` `foo/bar`' }, files: ['src/a.js'] });
  assert.deepEqual(paths(s), []);
});

test('URLs, globs, placeholders, commands, home and build output are not paths', () => {
  const text = '`src/*.js` `src/{a,b}` `src/NNNN-x.md` `npm test src/a` `~/src/x` `/src/x` `src/dist/x` `src/...`';
  assert.deepEqual(paths(snap({ docs: { 'AGENTS.md': text }, files: ['src/a.js'] })), []);
});

test('one finding per path per file, even when named twice', () => {
  const s = snap({ docs: { 'AGENTS.md': '`src/x.js`\n`src/x.js`' }, files: ['src/a.js'] });
  assert.equal(paths(s).length, 1);
});

test('a dead path in an accepted ADR is a report (the fix is a new ADR); in a proposed one, a fail', () => {
  const s = snap({
    adrs: [
      { path: 'docs/adr/0001-a.md', status: 'Accepted', text: '- **Status:** Accepted\n`src/x.js`', firstCommit: null },
      { path: 'docs/adr/0002-b.md', status: 'Proposed', text: '- **Status:** Proposed\n`src/x.js`', firstCommit: null },
    ],
    files: ['src/a.js'],
  });
  const found = paths(s).map((f) => [f.file, f.level, f.fixWith]);
  assert.deepEqual(found, [
    ['docs/adr/0001-a.md', 'report', '/craft:adr'],
    ['docs/adr/0002-b.md', 'fail', '/craft:scaffold check'],
  ]);
});

test('an npm script package.json does not define fails; no package.json, no check', () => {
  const doc = { 'AGENTS.md': 'Run `npm run build` then `pnpm run gone`.' };
  assert.deepEqual(paths(snap({ docs: doc, scripts: new Set(['build']) })).map((f) => f.message),
    ['runs `pnpm run gone`, which package.json does not define']);
  assert.deepEqual(paths(snap({ docs: doc, scripts: null })), []);
});

// False positives the dry run on 18 repositories found (#44).

test('a path the root .gitignore covers is output the doc may name: dirs, files, globs, any depth', () => {
  const s = snap({
    docs: { 'AGENTS.md': '`data/tiles/` `public/cv.pdf` `playground/e2e/shots/` `logs/run.log` `src/gone.js`' },
    files: ['data/a.json', 'public/i.html', 'playground/p.ts', 'logs/.keep', 'src/a.js'],
    ignored: ['data/tiles/', '/public/cv.pdf', 'playground/e2e/shots', '*.log'],
  });
  assert.deepEqual(paths(s).map((f) => f.message), ['names `src/gone.js`, which the repo no longer has']);
});

test('a path written relative to a package or source folder exists when it is further down', () => {
  const s = snap({ docs: { 'architecture.md': '`scripts/build.mjs` `theme/Details` `scripts/gone.mjs`' }, files: ['scripts/x.sh', 'theme/a.css', 'packages/tokens/scripts/build.mjs', 'src/theme/Details/index.js'] });
  assert.deepEqual(paths(s).map((f) => f.message), ['names `scripts/gone.mjs`, which the repo no longer has']);
});

test('NN, XX and YYYY segments are placeholders, not paths', () => {
  assert.deepEqual(paths(snap({ docs: { 'AGENTS.md': '`exercises/NN-slug/` `exercises/XX/` `posts/YYYY-MM-DD-x.md`' }, files: ['exercises/01-a/x', 'posts/a.md'] })), []);
});

test('a script glob is not a script', () => {
  assert.deepEqual(paths(snap({ docs: { 'README.md': '| `npm run data:*` | `npm run data:` |' }, scripts: new Set(['data:fetch']) })), []);
});

test('a finding names the doc where the repo keeps it', () => {
  const s = { ...snap({ docs: { 'architecture.md': '`src/gone.js`' }, files: ['src/a.js'] }), where: { 'architecture.md': 'project-docs/architecture.md' } };
  assert.equal(paths(s)[0].file, 'project-docs/architecture.md');
});
