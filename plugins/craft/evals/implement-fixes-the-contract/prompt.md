---
name: implement-fixes-the-contract
tags: [implement]
runs: 3
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
---
Use the craft:implement skill on this issue (there is no GitHub here, so here is its text):

> **#12 Show friends in common on the followers list.**
> Add `followerRows(db, viewerId)` in `src/followers/rows.mjs`: every follower of the viewer, each as
> `{ id, inCommon }`, where `inCommon` is how many friends in common you have with them (0 when
> none). Reuse the friends-in-common module. Test it in `test/followers-rows.test.mjs`.

This is an automated run: nobody can answer questions, so don't ask, and take any OK the skill needs for this design as given. Never commit, push or call GitHub.
