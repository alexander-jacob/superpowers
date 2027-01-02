---
phase: spec
round: 2
commit: 5f5998a
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# Claude reviewer sandbox on Ubuntu and an exception for one change – Second review of the spec

I reviewed the spec at `5f5998a` against its intent section, its source draft, the stage 3
design it amends, and the harness, author guide and install guide at that commit.

Nothing blocks the plan. All four findings of review 1 are resolved, and the new text
agrees with the code and the guides it builds on. Two optional points remain.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 154–171 require the grant, scope, expiry, warning and revocation in the install guide. They qualify the false statements in both "What it needs" and "Limits", and repeat the process group limit. |
| 1.2 | resolved | Lines 211–227 add the fourth choice only after a refused request that included the exception, also for a document. Allowing the review alone leaves the grant as it was. |
| 1.3 | resolved | Lines 96–104 rule out both shortcuts and put verification and rollback into the guide itself. Lines 249–253 have them tried on a test host. |
| 1.4 | resolved | Lines 134–139 keep a clearly recorded grant through compaction in the same session and default to the sandbox otherwise. Lines 242–244 test both cases. |

## Optional

### 1. P3 · It is open whether a resumed or forked conversation is the same author session

The grant ends "when the author session ends" (line 129), and a new session starts
sandboxed (lines 138–139). `codex resume` continues a previous interactive session, and
`codex fork` branches one. Both can carry the human partner's original words, not only a
summary. The rules for a file, a handoff and a copied summary do not cover that case.

**Consequence:** one author can keep the bypass after a resume, and another can ask again.
Both follow the text.

**Proposal:** state whether a resumed conversation keeps the grant and whether a fork does,
and add the chosen behavior to the skill evaluation in lines 238–245. Asking again in both
cases is the cautious choice.

### 2. P3 · Two links to the settings reference name anchors that do not exist

Line 78 links to `#sandboxbwrappath` and line 100 to `#sandboxfailifunavailable`. The page
served on 2027-01-02 has the ids `sandbox-bwrappath` and `sandbox-failifunavailable`, and
neither of the two in the spec. The reader lands at the top of a very long page. The
mistake would spread if the links are copied into the install guide.

**Proposal:** use `#sandbox-bwrappath` and `#sandbox-failifunavailable`.

## Evidence

- **Changes since review 1:** `git diff 7a2f3b8 5f5998a` touches the spec and adds
  `review-1.md`. Skill and tests are unchanged.
- **Code and guides read:** `run-reviewer.cjs`, `harness.cjs`, `reviewers.cjs`,
  `documents.cjs`, sections 13 and 15 of `author.md`, "Automatic mode" in `install.md`.
  The "three ways on, and no other" that the fourth choice extends is at `author.md`
  line 663, and the install guide's counterpart is at line 239. For a document,
  section 15 reuses ways 1 and 2 and replaces way 3, which fits a fourth choice.
- **Host:** Claude Code 2.1.358, both tools in `/usr/bin`, restriction setting `1`. The
  spec's probe still exits 1 with `bwrap: setting up uid map: Permission denied`.
- **Claude Code's documentation,** fetched on 2027-01-02: without `failIfUnavailable`,
  commands run unsandboxed when the sandbox cannot start; managed values of `enabled` and
  `failIfUnavailable` apply over others; the troubleshooting guide has the AppArmor
  profile for `/usr/bin/bwrap`. All three agree with the spec.
- **Tests:** `node --test tests/external-review/*.test.cjs`: 711 passed, 0 failed.
- **Resume and fork:** taken from the help text of `codex resume` and `codex fork`. No
  session was resumed or forked.
- **Not checked:** a real review with a working sandbox and the AppArmor setup and
  rollback, because both need a change to this host's policy; the proposed settings with
  `enabled: false`, which ran in review 1 and were not run again; the links to the Ubuntu
  page and the CLI reference.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | “One change in one author session” requires fresh permission after either resume or fork, even with the original words in the history. “Verification” covers both cases alongside compaction. |
| 2 | fixed | “Default and Ubuntu setup” links to `#sandbox-bwrappath` and `#sandbox-failifunavailable`. I checked both IDs in the settings reference HTML. |
