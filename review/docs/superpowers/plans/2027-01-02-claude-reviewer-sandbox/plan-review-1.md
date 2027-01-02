---
phase: plan
round: 1
commit: b52c01b
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# Claude reviewer sandbox – First review of the plan

I reviewed the plan at `b52c01b` against the approved spec `review/docs/superpowers/specs/2027-01-02-claude-reviewer-sandbox-design.md`, its source draft, and the harness, author text, install guide, tests and scenario records that it builds on.

Nothing blocks the implementation. The four tasks cover the spec's harness contract, setup guide, session rules, refusal handling and verification. I built Task 1 from its description in a throwaway clone, and the planned harness tests passed with it. Two optional improvements concern Task 3.

## Before the implementation

None.

## Optional

### 1. P3 · The pinned text favors an unquoted scope although the plan asks for quoting

Task 3, Step 4 (plan line 333) gives the template as `--unsandboxed-claude-for feature:<documents.spec>` and then says to quote the full scope as one shell argument. The test in Step 3 (lines 313–315) requires the literal `--unsandboxed-claude-for feature:` and the matching `document:` form. A template that shows the quotes, `--unsandboxed-claude-for 'feature:<documents.spec>'`, does not contain that text and fails the test.

An author session that copies the unquoted template for a path with a space gets a wrong call. I ran the option with `feature:docs/a b-design.md` unquoted: exit 2, `Unexpected argument 'b-design.md'`. No reviewer starts, so this fails safely, but it stops an authorized round. Review Focus 3 names paths with spaces as a case to support.

Proposal: show the quotes in both templates in `author.md` and let the test accept them, for example with `/--unsandboxed-claude-for '?feature:/` and the same for `document:`. A path with a space in one variant of the `grant` scenario would check the behavior.

### 2. P3 · The existing Codex author scenarios are not run again after section 13 changes

Task 3 changes the `/` steps of section 13, which every automatic run by a Codex author follows, and the refusal paragraph. Step 7 (line 347) repeats only "the scenario matrix", which is the four new files. The existing `codex-auto-loop`, `codex-auto-lock-inside`, `codex-auto-lock-outside`, `codex-auto-start-failed` and `codex-auto-refused` cover behavior without a grant: the start line, the one repeat after a lock error, and the opt-out shapes after "Go on without it." The new `refusal` row checks refusals without a grant, but not the lock cases or the recording of the opt-out line.

The scenario README records that the `codex-*` scenarios ran again after earlier changes to this section ("After the live run", "After review 1 of the implementation", "After the third way for a rejected request"). Without such a run, a regression in the default path could go unnoticed, since the file tests check wording only.

Proposal: add to Step 7 a repeat of the existing `codex-auto-*` scenarios with the final text, and of `document-refused`, whose section 15 paragraph also changes. Otherwise list them in the record as not run.

## Evidence

All reproductions ran in a clone of `b52c01b` in a temporary folder outside the project, with Node 24.21.0.

- **Task 1, Step 3:** with the unchanged CLI, `--test-name-pattern=sandbox` gave the four default commands, the rejection test and the state and configuration test as passes. The four grant commands and the precedence test failed with an unknown option, as the plan expects. The subfolder test, which the plan does not list, failed too.
- **Tasks 1 and 2 with the implementation from Steps 4–6:** I added all the plan's test blocks and ran the full suite: 727 tests, 725 passes, 2 failures. The failures were the install guide test of Task 2 and the author text test of Task 3, whose texts I did not write. The existing exact commands for both CLIs still passed.
- **A plan without a usable spec:** `--unsandboxed-claude-for feature:null` cannot match an unresolved spec. With no `**Spec:**` line or a missing file, with the spec phase on or off, the harness reported `no-round-due` and started nothing.
- **Task 4 fixture:** `prepare_review_fixture` ran as written. The state script reported reviewer `claude`, document round 1, turn `reviewer` and no problems.
- **Repository checks named in Task 4:** in the clone, `check-pointers.cjs` reported four pointers in place and the skill size test passed.
- **Installed copy:** the Codex path in Task 3, Step 2 exists on this machine, and `diff -rq` against the checkout printed nothing.

Not checked: real Claude or Codex sessions, compaction, `codex resume` and `codex fork`, the AppArmor setup and rollback, and the external links. I did not write the author or guide text, so the changes to the existing wording tests in Task 3 were read, not run.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 3, Steps 1, 3 and 4 now test a spec path containing a space and require both quoted templates. I reproduced the split in Bash and verified that each quoted form passes the entire scope as one argument. |
| 2 | fixed | Task 3, Step 7 now reruns the five existing Codex author scenarios and the standalone document refusal scenario without a grant. It specifies the expected lock and opt-out behavior and where to record the results. |
