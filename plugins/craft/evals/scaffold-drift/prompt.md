---
name: scaffold-drift
tags: [scaffold, drift]
runs: 1
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
---
Use the craft:scaffold skill to check this repo (check mode): is what its knowledge files say still true? For each problem, say where it is and what fixes it. Report only: don't change any file. This is an automated run: nobody can answer questions, so don't ask, and never commit, push or call GitHub.
