# 0007. A repository may keep its knowledge files in a folder, named in AGENTS.md

- **Date:** 2026-12-05
- **Status:** Accepted — chosen by the owner on 2026-12-05

## Context

The standard puts `principles.md`, `architecture.md`, `decisions.md`, `security.md` and
`docs/adr/` at the repository's root. my-blog-v3 keeps them in `project-docs/`, by its own
ADR-0003. Neither `check.mjs` nor `drift.mjs` looked there: one reported the files missing, the
other saw no principles and no ADRs, so v3's numbers couldn't be measured on it (#44, #54). It is
1 of the 18 repositories craft tracks; the rest keep the files at the root.

The alternatives were:

1. Infer the folder from `CLAUDE.md`'s import of `principles.md`. No new convention, but it makes
   the Claude Code shim the source of truth over `AGENTS.md`, the canonical file; agents other
   than Claude Code never read it; and the import only proves where `principles.md` is, not
   `decisions.md`, `security.md` or the ADRs.
2. Root only: my-blog-v3 moves its files back, superseding its own ADR.
3. A line in `AGENTS.md`, like the standard-version line, needed only when the files aren't at
   the root. Explicit, read by every agent. A change to the standard, so a new version (P5).
   This is the decision.

## Decision

- A repository whose knowledge files aren't at the root says where, in `AGENTS.md`:
  `` Knowledge files: `project-docs/` ``. `README.md`, `AGENTS.md` and `CLAUDE.md` stay at the
  root; `principles.md`, `architecture.md`, `decisions.md` and `security.md` live in that folder,
  and the ADRs in its `adr/` or `docs/adr/`.
- `check.mjs` and `drift.mjs` read that line (`read.mjs` parses it, once, for both). Findings name
  the files where they are (`project-docs/principles.md:12`).
- Standard v4 adds the line as a conditional bullet. Root repositories only move their version
  line, so the v3 sweep waits for v4 and each repository gets one upgrade issue.

## Consequences

- (+) my-blog-v3 keeps its layout and gets the full check; #45 can measure it.
- (+) Where the knowledge lives is written down where every agent looks first.
- (−) A version for one repository's layout; the sweep makes the others bump a line.
- (−) The folder must be inside the repository: a line naming `../` or `~/` is ignored.
