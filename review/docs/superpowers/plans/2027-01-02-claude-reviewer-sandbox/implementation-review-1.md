---
phase: implementation
round: 1
commit: ee24940
base: 20c64d4
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# Claude reviewer sandbox – First review of the implementation

Reviewed: everything in `git diff 20c64d4 ee24940` (the launch option, the author text, the install guide, the tests, the four scenarios and the trial record) against the [spec](../../specs/2027-01-02-claude-reviewer-sandbox-design.md) and the [plan](../2027-01-02-claude-reviewer-sandbox.md), both as of `ee24940`.

Nothing blocks. The option is parsed only by `run-reviewer.cjs`, checked as one exact string against the state read under the lock, and changes only `sandbox.enabled`. The default command is unchanged. The author text and the guide carry the consent, session, warning and refusal rules of the spec. Two optional points remain: how long a grant for a document lasts, and the host checks that the trial itself lists as outstanding.

## Before the merge

No findings.

## Optional

### 1. P3 · The author text does not say that a document's grant lasts through its rounds

The table at `skills/external-review/author.md:1050` lists for a feature what the grant runs through: "fixes, retries, plan, execution worktree, implementation and reopened phases". The row for a document (line 1051) says only "One standalone document request". The same file uses "request" for a single round as well: "**Before every request for a round,** also a later round" (line 944). `review/docs/install.md` repeats the short form: "A grant for the document lasts only for this request in this author session."

So an author can read a document's grant as spent after round 1. The spec lets the grant end "when the change or standalone request ends", which is not the end of a round. The scenarios do not cover the case: `codex-sandbox-scope.md` goes from a granted document round straight to approval and then to a new request, never from a P2 into a granted round 2.

The consequence is mild, because the wrong reading falls back to the sandbox. On a host where that sandbox cannot start, round 2 then fails and the human partner has to grant the exception again.

Proposal: write "One standalone document request, through its fixes, retries and rounds until it is approved or ended" in the table, say the same in the guide, and add a P2 followed by round 2 to the document grant in `codex-sandbox-scope.md`.

### 2. P3 · The sandboxed review, the rollback and the live exception are still unverified on Ubuntu

The spec's verification section asks for the guide's setup and rollback on an approved host, a real sandboxed review after setup, and a separate real run with the exception. `review/docs/claude-reviewer-sandbox-trial.md` reports all three as not run and gives the reasons: no administrator approval, and no permission to submit a live review. The record is honest and the plan allows outstanding checks, so this is no defect of the code. It does mean that the first goal of the spec, the usual automatic review with the sandbox required, has not been seen to work on this host with the packaged `/usr/bin/bwrap`.

Part of the exception could be closed without an account or a live review. I ran the real Claude Code 2.1.358 with the harness's inline settings and setting source, a clean home and a dummy key, on this host with the probe failing:

| `sandbox.enabled` | API | Result |
|---|---|---|
| `true` | unreachable loopback address | exit 1, "sandbox required but unavailable", before any request |
| `false` | unreachable loopback address | startup check passed, the session started, then the API call failed |
| `false` | local mock that asks for one Bash command | the command ran without a prompt and wrote a file outside the project folder, exit 0 |

So `enabled: false` takes effect although `failIfUnavailable: true` and `allowUnsandboxedCommands: false` stay set, and the guide's warning about writes outside the project is accurate. This was the CLI alone, not a review through the harness.

Proposal: keep the three rows of "Outstanding checks" open until an administrator has approved the profile, and run them then. Until that, tell users of the guide that its profile steps have been checked for syntax only. The interactive trials that the scenario files list as missing (another repository, a reused spec path, the shared file, handoffs and copied summaries) can be done at the same time.

## Evidence

Run in a separate clone at `ee24940`, Node 24.21.0:

- `node --test tests/external-review/*.test.cjs`: 728 tests, 728 passed, none failed or skipped.
- `node review/scripts/check-pointers.cjs`: 4 pointers in place. `bash tests/skill-size/test-skill-size.sh`: passed. `git diff --check 20c64d4 ee24940`: clean.
- Fingerprints recomputed per commit: `b2ea48c2267c` at `a160ab9` and `d0322b4`, `3a299b5e855b` at `f1d7a9d`, `ae3b96fd8dc0` at `3e7998e` and `ee24940`. They match the trial record and the scenarios. `9e6bf02288c1` is at none of the commits in the range, so I could not check the text behind those trials.
- A plan that names no spec, called with `--unsandboxed-claude-for feature:null`: `not-started`, `no-round-due`, no reviewer call. The missing spec cannot be used to match the scope.
- The guide's probe on this host: exit 1, `setting up uid map: Permission denied`, restriction `1`, as documented.
- The guide's AppArmor profile: `apparmor_parser -QK` accepts it. It equals the profile in Claude Code's troubleshooting guide except for the optional `include if exists <local/bwrap>`. The linked anchors for the bubblewrap profile, `sandbox.bwrapPath` and `sandbox.failIfUnavailable` exist.

Not checked: loading or unloading the profile, which needs root; a real review with either setting; the Codex author sessions, whose results I took from the scenario files without repeating them; the effect of managed settings; the Discourse link.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The author table and install guide now cover every round, fix and retry of one document request. The scope scenario and a regression test cover the P2 follow-up and expiry on approval. The scenario records the text exercises and stand-in runs separately. |
| 2 | fixed | The Ubuntu guide now links to the outstanding checks and identifies the profile check as syntax only. I verified the profile with `apparmor_parser -QK`. Profile loading, the live sandboxed review, rollback and the separate live exception trial remain pending authorization. |
