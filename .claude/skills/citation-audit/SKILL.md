---
name: citation-audit
description: Re-verify every citation in src/data/citations.yaml for link rot and staleness, independent of a full research run. Use periodically, or when a citation looks suspect.
---

Usage: `/citation-audit` (optionally `/citation-audit <dimension-id>` to scope to citations referenced by one dimension only).

1. Read `src/data/citations.yaml` (and, if scoped to a dimension, `src/data/dimensions.yaml` to find which citation keys that dimension actually references).
2. For each citation key in scope, launch a `citation-verifier` subagent in parallel via the Agent tool (`subagent_type: "citation-verifier"`), passing it the key's `href` and `note`/quote, and asking it to fetch and confirm the source resolves and still supports the note, flagging staleness for anything over ~12 months old on a fast-moving agentic-development topic.
3. Compile a report: which keys are `verified: true` with no issue, which have an `issue` worth a human look (broken link, content drift, staleness flag), grouped by severity (broken > content mismatch > staleness-only).
4. Do not edit `citations.yaml` yourself — present the report and let the user decide what to fix, update, or leave as-is.
