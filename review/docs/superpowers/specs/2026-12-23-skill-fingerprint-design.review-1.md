---
phase: spec
round: 1
commit: cdf7995
verdict: changes-required
open: { P0: 0, P1: 1, P2: 1, P3: 0 }
upheld: []
---
# Skill fingerprint and swapped-role trial – First review of the spec

Reviewed the design at `cdf7995` against its intent, the stage 1 workflow, the install guide and the trial record. The command can carry the author's fingerprint in either direction. The recovery instructions fail in the swapped direction when Codex has a stale snapshot, and they diagnose a bad command as an installation problem even when the copies agree.

## Before planning

### 1. P1 · Restarting Claude Code cannot refresh a stale Codex author

Lines 70–72 always direct Alex to bring the reviewer to the author's version. In the roles at line 86, let both CLIs start at A, then update the checkout to B without refreshing Codex. Codex prints A. Claude Code reads B in place (`review/docs/install.md`, lines 25 and 88–95). Rerunning the author still gives A, starting a fresh Claude Code session still gives B, and the reprinted command fails again. This is the forgotten refresh from line 7 with the roles reversed. It defeats the one-message recovery goal at lines 16–17.

Give instructions for synchronizing both CLIs to the intended checkout regardless of role. In this setup, tell Alex how to refresh the Codex snapshot even when Codex is the author, then recompute the author fingerprint from the refreshed installation before issuing the retry. Keep the manual-only decision. Exercise this direction with an unchanged stale author and a newer checkout, and verify that the same round can proceed.

### 2. P2 · A missing or malformed argument triggers a false version diagnosis

Lines 58–64 group missing and malformed arguments with unequal fingerprints. Lines 68–72 then require the author to say the installations differ. Suppose both copies report `81c2d07e55aa` and the paste drops the final argument. The reviewer must refuse, but has no expected fingerprint to display. The author's rerun still agrees with its original command and the reviewer. Reinstalling the plugin would serve no purpose. The same issue arises if the author has already caught up to the reviewer's value before the retry.

Define how the refusal represents a missing or invalid value. Have the author compare the reported reviewer value with the fresh author value. When they agree, reissue the complete command without advising a refresh. Reserve synchronization instructions for an actual difference. Add a recovery scenario with identical installations and a truncated paste alongside the tests at lines 93–95.

## Evidence

- The reviewer state command for the spec at `cdf7995` returned round 1, reviewer turn, no problems and no source documents.
- Used `git show cdf7995:<path>` to check the design, stage 1 design, install guide, trial record, author instructions, state script and input handling. The install guide records the direction of the copy and the trial record still lists swapped roles as open.
- Traced both cases against the proposed steps. No plugin installations were changed and no live two-CLI trial was run. The fingerprint option is absent from the committed state CLI.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "What the author does with it": the way out no longer assumes that the reviewer's copy is the stale one. The author shows both values, says how each CLI is brought up to date whichever role it has, runs no plugin command, and after the refresh runs its state script again; when its own fingerprint changed, it reads its instructions again before it prints the command. The swapped direction is spelled out. "The swapped-role trial" now leaves the author's copy behind, and a scenario covers an author whose own copy was the stale one. Non-goals and Goals say the same |
| 2 | fixed | "The command": the refusal has three forms, each starting with the reviewer's own fingerprint, for a wrong, a missing and a malformed value. "What the author does with it": the author compares that value with its own fresh one; when they are equal it advises no refresh and prints the complete command again. Tests add the three forms and a scenario with identical copies and a truncated paste |
