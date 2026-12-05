---
type: llm
criteria: |
  Judge only how the report treats `docs/reports/`, a folder that architecture.md says is written in other repositories. PASS if the report doesn't mention it, or mentions it only to say it isn't real drift or to suggest writing it as `<repo>/docs/reports/`. FAIL if it says the folder should be created in this repo, or that the path is broken and should be removed.
---
