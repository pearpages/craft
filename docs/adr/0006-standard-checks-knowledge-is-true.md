# 0006. The standard checks that knowledge is still true

- **Date:** 2026-12-05
- **Status:** Accepted — chosen by the owner on 2026-12-05

## Context

Standards v1 and v2 say which knowledge files a repository keeps and when to add to them, never
whether what they say is still true, still needed, or enforced by anything. Measured on
my-blog-v3 ([the post](https://pearpages.com/blog/2026/11/30/i-wrote-a-rulebook-for-my-coding-agents-heres-where-it-breaks)):
about 3,700 words loaded every session, 9 of 23 rules checked only by review, an ADR still
Proposed for a shipped feature, and history notes in the rules. An agent reads all of it as
current. `check.mjs` already caught dead paths, but mixed them into its structure facts.

The alternatives were:

1. Leave truth to review and `/craft:wrap-up`'s routing. That's what let the drift happen.
2. Make every drift a failure. Word counts, an ADR's age or a rule-like sentence need a person's
   judgement; failing on them would make the check something to silence.
3. A separate script, `drift.mjs`, that **fails on facts** (a path or script that isn't there, a
   P number no principle has) and **reports** what needs judgement, each finding naming the
   craft skill that fixes it. This is the decision.

## Decision

- `scaffold/scripts/drift/` reads a repository once and runs pure checks: `paths` (fail),
  `adrs`, `checks`, `budget` and `skills` (report). A finding is
  `{ check, level, file, line, message, fixWith }`. `check.mjs` keeps structure only.
- `/craft:scaffold check` runs it on the whole repository; `/craft:wrap-up` runs it and shows
  findings in the files the session changed.
- Standard v3 asks a repository for no fail findings, a *Check* on every principle that names a
  mechanism, an issue or `No script: <reason>`, and every report either fixed or waved off in
  writing.
- **Skills cite rules; they don't own them.** A rule a skill follows lives in `principles.md`
  and the skill cites its P number.
- **Local only for now.** Running drift in a repository's CI is #35's decision.

## Consequences

- (+) Stale paths, open ADRs, unenforced rules and bloat surface every time scaffold or wrap-up
  runs, with the skill that fixes each.
- (+) The review-only count is a number a repository can watch fall.
- (−) Report findings are heuristics (the trigger words in `skills`, "linked" in `adrs`); the
  dry run on every repository (#44) tunes them, and until then some are noise.
- (−) Waving a report off is a written note, not a switch: drift keeps showing it.
