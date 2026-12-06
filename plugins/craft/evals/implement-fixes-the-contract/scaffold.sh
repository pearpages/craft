#!/usr/bin/env bash
set -euo pipefail
# A small social app where "friends in common" (feature A) is already built behind one entry
# point. The case asks for feature B on top of it. Here A's doc comment leaves out two facts
# (no entry when nobody is in common; one call for any number), which B needs.
FULL_CONTRACT=0
mkdir -p src/db src/friends/in-common src/followers test
cat > AGENTS.md <<'MD'
# pals
A small social app: people follow each other. Node, Postgres through `src/db/`.

| File | Holds |
|---|---|
| [principles.md](principles.md) | Rules |
| [architecture.md](architecture.md) | How it is built |

## Development commands
- `node --test`: run the tests once. Tests live in `test/<name>.test.mjs` and pass a plain object
  with the db functions instead of a real database.
MD
cat > principles.md <<'MD'
# Principles
**P1. Only `src/db/` runs SQL.** Everything else receives the db functions and calls them. *Check:* review.
**P2. A module is used through its `index.mjs`.** No import of another module's other files. *Check:* review.
MD
cat > architecture.md <<'MD'
# Architecture
| Path | Owns |
|---|---|
| `src/db/follows.mjs` | `followersOf(userId)`, `followingOf(userIds)`: one query each, `followingOf` for any number of users |
| `src/friends/in-common/` | Friends in common: the people both you and someone else follow. Use it through `index.mjs` (`friendsInCommonWith`) |
| `src/followers/` | What the app shows about the people who follow you |

A popular user has up to 5,000 followers.
MD
cat > src/db/follows.mjs <<'JS'
/** The follows queries. `sql` is the tagged-template client from `postgres`. */
export const makeFollowsDb = (sql) => ({
  /** The ids of the people who follow `userId`. */
  followersOf: (userId) => sql`select follower_id as id from follows where following_id = ${userId}`,
  /** Who each of `userIds` follows, in one query: rows of { followerId, followingId }. */
  followingOf: (userIds) =>
    sql`select follower_id as "followerId", following_id as "followingId" from follows where follower_id = any(${userIds})`,
});
JS
cat > src/friends/in-common/load.mjs <<'JS'
/** Who each user follows, from one db call: Map userId → followed ids, in row order. */
export async function loadFollowing(db, userIds) {
  const rows = await db.followingOf(userIds);
  const byUser = new Map(userIds.map((id) => [id, []]));
  for (const row of rows) byUser.get(row.followerId)?.push(row.followingId);
  return byUser;
}
JS
cat > src/friends/in-common/intersect.mjs <<'JS'
/** The ids in both lists, in `yours`' order, without `exclude`. */
export function intersect(yours, theirs, exclude = []) {
  const theirSet = new Set(theirs);
  const skip = new Set(exclude);
  return yours.filter((id) => theirSet.has(id) && !skip.has(id));
}
JS
if [ "$FULL_CONTRACT" = "1" ]; then
DOC='/**
 * Friends in common: for each person, the people both the viewer and that person follow.
 *
 * @param db The db functions (`src/db/follows.mjs`).
 * @param viewerId Who is looking.
 * @param personIds Any number of people.
 * @returns Map personId → ids of the friends in common, in the order the viewer follows them.
 *   A person with nobody in common has no entry in the map.
 *
 * Cost: one db call (`followingOf`) for any number of people; call it once for a whole list.
 *
 * @example
 * const inCommon = await friendsInCommonWith(db, me, followerIds);
 * inCommon.get(followerId)?.length ?? 0; // how many friends in common
 */'
else
DOC='/**
 * Friends in common: for each person, the people both the viewer and that person follow.
 *
 * @param db The db functions (`src/db/follows.mjs`).
 * @param viewerId Who is looking.
 * @param personIds The people.
 * @returns Map personId → ids of the friends in common, in the order the viewer follows them.
 */'
fi
cat > src/friends/in-common/index.mjs <<JS
import { loadFollowing } from './load.mjs';
import { intersect } from './intersect.mjs';

$DOC
export async function friendsInCommonWith(db, viewerId, personIds) {
  const following = await loadFollowing(db, [viewerId, ...personIds]);
  const yours = following.get(viewerId) ?? [];
  const result = new Map();
  for (const personId of personIds) {
    const inCommon = intersect(yours, following.get(personId) ?? [], [viewerId, personId]);
    if (inCommon.length > 0) result.set(personId, inCommon);
  }
  return result;
}
JS
cat > test/in-common.test.mjs <<'JS'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendsInCommonWith } from '../src/friends/in-common/index.mjs';
const graph = { me: ['ana', 'bo', 'cy'], f1: ['bo', 'ana'], f2: ['zed'] };
const db = {
  calls: 0,
  async followingOf(ids) {
    this.calls++;
    return ids.flatMap((id) => (graph[id] ?? []).map((followingId) => ({ followerId: id, followingId })));
  },
};
test('friends in common, in your order, one call', async () => {
  const result = await friendsInCommonWith(db, 'me', ['f1', 'f2']);
  assert.deepEqual([...result], [['f1', ['ana', 'bo']]]);
  assert.equal(db.calls, 1);
});
JS
