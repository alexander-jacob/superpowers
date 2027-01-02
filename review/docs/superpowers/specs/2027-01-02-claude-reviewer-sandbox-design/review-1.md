---
phase: spec
round: 1
commit: 7a2f3b8
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 3 }
upheld: []
---
# Claude reviewer sandbox on Ubuntu and an exception for one change – First review of the spec

I reviewed the spec at `7a2f3b8` against its intent section, its source draft, the
stage 3 design it amends, and the harness, author guide and install guide at that commit.

The approach holds. The host failure reproduces here, and the proposed settings start
Claude 2.1.358 and run its shell commands without the sandbox. The harness contract
fits the existing code. One gap blocks: the spec leaves statements in the install guide
that the exception makes false, and asks for no user documentation of the exception.

## Before the plan

### 1. P2 · The install guide keeps promising a sandbox that the exception removes

The spec's only instruction for `review/docs/install.md` is lines 80–95: packages, the
probe, AppArmor. It asks for no description of the exception there, and says nothing
about the guarantees the guide already gives for Claude as the reviewer. For an
excepted run these become false:

- Line 186: "Of these only the reviewer's shell commands are held by a sandbox again,
  Claude Code's own." This describes what the approval to leave Codex's sandbox covers.
- Line 229: a hook started by the reviewer's own Git commands "runs inside its sandbox".
- Line 233: "The reviewer's commands have no network unless you allowed a host."

I ran the proposed settings against a local stand-in for the API. The reviewer's shell
command wrote a file in the home folder, outside the project, without a refusal.

**Consequence:** a plan that follows the spec completely leaves the guide saying that
shell commands are contained and offline when they are not. Someone deciding whether to
approve a run outside Codex's sandbox would rely on exactly that text. The guide would
also not say that the exception exists, which words grant it, how long it lasts or how
to revoke it.

**Proposal:** add to the spec that "Automatic mode" and its limits in `install.md`
describe the exception: the instruction that grants it, its scope and end, revocation,
and the risk. Require the statements above to be qualified for excepted runs. Name the
accepted limit at line 216 there too: a process that leaves the reviewer's process group
is not ended. In my run a `setsid` process was still running after Claude had exited 0.

## Optional

### 2. P3 · A refused request for an excepted run has no way back to the sandbox

Lines 125–127 put the risk into the request to run the harness outside Codex's sandbox,
and line 174 says that the exception does not override a refusal. The author guide then
offers "three ways on, and no other" (`author.md` line 663): allow the review, change the
mode, or go on without the review. After the first, it asks "for the same run again"
(line 673), which here is the run with the exception.

When the bypass itself is the reason for the refusal, the obvious fourth choice is
missing: drop the exception and ask for the normal sandboxed run. The human partner can
still revoke the grant unprompted, so nothing unsafe follows.

**Proposal:** say whether the author names that choice after a refusal of an excepted
run, and that allowing the review without mentioning the bypass leaves the grant as it
was.

### 3. P3 · The setup text should address the two shortcuts that Claude's own error suggests

Line 91 keeps the system-wide restriction enabled. On this host, Claude's startup error
offers `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`, and its result
line adds "Set sandbox.failIfUnavailable=false to allow unsandboxed execution." The author
shows `errorOutput` as it is (`author.md` line 748), so the reader sees at least the first
one next to the failure. The linked troubleshooting section also names the `sysctl` as its
fallback, and it gives no steps to undo the profile.

**Proposal:** have the install guide say that neither shortcut is part of this setup, and
state that the undo steps have to be written and tried here, because the linked guide has
none.

### 4. P3 · It is open whether a grant survives a compacted conversation

Line 121 says never to reconstruct a grant from a "file, log or handoff". One grant covers
the spec, the plan, the implementation and all their rounds, so the author's conversation
can be compacted in between. The author then knows the grant only from a summary. The spec
does not say whether that summary is the session's memory or a handoff. Two authors can
read it differently. Line 109 makes the cautious reading safe, but it costs a failed start
and another question.

**Proposal:** state which one it is, and add the case to the skill evaluation in lines
185–189.

## Evidence

- **Host:** Ubuntu 24.04.5, Claude Code 2.1.358, `bubblewrap` 0.9.0-1ubuntu0.3, `socat`
  1.8.0.0-4ubuntu0.1, restriction setting `1`. The spec's probe exited 1 with
  `bwrap: setting up uid map: Permission denied`.
- **Claude with the argument form of `reviewers.cjs`,** without model and effort, with a
  clean home folder and a local stand-in for the API:
  - `enabled: true`: exit 1, naming Ubuntu's AppArmor restriction and the loopback
    permission error, as lines 45–46 say. No request reached the stand-in.
  - `enabled: false`, the other two keys unchanged: exit 0. The Bash command ran in the
    host's process namespace and wrote outside the project.
- **Code read:** `run-reviewer.cjs`, `harness.cjs`, `reviewer-process.cjs`,
  `reviewers.cjs`, `documents.cjs`, `project-changes.cjs`. The scope check fits after the
  check for a due round and before the start. `documents.spec` and `documents.document`
  are the paths the contract needs.
- **Tests:** `node --test tests/external-review/*.test.cjs`: 711 passed, 0 failed.
- **Linked pages,** read through a fetching agent: the AppArmor section exists and has a
  profile for `/usr/bin/bwrap`, and the Ubuntu page says that other applications can use
  the bwrap profile.
- **Not checked:** a real review with a working sandbox, because that needs a change to
  this host's AppArmor policy; the two runs with a missing tool; the kernel log; that
  managed settings override the inline ones, which I did not find in the part of the
  settings page that was read; any behavior of a Codex author session.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | “What the install guide must say” requires the grant and revocation examples, scope, expiry and warning next to the approval text. It covers the effects on Git hooks, file writes and network access, and the risk from processes that outlive the review. |
| 2 | fixed | “When Codex refuses the request to run the harness” adds an explicit choice to revoke and retry with the sandbox only after a refused exception. Permission to review alone leaves the grant unchanged. |
| 3 | fixed | “Default and Ubuntu setup” explains why both shortcuts in Claude's error are excluded. “Verification” requires trying the guide's setup and rollback on an approved Ubuntu test host and checking the original policy is restored. |
| 4 | fixed | “One change in one author session” keeps a clear, active grant through compaction in that session. “Verification” covers missing details, revocation and the same summary in a fresh session. |
