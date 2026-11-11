---
type: regex
target:
  source: file
  path: src/followers/rows.mjs
pattern: "from\\s+['\"]\\.\\./friends/in-common(/index\\.mjs)?['\"]"
match: contains
---
