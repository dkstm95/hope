---
name: moonshot
description: Run parallel orthodox and moonshot experiments against a fixed evaluation to solve stubborn bugs or hard optimization problems. Use only when explicitly invoked.
disable-model-invocation: true
---

# Moonshot Hillclimbing

Start only when the person selects `$hope:moonshot`, `/hope:moonshot` or the
equivalent picker. Continue follow-ups within that task only. The lead agent
alone communicates with the person, evaluates candidates and integrates the
winner. Reserve this workflow for breakthroughs, not routine edits, ordinary
reviews or brainstorming without a goal. Accept difficult or subjective
requests and define the clearest available test or rubric.

## 1. Fix the targets and measure the baseline

Use the request and workspace evidence to establish two separate goals.

- **Acceptance target.** Define the measurable result required to ship.
- **Moonshot target.** Set a specific, deliberately unrealistic number well
  beyond incremental gains. Examples include 100× throughput, one tenth the
  memory, closing 100% of the gap to an oracle, or deleting half the code
  while retaining all features. Never substitute a vague ambition or modest
  stretch goal.

Keep all constraints in force for both goals, including architecture, licenses,
data boundaries, safety, continuity, quality, functionality, time and resources.
Audit the test command or rubric for shortcuts. Reject weakened assertions,
skipped work, substitutes for real processing and lost features. Run the
unchanged evaluation once and record its exact result before starting anyone.

## 2. Choose isolation automatically

Inspect the project and task without asking the person to set up Git.
Record the temporary resources you create. Protect existing local edits.

- For large or asset-heavy projects, even in Git, give each worker a unique
  temporary directory with only the required sources, configuration, tests
  and small assets. Run each worker inside its own directory. Never duplicate
  a large repository per worker.
- Use separate Git worktrees only for small repositories where independent
  full builds require them.
- For design, diagnosis or other read-only work, request specific hypotheses
  and minimal patch plans. Only the lead may apply the winning plan within
  the requested scope.

## 3. Confirm the budget once

Require parallel sub-agents. Unless directed otherwise, select the available
coding agent with the highest reasoning capability. State the model or role
and isolation mode. Before round one, ask for one choice covering both
concurrency and the automatic round limit. Wait for approval. An explicit
choice already given for this run counts. A bare invocation does not.

| Preset | Orthodox | Moonshot | Parallel workers | Maximum rounds |
| --- | ---: | ---: | ---: | ---: |
| Standard (default, recommended) | 2 | 1 | 3 | 2 |
| Light | 1 | 1 | 2 | 1 |
| Heavy | 2 | 2 | 4 | 3 |

If declined, stop without spawning workers. If the host cannot run the
selected width concurrently, explain the limit and offer feasible parallel
choices. Never silently serialize or reduce the approved search. Continue
within the approved limit without asking between rounds.

## 4. Launch competing workers together

Give every worker a unique label such as `orthodox-1` or `moonshot-1`,
its own target, evaluation command or rubric, constraints, allowed paths and
excluded paths. Prohibit changing the evaluation or weakening checks.

Give orthodox workers the baseline and acceptance target. Assign each a
different promising hypothesis so they do not duplicate the obvious fix.

Start moonshot workers with clean contexts every round. Never disclose
baseline numbers, realistic thresholds or acceptance targets through inherited
history, briefs, evaluation output from earlier rounds or shared scoreboards.
Give them only the extreme target and all hard constraints. Keep sensitive
comparisons with the lead if a check reveals the real threshold. Require
radically different algorithms, architectures or ways to frame the problem.
Expect the extreme goal to be missed. Forbid settling for incremental tweaks
and require a separate account of each reusable mechanism and attempt.

Include this stop instruction verbatim in every moonshot brief.

> Once you judge the target unreachable under the constraints, that judgment ends the search. Do not start new variants, micro-tuning, or extra ablations after it, and do not keep polishing when recent changes only move results within measurement noise. Finish only what is needed to leave your best state correct and verified, keep that verified progress (commit it when working in a Git worktree), and report immediately with the reusable mechanisms, findings, and what failed.

Wait for all results and diffs using completion notifications when available.
Intervene only for clear drift. Close a stalled or looping worker individually
and continue evaluating the others.

## 5. Verify and report every round

Rerun the fixed evaluation independently for each promising result. Inspect
diffs for regressions and attempts to game the test. Never accept a worker's
score on trust. Assess useful mechanisms even when a moonshot misses its goal.

Show one concise table with rows for the baseline and every worker. Include
the metric or status, change from baseline, useful discovery or failed attempt,
and the lead's recommendation. Distinguish unverified claims from measured
results. Summarize findings in plain language without raw worker transcripts.

## 6. Integrate, continue or ask

- **Acceptance met cleanly.** Stop early even in round one. Close competing
  workers and apply only the verified winner. If unrelated local edits
  conflict, ask before overwriting anything. Rerun the identical evaluation
  in the real workspace.
- **More rounds available and work remains.** After reporting, immediately
  retire dead ends and pass useful discoveries to the next round. Give
  stabilization to orthodox workers. Keep moonshot goals extreme or choose
  a new radical leap under all constraints. Verify any combined result as
  a new candidate.
- **Limit reached without success.** Pause and ask once whether to adopt
  the best available candidate, authorize more rounds or stop without edits.
  Preserve candidates pending that decision. Verify any accepted partial
  result and disclose the remaining gap.

Before cleanup, confirm that work worth keeping is saved, including any
authorized pushes, and that no unarchived edits remain. Close all workers.
Remove only this run's verified temporary copies. For worktrees, use
`git worktree remove` and prune stale registrations only after checking
ownership. Preserve uncertain items and report any cleanup left.

Before reporting success, confirm that the baseline and winner used identical
checks, the live result passes verification or remained untouched on abort,
the diff has no unintended regressions or weakened tests, and no workers or
temporary copies remain.

Adapted from 김도시락's [Moonshot workflow](https://gall.dcinside.com/mgallery/board/view/?id=ai_utilize&no=280303).
