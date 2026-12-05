#!/usr/bin/env bash
# A repo that meets the structure standard but has one of each drift (#43):
#   paths  fail    architecture.md names src/legacy/, which doesn't exist
#   skills fail    .claude/skills/ship/SKILL.md cites P9, which no principle has
#   adrs   report  ADR-0002 Proposed for 30 days and named in architecture.md
#   checks report  P2 is checked only by review
#   budget report  P3's *Why* is dated history; AGENTS.md is over the always-loaded budget
#   skills report  the ship skill's "Never …" line cites no principle
set -euo pipefail

commit() { git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -q -m "$1"; }
ago() { date -u -d "$1 days ago" +%Y-%m-%dT12:00:00Z 2>/dev/null || date -u -v-"$1"d +%Y-%m-%dT12:00:00Z; }

git init -q -b main
mkdir -p docs/adr src .claude/skills/ship

cat > docs/adr/0001-project-knowledge-files.md <<'EOF'
# 0001. Project knowledge lives in its files

- **Date:** 2026-01-01
- **Status:** Accepted

## Context
Alternatives: a wiki, or files. Files.

## Decision
Files.

## Consequences
- (+) Found next to the code.
EOF
cat > docs/adr/0002-cache-results.md <<'EOF'
# 0002. Cache parsed results on disk

- **Date:** 2026-01-01
- **Status:** Proposed

## Context
Parsing is slow on big inputs. Alternatives: no cache, an in-memory cache, a disk cache.

## Decision
A disk cache in `.cache/`, keyed by the input's hash.

## Consequences
- (+) Second runs are fast.
- (−) A stale cache needs clearing.
EOF
D=$(ago 30); GIT_AUTHOR_DATE=$D GIT_COMMITTER_DATE=$D commit "docs: ADRs 0001 and 0002"

cat > README.md <<'EOF'
# demo
A tiny demo parser.
## Install
npm install demo
## Usage
import { parse } from "demo";
## Documentation
See architecture.md.
## License
MIT
EOF
printf '@AGENTS.md\n@principles.md\n' > CLAUDE.md
{
  cat <<'EOF'
# demo
A tiny demo parser.

| File | Holds |
|---|---|
| [principles.md](principles.md) | Rules |
| [architecture.md](architecture.md) | How it is built |
| [decisions.md](decisions.md) | ADR index |
| [Issues](https://github.com/example/demo/issues) | Open work |
| [security.md](security.md) | Security |
| [LICENSE](LICENSE) | MIT |

Knowledge standard: craft v4

## Development commands

- `npm run build`: compile.
- `npm test`: run the tests once.

## Notes on the input format
EOF
  for n in $(seq 1 40); do
    echo "- Field $n: a token of the input record, read left to right, trimmed of spaces, and kept as text until the parser checks its type against the schema."
  done
} > AGENTS.md
cat > principles.md <<'EOF'
# Principles
See [decisions.md](decisions.md) and [architecture.md](architecture.md).

**P1. Knowledge lives in its file.** *Why:* so the next person finds it. *Check:* `npm test` runs the doc lint.

**P2. The parser never throws on bad input; it returns an error value.** *Why:* callers handle
errors in one place. *Check:* review.

**P3. Public functions take plain data, not class instances.** *Why:* this was rewritten on
2026-03-02 after the v1 API used classes. *Check:* `npm test` covers each public function.
EOF
cat > decisions.md <<'EOF'
# Decisions

| ADR | Decision | Status | Date |
|---|---|---|---|
| [0001](docs/adr/0001-project-knowledge-files.md) | Project knowledge lives in its files | Accepted | 2026-01-01 |
| [0002](docs/adr/0002-cache-results.md) | Cache parsed results on disk | Proposed | 2026-01-01 |
EOF
cat > architecture.md <<'EOF'
# Architecture
See [principles.md](principles.md), [decisions.md](decisions.md), [security.md](security.md).

## Shape
A TypeScript library. `parse()` reads a record and returns data or an error value.

## Modules
| Path | Owns |
|---|---|
| `src/index.ts` | The public API |
| `src/legacy/` | The v1 parser, kept for old callers |

## Cache
Parsed results are cached on disk, as decided in `0002-cache-results.md`.

## Build, test, deploy
`npm run build` compiles with tsc; `npm test` runs node's test runner.
EOF
cat > security.md <<'EOF'
# Security

## Reporting a vulnerability
Email security@example.invalid.

## Surface
Input records from the caller, parsed into data. No network and no environment variables.

## Secrets
None.

## Dependencies
Runtime dependencies: none.

## Known risks
None known.
EOF
cat > .claude/skills/ship/SKILL.md <<'EOF'
---
name: ship
description: Build, test and tag a release of demo.
---

# ship

Run `npm run build` and `npm test`, then tag the version.

Keep the changelog in the release notes (P9).

Never tag a release on a Friday.
EOF
printf 'MIT License\n\nCopyright (c) 2026 demo\n' > LICENSE
printf 'node_modules/\n.env*\n.cache/\n' > .gitignore
printf 'root = true\n[*]\nindent_style = space\nindent_size = 2\n' > .editorconfig
printf 'export const parse = (s) => s.trim();\n' > src/index.ts
printf '{ "name": "demo", "private": true, "scripts": { "build": "tsc", "test": "node --test" } }\n' > package.json
commit "init"
