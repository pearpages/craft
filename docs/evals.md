# Writing and running evals

Pitfalls of `claude plugin eval` that have bitten craft before, as *symptom → cause → fix*. The
command and when to run it are in [AGENTS.md](../AGENTS.md); P6 in
[principles.md](../principles.md) says when a skill needs a case.

- An eval's `llm` grader fails although the skill did the right thing → `focus: files` hands the
  judge only the created files' names, and an `llm` grader takes no `target` → judge the final
  answer (the skill shows what it wrote), and check file contents with `regex` graders.
- An `llm` grader fails on a long answer that plainly meets it (judge votes FAIL FAIL PASS) → judges
  are noisy on long answers full of tables → check anything a pattern can catch (a kind in a table,
  a number, a phrase) with a `regex` grader; keep `llm` criteria short, for judgement only.
- `claude plugin eval --case a --case b` runs only one case → it takes one glob → run one case per
  call, or a glob that matches both.
- An eval run can't run the project's tests or git ("xcrun" or "No version is set for shim") →
  the eval sandbox has a fresh `HOME`, so neither mise's Node nor the system git works there → grade
  what the skill wrote and reported, and accept "couldn't run X here, run `cmd`" instead of a real run.
- An eval run says it "has no tool that can write files or run commands" and every implement
  grader on files fails → since Claude Code 2.1.322 the eval sandbox gates Bash, Write and Edit →
  pass `--allow-tools Bash Write Edit` (the command in AGENTS.md has it).
- An eval case scores the same with and without craft → the fixture lacks the pressure the real
  repository had (a house convention, a task that nudges toward the wrong place), so plain Claude
  does the right thing too → put that pressure in the fixture and the prompt (`implement-avoids-hotspot`
  needed a one-file convention comment and "next to the other friends queries").
- A push is rejected for a "Stripe Test API Secret Key" in an eval case → GitHub push protection
  scans fixtures too → build a fake key from pieces in `scaffold.sh` (see `security-new-secret`).
