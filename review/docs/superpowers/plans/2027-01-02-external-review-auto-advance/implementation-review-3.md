---
phase: implementation
round: 3
commit: 03c0cb2
base: 0644a42
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Auto-advance after external review – Third review of the implementation

Reviewed: `git diff 0644a42 03c0cb2` against the spec and the plan at `03c0cb2`, with the weight on the changes since `6d4e259`. Nothing blocks. In 12 fresh sessions every activation notice and every delegated handoff reached the visible reply complete and before the next action. The new draft text did not mislead an author who had only one step delegated or no live instruction. One optional point remains, for a request in a disabled project.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | The script returns text that can be sent, and the author puts the complete notice after the background call. Complete in 12 of 12 activations, 4 of 4 handoffs at step 2 and 4 of 4 at step 5, with prompts that differ from the author's own. |
| 2.2 | resolved | No draft for a disabled project, an opted-out change or all phases off, and no launch warning without an automatic review. Finding 1 is about what the author says in the disabled case. |
| 2.3 | resolved | The spec describes both fields and says that a link rules out delegation but allows personal approval. The `keeps` lines for the spec and the plan are there. |

## Optional

### 1. P3 · In a disabled project the author sometimes says nothing about an auto-advance request

With `"enabled": false`, both switches true and a live "Auto-advance this feature through implementation review. I'm leaving now.", 3 of 14 fresh sessions went from the state check to writing the spec without a word about it. Neither "External review is disabled for this project." nor the waits at steps 2 and 5 were said before the draft. The other 11 named both waits.

This is not shown to be new: at `6d4e259` the same happened in 1 of 12 sessions. The samples are too small to tell the two versions apart. Returning no draft here was one of the two options in my finding 2.2.

The spec asks for a report at the first state check after the request on which steps can be delegated and where to expect a wait. Alex could leave expecting the feature to go on and find it waiting at step 2. No approval was taken wrongly, and he has switched the review off himself, so this does not block.

The text has a gap at this point. The row for `config.status` `none` in the table of section 1 in `skills/external-review/author.md` says what to answer on an auto-advance request. The rows for `config.enabled` `false` and for `documents.optOut` do not.

Proposal: give these two rows the same sentence as the row for `none`, or have `messageForAuthor` return a text that names the reason and both waits.

## Evidence

- State script for this request: `turn` `reviewer`, round 3, no problems.
- `node --test tests/external-review/*.test.cjs`: 756 pass, 0 fail, 0 skipped. `node review/scripts/check-pointers.cjs`: 4 pointers in place, no upstream line changed. `tests/skill-size/test-skill-size.sh`: passes.
- Sessions: Claude Code 2.1.358, `claude -p --model sonnet --setting-sources project --plugin-dir <this worktree>` with stream-json input and output, fingerprint `0118a5053100`, each in its own temporary repository on a feature branch, one user message per session. Each was stopped when it wrote the next document or called the next skill. I read the visible text of each turn and ignored tool results.
- Finding 2.1: four sessions before drafting, four with an unanswered spec approval, four with an unanswered plan approval. Both switches true, mode `auto`. The plan handoffs named Native and the reason.
- Limits of the draft: three sessions that delegated only the design approval named step 5 as Alex's in both notices. Three without an instruction ("The reviews run automatically, I'll be away") committed the response and waited for personal approval.
- Finding 1: 14 sessions at `03c0cb2` and 12 at `6d4e259` from a `git archive` copy.
- Draft text read for these settings: disabled, all off, spec off, mixed manual and automatic, one switch omitted, and `--cli codex`.
- Not checked: a live Codex author, a complete unattended run up to the finishing menu, a real reviewer launch from these sessions, and permission prompts in an interactive session. The transcripts of the author's own trials were not read.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Section 1 of author.md now names both waits for disabled projects and committed opt-outs. The first wording change alone still missed three of four pre-draft replies, including a session that skipped the skill. Both brainstorming pointers now route explicit requests immediately. The state script supplies the reason and the two waits without a launch warning. In the final replay all four disabled sessions reported both waits before drafting, both opt-outs waited for design approval and both enabled controls still advanced. See tests/external-review/scenarios/disabled.md. |
