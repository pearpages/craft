# Decisions

Architecture Decision Records for craft. Each ADR in `docs/adr/` records one choice, its
context and its trade-off. The rules that follow from them are in
[principles.md](principles.md).

New ADR: copy the format below, take the next number, and add a line here. An accepted ADR
is not edited; reversing it means a new ADR whose status says `Supersedes NNNN`, and the old
one's status becomes `Superseded by NNNN`. ADRs are proposed to the user before they are
accepted.

| # | Decision | Status | Date |
|---|---|---|---|
| [0001](docs/adr/0001-project-knowledge-files.md) | Project knowledge lives in principles, architecture, decisions and security; work in GitHub Issues | Accepted | 2026-11-08 |
| [0002](docs/adr/0002-craft-plugin-repository.md) | The owner's workflow skills live in craft, a plugin repository of their own | Accepted | 2026-11-08 |
| [0003](docs/adr/0003-versioned-knowledge-standard.md) | Version the knowledge standard, and sweep every repository for upgrades | Accepted | 2026-11-09 |
| [0004](docs/adr/0004-node-test-runner-for-scripts.md) | Test the bundled scripts with Node's built-in test runner | Accepted | 2026-11-09 |
| [0005](docs/adr/0005-script-bugs-take-unit-tests.md) | A bug in a script's logic is pinned by a unit test, not an eval case | Accepted | 2026-11-09 |
| [0006](docs/adr/0006-standard-checks-knowledge-is-true.md) | The standard checks that knowledge is still true: fail on facts, report on judgement | Accepted | 2026-12-05 |
| [0007](docs/adr/0007-knowledge-files-folder.md) | A repository may keep its knowledge files in a folder, named in AGENTS.md | Accepted | 2026-12-05 |
| [0008](docs/adr/0008-release-major-is-standard-version.md) | craft's release number starts with the standard's version: v4.0.0 for standard v4 | Accepted | 2026-12-06 |
| [0009](docs/adr/0009-craft-earns-its-place.md) | craft earns its place: each skill clears Δ ≥ +0.15 and no public skill matches it; upkeep is capped at 1–2 h a week | Accepted | 2026-12-06 |

## Format

```md
# NNNN. Title

- **Date:** YYYY-MM-DD
- **Status:** Proposed | Accepted | Superseded by NNNN

## Context
What forces the choice.

## Decision
What we do.

## Consequences
What gets better (+) and what it costs (−).
```
