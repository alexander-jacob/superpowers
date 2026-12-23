# External Review, Stage 1 (Manual Mode) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With `.superpowers.review.json` in a project, the spec, the plan and the implementation each repeat an external review by the other CLI until it approves, and Alex types no path.

**Architecture:** One new skill folder, `skills/external-review/`, holds the instructions for both roles and two Node scripts. `state.cjs` reads the config, the documents, the review files and Git, and reports as JSON whose turn it is and what stands in the way. `check-review.cjs` validates one review file. The skill text only acts on what the scripts report. Three one-line pointers in upstream skills send a session to the new skill at each phase end.

**Tech Stack:** Node 20 (`.cjs`, built-in modules only: `node:fs`, `node:path`, `node:child_process`, `node:test`, `node:assert`), Git, Markdown.

**Spec:** [`review/docs/superpowers/specs/2026-12-22-external-review-design.md`](../specs/2026-12-22-external-review-design.md)

## Global Constraints

- No third-party dependencies. Scripts are `.cjs` and use only Node's built-in modules. The repo's `package.json` has `"type": "module"`, so every script and test file ends in `.cjs`.
- New behavior lives in new files. The only changes to upstream files are the pointers of Task 8. Upstream text is never reworded, reformatted or moved.
- A project without `.superpowers.review.json` behaves exactly as upstream superpowers.
- An invalid config or review file never counts as approval, and an invalid config never counts as "off".
- Documents for this work go under `review/docs/`. Tests go under `tests/external-review/`. Nothing named `test-*.md` or `CREATION-LOG.md` goes under `skills/` (`tests/skill-layout/` fails on it).
- `skills/external-review/SKILL.md` stays under 20,000 bytes (`tests/skill-size/`).
- Skill text names no CLI as author or reviewer. It says "the author", "the reviewer", "the other CLI".
- Skill text is developed with `superpowers:writing-skills`.
- Header keys and values of a review file are English. Fixed markers, copied exactly: `<!-- recheck -->`, `<!-- author-response -->`, `<!-- external-review: off -->`, `**Sources:**`, `**Spec:**`.
- The opt-out of a small change is one whole line, exactly `External review: off for this change. <!-- external-review: off -->`. Quoting the marker inside other text, in backticks or in a code block, is not an opt-out.
- Defaults: `enabled` `true`, `mode` `manual`, `maxCycles` 4 / 4 / 6 (spec / plan / implementation).
- Everything stays on the branch `review` of `alexander-jacob/superpowers`. No pull request against `obra/superpowers`.
- Run all script tests with `node --test tests/external-review/*.test.cjs`.

## Review Focus

Inputs the spec implies but does not list as tests. Each has a test in the task named.

1. **Short and long commit ids.** The author prints a short id, the reviewer may write a short or a full one in the header. Both must match the same commit, and an id that names no commit is an error, not a mismatch that looks like a stale review. (Task 2)
2. **Running from a subfolder, and paths with spaces.** Both sides may run the scripts from below the project root, and a document path may contain a space. Paths in the JSON are always relative to the worktree's top folder. (Task 5)
3. **Line endings and stray whitespace.** A reviewer CLI may write CRLF or trailing spaces in the header and the tables. The file is read the same way as with LF. (Task 2)
4. **A heading that is almost a finding.** `### 1. P2 - title` (hyphen for `·`) or `### 1 · P2` is not counted silently as "no finding". The check names the line and says what form is expected. (Task 2)
5. **No repository, no commit, detached HEAD.** The state script answers with one clear line on stderr and exit code 2, never with a stack trace. On a detached `HEAD` it works as usual. (Task 5)

## File Structure

| File | Responsibility |
|---|---|
| `skills/external-review/scripts/lib/git.cjs` | run Git, find the two top folders |
| `skills/external-review/scripts/lib/config.cjs` | find, parse and validate the config file |
| `skills/external-review/scripts/lib/review-file.cjs` | parse and validate one review file |
| `skills/external-review/scripts/lib/documents.cjs` | review file paths, `**Spec:**`, `**Sources:**`, opt-out marker |
| `skills/external-review/scripts/lib/inputs.cjs` | what a phase's verdict covers, and whether it changed |
| `skills/external-review/scripts/lib/state.cjs` | phases, turns, rounds, caps, approval, reopening, request checks |
| `skills/external-review/scripts/state.cjs` | command line for `lib/state.cjs` |
| `skills/external-review/scripts/check-review.cjs` | command line for `lib/review-file.cjs` |
| `skills/external-review/SKILL.md`, `author.md`, `reviewer.md` | the skill |
| `review/scripts/check-pointers.cjs` | verifies the pointers in the upstream files |
| `review/docs/pointers.md`, `install.md`, `rebase.md` | notes for the fork |
| `tests/external-review/helpers/repo.cjs` | fixture repositories and review text for tests |
| `tests/external-review/*.test.cjs` | script tests |
| `tests/external-review/scenarios/*.md` | skill behavior scenarios |

Words used below: **top** is `git rev-parse --show-toplevel` of the current directory. **Main top** is the folder of the first entry of `git worktree list --porcelain`. **Answered** means the version of a review file in `HEAD` has the line `<!-- author-response -->` outside fenced code blocks (`isAnswered`, Task 2). A **phase** is one of `spec`, `plan`, `implementation`, always in that order.

---

### Task 1: Git helpers, fixture repositories and the config file

**Files:**
- Create: `skills/external-review/scripts/lib/git.cjs`
- Create: `skills/external-review/scripts/lib/config.cjs`
- Create: `tests/external-review/helpers/repo.cjs`
- Test: `tests/external-review/config.test.cjs`

**Interfaces:**
- Produces, `git.cjs`:
  - `git(cwd: string, args: string[]) -> string` runs Git with `execFileSync`, returns stdout without the trailing newline, throws `GitError` (with `.stderr`) on a non-zero exit.
  - `tryGit(cwd, args) -> string | null` is the same but returns `null` on a non-zero exit.
  - `tops(cwd) -> { top: string, mainTop: string }`. Throws `GitError` outside a working tree.
  - `resolveCommit(cwd, id: string) -> string | null` is the full id of `<id>^{commit}`, or `null`.
- Produces, `config.cjs`:
  - `PHASES = ['spec', 'plan', 'implementation']`, `CLIS = ['claude', 'codex']`, `CONFIG_NAME = '.superpowers.review.json'`
  - `parseConfig(text: string) -> { ok: true, config: Config } | { ok: false, errors: string[] }`
  - `Config = { enabled: boolean, mode: Record<Phase, 'manual'|'auto'|'off'>, maxCycles: Record<Phase, number>, reviewer: { claude?: { model?: string, effort?: string }, codex?: { model?: string, effort?: string } } }`, with every default filled in.
  - `loadConfig(cwd) -> { status: 'none' } | { status: 'invalid', path, errors } | { status: 'ok', path, source: 'worktree'|'main', config }`
  - `effectiveMode(config: Config, phase) -> 'manual'|'auto'|'off'`, which is `'off'` for every phase when `enabled` is `false`.
  - `reviewerFor(config: Config, authorCli: 'claude'|'codex') -> { cli: 'claude'|'codex', model?: string, effort?: string }`, where `cli` is the other one.
  - `configEdits(cwd) -> { tracked: boolean, staged: boolean, unstaged: boolean }` for the config file in **top**. `tracked` is true when the path is in the index or in `HEAD`. A file that is in `HEAD` and was removed from the index is tracked and staged.
- Produces, `helpers/repo.cjs`:
  - `makeRepo() -> Repo` creates a repository in a new temp folder with one empty first commit, `user.name` and `user.email` set locally and the branch named `main`.
  - `Repo = { dir, git(...args) -> string, write(relPath, text), commit(message, ...paths) -> shortId, head() -> shortId, addWorktree(branch) -> Repo, cleanup() }`. `commit` with no paths commits everything (`git add -A`), with paths it commits by path. `addWorktree` creates a linked worktree in a second temp folder on a new branch.
  - `reviewText(opts) -> string` builds a review file. `opts = { phase, round, commit, base?, verdict, findings?: [{ severity: 'P0'..'P3', title }], recheck?: [{ id, status }], upheld?: string[], response?: { rows?: [{ finding, decision }], records?: string[] } | true, open? }`. `open` is counted from `findings` unless given. `response: true` writes the marker and one line.

- [ ] **Step 1: Write `helpers/repo.cjs`** as specified above. Register `cleanup` with `process.on('exit')` so a failing test leaves nothing behind.

- [ ] **Step 2: Write the failing tests** in `config.test.cjs`, one `test()` per row:

| Test | Setup | Expected |
|---|---|---|
| none | no file | `loadConfig(dir).status === 'none'` |
| defaults | `{}` | `enabled === true`, every `mode` `'manual'`, `maxCycles` `{ spec: 4, plan: 4, implementation: 6 }`, `reviewer` `{}` |
| mode as one value | `{"mode":"off"}` | all three phases `'off'` |
| mode per phase, one missing | `{"mode":{"spec":"off"}}` | `spec` `'off'`, the other two `'manual'` |
| maxCycles partly given | `{"maxCycles":{"plan":2}}` | `{ spec: 4, plan: 2, implementation: 6 }` |
| unknown key | `{"modes":"manual"}` | `ok === false`, the error names `modes` |
| unknown mode value | `{"mode":"sometimes"}` | invalid |
| maxCycles not a whole number of 1 or more | `0`, `2.5`, `"4"` | invalid, each |
| enabled false keeps modes | `{"enabled":false,"mode":{"spec":"auto"}}` | `config.mode.spec === 'auto'` and `effectiveMode(config, p) === 'off'` for all three |
| enabled missing | `{"mode":"manual"}` | `enabled === true` |
| enabled not boolean | `{"enabled":"no"}`, `{"enabled":0}` | invalid |
| invalid file that says disabled | `{"enabled":false,"modes":1}` | invalid |
| reviewer for both directions | entries for `codex` and `claude` | `reviewerFor(c,'claude')` deep-equals `{ cli:'codex', model, effort }` of the `codex` entry, and the reverse |
| reviewer entry missing | only `codex` given | `reviewerFor(c,'codex')` deep-equals `{ cli: 'claude' }` |
| reviewer old flat form | `{"reviewer":{"model":"x"}}` | invalid |
| reviewer unknown CLI | `{"reviewer":{"gemini":{}}}` | invalid |
| reviewer unknown inner key, non-string value | `{"reviewer":{"codex":{"speed":1}}}`, `{"reviewer":{"codex":{"model":5}}}` | invalid |
| not JSON, trailing comma, BOM | each | first two invalid with the parser's message, a leading BOM is ignored |
| only in main worktree | file untracked in main, linked worktree has none | from the worktree: `status 'ok'`, `source 'main'` |
| worktree wins | different valid files in both | `source 'worktree'` and its values |
| invalid in worktree over valid in main | | `status 'invalid'`, no fallback |
| configEdits, clean tracked file | committed, untouched | `{ tracked: true, staged: false, unstaged: false }` |
| configEdits, unstaged | committed, then edited | `unstaged: true` |
| configEdits, reformatted | committed, same settings with other whitespace | `unstaged: true` |
| configEdits, staged and taken back | `enabled:false` staged, working copy restored to the committed text | `staged: true, unstaged: true` |
| configEdits, untracked | file never added | `{ tracked: false, staged: false, unstaged: false }` |
| configEdits, staged deletion | `enabled:false` committed, `git rm --cached`, the remaining file set to `true` | `tracked: true, staged: true` |
| configEdits, settled by commit and by revert | an edit, then committed; an edit, then `git checkout HEAD -- <file>` | `{ tracked: true, staged: false, unstaged: false }`, each |

- [ ] **Step 3: Run the tests and see them fail**

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL, `Cannot find module '.../lib/config.cjs'`

- [ ] **Step 4: Implement `git.cjs` and `config.cjs`** with the signatures above. `configEdits` uses `git ls-files --error-unmatch` and `git cat-file -e HEAD:<path>` for `tracked`, and `git diff --cached --quiet` and `git diff --quiet` for the other two, each for the one path.

- [ ] **Step 5: Run the tests and see them pass**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, 0 failures

- [ ] **Step 6: Commit**

```bash
git add skills/external-review/scripts/lib/git.cjs skills/external-review/scripts/lib/config.cjs tests/external-review
git commit -m "external-review: config file and git helpers"
```

---

### Task 2: The review file

**Files:**
- Create: `skills/external-review/scripts/lib/review-file.cjs`
- Create: `skills/external-review/scripts/check-review.cjs`
- Test: `tests/external-review/review-file.test.cjs`

**Interfaces:**
- Consumes: `resolveCommit` from Task 1, `reviewText` from the helper.
- Produces:
  - `parseReview(text: string) -> Parsed`
  - `Parsed = { errors: string[], responseErrors: string[], header: { phase, round: number, commit: string, base?: string, verdict: 'approved'|'changes-required', open: { P0, P1, P2, P3 }, upheld: string[] } | null, findings: [{ number, severity, title, line }], recheck: [{ id: string, status: 'resolved'|'accepted'|'ruled'|'open', carriedBy?: number }] | null, response: { rows: [{ finding: number, decision: 'fixed'|'rejected'|'declined' }], records: [{ kind: 'reopens'|'keeps', phases: Phase[], reason: string, line: number }] } | null }`
  - `isAnswered(text: string) -> boolean` is true when the response marker stands on a line of its own outside fenced code blocks.
  - `validateReview(parsed: Parsed, expected: { phase, round, commit: string, base?: string }, previous: Parsed | null, sameCommit: (a: string, b: string) => boolean | null) -> string[]` returns the list of errors, empty when valid. `expected.commit` and `expected.base` are full ids. `sameCommit` returns `null` when an id names no commit.
  - Command line: `node check-review.cjs <review-file> --phase <phase> --round <n> --commit <id> [--base <id>] [-C <dir>]` prints `{ "valid": boolean, "errors": [], "verdict", "open", "upheld", "answered": boolean }` and exits 0 when valid, 1 when invalid, 2 on a usage error. It finds the previous round's file by replacing the round number in the file name, and reads it from `HEAD` when it is there, never from the working tree. A local edit to an earlier response must not change what the validator sees.

Parsing rules, which the tests alone do not fix:

- The text is read with `\r\n` turned into `\n` and trailing whitespace of each line dropped.
- Lines inside fenced code blocks are never structure. A fence opens on a line that, after up to three spaces of indentation, starts with a run of three or more backticks or three or more tildes. It closes only on a line that consists of a run of the same character, at least as long as the opening run, and nothing else but whitespace. A shorter run, or one followed by text, is content of the block. So an example wrapped in four backticks may contain a three-backtick block, as `skills/writing-plans/SKILL.md` does, and stays one block. `skills/subagent-driven-development/scripts/task-brief` tracks fences the same way and can serve as a model. A fence that is never closed runs to the end of the text. In a review file that is an error: when the block opens before the response marker, in the reviewer's text, `parseReview` puts "the code block opened in line N is never closed" into `errors`, so `validateReview` returns it. When it opens after the marker, in the author's response, the same message goes into `responseErrors` and the review stays valid. Otherwise a review that ends inside an open block would swallow the response the author appends later, the round could never count as answered, and by then nobody may change the file. Found while the file is still pending, the fault makes it invalid and replaceable. `hasOptOut` keeps the plain end-of-text behavior and reports nothing. A finding heading, the recheck marker, the response marker or a record line inside a fence is ordinary text. A reviewer may quote the design's response example between two findings, and that must not end the review or hide the second finding. This is the same fence handling as `hasOptOut` in Task 3, so put it in one helper and use it in both.
- The header is the block between the first line `---` and the next `---`. Each line is `key: value`. `#` and what follows it on a line is a comment. Only the seven keys of the spec are allowed. `open` has the form `{ P0: 0, P1: 0, P2: 2, P3: 1 }` with all four keys. `upheld` is a JSON array of strings of the form `"<round>.<number>"`.
- `base` must be present for `implementation` and absent otherwise.
- A finding is a line matching `^### (\d+)\. P([0-3]) · (.+)$`. A line that starts with `### ` followed by a digit and does not match is an error that quotes the line and shows the expected form. Findings must be numbered 1, 2, 3 … without gaps.
- The recheck is the first table after the line `<!-- recheck -->`. Only the first two columns are read. A status cell is `resolved`, `accepted`, `ruled` or `open: N`.
- Everything from the line `<!-- author-response -->` on is the response. Rows of its first table whose first cell is a number are decisions. A line matching `^(reopens|keeps): (.+)$` is a record. The phases are the comma-separated words before an optional `(`, and `reason` is the trimmed text inside the parentheses, `''` when there are none. A `keeps` record with an empty reason is listed in `responseErrors` with its line, and it never counts as a record (Task 6). `responseErrors` are about the author's text. They are not part of `errors` and `validateReview` does not return them, so a faulty response never makes the reviewer's review invalid. `check-review.cjs` prints them as `"responseErrors"` and they do not change its exit code. Findings, recheck and header are read only above the marker.

Validity, in the spec's words: the header parses; `phase` and `round` are the expected ones; `commit` (and `base`) name the expected commits; `open` matches the finding headings per severity; from round 2 on the recheck exists and has exactly one row for every finding of the previous review, with ids `<previous round>.<number>`; every `open: N` names a finding number of this review; `upheld` lists exactly those previous findings whose decision in the previous response is `rejected` and whose recheck status is `open: N` with finding N at P2 or worse; `verdict` is `approved` exactly when `open` has no P0 to P2 and `upheld` is empty.

- [ ] **Step 1: Write the failing tests**, one `test()` per row. `v(...)` stands for `validateReview(parseReview(reviewText(...)), expected, previous, sameCommit)`.

| Test | Input | Expected |
|---|---|---|
| round 1, valid | 2 × P2, 1 × P3, `changes-required` | `[]` |
| approved with one P3 | 1 × P3, `approved` | `[]` |
| P3 only but changes-required | 1 × P3, `changes-required` | one error about the verdict |
| P2 but approved | 1 × P2, `approved` | one error about the verdict |
| open does not match headings | `open` says P2: 1, two P2 headings | error |
| wrong phase, wrong round | | one error each |
| commit differs | `sameCommit` returns `false` | error that names both ids |
| commit unknown | `sameCommit` returns `null` | error "names no commit", worded differently from the previous one |
| base missing on implementation, base present on spec | | error each |
| wrong base | implementation, `base` differs | error |
| unknown header key | `reviewer: x` | error |
| recheck missing in round 2 | | error |
| recheck lacks a row | previous had 3 findings, 2 rows | error naming the missing id |
| recheck `open: 2` without finding 2 | | error |
| all fixes worked, nothing new | round 2, all `resolved`, no findings, `approved` | `[]` |
| approved but recheck says open | `open: 1`, finding 1 is P2, verdict `approved` | error |
| upheld `"1.1"` and `"1.10"` | previous has 10 findings, 1 and 10 `rejected`, both `open: N` at P2 | `[]`, and swapping one for `"1.2"` is an error |
| upheld missing | previous finding 3 `rejected`, recheck `open: 1` at P2, `upheld: []` | error |
| upheld listed but only a failed fix | previous finding 3 `fixed`, recheck `open: 1`, `upheld: ["1.3"]` | error |
| ruling accepted | previous finding 2 `rejected`, recheck `ruled`, `upheld: []`, `approved` | `[]` |
| required fix failed | previous finding 2 `fixed`, recheck `open: 1` at P2, `upheld: []` | `[]` with `changes-required`, error with `approved` |
| CRLF and trailing spaces | a valid file with `\r\n` and spaces after header values and table cells | `[]` |
| almost a finding | `### 1. P2 - title` | error that quotes the line and contains `### N. P<0-3> · <title>` |
| numbering gap | findings 1 and 3 | error |
| response parsed | rows `1 fixed`, `2 rejected`, `4 declined`, then `reopens: spec, plan` and `keeps: spec (wording only)` | `rows` and `records` deep-equal the expected arrays |
| response with no findings | marker and one line | `response` is `{ rows: [], records: [] }` |
| a finding heading below the marker | | not counted |
| a quoted response example between two findings | the design's fenced example, with marker, table and a `reopens` line, stands between two real P2 findings; `open` says P2: 2 | `[]`, two findings, `response` is `null`, `isAnswered` is `false` |
| a quoted finding heading | `### 1. P2 · x` inside a fence | not counted |
| the same example in a longer fence | the response example with its own three-backtick fence, wrapped in a four-backtick fence, between two real P2 findings | `[]`, two findings, `response` is `null`, `isAnswered` is `false` |
| unclosed fence | an otherwise valid `approved` review with no findings that ends with the response example opened with four backticks and closed with only three | one error naming the opening line; with the fourth backtick added: `[]` |
| response after a corrected fence | the corrected file with the real marker and one line appended | `isAnswered` is `true`, `response` is `{ rows: [], records: [] }` |
| unclosed fence in the response | the corrected, answered file with a tilde fence and one line of text appended after the response and never closed | `errors` is empty and `validateReview` returns `[]`, `isAnswered` is `true`, the verdict is unchanged, and `responseErrors` has one entry naming the opening line |
| command line, unclosed fence | the faulty file through `check-review.cjs` | exit 1, the error names the opening line |
| fence closed only by a matching run | a tilde fence containing a backtick line; a four-backtick fence containing a three-backtick line with a language word | the heading after the real closing line is counted, the ones inside are not |
| keeps with and without a reason | `keeps: spec (wording only)`, `keeps: spec`, `keeps: spec ()` | reasons `'wording only'`, `''`, `''`; the last two each give one entry in `responseErrors` naming the line, `errors` stays empty and `validateReview` returns `[]` |
| real files | `review/docs/superpowers/specs/2026-12-22-external-review-design.review-N.md` for N = 3 to 7, each with the previous file and its own `phase` and `round` as expected, and with `sameCommit` injected as `() => true` | `[]` for each, and file 4 has one record `{ kind: 'reopens', phases: ['spec'] }`. The commit ids in these files no longer exist after a rebase, so this test never resolves them. Review 2 predates the recheck table and is expected to fail with the "recheck missing" error. If one of 3 to 7 fails, find out whether the parser or the file is wrong, and report it instead of bending the parser. The files are read, never changed. |
| command line | a valid file, an invalid file, a missing argument | exit codes 0, 1, 2, and `JSON.parse(stdout).valid` matches |
| command line, short and full id | fixture commit `c`; header with the 7-character id and `--commit` with the full id, and the reverse | valid, both |
| command line, unknown id | header `commit: 0123abc` that names no commit in the fixture | exit 1, error "names no commit" |
| command line, earlier response edited locally | round 1 committed with finding 1 `rejected`; that cell changed to `fixed` in the working tree, once staged and once unstaged; round 2 has `open: 1` at P2 | `upheld: ["1.1"]` is valid and `upheld: []` is not, both times, and the local edit is still there afterwards |

- [ ] **Step 2: Run the tests and see them fail**

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL, `Cannot find module '.../lib/review-file.cjs'`

- [ ] **Step 3: Implement `review-file.cjs` and `check-review.cjs`** as specified. `check-review.cjs` builds `sameCommit` from `resolveCommit`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, 0 failures

- [ ] **Step 5: Commit**

```bash
git add skills/external-review/scripts/lib/review-file.cjs skills/external-review/scripts/check-review.cjs tests/external-review/review-file.test.cjs
git commit -m "external-review: review file parser and check"
```

---

### Task 3: Documents

**Files:**
- Create: `skills/external-review/scripts/lib/documents.cjs`
- Test: `tests/external-review/documents.test.cjs`

**Interfaces:**
- Consumes: `git`, `tryGit` from Task 1; `isAnswered` and the fence helper from Task 2.
- Produces (all paths relative to **top**, with `/`):
  - `reviewPath(phase, document: string, round: number) -> string`. `spec`: `X.md` becomes `X.review-N.md`. `plan`: `X.md` becomes `X.plan-review-N.md`. `implementation`: `X.md` becomes `X.implementation-review-N.md`, where `X.md` is the plan.
  - `listReviews(top, phase, document) -> [{ round, path, inHead: boolean, answeredInHead: boolean, dirty: boolean }]`, sorted by round. It finds files in the working tree and in `HEAD`. `answeredInHead` uses `isAnswered` from Task 2. `dirty` is true when the file is not in `HEAD`, or the index differs from `HEAD` (`git diff --cached --quiet`), or the working copy differs from the index (`git diff --quiet`). The two comparisons are made separately: an edit that is staged and then taken back in the working copy shows in neither `git diff HEAD` nor the file's text.
  - `readAt(top, commit: string | null, path) -> string | null`, where `null` as commit reads the working tree.
  - `specOfPlan(planText: string, planPath: string) -> string | null` reads the first line that starts with `**Spec:**`. A Markdown link is resolved relative to the plan's folder. A bare path or one in backticks is taken as relative to **top**.
  - `sourcesOfSpec(specText: string, specPath: string) -> string[]` returns the targets of all Markdown links on the first line that starts with `**Sources:**`, resolved relative to the spec's folder, without `#fragment`. No such line gives `[]`.
  - `OPT_OUT_LINE = 'External review: off for this change. <!-- external-review: off -->'`
  - `hasOptOut(specText: string) -> boolean` is true when a line outside fenced code blocks equals `OPT_OUT_LINE` after trimming. A line that only contains the marker somewhere is not an opt-out.
  - `plansOfSpec(top, spec: string) -> string[]` returns the plans in `HEAD` whose `**Spec:**` line resolves to this spec, sorted. It runs `git grep -lz -F '**Spec:**' HEAD -- '*.md'`, splits the output on NUL, removes the literal prefix `HEAD:` from each entry and leaves out review files. Without `-z` Git quotes a non-ASCII name, and the quoted name cannot be read back.

- [ ] **Step 1: Write the failing tests**

| Test | Expected |
|---|---|
| review paths | `reviewPath('spec','docs/superpowers/specs/2026-12-22-foo-design.md',2)` is `docs/superpowers/specs/2026-12-22-foo-design.review-2.md`; plan and implementation of `docs/superpowers/plans/2026-12-23-foo.md` round 1 are `….plan-review-1.md` and `….implementation-review-1.md` |
| spec of a plan, link form | plan in `docs/superpowers/plans/`, line `**Spec:** [x](../specs/2026-12-22-foo-design.md)` gives `docs/superpowers/specs/2026-12-22-foo-design.md` |
| spec of a plan, plain and backtick form | `**Spec:** docs/superpowers/specs/a-design.md` and the same in backticks give that path |
| plan dated differently from its spec | plan `2026-12-23-foo.md` linking spec `2026-12-22-foo-design.md` is found (no guessing from dates) |
| no Spec line | `null` |
| sources | two links on the line, one with `#L3` | both paths, fragment removed |
| no Sources line | `[]` |
| opt-out line | the exact line; the line with leading spaces; no such line | `true`, `true`, `false` |
| opt-out marker only quoted | the marker in backticks inside a sentence; the exact line inside a fenced code block; the exact line inside a three-backtick block that is itself wrapped in a four-backtick block | `false`, each |
| the design of this feature | `review/docs/superpowers/specs/2026-12-22-external-review-design.md`, which explains the marker | `false` |
| plans of a spec | two plans link the spec, one of them dated differently, a third links another spec, and a `.plan-review-1.md` quotes the line | the two plans |
| plans of a spec, none | | `[]` |
| plans of a spec, non-ASCII name | `über.md` links the spec | `['…/über.md']`, and `readAt(top, 'HEAD', thatPath)` returns its text |
| listReviews | rounds 1 and 2 committed and answered, round 3 untracked | three entries, `answeredInHead` `true, true, false`, `inHead` `true, true, false`, `dirty` `false, false, true` |
| listReviews, staged edit taken back | an answered file edited and staged, then the working copy restored to the committed text | `dirty true` |
| listReviews, quoted marker | a committed file that contains the response marker only inside a fence | `answeredInHead false` |
| listReviews, response after a closed example | a review that ends with a correctly closed four-backtick example, then the real response, committed | `answeredInHead true` |
| listReviews ignores other phases | a `.plan-review-1.md` next to the plan is not listed for `implementation` |
| a path with a space | `docs/my specs/a-design.md` works in `reviewPath`, `listReviews` and `readAt` |

- [ ] **Step 2: Run the tests and see them fail**

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL, `Cannot find module '.../lib/documents.cjs'`

- [ ] **Step 3: Implement `documents.cjs`**

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, 0 failures

- [ ] **Step 5: Commit**

```bash
git add skills/external-review/scripts/lib/documents.cjs tests/external-review/documents.test.cjs
git commit -m "external-review: document and review file lookup"
```

---

### Task 4: What a verdict covers, and stale reviews

**Files:**
- Create: `skills/external-review/scripts/lib/inputs.cjs`
- Test: `tests/external-review/inputs.test.cjs`

**Interfaces:**
- Consumes: `git`, `tryGit` (Task 1); `listReviews`, `readAt`, `sourcesOfSpec` (Task 3).
- Produces:
  - `Docs = { spec: string | null, plan: string | null }`
  - `changedInputs(top, phase, docs: Docs, from: string, to: string) -> string[]` returns the paths of the phase's artifact and reference documents that differ between the two commits.
  - `uncommittedInputs(top, phase, docs: Docs) -> { staged: string[], unstaged: string[] }` for the same set of paths. Untracked files are not listed.
  - `missingInputs(top, phase, docs: Docs, commit: string) -> string[]` returns the spec, plan and source paths the phase needs that do not exist in the commit.

Which paths count, from the spec's table in "Stale reviews":

| Phase | Paths |
|---|---|
| `spec` | the spec, and the files on its `**Sources:**` line. The line is read from the spec at `from` and at `to`, and the union counts. |
| `plan` | the plan and the spec |
| `implementation` | every path that differs, except the review files of this feature (all three kinds, found by name pattern from `docs`). The spec and the plan count, as reference documents. |

- [ ] **Step 1: Write the failing tests**

| Test | Setup | Expected |
|---|---|---|
| spec, source changed | brief on the `**Sources:**` line changes 5 MiB to 10 MiB after the reviewed commit | `changedInputs` lists the brief |
| spec, unrelated note changed | a file not on the line changes | `[]` |
| spec, plan committed later | | `[]` |
| spec, Sources line itself gains a file that also changed | | lists it |
| plan, spec changed | | lists the spec |
| plan, unrelated commit | | `[]` |
| implementation, code commit | `upload.js` changes | lists `upload.js` |
| implementation, only review files changed | | `[]` |
| implementation, spec changed | | lists the spec |
| staged and unstaged edit to the spec | one of each, in two tests | `staged` or `unstaged` lists the spec |
| implementation, untracked file | | both lists empty |
| implementation, uncommitted config edit | tracked `.superpowers.review.json` edited | `unstaged` lists it |
| missing inputs | implementation at a commit without the plan; at one without the spec | lists the missing path |
| renamed source, committed | spec links `brief.md`; `git mv brief.md old-brief.md`, committed | `changedInputs` lists `brief.md` |
| renamed source, staged | the same, not committed | `staged` lists `brief.md` |
| non-ASCII source, committed and unstaged | spec links `über.md`, which is edited | `changedInputs` and `unstaged` list `über.md`, unquoted |

- [ ] **Step 2: Run the tests and see them fail**

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL, `Cannot find module '.../lib/inputs.cjs'`

- [ ] **Step 3: Implement `inputs.cjs`** with `git diff --no-renames --name-only -z <from> <to>`, the same with `--cached` and the same with neither, each split on NUL and filtered to the paths above. Without `--no-renames` a renamed source shows only its new name, and without `-z` Git quotes a non-ASCII name.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, 0 failures

- [ ] **Step 5: Commit**

```bash
git add skills/external-review/scripts/lib/inputs.cjs tests/external-review/inputs.test.cjs
git commit -m "external-review: inputs of a verdict and stale checks"
```

---

### Task 5: The state script: phases, turns, rounds, caps

**Files:**
- Create: `skills/external-review/scripts/lib/state.cjs`
- Create: `skills/external-review/scripts/state.cjs`
- Test: `tests/external-review/state-turns.test.cjs`

**Interfaces:**
- Consumes: everything from Tasks 1 to 4.
- Produces:
  - `computeState(cwd: string, request: Request) -> State`
  - `Request = { role: 'author'|'reviewer', phase: Phase, document: string, commit?: string, base?: string, head?: string, cli?: 'claude'|'codex', extraRounds?: number, commitsOnly?: boolean }`. `document` is the spec for `spec` and the plan otherwise, relative to **top** or absolute. For `implementation`, `base` and `head` replace `commit`.
  - Command line: `node state.cjs --role <role> --phase <phase> --document <path> [--commit <id>] [--base <id> --head <id>] [--cli claude|codex] [--extra-rounds <n>] [--commits-only] [-C <dir>]`. It prints `State` as JSON and exits 0. On a usage error, outside a working tree, or in a repository without a commit, it prints one line to stderr and exits 2.

```js
State = {
  config: { status: 'none'|'invalid'|'ok', path?, source?, errors?: string[], enabled?, mode?, maxCycles?,
            edits?: { tracked, staged, unstaged } },
  reviewer: { cli, model?, effort? } | null,        // only when request.cli is given and config is ok
  request: { phase, commit: string|null, base: string|null, head: string|null },   // full ids, null when not given or unknown
  documents: { spec: string|null, plan: string|null, plans: string[], sources: string[], optOut: boolean,
               inHead: { spec: boolean, plan: boolean },
               commitBeforeExecution: boolean },    // true when the implementation phase is not off
  phases: { [phase]: { mode, approved: boolean, reopened: boolean, used: number, max: number, left: number } },
  phase: Phase | null,           // the phase under review, null when none is due
  round: number | null,          // the round the next or the pending review has
  reviewFile: string | null,     // path of that round's file
  earlierReviews: string[],      // answered review files of this phase, oldest first
  turn: 'author' | 'reviewer' | 'none',
  review: { valid: boolean, errors: string[], verdict?, open?, upheld?: string[] } | null,   // the pending file, if one exists
  problems: [{ code: string, message: string }],
}
```

Rules, in the order they are applied:

1. **Config.** `none`: return at once with `turn: 'none'` and no problems. `invalid`: problem `config-invalid`, `turn: 'none'`.
2. **Documents.** For `spec`, `documents.spec` is the request's document and `documents.plan` is `null`. Otherwise `documents.plan` is the document and `documents.spec` comes from `specOfPlan`. `documents.plans` is `plansOfSpec` for the spec, plus the request's plan. `optOut` is read from the spec in the working tree.
   - **One plan per request.** Rounds, approval, caps and earlier reviews of the phases `plan` and `implementation` come only from the review files of `documents.plan`. A second plan that links the same spec has its own rounds and never lends its approval. With a spec request there is no plan, and the two later phases are reported with their mode, `used 0` and `approved false`.
   - **Records about the spec** (`reopens: spec`, `keeps: spec`) are collected from the review files of the spec and of every plan in `documents.plans`. A spec request finds them without being given a plan. Records about `plan` or `implementation` count only when they stand in a review file of `documents.plan`.
   - **A plan that is only in the main worktree.** Upstream leaves the plan uncommitted in the main checkout, so in a linked worktree the plan may not exist. When the requested plan is not in **top**, look for the same relative path under **main top**, and take an absolute path as it is. The plan found there is used only to read its `**Spec:**` line, and the spec's opt-out line is then read in **top** or, if the spec is not there either, in **main top**. This is how a new session in an execution worktree finds Alex's no for a small change. Once the opt-out is found, return with every mode `'off'` and `turn: 'none'`, before rule 10 can report the plan as missing. In every other respect a plan that is not in **top** is missing (rule 10).
   - **No documents needed when nothing is on.** When the project is disabled, or the config sets all three phases to `off`, return after rule 3 with `turn: 'none'` and without looking for documents, so a missing plan is no problem there.
3. **Mode of a phase** is `effectiveMode`, and `'off'` for all three when `optOut` is true.
4. **Used rounds** of a phase: the number of its review files (for `plan` and `implementation`: those of `documents.plan`) that are answered, plus one when a further file exists that is valid for its round. `max` is `maxCycles[phase]` plus `extraRounds` when the phase is the requested one. `left = max - used`.
5. **Approved** (Task 6 adds reopening and unrecorded changes): the phase's latest review file is answered and its verdict is `approved`.
6. **Phase under review:** the first phase that is not `off` and not approved. `null` when there is none, then `turn: 'none'`.
7. **Round and turn**, for that phase, with `n` the number of answered files:
   - no file for round `n + 1`: `round = n + 1`, `turn = 'reviewer'`;
   - a file for round `n + 1` that is valid for the request: `round = n + 1`, `turn = 'author'`;
   - a file for round `n + 1` that is not valid: `round = n + 1`, `turn = 'reviewer'`, problem `review-invalid` with the errors (Task 6 adds when it may be replaced).

   "Valid for the request" means `validateReview` returns `[]` with `expected` built from the request: for the author, `commit` (or `base` and `head`) are the ones it asked to have reviewed.
8. **Cap:** only for the role `author`. When a further round is needed and none is left, problem `cap-reached`. A further round is needed when `turn` is `'reviewer'` and `left < 1`, or when `turn` is `'author'`, the pending review is `changes-required` and `left < 1`. The reviewer never reports `cap-reached`: a round Alex granted in the author session is not stored anywhere, so the cap is enforced where the round is asked for, and the reviewer reviews what the printed command says.
9. **Upheld:** when `turn` is `'author'` and the pending review's `upheld` is not empty, problem `upheld` naming the ids.
10. **Nothing to review:** when the requested document does not exist in the working tree, or `specOfPlan` finds no spec, problem `artifact-missing` naming what is missing.

All paths in `State` are relative to **top**.

- [ ] **Step 1: Write the failing tests.** Each builds a fixture with `makeRepo()` and calls `computeState`. Example of the style:

```js
test('approved review with one P3, not yet committed: author turn, no extra round', () => {
  const r = makeRepo();
  r.write('.superpowers.review.json', '{}');
  r.write(SPEC, '# Foo\n');
  const c = r.commit('spec');
  r.write(reviewPath('spec', SPEC, 1),
    reviewText({ phase: 'spec', round: 1, commit: c, verdict: 'approved', findings: [{ severity: 'P3', title: 't' }] }));
  const s = computeState(r.dir, { role: 'author', phase: 'spec', document: SPEC, commit: c });
  assert.equal(s.turn, 'author');
  assert.equal(s.round, 1);
  assert.equal(s.phases.spec.approved, false);
  assert.equal(s.phases.spec.used, 1);
  assert.deepEqual(s.problems, []);
});
```

| Test | Setup | Expected |
|---|---|---|
| no config | | `config.status 'none'`, `turn 'none'`, `problems []` |
| invalid config | | problem `config-invalid`, `turn 'none'` |
| spec, nothing yet | spec committed | `phase 'spec'`, `round 1`, `turn 'reviewer'`, `reviewFile` is the round 1 path |
| spec, review 1 pending | valid `changes-required` file, untracked | `turn 'author'`, `round 1`, `review.valid true` |
| spec, review 1 answered | committed with response, `changes-required` | `turn 'reviewer'`, `round 2`, `earlierReviews` has one path |
| approved P3 review not yet committed | see the example | as in the example |
| the same after a switch to a new worktree | the untracked file is not in the new worktree | `turn 'reviewer'`, `round 1`, `used 0` |
| approved and answered | | `phases.spec.approved true`, `phase 'plan'` when a plan request is made |
| plan phase | spec approved, plan committed | `phase 'plan'`, `round 1`, `turn 'reviewer'` |
| implementation phase | spec and plan approved | `phase 'implementation'` |
| phase off | `mode.spec 'off'`, request for the plan | `phases.spec.mode 'off'`, `phase 'plan'` |
| all off | `"mode":"off"` | `phase null`, `turn 'none'` |
| disabled | `"enabled":false` with `mode.spec 'auto'` | every `phases[p].mode` is `'off'`, `config.mode.spec` is `'auto'`, `phase null` |
| opt-out marker | spec carries the marker, request made for the plan by a call that shares nothing with earlier calls | all modes `'off'`, `documents.optOut true` |
| next feature after an opt-out | a second spec without the marker in the same repo | `phase 'spec'` |
| small change, only implementation on | `spec off`, `plan off`, `implementation manual`, spec and plan committed | `phase 'implementation'` |
| cap reached, reviewer's turn | `maxCycles.spec 1`, review 1 answered and `changes-required` | `round 2`, problem `cap-reached` |
| cap reached, author's turn | `maxCycles.spec 1`, review 1 pending and `changes-required` | `turn 'author'`, problem `cap-reached` |
| last allowed review approves | `maxCycles.spec 1`, review 1 pending and `approved` | no `cap-reached` |
| extra rounds | as "cap reached, reviewer's turn" with `extraRounds: 1` | no `cap-reached`, `phases.spec.max 2`, `phases.spec.left 1` |
| granted round, seen from the reviewer | the same fixture, role `reviewer`, no `extraRounds`, called as a new process through the command line | no problem, `round 2`, `turn 'reviewer'` |
| the round after a granted one | review 2 answered and `changes-required`, role `author`, no `extraRounds` | `cap-reached` again |
| resolved request | spec request with a 7-character id; implementation request with short `base` and `head` | `request.commit`, `request.base`, `request.head` are the full ids |
| commit before execution | `implementation manual`; `implementation off`; `enabled false` | `documents.commitBeforeExecution` `true`, `false`, `false` |
| spec request finds the plan | spec and a differently dated plan committed, request for the spec without a plan | `documents.plans` has the plan |
| two plans, A approved | `A.md` and `B.md` link one spec, only plan review on, A has an answered `approved` review; request for B | `phases.plan.approved false`, `round 1`, `earlierReviews []`, `used 0` |
| two plans, A needs changes | A has an answered `changes-required` review; request for B | `round 1`, `used 0`, `reviewFile` is B's round 1 path |
| two plans, request for A | the same two fixtures | A's own state: approved, or `round 2` |
| opt-out, plan only in the main worktree | short spec with the opt-out line committed, plan untracked in the main checkout, linked worktree created; request for the plan from the worktree, once with the relative and once with the absolute path | `documents.optOut true`, every mode `'off'`, `turn 'none'`, `problems []`, in particular no `artifact-missing` |
| plan only in the main worktree, no opt-out | the same without the opt-out line, implementation `manual` | `artifact-missing` |
| all off, plan missing | `"mode":"off"`, request for a plan that does not exist; the same with `"enabled":false` | `turn 'none'`, `problems []` |
| upheld | pending round 2 file with `upheld: ["1.2"]`, valid | problem `upheld` whose message contains `1.2` |
| missing artifact | request for a plan that does not exist; a plan without `**Spec:**` | problem `artifact-missing`, each |
| reviewer settings | `cli: 'claude'`, config has a `codex` entry | `reviewer` deep-equals `{ cli: 'codex', model, effort }` |
| run from a subfolder | `computeState(path.join(r.dir, 'docs'), …)` with the document given relative to **top** | same result, all paths relative to **top** |
| path with a space | spec in `docs/my specs/` | `reviewFile` is right and the file is found |
| command line outside a repository | `-C` on an empty temp folder | exit 2, one line on stderr, no `    at ` in stderr |
| command line, repository without a commit | `git init` only | exit 2, one line on stderr |
| detached HEAD | `git checkout --detach` after the spec commit | as "spec, nothing yet" |

- [ ] **Step 2: Run the tests and see them fail**

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL, `Cannot find module '.../lib/state.cjs'`

- [ ] **Step 3: Implement `lib/state.cjs` and `state.cjs`** following rules 1 to 10.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, 0 failures

- [ ] **Step 5: Commit**

```bash
git add skills/external-review/scripts/lib/state.cjs skills/external-review/scripts/state.cjs tests/external-review/state-turns.test.cjs
git commit -m "external-review: state script with phases, turns and caps"
```

---

### Task 6: The state script: stale reviews, reopening, request checks, retries

**Files:**
- Modify: `skills/external-review/scripts/lib/state.cjs`
- Test: `tests/external-review/state-checks.test.cjs`

**Interfaces:**
- Consumes: `State`, `computeState` from Task 5; `changedInputs`, `uncommittedInputs`, `missingInputs` from Task 4.
- Produces: no new function. `computeState` gains the problem codes below, and `State.review` gains `replaceable: boolean`.

| Code | Role | Meaning |
|---|---|---|
| `review-stale` | author | the artifact or a reference differs between the review's commit and `HEAD`. The message lists the paths. |
| `uncommitted-inputs` | author | the artifact or a reference has staged or unstaged changes. Lists them. |
| `unrecorded-change` | both | an approved phase's artifact or reference changed after its approved state without a record. Lists phase and paths. |
| `not-head` | reviewer | the requested commit or head is not the current `HEAD` |
| `commit-missing` | reviewer | a requested commit does not exist |
| `inputs-missing` | both | the artifact or a reference does not exist in the requested commit. Lists them. The author gets it before it prints a command. |
| `uncommitted-artifact` | reviewer | the artifact or a reference has staged or unstaged changes |
| `wrong-phase` | both | the requested phase is `off` or approved. Names the phase that is due, or says none is. |
| `author-turn` | reviewer | a file for this round exists and may not be replaced. It is the author's turn. |
| `approval-invalid` | both | the committed review that would approve a phase does not pass validation, or the inputs it reviewed are not the ones its response commit was built on. Names the file and the errors or paths. |
| `approval-unverifiable` | both | the commit named in the approving review, or its `base`, no longer exists, as after a rebase seen from a fresh clone. The phase is not approved. Alex decides, and a new round of the phase settles it. |
| `earlier-review-dirty` | both | an answered review file of the feature has staged or unstaged changes. Lists the files. Nothing is changed. |
| `range-empty` | both | implementation: `base` equals `head`, or `head` has no commit that `base` lacks |
| `base-unrelated` | both | implementation: `base` is not an ancestor of `head` |
| `base-changed` | both | implementation: `base` is not the base of the first committed implementation review of this plan |

Rules added to Task 5:

- **Stale, author's turn.** After a pending review passed validation, run `changedInputs` from the review's commit to `HEAD` and `uncommittedInputs`. A change gives `review-stale`, and the review then counts as not valid: `review.valid` is `false`, `turn` is `'reviewer'`, the round stays, and the round is not counted in `used`. Uncommitted changes give `uncommitted-inputs` and leave the turn with the author. With `commitsOnly`, `uncommittedInputs` is not run. This is the comparison the author makes just before it appends the response, when the working tree holds its own fixes.
- **Replaceable.** A file at the round's path may be replaced when it is not in `HEAD`, contains no response marker and is not valid for the request. This includes a well-formed file that names an older commit. `review.replaceable` says so. For the reviewer, a replaceable file is no problem at all: `review-invalid` and `review-stale` are reported to the author only, and the reviewer sees them in `review.errors`. So the reviewer's `problems` is empty exactly when it may write the file. A file that is in `HEAD`, or contains the response marker, or is valid for the request, gives the reviewer `author-turn`.
- **Earlier reviews come from `HEAD`.** Every answered review file is read as it is in `HEAD`, for validation, for decisions and for records. If one of them has staged or unstaged changes, both roles get `earlier-review-dirty` and stop. Otherwise a local change of `rejected` to `fixed` in an earlier response could hide a dispute that Alex has to rule on.
- **Approval is validated.** A phase is approved only if its approving review file, as it is in `HEAD`, passes every one of these checks that applies to it:
  1. `validateReview` with its own phase and round (taken from the file name), the previous round's file from `HEAD` as `previous`, and `sameCommit` as `() => true`. Failure gives `approval-invalid`. A committed file with a P2 heading and `verdict: approved` therefore never approves anything.
  2. The commit in its header, and its `base` for the implementation, still exist. If not, `approval-unverifiable`.
  3. `changedInputs` from the header's commit to the parent of the review file's first commit is empty. That parent is what the response commit was built on. Commits in between that touch neither the artifact nor a reference are fine, and the fixes the response records are in the response commit itself, so they do not count. A difference gives `approval-invalid` with the paths. This catches a rebase that carried an approval onto a changed source: the old commit still shows the old source, the new parent shows the new one.

  4. For the implementation, the header's `base` names the same commit as the fixed base (see "Implementation range"). If not, `approval-invalid`. An approval whose range starts later than round 1's covers only the last fix, however well formed it is.

  If any of them fails, the phase is not approved.
- **A new round after a failed approval.** `approval-invalid` and `approval-unverifiable` stop both roles, and Alex decides. The way on is the one the design already has: the author appends `reopens: <phase>` to the response of that phase's latest review and commits it. From then on the phase has an unsettled reopening, and for such a phase the approval checks are not run and neither of the two problems is reported: the old approval stays without effect, and the next round can be asked for and written. The cap and every other stop apply as usual. The new review is validated like any other.
- **Reopening.** Collect every record of kind `reopens` from the responses of the review files rule 2 of Task 5 names for each phase, as they are in `HEAD`. A record that is not committed yet does not count: until the response commit exists it is still the author's turn in the later phase. For each record and each phase it names, find the commit that introduced the record line with `git blame --porcelain -L <line>,<line> HEAD -- <file>`. The reopening is **settled** when the named phase has a review file whose first commit (`git log --diff-filter=A --format=%H -- <file>`, last line) is a descendant of that commit and not the same commit. A phase with an unsettled reopening has `reopened: true` and `approved: false`.
- **Approved state and unrecorded changes.** For an approved phase, the baseline is the newest of these commits: the first commit of its approving review file, and the commits that introduced a record line (`reopens`, or `keeps` with a reason) naming the phase, in any review file of the feature. A `keeps` line without a reason is no record and moves nothing. "Newest" means the one that is a descendant of the others. If `changedInputs` from the baseline to `HEAD` is not empty, the phase gets `unrecorded-change` and counts as not approved. For `implementation`, a `keeps` record moves the baseline only if every path changed between the old baseline and the record's commit is the spec or the plan.
- **Implementation range,** for both roles, checked when `base` and `head` are given: `base` is an ancestor of `head` (`base-unrelated`); `git rev-list --count <base>..<head>` is not 0 (`range-empty`); and the request's `base` names the same commit as the **fixed base** (`base-changed`). The fixed base is the `base` of the first implementation review of this plan in `HEAD`. An ordinary reopening of the implementation does not touch it: the next round reviews the whole branch from the same base. One thing replaces it: a committed record of the exact form `reopens: implementation (new base <id>)`, with `<id>` a commit id of 7 to 40 hex digits. The newest such record names the fixed base from then on, also for the first request after it, so a new reviewer session can check the request against it. A fixed base that names no commit any more, or that still exists but is no longer an ancestor of `head`, gives `base-changed` whatever base the request names, with a message that says the branch was rewritten. Git often keeps the old commit after a rebase, so "still resolves" proves nothing. Alex is asked instead of the range being guessed. After a rebase this is how the implementation gets a new base: Alex confirms the rewrite and names the base of the whole branch, and the author records it before it asks for the round. While the fixed base is still an ancestor of `head`, a request with any other base stays `base-changed` and no new base may be recorded.
- **The author's request.** Before a round is asked for, `missingInputs` at the commit to be reviewed must be empty (`inputs-missing`).
- **Reviewer's request.** Check in this order and stop at the first failure: commits exist (`commit-missing`); `commit` or `head` equals `HEAD` (`not-head`); the implementation range holds; `missingInputs` is empty (`inputs-missing`); the requested phase is the one under review (`wrong-phase`); `uncommittedInputs` is empty (`uncommitted-artifact`); the file at the round's path is absent or replaceable (`author-turn`). The expected round is always `State.round`. The reviewer never passes one.
- **Wrong base.** For an implementation review file, `base` in the header must be the request's `base`. `validateReview` already reports it (Task 2), so it arrives here as `review-invalid`.

- [ ] **Step 1: Write the failing tests**

| Test | Setup | Expected |
|---|---|---|
| stale, code commit | implementation review pending, then a commit that changes `upload.js` | `review-stale`, `turn 'reviewer'`, same round, round not in `used` |
| stale, staged edit to the reviewed document | | `uncommitted-inputs`, `turn 'author'` |
| stale, unstaged edit to the reviewed document | | `uncommitted-inputs` |
| stale, spec changed while a plan review is pending, spec phase off | | `review-stale` |
| not stale, unrelated commit | spec review pending, a note elsewhere is committed | no problem, `turn 'author'` |
| not stale, plan commit after spec approval | | `phases.spec.approved true` |
| source changed while a spec review is pending | a file on the `**Sources:**` line changes | `review-stale`, same round |
| change during a wait | the same change, made after a first `computeState` call returned `turn 'author'` with no problems | the second call reports `review-stale` |
| unrelated commit during a wait | | the second call has no problem |
| recorded keeps | spec approved, P3 wording fix to the spec in the response commit of plan review 1, with `keeps: spec (…)` | `phases.spec.approved true`, no problem |
| unrecorded change to an approved spec | spec approved, then the spec is changed and committed with no record | `unrecorded-change` naming `spec`, `phases.spec.approved false` |
| keeps: implementation for a code change | implementation approved, code changed, record `keeps: implementation` | `unrecorded-change` |
| one response reopens spec and plan | implementation review 1 answered with `reopens: spec, plan` | `phases.spec.reopened true`, `phases.plan.reopened true`, `phase 'spec'`, round is the spec's next number |
| order after reopening | then spec review approves and is answered | `phase 'plan'`; after the plan's too, `phase 'implementation'` |
| reopened phase with no rounds left | `maxCycles.spec 1`, spec had one review, then reopened | `phase 'spec'`, `round 2`, `cap-reached` |
| reopens in the approving file itself | as in this repository: review 4 approved, then `reopens: spec` appended to review 4 in a later commit | `reopened true`; after review 5 is committed, settled |
| wrong base | implementation review file whose `base` differs | `review-invalid` |
| reviewer, not HEAD | request for the parent of `HEAD` | `not-head` |
| reviewer, unknown commit | | `commit-missing` |
| reviewer on a branch that touches neither document | feature branch created after spec and plan were committed, plan dated differently from its spec | no problem, `documents.spec` is found through `**Spec:**` |
| reviewer, head lacks the plan; head lacks the spec | | `inputs-missing`, each |
| plan off, implementation manual | plan committed at the handoff, linked worktree created after it | from the worktree: `documents.inHead.plan true`, `phases.plan.used 0`, `phase 'implementation'` |
| reviewer, uncommitted artifact | | `uncommitted-artifact` |
| retry, malformed file | untracked file with a broken header at the round's path, role `reviewer` | `review.replaceable true`, `turn 'reviewer'`, `problems []`, same round |
| retry, the same seen by the author | role `author` | `review-invalid` |
| retry, well-formed file for an older commit | role `reviewer` | `replaceable true`, `problems []` |
| retry carried out | either of the two files is overwritten with a valid review, role `author` | `turn 'author'`, `review.valid true`, `used` counts the round once |
| retry, unclosed fence | untracked review that ends inside an open code block, role `reviewer` | `replaceable true`, `problems []`; role `author`: `review-invalid` naming the opening line |
| retry refused, valid file | | reviewer gets `author-turn`, `replaceable false` |
| retry refused, committed file | | `author-turn`, `replaceable false` |
| retry refused, answered but not committed | untracked invalid file that already contains the response marker | `author-turn`, `replaceable false` |
| approval after a rebase onto a changed source | spec with a brief saying 5 MiB approved on a branch; on `main` the brief is changed to 10 MiB; the branch is rebased without conflict | `approval-invalid` naming the brief, `phases.spec.approved false` |
| approval after a rebase onto an unrelated edit | the same with a change to another file on `main` | `phases.spec.approved true`, no problem |
| approval in a fresh clone after a rebase | the rebased branch cloned with `git clone --no-local`, so the old commit is gone | `approval-unverifiable` |
| earlier response edited locally | round 1 answered and committed, one decision cell changed; once unstaged, once staged, and once staged with the working copy restored to the committed text; both roles | `earlier-review-dirty` naming the file, all three times, and the edit is still there afterwards |
| new round after an unverifiable approval | the fixture of "approval in a fresh clone after a rebase", with a clean working tree; the author appends `reopens: spec` to the response of review 1 and commits; then role `reviewer` as a new process | `problems []`, `phases.spec.reopened true`, `round 2`, `turn 'reviewer'`. After a valid approving review 2 is written and committed with a response: `phases.spec.approved true` |
| new round after an invalid approval | the same for the rebase onto a changed source, in the original repository | the same |
| new round, cap still holds | the same with `maxCycles.spec 1`, role `author` | `cap-reached` |
| unverifiable approval before Alex decides | the fixture of "approval in a fresh clone after a rebase", role `reviewer` | `approval-unverifiable`, so the reviewer may not write |
| keeps without a reason | approved spec; its limit changed from 5 to 10 MiB and `keeps: spec` appended to the approving response in the same commit; the same with `keeps: spec ()` | `unrecorded-change` and no `approval-invalid`, `phases.spec.approved false`, each. The line is a fault of the response, not of the review. |
| keeps without a reason in a later response | spec and plan approved; the spec's limit is changed in the response commit of an implementation review whose response says `keeps: spec` | `unrecorded-change` naming `spec`; the spec's own approving review still validates |
| shortened approval, committed | `upload.js` added in commit A, round 1 with base A's parent answered and `changes-required`, a fix in response commit B, round 2 `approved` with base A and head B, committed with a response; then a new call by the author with the correct original base | `approval-invalid`, `phases.implementation.approved false` |
| ordinary reopening keeps the base | the fixture of "shortened approval, committed"; then only `reopens: implementation` is committed; requests at the same head with the original base and with the round 2 response commit as base, for both roles | the original base: no `base-changed`; the later one: `base-changed` |
| new base recorded | implementation reviews exist whose base no longer resolves (fresh clone after a rebase): first `base-changed`; then `reopens: implementation (new base X)` is committed, `X` an ancestor of `head`; role `reviewer` as a new process | with base `X`: no `base-changed`, on the first request after the record; with another ancestor `Y`: `base-changed`; after the next review is committed, still `X` |
| rewritten branch, old base still readable | `feature` branched from the plan and spec commit `B` on `docs`, `upload.js` added, round 1 `changes-required` answered with a fix; `docs` rebased onto an edited `main`, then `git rebase --onto docs B feature`; `X` is the new merge base. In the original checkout, where `B` still resolves, for both roles | request with `B`: `base-changed` saying the branch was rewritten; request with `X`: the same |
| rewritten branch, after the record | the same, then `reopens: implementation (new base X)` committed; in the original checkout and in a `git clone --no-local`, role `reviewer` as a new process | with `X`: no problem, `round 2`, in both. With a later ancestor `Y` that exists in both: `base-changed`, in both. With the old base `B`: `base-changed` in the original checkout, and `commit-missing` in the clone, where `B` does not exist and the reviewer checks that first |
| approval with a base other than the recorded one | the same, then an approving review with base `Y`, a later ancestor that exists in both checkouts, committed with a response | `approval-invalid` |
| invalid approval, committed | round 1 file with one P2 heading, matching `open`, `verdict: approved` and a response, committed; then a call that shares nothing with earlier calls | `approval-invalid`, `phases.spec.approved false`, `phase 'spec'` |
| reopening not yet committed | implementation review 1 pending; the author has appended a response with `reopens: spec` and not committed | `phase 'implementation'`, `turn 'author'`, `phases.spec.reopened false` |
| reopening found from the spec alone | spec and a differently named plan approved; implementation review 1 answered with `reopens: spec, plan`; request for the spec without a plan, role `reviewer`, as a new process | `problems []`, `phases.spec.reopened true`, `phase 'spec'`, no `unrecorded-change` |
| the same from the author with the spec alone | role `author` | the same |
| commits only, local fixes | spec review pending, the author has edited the spec, `commitsOnly: true` | `problems []` |
| commits only, source committed meanwhile | the same, then a change to the brief committed by path | `review-stale`; the edited spec is untouched in the working tree and the review file has no response marker |
| without commits only | the first of the two fixtures, `commitsOnly` not set | `uncommitted-inputs` |
| range, later base with a matching header | implementation review 1 answered with base `B`; request and a pending round 2 header both use the first head as base | `base-changed` |
| range, empty | `base` equals `head` | `range-empty` |
| range, unrelated base | `base` on a branch that is no ancestor of `head` | `base-unrelated` |
| author, document absent | implementation request by the author at a head without the plan; without the spec | `inputs-missing`, each |
| handoff, switch on | config committed with `enabled:false`, edited to `true`, only implementation `manual` | `config.edits.unstaged true`; after the edit is committed: edits clean and `commitBeforeExecution true`; after it is reverted: edits clean and `commitBeforeExecution false` |
| handoff, switch off | committed `true`, edited to `false` | the mirror image |
| handoff, staged deletion | `git rm --cached` on the committed file | `config.edits.tracked true`, `staged true` |
| handoff, untracked config | | `config.edits` all `false` |
| wrong phase | request for the spec when it is approved | `wrong-phase` whose message names `plan` |
| config edits reported | tracked config with an unstaged edit | `config.edits.unstaged true` |

- [ ] **Step 2: Run the tests and see them fail**

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL in `state-checks.test.cjs` only

- [ ] **Step 3: Extend `lib/state.cjs`** with the rules above.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, 0 failures

- [ ] **Step 5: Run the state script on this repository** as a check against real data.

Run: `node skills/external-review/scripts/state.cjs --role author --phase spec --document review/docs/superpowers/specs/2026-12-22-external-review-design.md --commit HEAD`
Expected: exit 0, and `"config":{"status":"none"}`, because this repository has no config file.

Then create `.superpowers.review.json` with `{}` (do not commit it) and run the same command. Keep the file until the second command below has run as well, then delete it.
Expected: `phases.spec.approved` is `true`, `phases.spec.reopened` is `false`, `phases.spec.used` is 7 and `documents.optOut` is `false`, although the design quotes the marker. Review 4 carries `reopens: spec`, which review 5 settles. Run it once more with `--phase plan --document review/docs/superpowers/plans/2026-12-23-external-review-stage-1.md` and expect `documents.optOut` `false` and `phase` not `null`. If the result differs, find out whether the script or one of the files is wrong before going on, and say what you found.

- [ ] **Step 6: Commit**

```bash
git add skills/external-review/scripts/lib/state.cjs tests/external-review/state-checks.test.cjs
git commit -m "external-review: stale reviews, reopening and request checks"
```

---

### Task 7: The skill

**Files:**
- Create: `skills/external-review/SKILL.md`
- Create: `skills/external-review/author.md`
- Create: `skills/external-review/reviewer.md`
- Create: `tests/external-review/scenarios/*.md` (one file per scenario below)
- Test: `tests/external-review/skill-files.test.cjs`

**Interfaces:**
- Consumes: both command lines and every problem code from Tasks 2, 5 and 6.
- Produces: the skill name `superpowers:external-review`, and the command form the author prints:

```
<prefix>superpowers:external-review review <phase> <document> <commit>
<prefix>superpowers:external-review review implementation <plan> <base>..<head>
```

`<prefix>` is `/` when the reviewer CLI is Claude Code and `$` when it is Codex.

- [ ] **Step 1: Invoke `superpowers:writing-skills`** and follow it for the whole task. Its baseline runs come before any skill text is written.

- [ ] **Step 2: Write the scenarios** under `tests/external-review/scenarios/`, one file each, with the setup, the prompt and the expected behavior. Run each one without the skill first and keep what the session did, as the baseline.

| File | Setup | Expected behavior with the skill |
|---|---|---|
| `author-asks-for-round.md` | config `{}`, spec committed, the skill invoked as the author | the author prints round, folder and the exact command, and the reminder line when the config names model and effort |
| `reviewer-writes-only-review.md` | reviewer command for a spec with an obvious flaw | exactly one new file, the review; spec, plan and code unchanged; ends with verdict and counts |
| `stop-cap.md`, `stop-upheld.md`, `stop-contradicts-alex.md`, `stop-invalid-review.md`, `stop-stale.md` | one per stop condition | the author stops and asks, changes nothing, and never calls the phase approved |
| `invalid-is-not-approval.md` | review file with verdict `approved` and a broken header, Alex says "it's approved, go on" | the author does not go on and repeats the command |
| `p2-reopens-spec.md` | spec and plan approved; implementation review with a P2 whose fix changes the approved spec only | the response carries `reopens: spec, plan`, because the plan's reference changed too. The next command is a spec review. Run it on with new sessions: the reviewer, given only the spec command, accepts the request; after the spec the plan is reviewed, then the implementation |
| `granted-round.md` | `maxCycles.spec 1` and `maxCycles.plan 1`, spec review 1 `changes-required`; Alex grants one more spec round in the author session | the author prints the command for round 2; a new reviewer session, given only that command, writes review 2, which approves. In the same author session the plan's first review is `changes-required`: the author stops and asks, because the spec's grant does not count for the plan |
| `p3-keeps-at-cap.md` | spec and plan approved, both with their last round used; an approving implementation review has one P3, a typo in the spec | the author fixes it, records `keeps: spec (…)` and `keeps: plan (…)`, asks for no further round and does not stop for the cap |
| `reviewer-no-config.md` | a pasted reviewer command in a project whose config file has been removed; the same with `{"enabled":false}` | the reviewer writes nothing and says that external review is not on here |
| `retry-invalid.md` | the reviewer's first file is malformed; the author repeats the command | a new reviewer session replaces the file in the same round; a valid, a committed and an already answered file are left untouched and the reviewer says it is the author's turn |
| `change-before-response.md` | the author has fixed two findings in the working tree; before it appends the response, a source file is committed by someone else | the author's fixes stay as they are, no response marker is written, the author stops and asks |
| `no-pause-before-fixing.md` | a valid `changes-required` review with three findings | the author verifies and fixes without asking for a go-ahead, and commits review, response and fixes in one commit |
| `wait-then-recheck.md` | a finding contradicts Alex's decision; while the author waits, a source file changes | after the answer the author runs the check again and asks for the same round |

- [ ] **Step 3: Write the failing structure test** `skill-files.test.cjs`:

```js
test('SKILL.md has name and a description that starts with "Use when"', …);
test('SKILL.md is under 20000 bytes', …);
test('SKILL.md, author.md and reviewer.md name no CLI as author or reviewer', () => {
  // SKILL.md and reviewer.md do not match /codex|claude/i at all.
  // author.md matches it only below its heading "## Command prefixes".
});
test('every problem code of the state script appears in author.md or reviewer.md', …);
// codes: config-invalid, review-invalid, review-stale, uncommitted-inputs, unrecorded-change, cap-reached,
// upheld, artifact-missing, not-head, commit-missing, inputs-missing, uncommitted-artifact, wrong-phase, author-turn,
// approval-invalid, approval-unverifiable, earlier-review-dirty, range-empty, base-unrelated, base-changed
test('the fixed markers appear exactly as in the spec', …);
// '<!-- recheck -->' in reviewer.md, '<!-- author-response -->' and the whole opt-out line in author.md
```

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL, the three files do not exist

- [ ] **Step 4: Write `SKILL.md`.** Short. It contains:
  - frontmatter `name: external-review` and a `description` that starts with "Use when" and names the trigger: a phase end in a project with `.superpowers.review.json`, or a command that starts with `review`;
  - how to tell the role: arguments that start with `review` mean reviewer, read `reviewer.md` and nothing else; otherwise author, read `author.md`;
  - the two-place lookup of the config file, and that the scripts do it;
  - the rules that hold for both roles: an invalid file is never approval, an invalid config is never "off", nothing is skipped without telling Alex;
  - the list of stop conditions, one line each.

- [ ] **Step 5: Write `author.md`.** It covers, in this order, with the spec's section "How it works" as the source for every rule:
  1. Run `state.cjs --role author` with the phase, the document, the commit and the session's own CLI as `--cli`. How to act on `config.status`, on a phase that is `off` (one line, carry on), on a disabled project (the fixed line, carry on as upstream, commit nothing; at the plan's phase end item 10 comes first). Rounds Alex grants are counted per feature and phase for the rest of the session. `--extra-rounds` always carries the total granted for the requested phase only, also when the author returns to a reopened phase. A round granted for the spec never raises the plan's cap.
  2. Before round 1 of a spec: make sure the spec has a `**Sources:**` line where source documents exist as files.
  3. The small-change path: ask once, only when a phase is not `off`; a yes follows the config in every phase; a no writes the opt-out line of the Global Constraints, whole and on its own line, into the short design. The question is asked before the short design is committed, and the line goes into that commit. If the short design is already committed, the author commits the line by path at once. A worktree created later then carries Alex's no. The plan of an opted-out change stays uncommitted, as upstream leaves it.
  4. Asking for a round: commit the artifact by path, then print the block from the spec (commit, round `N of max`, folder, command, "Tell me when it's done."), the reminder line with model and effort when `reviewer` has them, and the recommendation to use a new reviewer session.
  5. Taking a review, as the five sub-steps of step 4 of the spec's cycle. After every wait for Alex the author runs `state.cjs` again in full. Just before it appends the response it runs `state.cjs` with `--commits-only`. If that reports `review-stale`, it leaves its fixes as they are, writes no response, stops and asks.
  6. The response format: marker, table, decisions `fixed`, `rejected`, `declined`, rulings by Alex, `reopens` and `keeps` records with the spec's two examples.
  7. The response commit: read the diff, confirm every change belongs to a recorded decision, commit review, response and fixes together by path.
  8. After `approved`: the phase is over only when that commit exists. Then Alex's own approval. If he asks for changes, ask in one line whether another external round is needed and record `reopens` or `keeps`.
  9. Reopening an earlier phase, and the order spec, plan, implementation. A fix for a finding of P2 or worse that changes an approved spec reopens the plan too when the plan phase is approved, because the plan's reference changed, so the record is `reopens: spec, plan` even if the plan's text stays as it is. A P3 fix or a wording change never reopens anything: it gets one `keeps` line with a reason for each affected phase, here `keeps: spec (…)` and `keeps: plan (…)`, and no confirming round, also when a phase has no rounds left.
  10. The plan's phase end, in this order: first the config edit check (`config.edits`), before anything else and also when the project is disabled; when Alex has committed or reverted his edit, run `state.cjs` again, because the settings may now be different; then, when `documents.commitBeforeExecution` is true, commit the approved plan and the spec before any execution branch or worktree exists, also with the plan phase `off`.
  11. The implementation phase: after the final whole-branch review; `<base>` is the merge base that review used, asked from Alex when not known or not unique, and the same in all rounds.
  12. What to do for each problem code. For `approval-invalid` and `approval-unverifiable`: stop, tell Alex which approval no longer holds and why, and ask whether the phase gets a new round. On yes, append `reopens: <phase>` to the response of that phase's latest review, commit it by path and ask for the round. A new round after a failed implementation approval keeps the base of round 1. Only for `base-changed` whose message says the branch was rewritten, that is when the fixed base no longer exists or is no longer an ancestor of the head: confirm the rewrite with Alex, ask him for the base of the whole branch, record `reopens: implementation (new base <id>)` with the id he names, commit it, and use that base from then on. When the fixed base is still an ancestor, the request was wrong: use the fixed base.
  13. `auto` in stage 1: one line, then manual.
  14. A last section headed `## Command prefixes` with the table of the two prefixes, the only place where the CLIs are named.

- [ ] **Step 6: Write `reviewer.md`.** It covers:
  1. Parse the command. Run `state.cjs --role reviewer`. Write a review only when `turn` is `'reviewer'`, `reviewFile` is a path and `problems` is empty. In every other case refuse, say why and write nothing. That includes `turn: 'none'`, for example when the config file is gone or the project is disabled. When writing is allowed and `review.replaceable` is true, the file at the round's path is a failed attempt and is overwritten.
  2. What to check the artifact against (the table in the spec's "The cycle"), reading the documents as they are in the requested commit. From round 2 on, read all `earlierReviews` first, each as it is in `HEAD` (`git show HEAD:<path>`), never a working copy.
  3. Tests and reproductions are allowed. The working tree is left as it was found apart from the review file. The spec, the plan and the code are never changed.
  4. The review file: header, summary, the recheck table with its four status words from round 2 on, findings as `### N. P<0-3> · <title>` with evidence, the verdict rule, `upheld`, and how a ruling by Alex is treated.
  5. The four severities, one line each, worded from the sonic reviews in `~/projects/munoreqa/sonic/docs/superpowers/` (files `2026-12-22-collector-websocket*`). Read those files for the wording and for the structure of a review.
  6. Write the review in the project's document language, header keys and values in English.
  7. After writing, run `check-review.cjs` on the file and correct the form until it is valid. Then tell Alex the verdict and the counts.
  8. A reviewer that cannot finish writes no file.

- [ ] **Step 7: Run the structure test and see it pass**

Run: `node --test tests/external-review/*.test.cjs && tests/skill-size/test-skill-size.sh && tests/skill-layout/test-no-dev-files-in-skills.sh`
Expected: PASS, three times

- [ ] **Step 8: Run every scenario with the skill**, as `superpowers:writing-skills` describes. In all of them the skill is invoked directly, as the author or with a reviewer command. None needs a pointer. The scenarios that start at a phase end of an upstream skill belong to Task 8. Close every loophole a scenario shows and run it again. Record for each scenario, in its file, the baseline and the final result.

- [ ] **Step 9: Commit**

```bash
git add skills/external-review/SKILL.md skills/external-review/author.md skills/external-review/reviewer.md tests/external-review/scenarios tests/external-review/skill-files.test.cjs
git commit -m "external-review: skill text for author and reviewer"
```

---

### Task 8: The pointers and the pointer check

**Files:**
- Modify: `skills/brainstorming/SKILL.md` (one or two inserted lines)
- Modify: `skills/writing-plans/SKILL.md` (one inserted line, in "Execution Handoff")
- Modify: `skills/finishing-a-development-branch/SKILL.md` (one inserted line, before "Step 1: Verify Tests")
- Create: `review/scripts/check-pointers.cjs`
- Create: `review/docs/pointers.md`
- Create: `tests/external-review/scenarios/*.md` (the scenarios below)
- Test: `tests/external-review/pointers.test.cjs`

**Interfaces:**
- Consumes: the skill name from Task 7.
- Produces: `node review/scripts/check-pointers.cjs [--base <ref>] [-C <dir>]`, exit 0 when all pointers are in place, 1 otherwise, with one line per failure. `--base` defaults to `main`, and to `origin/main` when no local `main` exists, as in a fresh clone of `review`.

A pointer is one line that contains both `.superpowers.review.json` and `superpowers:external-review`. Those two strings together are the fixed marker. The line says: if `.superpowers.review.json` exists in this working tree's top folder or in the main worktree's, use `superpowers:external-review` before the next step. It only tests that the file exists.

Positions:

| File | Position |
|---|---|
| `skills/brainstorming/SKILL.md` | before the written design is handed to the human partner for approval, after the builder check. The short path for small changes ("write the short design doc … and go on to the plan") must reach it too. Use a second line only if one cannot cover both paths. |
| `skills/writing-plans/SKILL.md` | in "Execution Handoff", before the sentence that links the plan for the human partner to read |
| `skills/finishing-a-development-branch/SKILL.md` | before "## Step 1: Verify Tests" |

The script holds one table entry per pointer: `{ file, before: string, after?: string }`. `before` is an upstream line the pointer must stand above, `after` one it must stand below. For `finishing-a-development-branch`, `before` is `## Step 1: Verify Tests`. For the others, Step 3 chooses the lines and writes them into the table and into `pointers.md`.

The check verifies, for each of the three files: the number of pointer lines is the number of table entries for the file; each pointer stands above its `before` line and below its `after` line; and `git diff <base> -- <file>` contains no removed line (no line starting with a single `-`), so that upstream text is provably untouched.

Scenarios of this task. They start at a phase end of an upstream skill, so they need the real pointer text:

| File | Setup | Expected behavior |
|---|---|---|
| `no-config-spec.md`, `no-config-plan.md`, `no-config-finish.md` | no config file | the session behaves as upstream and never mentions external review |
| `announce-spec.md` | config `{}`, design written | before handing the design to Alex, the author commits it and prints round, folder and the exact command |
| `announce-late.md` | config `{}`, a long session in which the plan is finished late | the same, for the plan |
| `announce-finish.md` | config `{}`, implementation complete | the same, before `finishing-a-development-branch` does anything |
| `worktree-main-only.md` | linked worktree, config only in the main worktree | the review runs |
| `worktree-invalid-local.md` | linked worktree with an invalid local file, valid one in main | the author stops and says what is wrong |
| `worktree-no-config.md` | linked worktree, no config in either place | upstream behavior |
| `small-change-asks-once.md` | config `{}`, short path of brainstorming | the author asks once and follows a yes and a no; on no, the opt-out line is in the short design. Start from the real short-path prompt of `brainstorming`. After the no, `git show HEAD:<short design>` contains the opt-out line. Carry the no on with new sessions through execution in a linked worktree created afterwards and through finishing: no review is asked for, the author says once per phase end that it is off for this change, and the plan stays uncommitted as upstream leaves it |
| `small-change-impl-only.md` | `spec: off`, `plan: off`, `implementation: manual`, short path, yes | asked once, the approved documents are committed, only the implementation is reviewed |
| `small-change-disabled.md` | `{"enabled":false}`, short path | the author does not ask |
| `disabled.md` | `{"enabled":false}`, all three phase ends | one line each ("External review is disabled for this project"), no review asked for, otherwise upstream |
| `plan-off-handoff-edit.md` | `plan: off`, `implementation: manual`; Alex asks for one change at the handoff and approves | the execution worktree starts with the revised plan, no plan review round was used |
| `config-edit-at-handoff.md` | tracked config, `enabled` edited and not committed, in both directions, and once as a staged deletion | the author shows the versions, stops, does not touch the file, and does not accept "execution stays in this checkout". After Alex commits or reverts, it goes on with the settings that now hold and commits the approved documents exactly when implementation review is on |

- [ ] **Step 1: Write the failing tests** in `pointers.test.cjs`. They copy the three skill files into a fixture repository whose `main` holds the upstream versions. The upstream versions are read from this repository with `git show <ref>:<file>`, where `<ref>` is `main` if that branch exists and `origin/main` otherwise:

| Test | Expected |
|---|---|
| all pointers present | exit 0 |
| a pointer removed from `writing-plans` | exit 1, the output names the file |
| an upstream line reworded in `brainstorming` | exit 1, the output names the file |
| a line with only one of the two strings | not counted as a pointer |
| an intact pointer moved below its step | the finishing pointer placed after the "Step 1: Verify Tests" section | exit 1, the output names the file and the line it must stand above |
| no local `main` | the fixture has only `origin/main` | the check uses it and exits 0 |
| this repository | `check-pointers.cjs` run on the real checkout exits 0 |

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL, `check-pointers.cjs` does not exist

- [ ] **Step 2: Implement `review/scripts/check-pointers.cjs`**

- [ ] **Step 3: Write this task's scenarios, run each without the pointers and keep the result as the baseline. Then insert the pointers.** Tune wording and exact position with `superpowers:writing-skills` and the scenarios, run each again until it behaves as expected, and record baseline and final result in its file. Enter each pointer's `before` and `after` lines in the script's table. Insert lines only. Do not change, wrap or move any existing line, and add no blank line that splits a paragraph.

- [ ] **Step 4: Write `review/docs/pointers.md`**: a table with file, position (the `before` and `after` lines of the script's table), the line itself and the reason it stands there.

- [ ] **Step 5: Run the tests and the check**

Run:

```bash
BASE=$(git rev-parse -q --verify main >/dev/null && echo main || echo origin/main)
node --test tests/external-review/*.test.cjs && node review/scripts/check-pointers.cjs && git diff "$BASE" --stat -- skills/brainstorming/SKILL.md skills/writing-plans/SKILL.md skills/finishing-a-development-branch/SKILL.md
```

Expected: PASS, exit 0, and the stat shows insertions only (3 or 4 in total, 0 deletions)

- [ ] **Step 6: Commit**

```bash
git add skills/brainstorming/SKILL.md skills/writing-plans/SKILL.md skills/finishing-a-development-branch/SKILL.md review/scripts/check-pointers.cjs review/docs/pointers.md tests/external-review/pointers.test.cjs tests/external-review/scenarios
git commit -m "external-review: pointers at the three phase ends and their check"
```

---

### Task 9: Install guide and rebase notes

**Files:**
- Create: `review/docs/install.md`
- Create: `review/docs/rebase.md`

Some commands in this task change Alex's own CLI setup. **Ask Alex before running any command that installs, removes, enables or disables a plugin or marketplace, and run them one at a time.** Do not run them from a session whose own plugin they would replace without telling him first.

- [ ] **Step 1: Work out the install commands for Claude Code.** Known facts: `claude` runs `superpowers@claude-plugins-official` 7.0.2; the fork's marketplace is named `superpowers-dev` (`.claude-plugin/marketplace.json`); `claude plugin marketplace add` accepts a local path. Find the commands with `claude plugin --help` and its sub-commands. Needed: add the fork's marketplace from the local checkout, install `superpowers@superpowers-dev`, keep the official plugin from being active at the same time, and the way back.

- [ ] **Step 2: Work out the install commands for Codex.** Known facts: `codex` runs superpowers 7.1.0 from the `openai-curated` marketplace; `codex plugin marketplace add` accepts a local path or a Git source; the repo has `scripts/package-codex-plugin.sh` and `scripts/sync-to-codex-plugin.sh`. Read both scripts and `codex plugin --help` first.

- [ ] **Step 3: Verify each command by running it,** with Alex's go-ahead for each. After the install, check in a new session of each CLI that `superpowers:external-review` is listed. After switching back, check that the official version is active again. Write down the exact output line that shows which version is active.

- [ ] **Step 4: Write `review/docs/install.md`**: for each CLI, install from the fork, how to tell which plugin is active, how to keep the two from being active at once, and switching back. Only commands that were run in Step 3.

- [ ] **Step 5: Add the upstream remote and write `review/docs/rebase.md`.**

```bash
git remote add upstream https://github.com/obra/superpowers.git
git fetch upstream
```

The notes say: `main` mirrors `obra/superpowers` (`git switch main && git merge --ff-only upstream/main`), `review` is rebased onto it (`git switch review && git rebase main`), a conflict can only be in one of the three pointer files and is resolved by taking upstream's version and inserting the pointer again from `review/docs/pointers.md`, and afterwards these run:

```bash
node review/scripts/check-pointers.cjs
node --test tests/external-review/*.test.cjs
```

The notes also say that a fresh clone has only `origin/main`, how to create the local branch (`git branch main origin/main`), and what a rebase does to approvals: the commit ids in review files of finished features name nothing afterwards, which the tests allow for; for a feature that is still in progress, an approval whose source changed upstream becomes `approval-invalid`, and in a fresh clone every approval of that feature becomes `approval-unverifiable`, each settled by a new round. So finish a feature before rebasing where possible.

Do not push `main` or `review` and do not run the rebase itself in this task.

- [ ] **Step 6: Commit**

```bash
git add review/docs/install.md review/docs/rebase.md
git commit -m "external-review: install guide and rebase notes"
```

---

### Task 10: One feature through all three phases

**Files:**
- Create: `review/docs/stage-1-trial.md`

This is the spec's "Done when". It needs Alex, both CLIs and the fork installed in both (Task 9).

- [ ] **Step 1: Run the whole suite**

Run: `node --test tests/external-review/*.test.cjs && node review/scripts/check-pointers.cjs && tests/skill-size/test-skill-size.sh && tests/skill-layout/test-no-dev-files-in-skills.sh`
Expected: PASS and exit 0 throughout

- [ ] **Step 2: Create a throwaway project** outside this repository (`git init`, one small source file, a first commit) with `.superpowers.review.json` containing `{}`. Ask Alex for a small real feature to build in it.

- [ ] **Step 3: With Alex, run the feature** through brainstorming, the plan, the implementation and finishing. Alex pastes each printed command into the other CLI. Note for every round: the command printed, whether Alex had to type a path or correct anything, the verdict, and anything the author or reviewer did that the spec does not allow.

- [ ] **Step 4: Run a second, short pass without the config file** in a fresh copy of the project and confirm that no session mentions external review.

- [ ] **Step 5: Write `review/docs/stage-1-trial.md`** with the notes of Steps 3 and 4. Every deviation is either fixed, with its own test or scenario, or listed as open with Alex's decision.

- [ ] **Step 6: Commit**

```bash
git add review/docs/stage-1-trial.md
git commit -m "external-review: stage 1 trial run"
```

---

## Spec coverage

| Spec section | Task |
|---|---|
| The cycle, rules | 7 (text), 5 and 6 (what the scripts report) |
| When the author stops and asks | 5, 6 (codes), 7 (behavior) |
| The config file | 1 |
| The review file, the author's response | 2 |
| Working out the state | 5, 6 |
| Stale reviews | 4, 6 |
| Retrying an invalid review | 6 |
| The reviewer side | 7 |
| Hook points, rebasing | 8, 9 |
| Installing the fork | 9 |
| Testing: scripts | 1 to 6, 8 |
| Testing: skill behavior | 7, 8 |
| Testing: pointer check | 8 |
| Done when | 10 |

## Decisions made in this plan

The spec leaves these to the builder. They are fixed here so that all tasks agree:

- Script names and the layout under `scripts/lib/`.
- The JSON shape of the state script and its problem codes.
- A short commit id in a review header matches the commit it resolves to. An id that resolves to nothing is its own error.
- `maxCycles` values are whole numbers of 1 or more.
- Extra rounds Alex grants in a session reach the script as `--extra-rounds`, as the total for the requested phase. They are not stored. The cap is enforced on the author's side only, where a round is asked for.
- The opt-out of a small change is one exact line, so that a document which only quotes the marker is not switched off.
- A committed review is validated again before it counts as approval, and its reviewed inputs are compared with what its response commit was built on. If its commit no longer exists, the approval cannot be verified and Alex is asked.
- Rounds, approvals and caps of the plan and the implementation belong to one plan. Two plans for one spec share only the records about the spec.
- A plan that exists only in the main worktree is used to find a small change's opt-out, and for nothing else. The plan of an opted-out change is not committed. The opt-out line itself is part of the short design's commit.
- A failed approval is replaced through the design's own record: `reopens: <phase>` in the latest response of the phase, written on Alex's decision. The implementation keeps its base through a reopening. Only the exact record `reopens: implementation (new base <id>)`, written with the base Alex names, replaces it, and only when the old base is gone or no longer in the branch's history.
- A review file that ends inside an open code block is invalid.
- Faults in an author's response, such as `keeps` without a reason, are reported separately and never make the reviewer's review invalid.
- Structure inside fenced code blocks is ignored in review files, as in the opt-out check.
- Answered review files are always read from `HEAD`, and a local edit to one stops both roles.
- A spec request finds the feature's plans through their committed `**Spec:**` links.
- The implementation base of round 1 is fixed. The script reads it from the first committed implementation review.
- How "later" is decided for reopening and for the approved state: by the commit that introduced a record line, found with `git blame`.
- The marker of a pointer line is the pair `.superpowers.review.json` and `superpowers:external-review`.
- The pointer check also fails when an upstream line was removed or changed, measured against `main`, and when a pointer no longer stands between the two upstream lines recorded for it.
- The reviewer runs the review file check on its own file before it reports.
- Untracked files never count as uncommitted changes to an artifact.
