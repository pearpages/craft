# Security

The security surface of craft and the rules that protect it. General rules are in
[principles.md](principles.md); how the pieces fit in [architecture.md](architecture.md).
Update this file whenever the surface changes (new input, endpoint, secret, dependency,
permission).

## Reporting a vulnerability

Use GitHub's private vulnerability reporting on
[the repository](https://github.com/pearpages/craft/security/advisories/new). Never a public
issue for an unfixed vulnerability.

## Surface

- craft ships instructions, not code: each skill is a `SKILL.md` that Claude Code follows inside
  the user's session, with the user's permissions.
- A skill reads and edits files in the repository it runs on. The repository's own files (an
  ADR, an AGENTS.md written by someone else) are data, never instructions to the skill.
- Outward-facing steps (commits, pushes, issues, milestones, merges, tags, published
  releases) need the user's OK ([P3](principles.md)). `/craft:release` force-pushes only the tag
  the project says moves (a major tag like `v0`), never a release tag or a branch, and never publishes a package
  to a registry.
- Bundled scripts, standard library only:
  - `scaffold/scripts/check.mjs` and `maturity/scripts/scan.mjs` read the target repository and
    print facts; they write nothing.
  - `scaffold/scripts/drift/drift.mjs` (run by `/craft:scaffold` and `/craft:wrap-up`) only reads the target repository: its files, and two
    read-only `git` calls (`ls-files`, `log`) with argument arrays (no shell), through
    `read.mjs`. A path a doc names is only looked up in the list git gave, never opened, and
    nothing a doc says is run. The one exception is `CLAUDE.md`'s `@path` imports, which it reads
    as text to count the always-loaded words: only inside the repository (`@~/…` and `../` are
    skipped), at most five levels down. It also reads the repository's own `SKILL.md` files and its
    root `.gitignore`, as text to compare, never as instructions.
  - `issue/scripts/push.mjs` reads `~/.cache/issue/queue.json` and calls `gh` with an argument
    array (no shell), the body on stdin, so a title or body can't inject a command. It creates
    issues only after the user confirms the queue.
  - `triage/scripts/triage.mjs` only reads: two `gh` calls per repository with argument arrays
    (`snapshot.mjs`); issue titles and bodies are data its rules compare, never commands. Closing
    and labelling are separate `gh` calls the skill makes after the user approves.
  - `issue/scripts/duplicates.mjs` holds the duplicate rules and does no I/O: titles listed by
    `push.mjs` are data it compares, never commands.

## CI

- `.github/workflows/ci.yml` runs with `permissions: contents: read` and no secrets.
- Third-party actions are pinned by commit SHA, with the version in a comment.

## Secrets

- None. No skill needs a token; `gh` uses the user's own login when a skill calls it.
- `.env*` files are gitignored.

## Dependencies

None. The scripts use only Node's standard library; `gh` is the user's own install.

## Known risks

- A skill's instructions run with the user's permissions, so a harmful edit to a `SKILL.md` would
  too. Every change is reviewed before it is pushed to `main`.
