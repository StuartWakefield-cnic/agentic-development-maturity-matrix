---
name: research-dimension
description: Run the adversarial research pipeline for one Maturity Matrix dimension, proposing new cited, facilitation-tested criteria as a reviewable draft. Use when refreshing a dimension's content against current agentic-development practice.
---

Usage: `/research-dimension <dimension-id>` — `<dimension-id>` is one of `found`, `product`, `test`, `guard`, `evals`, `obs`, `platform` (see `src/data/dimensions.yaml`).

1. Confirm `<dimension-id>` matches an existing `id:` in `src/data/dimensions.yaml`.
2. Call the Workflow tool with `name: "maturity-research-pipeline"` and `args: { dimensionId: "<dimension-id>" }`.
3. Report the result to the user: candidate count, the facilitation gate's pass/fail and objections, and the `draftPath`/citation draft path for them to review — make clear nothing has been written to `src/data/dimensions.yaml` or `citations.yaml` yet, and that applying the draft is a manual step for the user to do (or ask you to do) after reviewing it.
4. If `candidateCount` is 0, report why (no claims survived verification, or all candidates were rejected) rather than treating it as an error.
