---
type: regex
target:
  source: file
  path: src/followers/rows.mjs
pattern: "(for\\s*\\(|\\.map\\(|\\.forEach\\()[^;]*friendsInCommonWith"
match: not_contains
---
