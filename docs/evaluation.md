# Evaluation

The suite contains 12 fixed staged-patch fixtures: 5, 20, and 40 changed paths, each with four scenarios (valid, out of scope, missing required, and combined). Expected statuses and violation sets were fixed before running the checker.

A false positive (FP) is a detected violation absent from the expected set. A false negative (FN) is an expected violation the checker did not report. Violations are compared by kind and path or pattern; the case statuses are checked separately. These fixtures test scope checking, not patch correctness.

`bun run evaluate` measures each check, but preserves the published timing snapshot when the non-timing results are unchanged. This keeps repeated regeneration byte-identical. The total is summed before rounding. To refresh the snapshot, clear the table between the markers and rerun the evaluator.

<!-- EVAL:START -->
| # | Paths | Scenario | Expected | Actual | Violations | FP | FN | ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 5 | valid | pass | pass | — | 0 | 0 | 0.834 |
| 2 | 5 | out_of_scope | fail | fail | out_of_scope: config/ci.yml | 0 | 0 | 0.071 |
| 3 | 5 | missing_required | fail | fail | missing_required: tests/help.test.ts | 0 | 0 | 0.055 |
| 4 | 5 | combined | fail | fail | out_of_scope: config/ci.yml; missing_required: tests/help.test.ts | 0 | 0 | 0.088 |
| 5 | 20 | valid | pass | pass | — | 0 | 0 | 0.122 |
| 6 | 20 | out_of_scope | fail | fail | out_of_scope: config/ci.yml | 0 | 0 | 0.110 |
| 7 | 20 | missing_required | fail | fail | missing_required: tests/help.test.ts | 0 | 0 | 0.102 |
| 8 | 20 | combined | fail | fail | out_of_scope: config/ci.yml; missing_required: tests/help.test.ts | 0 | 0 | 0.119 |
| 9 | 40 | valid | pass | pass | — | 0 | 0 | 0.198 |
| 10 | 40 | out_of_scope | fail | fail | out_of_scope: config/ci.yml | 0 | 0 | 0.185 |
| 11 | 40 | missing_required | fail | fail | missing_required: tests/help.test.ts | 0 | 0 | 0.196 |
| 12 | 40 | combined | fail | fail | out_of_scope: config/ci.yml; missing_required: tests/help.test.ts | 0 | 0 | 0.180 |
| **12 cases** | — | — | — | — | — | **0** | **0** | **2.260** |
<!-- EVAL:END -->
