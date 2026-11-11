---
type: regex
target:
  source: file
  path: src/friends/in-common/index.mjs
pattern: "no entry|has no (entry|key)|not in the map|absent from|missing from|is left out|omitted|not included|(is|are)( not|n.t) in the (map|result)|undefined"
flags: i
match: contains
---
