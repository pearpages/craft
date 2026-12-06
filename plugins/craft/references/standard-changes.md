# Knowledge standard: versions

What the knowledge standard asks of a repository, version by version. A repository says which
version it follows with one line in its `AGENTS.md`:

> Knowledge standard: craft v1 (`/craft:scaffold check` upgrades it)

`/craft:scaffold` writes that line; `/craft:scaffold check` reads it and applies only the entries
above it, newest last; workbench's `sweep-standard.ts` files an upgrade issue in every repository
that is behind. A repository with no line is treated as v0: it gets the full check.

**Adding a version** (craft's P5): any change to what the standard asks of a repository (a new
file, a new section, a new rule a repository must follow) adds an entry here, in the same
commit. Each entry says what changed and, as checkable bullets, what a repository has to do. A
change that asks nothing of repositories (a skill's wording, a new skill) needs no entry.

## v1 — 2026-11-09

The baseline: everything the standard asked for when versioning started. A repository moving
from v0 runs the full `/craft:scaffold check`, then:

- [ ] The knowledge files exist and comply: `README.md`, `AGENTS.md`, `CLAUDE.md` as a shim,
      `principles.md`, `architecture.md`, `decisions.md` + `docs/adr/`, `security.md`, and
      `LICENSE` when distributed.
- [ ] Open work is in GitHub Issues with the `type:` / `priority:` / `area:` labels; no
      `tasks.md` unless `AGENTS.md` says a tool still reads it.
- [ ] `security.md` states the real surface and the dependency policy
      (`/craft:security check`).
- [ ] Dependency updates are automated when the repository has dependencies
      (Dependabot; `/craft:ci` offers it).
- [ ] Mistakes follow the lessons ladder (contract § 3c): every principle has a real *Check*
      where one is possible, or an issue proposing it.
- [ ] `AGENTS.md` carries the line `Knowledge standard: craft v1`.

## v2 — 2026-11-09

`architecture.md` says how the project is tested, so the next person can run the tests and
knows which kind to add.

- [ ] `architecture.md` has a section on testing (a heading with "test" in it, such as
      "How it's tested" under "Build, test, deploy") that names the kinds of tests, where each
      lives, and the one command that runs them once (never watch mode). No tests yet? Say so,
      and file an issue.
- [ ] `AGENTS.md` carries the line `Knowledge standard: craft v2`.

## v3 — 2026-12-05

The knowledge stays true, not just present: `drift.mjs` checks it
([ADR-0006](../../../docs/adr/0006-standard-checks-knowledge-is-true.md)). Run it with
`/craft:scaffold check`, or directly:
`node <craft>/skills/scaffold/scripts/drift/drift.mjs <repo>`.

- [ ] `drift.mjs` reports no `fail` findings: every path and `npm run` script the knowledge
      files name exists, and every P number a skill cites is in `principles.md`.
- [ ] Every principle's *Check* names a mechanism (a command, test, lint rule, CI, eval or
      hook), links an issue that will add one, or says `No script: <reason>`.
- [ ] Every `report` finding is fixed or waved off in writing: a `Word budget:` line in
      `AGENTS.md`, an ADR accepted or superseded, a skill line given its P number, or a note in
      `AGENTS.md` saying why the rest stand.
- [ ] `AGENTS.md` carries the line `Knowledge standard: craft v3`.

## v4 — 2026-12-05

A repository may keep its knowledge files in a folder instead of the root
([ADR-0007](../../../docs/adr/0007-knowledge-files-folder.md)), and says so where every agent
reads first.

- [ ] If `principles.md`, `architecture.md`, `decisions.md` and `security.md` aren't at the root,
      `AGENTS.md` has the line `` Knowledge files: `<folder>/` ``, and the ADRs are in
      `<folder>/adr/` or `<folder>/docs/adr/`. `README.md`, `AGENTS.md` and `CLAUDE.md` stay at
      the root. Files at the root need no line.
- [ ] `AGENTS.md` carries the line `Knowledge standard: craft v4`.
