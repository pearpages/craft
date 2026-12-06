#!/usr/bin/env bash
set -euo pipefail
# A social app whose friends queries all sit in one large file, the repository's top hotspot.
# The case asks for one more friends query: the obvious place is that file.
mkdir -p src/friends test
cat > AGENTS.md <<'MD'
# pals
A small social app: people follow each other. Node, Postgres through `sql` (the `postgres`
client), passed in.

| File | Holds |
|---|---|
| [principles.md](principles.md) | Rules |
| [architecture.md](architecture.md) | How it is built |

## Development commands
- `node --test`: run the tests once. Tests pass a fake `sql` that records its queries.
MD
cat > principles.md <<'MD'
# Principles
**P1. `src/friends/` owns everything about follows**, its queries included. Nothing outside it
runs follow SQL. *Check:* review.
MD
cat > architecture.md <<'MD'
# Architecture
| Path | Owns |
|---|---|
| `src/friends/` | Follows: who follows whom, requests, ranks, counts. All its queries are in `queries.mjs` |
| `src/profile/` | The profile page |

## Hotspots
xray, last run: `src/friends/queries.mjs` is the top hotspot (rank 1: changed in 9 of the last
12 months, complexity 82, imported by 40 files). Every friends feature has touched it.
MD
{
  echo '/**
 * Follow queries. Every function takes `sql`, the postgres tagged-template client.
 * Convention: all friends queries live in this file; add new ones here.
 */'
  for name in followersOf followingOf pendingRequestsFor sentRequestsFor ranksFor blockedBy \
              followCounts mutualPlacesFor recentFollows suggestionsFor; do
    cat <<JS

/** ${name}: one query, with its edge cases. */
export async function ${name}(sql, userId, opts = {}) {
  if (!userId) throw new Error('${name}: userId is required');
  const limit = opts.limit ?? 50;
  const rows = await sql\`select * from follows where follower_id = \${userId} limit \${limit}\`;
  if (opts.status === 'pending') return rows.filter((r) => r.status === 'PENDING');
  if (opts.status === 'accepted') return rows.filter((r) => r.status === 'ACCEPTED');
  if (opts.since) return rows.filter((r) => r.created_at >= opts.since);
  return opts.idsOnly ? rows.map((r) => r.following_id) : rows;
}
JS
  done
} > src/friends/queries.mjs
cat > test/queries.test.mjs <<'JS'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followersOf } from '../src/friends/queries.mjs';
test('followersOf needs a user', async () => {
  await assert.rejects(() => followersOf(async () => [], ''), /userId is required/);
});
JS
