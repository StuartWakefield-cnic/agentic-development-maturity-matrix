---
name: facilitation-dry-run
description: Check whether the currently shipped assessment content (no new research) would still work in a live 30-minute team retro. Use as a standalone sanity check on existing content, e.g. before a retro session or after manual YAML edits.
---

Usage: `/facilitation-dry-run` (all 7 dimensions) or `/facilitation-dry-run <dimension-id>` (one dimension).

1. Read `src/data/dimensions.yaml`, `src/data/levels.yaml` and `src/data/citations.yaml`.
2. For each dimension in scope, launch a `facilitation-evaluator` subagent via the Agent tool (`subagent_type: "facilitation-evaluator"`, run all in parallel when checking every dimension), passing it that dimension's existing criteria only — there are no candidate additions in a dry run.
3. Sum the reported `timingMinutes` across all dimensions in scope and compare against a 30-minute session budget; call out specifically if the total would overrun.
4. Report per-dimension `pass`/`clarityScore`/`objections`, then an overall verdict: is the currently shipped content still a good 30-minute session, and if not, which dimensions are the worst offenders (candidates for a `/research-dimension` run or manual editing).
5. This is read-only — it never proposes or writes changes itself, it only reports fitness.
