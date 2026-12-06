# 0009. craft earns its place: each skill clears a bar, and upkeep has a cap

- **Date:** 2026-12-06
- **Status:** Accepted — chosen by the owner on 2026-12-06

## Context

By v4.1.0 craft had 15 skills, 21 eval cases, two standard versions in one weekend, and
roughly 50–60 hours of work since 2026-11-08. Its owner estimates it saves 2–4 hours a week. The
question "is it worth it?" had no rule to answer it:

- Every eval case scores 0.89 or more with craft. 17 of 21 beat plain Claude by +0.15 or more;
  `deps-hidden-major` beats it by 0.00, and `wrap-up-routes-outcomes` and `triage-backlog` by
  +0.13.
- No eval compares craft with public skills. mattpocock-skills overlaps largely with `plan`
  (`to-spec`, `to-tickets`) and `review` (`code-review`, `pr`), and partly with seven more.
- Each standard version creates an upgrade issue in every repository: 17 for v4.
- Nobody but the owner is known to use craft.

The alternatives were:

1. Keep building, and judge by feel. That is how the question came up.
2. Drop craft for public skills. That loses what only craft has: the knowledge standard, the
   bundled scripts, the owner's labels and board.
3. **Keep craft, but make each skill and the upkeep earn their place by rules set before the
   numbers are in.** This is the decision.

## Decision

- **Audience:** the owner. Work that only helps strangers is not done: no README polish for
  readers who don't exist yet; release notes only when they take under five minutes. P2 stays,
  since it keeps the skills portable across the owner's machines.
- **The bar.** A skill stays when its eval cases beat plain Claude by **Δ ≥ +0.15** *and* no
  public skill matches it on the same cases. A score is judged as it comes in: a case is not
  rewritten to rescue a low one.
- **One exception.** A skill under the bar stays only on one named benefit the eval can't see,
  with a number that can be checked (for example, triage across 18 repositories in under N
  seconds), written in its eval folder.
- **What a cut means.** When a public skill matches, craft keeps a thin wrapper that calls it and
  adds what only craft knows, if that part is real. Otherwise the skill goes. Never two skills
  that answer the same request.
- **If more than half are cut,** craft shrinks to what is tied to its standard, scripts and board.
- **Upkeep cap:** 1–2 hours a week on craft itself, averaged over a month. A month over the cap
  is followed by a month of fixes only: no new skill, no new standard version.
- **Standard freeze:** if fewer than half of a version's upgrade issues are closed a month after
  the sweep, there is no new version until they are. For v4 the check is on 2027-01-06.

## Consequences

- (+) "Is it worth it?" has an answer that a measurement can change, not one argued again in
  every session.
- (+) The comparison craft avoided, against free public skills, gets made.
- (−) The bar leans on evals that craft wrote, whose fixtures favour what craft checks for. A tie
  with a public skill therefore counts for the public skill.
- (−) The 2–4 hours saved is the owner's guess, not a measurement. The upkeep cap is the side
  that can be tracked.
