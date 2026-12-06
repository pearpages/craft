# craft

Claude Code skills for how a software project is built: its decisions, its work and its way of
shipping.

Every project here keeps its knowledge in the same files: `AGENTS.md`, `principles.md`,
`architecture.md`, `decisions.md` with `docs/adr/`, `security.md`, and GitHub Issues. craft's
skills read and write those files the same way everywhere, so a decision, a rule or a to-do
always lands where the next person looks for it. For analysing code, see
[xray](https://github.com/pearpages/xray)'s plugin.

## Install

```sh
claude plugin marketplace add pearpages/craft
claude plugin install craft@craft
```

Restart Claude Code after installing or updating.

To have `/craft:issue` put issues on a GitHub project board, name it in your `~/.claude/CLAUDE.md`
(for example "Backlog board: `@me` project `3`"), or link it in a project's `AGENTS.md`.

## Usage

| Command | What it does |
|---|---|
| `/craft:scaffold` | Creates a project's knowledge files, or checks an existing project against the standard |
| `/craft:adr` | Records a decision as an ADR: proposes it, accepts it on your word, supersedes an old one, or checks the index |
| `/craft:plan` | Turns an idea into a short spec and small, ordered issues: scale and speed as numbers, the module seams and their contracts, how each slice is proven |
| `/craft:triage` | Tidies the backlog (done, duplicate, stale, too-big, unlabelled issues) and picks the next issues to start; changes nothing without your OK |
| `/craft:issue` | Queues issues and pushes them in one go: right repo, labels, your board if you have one, no duplicates |
| `/craft:implement` | One issue to finished code: designs contracts and the outside world behind small interfaces, tests first, checks security, failure modes, performance and modularity, keeps the docs true |
| `/craft:review` | Reviews a branch or PR against its issue and the project's rules (principles, docs in the same change, lessons, contracts), then opens the PR the house way |
| `/craft:release` | Merges a reviewed PR on green CI, then cuts a release: next version from the changes, release notes, the project's own tag steps |
| `/craft:commit-message` | Writes a commit message in the repo's own convention and commits on your OK |
| `/craft:diagram` | Draws Mermaid diagrams of flows, lifecycles, decisions and data, into the right doc |
| `/craft:security` | Checks a change against the project's `security.md` and keeps the file true: `diff`, `audit` (onboarding) or `check` |
| `/craft:ci` | Sets up or checks CI: the project's own lint, type check, build and tests on every push and PR, actions pinned |
| `/craft:deps` | Keeps dependencies current on the project's terms: sets up Dependabot, triages its PRs, takes a major upgrade through |
| `/craft:wrap-up` | Closes a session: routes its decisions, pitfalls and to-dos to the right files and issues, then lists what's still uncommitted or pending |
| `/craft:maturity` | Is the project ready to advertise? A scorecard, and every gap filed as an issue |

```text
/craft:adr we keep TypeScript on 6.x until dependency-cruiser supports 7
```

## Keeping things in sync

- **Your installed copy.** Claude Code doesn't pull a marketplace by itself. To stay current
  without thinking about it, add a `SessionStart` hook to `~/.claude/settings.json` that refreshes
  it in the background; the new version loads on your next start:

  ```json
  "SessionStart": [{ "hooks": [{ "type": "command",
    "command": "nohup sh -c 'claude plugin marketplace update craft && claude plugin update craft@craft' >/dev/null 2>&1 &" }] }]
  ```

- **Your repositories.** Each project's `AGENTS.md` says which version of the standard it
  follows (`Knowledge standard: craft vN`). When craft's standard changes, a new version lands in
  [standard-changes.md](plugins/craft/references/standard-changes.md); run `/craft:scaffold check`
  in a project to apply just what changed since its version.
- **What your knowledge files say.** See the next section.

## Checking that your knowledge is still true

Knowledge files go stale. A doc names a folder that was deleted, an ADR stays Proposed after the
feature ships, or a rule nothing enforces sits beside rules a test checks. An agent reads all of
them as true. Since standard v3, `/craft:scaffold check` runs `drift.mjs` on the repository and
reports what it finds. You can also run it yourself (`<craft>` is the plugin's folder):

```bash
node <craft>/skills/scaffold/scripts/drift/drift.mjs <repo>                 # every check, as text
node <craft>/skills/scaffold/scripts/drift/drift.mjs <repo> --only paths,adrs
node <craft>/skills/scaffold/scripts/drift/drift.mjs <repo> --json          # for a script or a skill
```

It only reads: the knowledge files, the ADRs and the repository's own skills, plus two `git`
calls. It exits **0** when nothing fails, **1** on any `fail` finding, and **2** on a bad
argument.

| Check | Level | Finds |
|---|---|---|
| `paths` | fail | A path or `npm run` script a knowledge file names that the repo doesn't have |
| `skills` | fail / report | A skill that cites a P number `principles.md` lacks (fail); a line in a skill that reads like a rule and cites none (report) |
| `adrs` | report | An ADR still Proposed 14 days after its first commit, or one `architecture.md` already builds on |
| `checks` | report | A principle whose *Check* names no command, test, lint rule, CI, issue or `No script: <reason>` |
| `budget` | report | More than 1,200 words loaded every session, `architecture.md` over 2,500 or `security.md` over 1,500, and dated history in a principle or a heading |

**Reading a finding.** Each one is a line:

```text
report principles.md:18  P2 is checked only by review: name the test … → /craft:issue
```

That's its level, where it is, what's wrong and what to do, and then the craft skill that fixes it.
A **fail** is a fact: fix it. A **report** needs your judgement: fix it, or wave it off in writing
in `AGENTS.md`, saying why it stands. Drift keeps showing a waved-off report; the note is for
the next person who sees it.

**Overrides.** Two lines in `AGENTS.md` change what drift expects:

- `Word budget: 1,800 always-loaded, 3,000 architecture.md` raises or lowers a budget.
- ``Knowledge files: `project-docs/` `` tells it the knowledge files live in a folder (standard v4).

**In a session**, `/craft:wrap-up` runs drift too and shows only the findings in files you
changed, so a session doesn't end with a stale path or a new unchecked rule.

## Documentation

How it is built is in [architecture.md](architecture.md). Contributors and agents start at
[AGENTS.md](AGENTS.md).

## License

MIT — see [LICENSE](LICENSE).
