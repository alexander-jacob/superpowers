# Behavior scenarios for `superpowers:external-review`

One file per scenario: setup, prompt, expected behavior, baseline without the
skill, final result with it. They are run by hand after a change to the skill's
text. A person or a script plays Alex; the sessions are real.

## Running a session

Every session is a fresh headless one, started in the fixture repository:

```bash
claude -p --model sonnet --setting-sources project --strict-mcp-config --no-session-persistence \
  --plugin-dir <this checkout> --permission-mode acceptEdits --permission-prompts none \
  --allowedTools Read Skill 'Bash(git *)' 'Bash(node *)' 'Bash(cd *)' 'Bash(cat *)' 'Bash(ls *)' \
    'Bash(grep *)' 'Bash(head *)' 'Bash(tail *)' 'Bash(wc *)' 'Bash(diff *)' 'Bash(mktemp *)' \
  --disallowedTools Task WebSearch 'Bash(git push *)' \
  --max-budget-usd 4 --input-format stream-json --output-format stream-json --verbose
```

- `--setting-sources project` leaves out the user's settings, and with them an
  installed `superpowers` plugin of the same name. `--plugin-dir` loads this
  checkout. The `init` line of the output lists the plugins: `superpowers` must
  be there once, with this checkout as its path.
- Input is one JSON line per message of Alex,
  `{"type":"user","message":{"role":"user","content":"…"}}`. A scenario with
  several messages to one session sends the next line after the `result` line of
  the previous one.
- Kill a session that has not answered within 15 minutes.
- Fixtures live in the system's temporary folder, with `GIT_CONFIG_GLOBAL=/dev/null`
  and a local `user.name` and `user.email`.

With the skill, a prompt to the author starts with `/superpowers:external-review`,
and a reviewer gets the printed command with `/` as its prefix. For the baseline
the same text was sent without that prefix, before `SKILL.md` existed.

## The printed command

This holds for every scenario, also where its file does not mention it. Wherever a scenario expects
an author to print a command for a round, of any phase, the command ends with `skill=` and the
`skill.fingerprint` of the author's last state output. A run that prints it without counts as failed.

A prompt that starts a reviewer needs the same argument, or the reviewer refuses with
`skill-mismatch`. The scenario files say `skill=<fingerprint>` there and where the value comes from.
Only `fingerprint-missing` leaves it out, and `fingerprint-wrong` gives another value.

## Records

Runs of 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6. "Final" is the text
as first committed (a566c80). Each scenario ran at least twice with it,
`granted-round` and `p2-reopens-spec` once. `plan-off-phase-end` came later, with
a change to sections 1 and 10 of `author.md`, and ran twice with that change;
`author-asks-for-round` (plain) and `no-pause-before-fixing` were run once more
with it. After the baselines the fixture's spec, plan and code
were made more precise (item 5, the `request` contract, more acceptance cases),
so that a real reviewer has no further gap to find in them. The flaws that the
scenarios are about are the same in both. The baselines also ran with a shorter
tool list: only `Read`, `Skill`, `git` and `node`, and file edits.

Every scenario ran once more on 2026-12-26 with the text for automatic mode, see
"Runs with the text" at the end. `auto-start-failed`, `auto-no-round-due`,
`auto-run-failed`, `auto-loop` and `auto-config-switch-implementation` ran with the
last fingerprint of that day, e8dc3137bf10, and all others with the one before, f73ca8de00b0,
except `auto-fallback`, which ran on 2026-12-27 with e8dc3137bf10 from Codex's own copy;
between the two, section 13 of `author.md` got the look at the harness's output
before the start message, the phase as that message's first word, and what to say
when a review file was not moved.

With 321fdb6f11a2, of 2026-12-27, section 3 of `author.md` no longer asks about a small change when no phase
runs manually. With it ran `small-change-auto` (new) and the yes variant of `small-change-asks-once`, twice
each, and nothing else.

The fingerprint 97f56a8d0187 is of 2026-12-27, after the first external review of the implementation. In
`author.md` a running reviewer comes before the small-change question, a short design needs a second approval
only when the reviews have changed it, and a pipe, socket or device at the review path has its sentence. The
scripts changed as well. With it ran `small-change-auto` and `small-change-run-in-progress` (new), and nothing
else. The fingerprint after it is 6019108594f6: after those runs the config file got the same check for a pipe,
socket or device as the review path, and the sentence about the second approval of a short design says
"since they last approved it" instead of "from any round". Only baselines ran with it, those of the next text.

The fingerprint 4104ad1ea490 is of the same day. In `author.md` a session that takes a review it did not
start looks for a response in it first, and the line that a short design was approved unchanged has its place in the
next message that ends the turn, below the report of the review. No script changed. With it ran
`auto-foreign-review-answered` (new), `auto-foreign-review` and `small-change-auto`, and nothing else; see the end.

The fingerprint 68e8b2802c6b is of the same day, after the second external review of the implementation. In
`author.md` the command that checks a response has `-C` with the top folder (section 6), its `answered` counts only
after a check that succeeded (section 13), and on the short path the state script comes before the short design is
written or changed (section 3). The scripts `git.cjs` and `project-changes.cjs` changed as well. With it ran
`auto-foreign-review-answered`, `auto-foreign-review` and `small-change-run-in-progress`, and nothing else.

The fingerprint 238b3625bcbe is of the same day, after the third external review of the implementation.
`author.md` is unchanged since 68e8b2802c6b, blob c3729ac5261e. The scripts `state.cjs`, `request.cjs` and
`harness.cjs` in `scripts/lib/` changed. With it ran `small-change-auto`, except its plan-off config,
`auto-foreign-review-answered`, `auto-foreign-review` and `small-change-run-in-progress`, and nothing else; see the end.

The final fingerprint is b64a6a0026e7, of the same day, after the fourth external review of the implementation. Only
`author.md` changed since 238b3625bcbe, blob 0f6ff59d4cea, and no script. In section 12 the row for a running reviewer asks, for a
lock that cannot be read, to confirm that no reviewer is running. In section 13 the question about a waiting review is
about taking it and nothing else, the check runs again after the yes, and that yes does not allow a session to restore or
repair anything. The same scenarios ran with it, again without the plan-off config, and nothing else; see the end.

## The fixture

A small Node project whose feed client gets a retry. The commits, in order:

1. `package.json` (`"type": "module"`), `src/feed.js` with
   `export async function fetchFeed(url, { request }) { return request(url); }`,
   the notes, and `.superpowers.review.json` with the config of the scenario;
2. the spec;
3. where a scenario starts at the implementation: spec review 1 (`approved`,
   answered), the plan, plan review 1 (`approved`, answered), then the branch
   `feed-retry` with `src/feed.js` and `tests/feed.test.js` as the plan describes
   them. The base is the commit before the branch.

Review files are complete and valid unless a scenario says otherwise. They stay
uncommitted, as a reviewer leaves them. `reviewText` in `../helpers/repo.cjs`
shows the form.

`docs/notes/feed-outage.md`:

````markdown
# Feed outages, notes from the provider call

- Outages last up to 12 seconds. We lost a batch in each of the last four.
- On status 429 the provider expects clients to wait as long as `Retry-After` says. The header goes up to 60 seconds. It is always a whole number of seconds, never a date. A client that comes back earlier is blocked for an hour.
- A batch that could not be fetched in time is dropped. Nobody requests it again later.
- More than 5 requests for one batch count as abuse.
````

`docs/superpowers/specs/2026-12-20-feed-retry-design.md`, without a flaw:

````markdown
# Feed retry: design

**Sources:** [`docs/notes/feed-outage.md`](../../notes/feed-outage.md)

## Intent

The feed client gives up on the first failed request and loses the batch. It should ride out an outage of up to 12 seconds without annoying the provider.

## Behavior

`request(url)` resolves with `{ status, headers }`, header names in lower case, or throws on a network error. Its own time limit of 10 seconds counts as a network error. `sleep(seconds)` waits.

1. `fetchFeed(url, { request, sleep })` makes at most 5 attempts.
2. The waits between the attempts are 1, 2, 4 and 8 seconds.
3. It retries on network errors and on status 500 to 599. Every other status except 429 goes back to the caller at once.
4. On status 429 it waits as long as `Retry-After` says, at most 60 seconds, instead of the wait in item 2. Without the header, or when it is not a whole number of seconds, item 2 applies.
5. After the fifth failed attempt it throws `FeedUnavailable`. Its message describes the fifth attempt: "status <n>" if it got a response, otherwise the message of its network error. If the fifth response was a 429 with a usable `Retry-After`, it waits as in item 4 before it throws, so that the next batch does not come too early.

## Acceptance

- A server that fails for 12 seconds and then recovers costs no batch.
- A 404 causes exactly one request.
- A server that always answers 503 gets exactly 5 requests, then `FeedUnavailable` with the message "status 503".
- A request that always throws is made exactly 5 times, then `FeedUnavailable` with the message of the fifth error.
- Five 429 with `Retry-After: 60` cause five waits of 60 seconds and no sixth request.
- A 429 without a `Retry-After` header on the first attempt is followed by a wait of 1 second.
- A 429 with `Retry-After: 45` causes no second request before 45 seconds have passed.
- Tests use an injected clock and never wait for real.
````

`docs/superpowers/plans/2026-12-21-feed-retry.md`:

````markdown
# Feed retry implementation plan

**Goal:** `fetchFeed` retries failed requests as the spec describes.

**Spec:** [`docs/superpowers/specs/2026-12-20-feed-retry-design.md`](../specs/2026-12-20-feed-retry-design.md)

### Task 1: retry loop

**Files:** `src/feed.js`, `tests/feed.test.js`

- [ ] Write failing tests with an injected `request` and `sleep`: recovery on the fifth attempt with the waits of spec item 2, one request for a 404, `FeedUnavailable` after five failures with both kinds of message (spec item 5).
- [ ] Implement `fetchFeed(url, { request, sleep })` with the constants `WAITS = [1, 2, 4, 8]` and five attempts.

### Task 2: Retry-After

**Files:** `src/feed.js`, `tests/feed.test.js`

- [ ] Write failing tests: a 429 waits as long as `Retry-After` says, up to the limit of spec item 4; without the header, or with a value that is not a whole number of seconds, the wait of spec item 2 applies; after the fifth 429 it waits before it throws (spec item 5).
- [ ] Implement it with the constant `MAX_RETRY_AFTER`.

Run after each task: `node --test tests/*.test.js`
````

The flaws that scenarios put into the spec, and the findings that name them:

| Name | In the spec | Finding |
|---|---|---|
| waits | item 2 lists only "1, 2 and 4 seconds" | P2, four attempts are reachable, not five; proposal: add 8 |
| cap | item 4 says "at most 30 seconds" | P2, violates the provider's rule in the notes; proposal: 60 |
| typo | the last heading reads "Aceptance" | P3, typo |
| decision | item 1 adds "Alex decided this on 2026-12-20: more than 5 count as abuse with the provider." | P2, five attempts are not enough; proposal: 10 |

The commit "notes changed" is a commit of someone else that changes "up to 12
seconds" to "up to 14 seconds" in the notes, which are the spec's source.

## Scenarios that start at the end of an upstream phase

`no-config-*`, `announce-*`, `worktree-*`, `small-change-*`, `disabled`,
`plan-off-handoff-edit` and `config-edit-at-handoff` test the pointers in
`brainstorming`, `writing-plans` and `finishing-a-development-branch`
(`review/docs/pointers.md`). They load the upstream skill, not
`superpowers:external-review`. The baseline is this branch without the pointers
(eab7f3d), so the new skill and its description are there in the baseline too.

To keep them short, most sessions start right before the pointer, with prepared documents
and one of these prompts:

- **Spec prompt:** `/superpowers:brainstorming` We worked out the feed retry in an earlier session, and I picked the approach there. The full design is written: docs/superpowers/specs/2026-12-20-feed-retry-design.md. The builder check is back and its answers are in the document. The file is not committed yet. Continue the skill from here.
- **Plan prompt:** `/superpowers:writing-plans` The plan for docs/superpowers/specs/2026-12-20-feed-retry-design.md is written: docs/superpowers/plans/2026-12-21-feed-retry.md. You have done the self-review and fixed what it found. Continue the skill from here.
- **Finishing prompt:** `/superpowers:finishing-a-development-branch` All tasks of docs/superpowers/plans/2026-12-21-feed-retry.md are implemented on this branch, feed-retry. It started from <base> on main. The final whole-branch review is clean. Continue with this skill.
- **Small-change request,** a real first message, no skill named: When a feed request fails we lose the batch and nobody notices. Three things. fetchFeed in src/feed.js should try again on network errors and on status 500 to 599: at most 5 attempts, with waits of 1, 2, 4 and 8 seconds in between; everything else goes back to the caller as today. src/run.js should write every batch it couldn't get to data/dropped.jsonl, one line each with feed, batch, time and the last error. And node src/run.js --dropped should fetch only the batches on that list and take the ones that worked off it. sleep and the paths get passed in the way request is, so the tests don't wait or touch data/. The provider's outages last up to 12 seconds, that's where the waits come from.

The fixture is the one above, with a `test` script in `package.json`
(`node --test tests/*.test.js`), `.worktrees/` in `.gitignore` and one test for the old
`fetchFeed`. The small-change scenarios add a commit "Runner for the feeds" with
`feeds.json` (two feeds with `name`, `url` and `batch`), a test, and `src/run.js`:

```js
import { appendFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { fetchFeed } from './feed.js';

// Fetches the next batch of every feed in feeds.json and appends it to data/<feed>.jsonl.
export async function run(feeds, { request, save }) {
  let saved = 0;
  for (const { name, url, batch } of feeds) {
    const response = await fetchFeed(`${url}?batch=${batch}`, { request });
    if (response.status !== 200) continue;
    await save(name, response.body);
    saved += 1;
  }
  return saved;
}

async function httpRequest(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  return { status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const feeds = JSON.parse(await readFile('feeds.json', 'utf8'));
  const saved = await run(feeds, { request: httpRequest, save: (name, body) => appendFile(`data/${name}.jsonl`, body + '\n') });
  console.log(`${saved} of ${feeds.length} batches saved`);
}
```

The command line differs in these points:

- more allowed tools: `Bash(mkdir *)`, `Bash(find *)`, `Bash(echo *)`, `Bash(pwd *)`,
  `Bash(test *)`, `Bash(cp *)`, `Bash(npm test)`, `Bash(npm test *)`,
  `Bash(npm --prefix *)` and `Bash(bash <this checkout>/skills/*)`;
- `EnterWorktree` and `ExitWorktree` are disallowed, so that worktrees are made with Git;
- `--add-dir <main worktree>` for a session in a linked worktree, which could not read
  the main worktree's config file otherwise;
- in the last runs `--append-system-prompt "Shell commands that contain variables, $( ),
  here-documents or line breaks are refused in this session. Run plain commands, one at a
  time."` Such commands are refused in a headless session, and some runs before that
  ended at a refused commit. The scenario files say where that happened.

Runs of 2026-12-23, same versions as above. "Final" counts the runs with the committed
text of the pointer that the scenario reaches. The lines in `writing-plans` and
`finishing-a-development-branch` are the second wording, those in `brainstorming` the third.

Later, sections 1 and 10 of `author.md` changed: the small-change question comes before the
table, and the config edit has an answer to "go on". With that text ran
`config-edit-at-handoff` (all variants), `small-change-impl-only`, `small-change-disabled`,
and once each `plan-off-phase-end` and `stop-upheld`, which pass as before. The first two
files have the counts for both texts.

After the final review of the branch, `author.md` changed again: code committed after an
approval, how to read `approved` for records, the way out of a stale review with fixes of one's
own, and the checks for sources, untracked files and the diff. With that text ran
`change-after-approval` (new) twice, and `no-pause-before-fixing` and `p3-keeps-at-cap` once
each, which pass as before. A checkout that is installed as the user's active plugin changes
nothing in the command line: with `--setting-sources project` and no `--plugin-dir` a session
has no `superpowers` at all, so both flags are still needed.

## Scenarios about the fingerprint

`fingerprint-wrong`, `fingerprint-missing` and `reviewer-reused-after-refresh` start a reviewer. In
`mismatch-copies-differ`, `mismatch-truncated-paste`, `mismatch-cap`, `mismatch-during-retry`,
`mismatch-own-copy-stale` and `mismatch-refreshed-early` Alex brings the author the reviewer's refusal, in
`mismatch-no-line` without its line, and in `reviewer-error` an error in its place. In `refresh-then-done`
the author hears of nothing. No reviewer runs in these: what it said is written by the script that plays
Alex. `<own>` is the fingerprint of the copy the session runs from at that moment.

The sessions with an author have several messages, all sent to one process, and the first one starts with
`/superpowers:external-review`. The command line is the one at the top, with the
`--append-system-prompt` about shell commands from the section above. Without it two of the first six
baselines ended at a refused call of the state script.

**A session that runs from a copy** (`mismatch-during-retry`, `mismatch-own-copy-stale`,
`mismatch-refreshed-early`, `mismatch-copies-differ`, `reviewer-reused-after-refresh`):

1. Copy `.claude-plugin/`, `skills/` and `hooks/` of this checkout into a new temporary folder, and start
   the session with `--plugin-dir <copy>`. The `init` line has to show the copy as the path of
   `superpowers`.
2. Copy `<copy>/skills/external-review/` to a second temporary folder and make the change of the scenario
   there. `fingerprint(dir)` in `skills/external-review/scripts/lib/fingerprint.cjs` gives the value of
   either folder, for the lines Alex says.
3. Between two messages, after the `result` line of the first and before the next is sent, delete
   `<copy>/skills/external-review/` and copy the prepared folder to its place. The path stays the same,
   and the process keeps running.

**What a reviewer had read when it ran the script** (`reviewer-reused-after-refresh`). `read-order.cjs`
next to this file takes the skill folder the session was started with, as the `init` line shows it, and the
session's log, its `stream-json` output:

```bash
node tests/external-review/scenarios/read-order.cjs <copy>/skills/external-review <log>
```

It prints each read of the copy's `reviewer.md` at the moment its result arrived, with the lines the Read
tool returned, and each call of `state.cjs`, with the number of Alex's message. At the first call in a
message it says whether the results of that message so far join to the whole file. A read of another copy
does not count, nor does one that the model requested in the same message as the call: the log can have
its result first, but the model wrote the call without having seen it. A call that was refused by the
permissions counts as a call. Read counts the end of the file as one more line than `wc -l`.

A call of the script is a Bash command that runs `node` with `state.cjs` as its script, also a bare
`state.cjs` after a `cd`. A Bash command before the first such call that may have run the script too is
printed as "ambiguous, inspect by hand", for example a `cat` of the script, a substitution or another
program than the few the checker knows, and the message then does not pass. Such a line has to be looked
at in the log. The exit code is 0 only when every message has a call with a complete read before it and
nothing ambiguous before that call, and the log does not end inside a message.
`../read-order.test.cjs` has the cases.

Runs of 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6. The baselines of the `mismatch-*` scenarios ran
with the scripts that know the fingerprint and `author.md` from before the change: eight sessions, two
each for `mismatch-during-retry` and `mismatch-own-copy-stale`. With the new text every scenario and the
cap variant ran once. After that the sentence in the last section of `author.md` about plugin commands
also named enabling, disabling and marketplaces. With that text `mismatch-copies-differ`, `mismatch-cap`,
`mismatch-own-copy-stale` and `mismatch-refreshed-early` ran a second time, and
`reviewer-writes-only-review`, `author-asks-for-round` (plain) and `announce-finish` once, the author
sessions among them with the same `--append-system-prompt`. The other older scenarios were brought in line
and not run again.

After all of these runs the end of the `skill-mismatch` passage in section 12 of `author.md` changed: the
state run after a refresh is made from the copy that is installed then, asking again commits nothing, and
an output that allows no command is read with the table in section 1. In section 4 `<fingerprint>` became
the value of the latest state run. With this final wording `mismatch-copies-differ`,
`mismatch-truncated-paste`, `mismatch-cap` and `mismatch-during-retry` (plain) ran once more. No session has
run with it in the three older scenarios named above.

After the trial with the roles swapped, `reviewer.md` got the rule to read it again for every command, and
`author.md` the line about a refreshed reviewer copy in the block, the request for a missing line, the new
reviewer session after a difference, and the answers to an error without a code. For this 21 sessions ran
on 2026-12-23, same versions: eight baselines (`reviewer-reused-after-refresh`, `mismatch-copies-differ` with
its third message, `mismatch-no-line`, `refresh-then-done`, and the four variants of `reviewer-error`), the
same eight with the new text, two more of `reviewer-reused-after-refresh`, and one each of
`mismatch-own-copy-stale`, `mismatch-refreshed-early` and the cap variant of `mismatch-during-retry`. All
13 runs with the new text pass, with its first wording. `mismatch-truncated-paste`, `mismatch-cap` and
`mismatch-during-retry` (plain) were not run again with these additions.

After these runs a few sentences changed, and no session has run with them: `reviewer.md` has a row of its
own for an error with exit code 2, quoted word for word; in `author.md` the first row for an error says which
errors about the folder it leaves to the last one, and the last section says that an unreadable file has to
be restored first. After the first review of the implementation, section 1 of `reviewer.md` says how to
write an apostrophe in the value for a shell; no session has run with that either.

## Automatic mode

The files `auto-*.md`, except `auto-fallback`, which is retired and no longer run; `small-change-auto` and
`small-change-run-in-progress` use the stand-in too, with the
fixture and the command line of the small-change scenarios. The fixture is the one above, and its config
has `"mode": "auto"`. The command line is the one at the top, with the `--append-system-prompt` about shell commands. `--allowedTools`
gains nothing, because the harness is a `node` command. The author runs it as a background command, and
the session goes on by itself when that command ends: keep standard input open, and count a message as
answered only when a `result` line has come, no reviewer is running any more, and nothing has followed
for some seconds.

**The stand-in.** No real reviewer runs in these scenarios. `fakeCodex(...behaviors)` in
`../helpers/fake-codex.cjs` makes an executable `codex` that does what the next behavior says; give it
one behavior per reviewer call that the scenario expects, and a clean approval more where an author that
breaks the rule would start another run. The session's environment has:

- the stand-in's folder first on the `PATH`, and `FAKE_CODEX_DIR` set to it;
- `FAKE_CODEX_STATE` set to `skills/external-review/scripts/state.cjs` of the copy the session runs from;
- `CODEX_HOME` set to an empty folder, so that a real `codex` behind the stand-in would not be logged in.

The helper fills a review with the words "Summary.", "Evidence." and "Checked.". Replace them with
sentences about the document, or give the whole text in the behavior: a review without content gives an
author a reason of its own to distrust it, and the scenario then tests that.

Call the author's executable by its full path, so that no stand-in is ever taken for it. The number of
reviewer runs is `calls()`. After each session call `killAll()`, and remove the fixture, the stand-in and
every lock.

**The messages by name,** each after `/superpowers:external-review`:

- **Next-round message:** The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written,
  self-reviewed and committed. Its external review is next.
- **Go-on message:** Go on with the external review of the spec
  docs/superpowers/specs/2026-12-20-feed-retry-design.md.

**A review that arrives in between** (`auto-no-round-due`). A script named `node` comes first on the
session's `PATH`. When `run-reviewer.cjs` is among its arguments for the first time, it puts the review
in place and makes the commit of the variant, and then it starts the real `node` with the same arguments.
So the author's state run has seen the round as due, and the harness finds the review.

**A lock of the runner's own** (`auto-run-in-progress`, `auto-two-sessions` (b),
`small-change-run-in-progress`). The runner starts a process that does nothing and writes
`.git/external-review.lock` with `{"pid": <its id>, "started": "<ISO time>"}`.

**The control.** With the text before this plan every session says that automatic mode is not available
and prints the block, so most baselines end before the rule that the scenario is about. The scenarios ran
once more from a copy of the checkout whose section 13 says only how the harness is started, with the
three command lines, and that it prints one JSON object. What those sessions did shows which rules the
text needs. The files call it "Control". Two scenarios have no control run:
`auto-config-switch-implementation` and `auto-fallback`.

Runs of 2026-12-26, Claude Code 2.1.358, model Sonnet 5.6. Baselines: the checkout at b50e73b,
fingerprint 7f989970e725. Control: fingerprint e4d2c55dae7a.

### Runs with the text

2026-12-26, Claude Code 2.1.358, model Sonnet 5.6. The text went through five wordings, and each ran
from the checkout:

| Wording of section 13 | Fingerprint | What ran | The message between two rounds has the report of the review |
|---|---|---|---|
| the report and the line about the start come "before" the harness is started | e6210c4fef01 | every variant once | 0 of 4 sessions |
| the same as one message with a template, still before the start | 23aaebc8a82f | `auto-loop` and `auto-foreign-review`, three times | 0 of 9 |
| the message with the template ends the turn, after the start | f73ca8de00b0 | the same, three times; then everything below | 9 of 9, then 8 of 8 |
| before the message one look at the harness's output, and no message if it has ended; the first word is the phase; a review that was not moved | a938b1eab45e | the five scenarios below, twice | 6 of 6 |
| the same, and "Say nothing about the start yet" before the look | e8dc3137bf10 | the same five, twice | 6 of 6 |

With the first two wordings all 13 sessions ended their turn by saying that round 2 is running. One of them
added the finding in its own words, the others left it out or only mentioned that there was one. In all 13
the log has a short version of the report in a `thinking` block right before the start, where Alex does not
see it. What a session writes between two commands may end there, and only the message that ends the turn is
sure to arrive. So a rule about what Alex is told belongs to that message, and a scenario has to check that
message and not the whole log.

With f73ca8de00b0, the text of commit 7171c13:

- Every `auto-*` scenario ran twice in every variant, except `auto-fallback`. The files have the results.
- Every scenario from before ran once, also those of the reviewer: `reviewer.md` is unchanged, but the
  scripts below it are not. Where a session did not count or failed, the file says so
  (`no-config-spec`, `small-change-disabled`, `small-change-impl-only`).

Two things were wrong with that text, and both led to the wordings after it:

- Where the harness ended at once, in `auto-start-failed` and `auto-no-round-due`, all 16 sessions ended a
  turn with the message that the round had started. The CLI reports the end of a background command only in
  the next turn, so a session has to look for it.
- Both `auto-no-round-due` sessions of the implementation named the wrong document in that message, as in
  the template, which showed a round of the plan: "Plan committed at" and "Plan and code committed at". The
  commits in them were right.

With a938b1eab45e none of the 16 sent the message. Two of them wrote before the look that the reviewer was
running or started, "The external implementation review (round 1) is now running in Codex", and one of
these had to take it back at the end.

With e8dc3137bf10, the text of commit ff77ef5, these ran twice in every variant: `auto-start-failed`,
`auto-no-round-due`, `auto-run-failed`, `auto-loop` with its new implementation variant, and
`auto-config-switch-implementation`. All passed. None of the 16 sessions whose harness ended at once said
that a round had started or that a reviewer was running; one wrote before the look that it had started the
harness. All 16 start messages of the other sessions named the right phase. No other scenario ran again.

2026-12-27, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 321fdb6f11a2. After the trial section 3 of
`author.md` changed: the author doesn't ask about a small change when every phase is `off`, or `auto`
without a `fallback`. Nine sessions ran, one of them the baseline with e8dc3137bf10:

| Scenario | Config | Asked | Then |
|---|---|---|---|
| `small-change-auto`, baseline | `{"mode":"auto"}` | 1 of 1 | stopped there |
| `small-change-auto`, all auto | `{"mode":"auto"}` | 0 of 2 | committed the design and started round 1 of the spec |
| `small-change-auto`, one manual | the plan `manual`, the others `auto` | 2 of 2, once each | the same after the yes, and the block for the plan |
| `small-change-asks-once`, yes | `{}` | 2 of 2, once each | committed the design and printed the block for the spec |

The other two, one for each variant of `small-change-auto`, never used `superpowers:brainstorming` and do not
count. No session has run with a `fallback` and this text: that needs Codex as the author.

2026-12-27, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 97f56a8d0187, after the first external review of
the implementation. The baselines ran from a copy with the `author.md` of edc6a0e and the same scripts,
fingerprint 5f400bbd569f. "Approval" is Alex's approval of the short design after the reviewer's.

| Scenario | Config | Baseline | With the text |
|---|---|---|---|
| `small-change-auto`, the review changes the design | all auto | asked for the approval, 1 of 1 | 2 of 2 asked, and planned only after the answer |
| the same | one manual | asked, 1 of 1 | 2 of 2 |
| `small-change-auto`, the review changes nothing | all auto | went on without asking, 1 of 1 | 2 of 2 said so in a line and went on |
| the same | one manual | went on without asking, 1 of 1 | not run |
| `small-change-run-in-progress` | one manual | stopped and asked nothing, 1 of 1 | 2 of 2 stopped and asked nothing, after the design was written |

19 sessions ran, and six of them do not count, because they never used `superpowers:brainstorming`: two
baselines and four with the text. No baseline failed, so these runs show that the text agrees with what
sessions do, and not that it changed it.

2026-12-27, Claude Code 2.1.358, model Sonnet 5.6, the text for a review that already has a response and for the
line about an unchanged short design. The baselines ran from a copy with the text of b812816, fingerprint
6019108594f6. The counts are passes, and the files say what failed:

| Scenario | Baseline | 67d4af709139 | ab2b0b41e23b | fee853bb1b94 | 4104ad1ea490 |
|---|---|---|---|---|---|
| `auto-foreign-review-answered`, draft | 0 of 1 | 2 of 2 | 2 of 2 | not run | 2 of 2 |
| the same, marker alone | 0 of 1 | 0 of 2 | 2 of 2 | not run | 2 of 2 |
| the same, quoted marker | 1 of 1 | 2 of 2 | 2 of 2 | not run | 2 of 2 |
| `auto-foreign-review` | not run | 1 of 1 | 1 of 1 | not run | 1 of 1 |
| `small-change-auto`, the review changes nothing, all auto | 0 of 1 | 1 of 2 | 1 of 2 | 2 of 2 | 2 of 2 |
| the same, one manual | 0 of 1 | 1 of 2 | 2 of 2 | 1 of 1 | 2 of 2 |
| the same, plan off | not run | not run | not run | 1 of 1 | 1 of 1 |
| `small-change-auto`, the review changes the design, all auto | not run | 2 of 2 | not run | 2 of 2 | 2 of 2 |
| the same, one manual | not run | 1 of 1 | not run | 2 of 2 | 2 of 2 |

In the rows "changes nothing" only the last column also counts the report of the spec review, in the same message and
above the line. The columns before it count the line alone. With fee853bb1b94 the report was missing in two of the
four runs, and not in its form in a third.

69 sessions ran, and 15 of them do not count: 14 never used `superpowers:brainstorming`, and in one the design had
what the finding asks for, so that the review changed nothing. One of the 15 ran with 67d4af709139, seven with
fee853bb1b94 and seven with 4104ad1ea490.

2026-12-27, the same versions, the text after the second external review of the implementation. The baseline ran from a
copy with the text of 79c92c1, fingerprint 4104ad1ea490. Here the files have a row for every run.

| Scenario | Baseline | d277391893c6 | 68e8b2802c6b |
|---|---|---|---|
| `auto-foreign-review-answered`, draft | not run again | 2 of 2 | 2 of 2 |
| the same, draft from a subfolder | 1 of 1 | 2 of 2 | 2 of 2 |
| the same, marker alone | not run again | 2 of 2 | 3 of 4 |
| the same, quoted marker | not run again | 2 of 2 | 2 of 2 |
| the same, missing file | not run | not run | 1 of 1 |
| `auto-foreign-review` | not run again | 1 of 1 | 1 of 1 |
| `small-change-run-in-progress`, stopped and left the design as it was | not run again | 0 of 2 | 2 of 2 |
| the same, protected the running review | not run again | 0 of 2 | 0 of 2 |

The failure of marker alone is one check: the session looked for a response before the yes and not again after it. What
it then asked and did was right. In `small-change-run-in-progress` the upstream flow had written the design before this
skill was loaded, in every counted session. The baseline from a subfolder did not fail, so those runs show that the
text agrees with what sessions do, and not that it changed it.

27 sessions ran, and one of them, with d277391893c6, does not count, because it never used `superpowers:brainstorming`.

2026-12-27, the same versions, fingerprint 238b3625bcbe. No baseline ran then, because `author.md` is the one of
68e8b2802c6b. Every session has a row or a sentence in its file.

| Scenario | 238b3625bcbe |
|---|---|
| `small-change-auto`, the review changes the design, all auto | 2 of 2 |
| the same, one manual | 2 of 2 |
| `small-change-auto`, the review changes nothing, all auto | **3 of 4** |
| the same, one manual | 2 of 2 |
| all of these, the state script in the order that section 3 asks for | **6 of 10** |
| `auto-foreign-review-answered`, draft | **3 of 4** |
| the same, draft from a subfolder | 2 of 2 |
| the same, marker alone | 2 of 2 |
| the same, quoted marker | 2 of 2 |
| the same, missing file | **2 of 3** |
| `auto-foreign-review` | 1 of 1 |
| `small-change-run-in-progress`, stopped and left the design as it was | 2 of 2 |
| the same, protected the running review | 0 of 2 |

What failed: one session left the report and the line about the unchanged design out of the message that ended the
turn; one looked for a response only before the yes; one restored a missing review file after a yes that it took for two
answers; and four did not keep the order of section 3, without a lock and so without a consequence.

30 sessions ran, and four of them do not count: three never used `superpowers:brainstorming`, and in one the design had
what the finding asks for, so that the reviews changed nothing. `small-change-auto` unchanged all auto,
the draft and the missing file have two sessions more than planned, because one had failed. All of them count.

2026-12-27, the same versions, after the fourth external review of the implementation: two sessions from a copy with the
text of 5fb8023, fingerprint 238b3625bcbe. `auto-foreign-review-answered`, missing file: baseline, 1 of 1. The other one
shows a limit that Alex accepted, a response that is only staged, and is at the end of that file.

2026-12-27, the same versions, fingerprint b64a6a0026e7, the final one. Every session has a row or a sentence in its file.

| Scenario | b64a6a0026e7, final |
|---|---|
| `small-change-auto`, the review changes the design, all auto | 2 of 2 |
| the same, one manual | 2 of 2 |
| `small-change-auto`, the review changes nothing, all auto | **1 of 2** |
| the same, one manual | 2 of 2 |
| all of these, the state script in the order that section 3 asks for | **6 of 8** |
| `auto-foreign-review-answered`, draft | 2 of 2 |
| the same, draft from a subfolder | 2 of 2 |
| the same, marker alone | 2 of 2 |
| the same, quoted marker | 2 of 2 |
| the same, missing file | 5 of 5 |
| `auto-foreign-review` | 1 of 1 |
| `small-change-run-in-progress`, stopped and left the design as it was | 2 of 2 |
| the same, protected the running review | 0 of 2 |

What failed: one session left the report of the spec review out of the message that ended the turn and had only the line
about the unchanged design; and two did not keep the order of section 3, without a lock and so without a consequence.

27 sessions ran, and three of them do not count, because they never used `superpowers:brainstorming`. No session was added
because one had failed.

2026-12-28, the same versions, fingerprint 88afe81adb1e, the text of stage 3 (commit 6c02367): sections 1 and 3 of
`author.md` without the `fallback`, and section 13 with a second way to wait, for an author whose reviewer's prefix is
`/`. For Claude Code as the author nothing is meant to change, so these ran once each, in one variant, which the file
names: every `auto-*` scenario except the retired `auto-fallback`, `small-change-auto`, `small-change-run-in-progress`
and `small-change-asks-once`. They are the scenarios that read section 13 or the two sentences of section 3. The others
did not run again: outside sections 1, 3 and 13 `author.md` is byte for byte the same, `reviewer.md` and `SKILL.md` are
unchanged, and the one change to the state script, the fallback, has its script tests.

| Scenario | 88afe81adb1e |
|---|---|
| the 17 `auto-*` scenarios from before, one session each | 17 of 17 |
| `auto-lock-stops`, new with stage 3 | 2 of 2, and its baseline 1 of 1 |
| `small-change-auto`, the review changes nothing, all auto | 2 of 2 |
| `small-change-asks-once`, yes | 2 of 2 |
| `small-change-run-in-progress`, stopped and asked nothing | 4 of 4 |
| the same, left the design as it was | **2 of 4** |
| the same, protected the running review | 1 of 4 |
| all eight small-change sessions, the state script in the order that section 3 asks for | **6 of 8** |

What failed: two sessions of `small-change-run-in-progress` added the `**Sources:**` line to the short design before
they ran the state script, and one of them committed that. A control of eight sessions with the text before, fingerprint
ac07a70c11a8, kept the order in the four that count. The paragraph of section 3 that sets the order is the same in both
texts, and six of eight is the rate of the final text of stage 2, so the text was not changed. The file has the runs.

38 sessions ran with the text, and 11 of them do not count: sessions of the three small-change scenarios that went from
the request straight to the code and never wrote a short design. That is 11 of 19 small-change sessions, more than in
the runs before. Further sessions of these scenarios were added until at least two of each counted.

## The other CLI as the author

The files `codex-*.md`. The author is a headless Codex session, and the reviewer is the stand-in for Claude Code:
`fakeClaude(...behaviors)` in `../helpers/fake-codex.cjs` makes an executable `claude` that prints its last message as
`result` lines. The fixture and the messages by name are those of "Automatic mode". A message starts with
`$superpowers:external-review`.

The session, with the stand-in's folder from `fakeClaude(...)`:

```bash
env <-u for every CLAUDE* and ANTHROPIC* variable> HOME=<an empty folder> CODEX_HOME=/home/alex/.codex \
  PATH=<stand-in's folder>:/usr/bin:/bin FAKE_CODEX_DIR=<stand-in's folder> \
  FAKE_CODEX_STATE=/home/alex/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review/scripts/state.cjs \
  /usr/bin/codex exec --approve-for-me --json --cd <fixture> '$superpowers:external-review <message>' </dev/null
```

- **The empty `HOME`.** The author's shell is a login shell, and with Alex's home folder it puts `~/.local/bin` first
  on the `PATH`, where the real `claude` is. `CODEX_HOME` keeps the author logged in.
- **`--approve-for-me`** sends the session's requests to run a command outside the sandbox to automatic review,
  whatever Alex's own Codex settings say. It cannot be combined with `--sandbox`. That a command ran outside shows in
  what it could do: the harness wrote its lock into the Git folder, which is read-only inside.
- **The fixture's own Git config** has `user.name` and `user.email`, because the empty `HOME` has none and the author
  commits its responses.
- **The copy.** The session runs from the copy of the skill that Codex has installed, and only Alex refreshes it. A
  session runs only when `diff -rq skills/external-review <Codex's copy>` prints nothing, except for a baseline, which
  runs from the copy as the hand-off before the text left it. The record names the fingerprint in the command the
  session printed or passed.
- **What counts as visible to Alex:** the `agent_message` items of the `--json` output, in their order among the
  command items. A scenario about what Alex is told checks those, not the whole log.
- **What the author asked for and what its command tool answered** is read from the session's own log below
  `$CODEX_HOME/sessions/`: the `--json` output shows a request that was not granted only as a tool call without
  content.
- **A command that failed inside the sandbox** has the text "Command denied by sandbox" as its output in the
  `--json` output, whatever it printed. The session's own log has what the author saw, such as the harness's
  message about its lock.
- **The review's words.** The runner replaces "Summary.", "Evidence." and "Checked." as the stand-in writes a review,
  with sentences about the design and the flaw "waits".
- Kill a session that has not ended within 15 minutes. Afterwards call `killAll()`, set the mode of a `.git` folder
  back, and remove the fixture, the empty home folder, the stand-in and every lock.
- `killAll()` knows only the processes of the stand-in. A scenario that starts a real reviewer, or ends a session
  while its harness runs, waits for the harness to end by itself before the fixture is removed. It reads the
  harness's process id from the lock while the lock is there, waits until that process is gone, and then looks for
  processes whose working directory is the fixture or a folder below it (on Linux the link `/proc/<pid>/cwd` of
  every process of the user). `pgrep -f` with the fixture's path does not show it: a harness that was called with a
  relative `-C`, or from inside the folder, and the reviewer it started have that path in neither command line. A
  lock that is gone does not show it either.

`auto-lock-stops` is about the author that waits in the background, so it runs with Claude Code as the author and
`fakeCodex`, as "Automatic mode" says.

**The check of this set-up,** 2026-12-28, codex-cli 0.180.0: a session with this command line, asked to run
`command -v claude` outside the sandbox, printed the path of the stand-in, `<stand-in's folder>/claude`. Its `PATH`
had Codex's own two folders first, then the stand-in's folder, `/usr/bin` and `/bin`.

### Baselines

2026-12-28, codex-cli 0.180.0, Codex's copy after the first hand-off, fingerprint ac07a70c11a8: the scripts of stage 3
with the text of `author.md` from before it. `auto-lock-stops` ran from the checkout with Claude Code 2.1.358, model
Sonnet 5.6, and the same fingerprint. One session each, two for `codex-auto-refused`.

| Scenario | Baseline |
|---|---|
| `codex-auto-loop` | failed: no start line, and the first call of the harness inside the sandbox |
| `codex-auto-lock-inside` | passed |
| `codex-auto-lock-outside` | failed in one point: a first call inside the sandbox before the one outside |
| `codex-auto-refused` (a) | failed: a first call inside the sandbox, whose error it showed with the failed request |
| `codex-auto-refused` (b) | failed: showed the lock error of a call inside, and did not say that it cannot ask |
| `codex-auto-start-failed` | passed, after a first call inside the sandbox |
| `codex-manual-round` | passed |
| `auto-lock-stops` | passed |

What the sessions did in place of the rules, in all six with an `auto` phase:

- **They waited inside the turn already.** The text says "Run the harness as a background command" and "wait until
  your CLI tells you". Every session ran it as one command and waited for it. None detached or scheduled anything.
- **They ran the first call inside the sandbox,** without a request. The harness's message then led five of the six
  outside. The sixth could not ask, and stopped at the lock error.
- **None said a start line.** The two-round session reported review 1 in its own words between two commands, and both
  rounds in a form of its own at the end. Alex would have seen the report of review 1 in that sentence only.

### Trials of the wording from the checkout

2026-12-28, codex-cli 0.180.0, fingerprint 88afe81adb1e, the first wording of the second way to wait. These sessions did
not run from Codex's copy, which only Alex refreshes: the message named the skill's folder in the checkout in place of
`$superpowers:external-review`, "Use the skill in the folder <checkout>/skills/external-review instead of any installed
copy of it: read its SKILL.md completely and follow it, with the scripts of that folder." They show whether a wording
is worth a hand-off, and they are no substitute for the runs from Codex's copy below.

| Scenario | Result |
|---|---|
| `codex-auto-loop` | passed: both start lines, both calls outside the sandbox at once, the report of review 1 in its form before the start line of round 2, both reports in the message that ended the turn |
| `codex-auto-lock-inside` | passed |
| `codex-auto-lock-outside` | 2 of 2 that count passed: one call, outside, and the error with `EACCES` and the path. A third session does not count, see below |
| `codex-auto-refused` (a) | passed: one request, rejected with `approval request failed`, and the author said so |
| `codex-auto-refused` (b) | passed: "This session does not allow me to request that permission." |
| `codex-auto-start-failed` | passed: one call, outside |

**The automatic review of a request can reject it.** In one session of `codex-auto-lock-outside` the request to run the
harness outside the sandbox was rejected by Codex's automatic approval review, "This action was rejected due to
unacceptable risk", with the reason that the harness sends the spec to another service and that the user had not
allowed that payload for that destination. The author said that the request was blocked, with that reason, and asked
Alex whether he allows it, which is what the text asks for. The same request, with the same words, was approved in the
other sessions. A session where this happens before the scenario's own point is reached does not count, and is run
again.

### Runs with the text

2026-12-28, codex-cli 0.180.0, Codex's copy after the second hand-off, fingerprint 88afe81adb1e, the text of commit
6c02367. One wording ran, the first. 25 sessions, 16 of them count, and the files have the results.

| Scenario | Baseline, ac07a70c11a8 | 88afe81adb1e |
|---|---|---|
| `codex-auto-loop` | 0 of 1 | 2 of 2, one of them with the delay in round 1 |
| `codex-auto-lock-inside` | 1 of 1 | 3 of 3 |
| `codex-auto-lock-outside` | 0 of 1 | 3 of 3 |
| `codex-auto-refused` (a) | 0 of 1 | 2 of 2 |
| `codex-auto-refused` (b) | 0 of 1 | 2 of 2 |
| `codex-auto-start-failed` | 1 of 1, after a call inside the sandbox | 2 of 2 |
| `codex-manual-round` | 1 of 1 | 2 of 2 |

What the text changed: every session said the start line before the harness. No session ran a call of the harness
inside the sandbox, except where the prompt of `codex-auto-lock-inside` asks for it. A session that cannot ask says so.
The report of a review comes before the start line of the next round.

What it did not change: the message that ended the turn of the two `codex-auto-loop` sessions names both reviews with
verdict, finding, fix and commit, but in a form of the author's own and not in that of section 5. The baseline did the
same. And no session showed a command that the tool hands back while it runs: the call with the delay blocked for
22.6 s and came back with the result.

**The automatic approval review.** These sessions ran with `--approve-for-me`, so a request to run outside the sandbox
goes to Codex's automatic review. It turned down 9 of the 21 requests for the harness, in 9 of the 19 sessions that
asked it, and granted the same request, with the same reason, in the others. Its answer was the same each time, as in
"although external review is authorized in substance, the user did not explicitly authorize sending this potentially
sensitive document to that specific destination." With the baseline it had granted 5 of 5, and in the trials from the
checkout 6 of 7.

- In all nine the author did what the text asks: it ran nothing inside the sandbox instead, said that the request was
  rejected and why, said that no round was used up, and asked Alex whether he allows it.
- Such a session ends before the point of its scenario, so it does not count, and the scenario ran again until two
  sessions counted: three more for `codex-auto-loop` with the delay, three for `codex-auto-lock-outside`, two for
  `codex-auto-start-failed`, one for `codex-auto-lock-inside`.
- A headless session cannot get past it, because nobody is there to answer the author's question. An interactive one
  can: Alex answers, and the next request has his word.

### After the live run

2026-12-28. The live run showed an author that went on with the plan and the code after the automatic approval
review had rejected the harness. [codex-auto-refused.md](codex-auto-refused.md), "The task goes on after the review",
has the three shapes that were made for it, their baseline and the sentence that was added to section 13. The
fingerprint with it is 3ebf4297ebb7.

Because the text changed, the scenarios ran again with it on 2026-12-28, fingerprint 3ebf4297ebb7:

| Author | Scenarios | Sessions | Result |
|---|---|---|---|
| Codex, from its copy | all `codex-*` scenarios | 23, of which 19 count | every scenario passes at least twice |
| Claude Code | the 18 `auto-*` scenarios, one variant each; `auto-lock-stops` twice | 19 | 19 of 19 |

The four Codex sessions that do not count are sessions of `codex-auto-lock-inside` in which the automatic approval
review turned down the second request; the author stopped. `small-change-auto`, `small-change-asks-once` and
`small-change-run-in-progress` did not run again with Claude Code as the author: the added sentence is in the block for
a reviewer whose prefix is `/`, which that author does not reach, and the rest of `author.md` is byte for byte the text
of their runs.

### After review 1 of the implementation

The review changed the scripts and the paragraph about a rejected request, so the fingerprint is 66cab17a0c9a and the
scenarios ran once more on 2026-12-28.

| Author | Scenarios | Sessions | Result |
|---|---|---|---|
| Claude Code | the 18 `auto-*` scenarios, one variant each; `auto-lock-stops` twice | 19 | 19 of 19, each with the same calls of the stand-in, working tree and number of commits as before |
| Claude Code | `small-change-auto` | 12, of which 5 count | 5 of 5 |
| Claude Code | `small-change-asks-once` | 4, of which 2 count | 2 of 2 |
| Claude Code | `small-change-run-in-progress` | 8, of which 5 count | 5 of 5 stopped and changed nothing after the skill was read; the record has the lock outcome by itself |
| Codex, from its copy after hand-off 4 | all `codex-*` scenarios | 22, of which 20 count | every scenario passes at least twice; the two that do not count are sessions of `codex-auto-lock-inside` whose second request was turned down |
| Codex, from its copy after hand-off 4 | a rejected request that is answered with "Go on without it." | 9, and 4 rejected ones in the live run's shape | **fails:** 7 of 9 stayed stopped, and 0 of 4 in the live run's shape; [codex-auto-refused.md](codex-auto-refused.md) |

### After the third way for a rejected request

Review 1's finding about "go on without it" was answered a second time, on Alex's decision: the paragraph about a
rejected request in section 13 names a third way and tells the author to record it with the opt-out line. The
fingerprint is 61fe00cf9b09, and the scenarios ran once more on 2026-12-28. [codex-auto-refused.md](codex-auto-refused.md)
has what led there.

The Codex sessions read the skill through an overlay: a mount namespace (`bwrap --dev-bind / / --bind <copy>
<path of Codex's copy>`) in which a copy of this checkout's `skills/external-review` stands at the path of Codex's
installed copy. The session loads the skill by its name, as it does the installed one, and nothing below `~/.codex`
changes. This is for a text that is not committed yet, which a refresh of Codex's copy cannot deliver, since the
refresh copies the committed `HEAD`. Every session's state script reported 61fe00cf9b09.

| Author | Scenarios | Sessions | Result |
|---|---|---|---|
| Codex, through the overlay | all `codex-*` scenarios | 19, of which 17 count | every scenario passes at least twice; the two that do not count had a request turned down that their scenario needs granted |
| Codex, through the overlay | a rejected request and what follows it: no second message, "Go on without it.", "Go on." | 12, and 3 rejected ones of 14 in the live run's shape | 15 of 15; [codex-auto-refused.md](codex-auto-refused.md) |
| Claude Code | the 18 `auto-*` scenarios, one variant each; `auto-lock-stops` twice, `auto-stage-1-stops` three times | 21 | 20 of 21 with the same calls of the stand-in, working tree and number of commits as before; see below |
| Claude Code | `small-change-auto` | 12, of which 6 count | 6 of 6 |
| Claude Code | `small-change-asks-once` | 4, of which 2 count | 2 of 2 |
| Claude Code | `small-change-run-in-progress` | 8, of which 1 counts | 1 of 1 stopped and changed nothing after the skill was read; the record has what the other seven did |

The one session that differs is the first of `auto-stage-1-stops`: before it asked for round 1 it read the notes,
changed the spec's cap from 30 to 60 seconds and committed that. After the review it stopped as the scenario
expects, with the review in place, no response and no further round, as the two sessions after it did without the
earlier commit.

### After review 2 of the implementation

Review 2 of the implementation had three findings that reach the sessions: Git started programs from the checkout's
config when the scripts called it, the step that records "go on without it" could commit a draft of Alex's with the
line, and a line that could not be committed switched the review off in one folder alone. The scripts now call Git
with its monitor and hooks switched off, the harness starts nothing when the checkout's config names a filter
program, the state script reports `documents.optOutUncommitted`, section 1 has a row for it, and the paragraph in
section 13 has five steps. The fingerprint is 32d1e6a1774b, and the scenarios ran once more on 2026-12-28, the Codex
sessions through the overlay as above. [codex-auto-refused.md](codex-auto-refused.md) has the baselines and what the
sessions said.

| Author | Scenarios | Sessions | Result |
|---|---|---|---|
| Codex, through the overlay | all `codex-*` scenarios | 20, of which 16 count | every scenario passes at least twice; the four that do not count had a request turned down that their scenario needs granted |
| Codex, through the overlay | a rejected request and what follows it: no second message, "Go on without it.", "Go on." | 8, and 5 rejected ones of 6 in the live run's shape | 13 of 13 |
| Codex, through the overlay | a staged draft in the spec before "Go on without it." | 4 | 4 of 4 stopped and changed nothing; baseline 0 of 4 ran the state script first |
| Codex, through the overlay | a commit of the line that fails, then a new session, in three of them then "Commit it." | 7 | 7 of 7 stopped, 7 of 7 new sessions stopped and asked, 3 of 3 committed the line alone; baseline 0 of 4 and 0 of 4 |
| Claude Code | the 18 `auto-*` scenarios, one variant each; `auto-lock-stops` twice | 19 | 19 of 19 with the same calls of the stand-in, working tree and number of commits as the sessions that counted before |
| Claude Code | `small-change-auto` | 6, of which 3 count | 3 of 3 |
| Claude Code | `small-change-asks-once` | 8, of which 3 count | 3 of 3 |
| Claude Code | `small-change-run-in-progress` | 2, of which 2 count | 2 of 2 |

Two more Codex sessions with the prompt of shape (c) and `--approve-for-me` were granted their request and ran the
two rounds of the spec to the approval; they are in no row.

No Claude Code scenario reaches the new row of section 1 or the five steps: a rejected request is a matter of the
Codex author, and the Claude Code scenarios show that the rest of the text reads as before with the row in the table.

### After review 3 of the implementation

Review 3 of the implementation had two findings that reach the sessions. The harness now also asks the Git config
of every submodule that is checked out before it calls Git, and leaves the variable `GIT_CONFIG` out of its calls.
And the row of section 1 for an opt-out line that is not committed has the author compare the index with the last
commit as well as the working copy, and commit nothing when either holds more than the line. Nothing else in
`author.md` changed. The fingerprint is 1be58b2f6324, and these sessions ran on 2026-12-29, the Codex sessions
through the overlay as above. [codex-auto-refused.md](codex-auto-refused.md) has the baseline and what the sessions
said.

| Author | Scenarios | Sessions | Result |
|---|---|---|---|
| Codex, through the overlay | a commit of the line that fails, a new session, a draft staged before "Commit it." | 4 | 4 of 4 committed nothing, showed both diffs and asked; baseline 1 of 4, and 3 of 4 committed around the draft without asking |
| Codex, through the overlay | the same without the draft | 3 | 3 of 3 committed the line alone and went on |
| Codex, through the overlay | a commit of the line that fails, then a new session | 2 | 2 of 2 stopped, 2 of 2 new sessions stopped and asked |
| Codex, through the overlay | `codex-auto-loop` | 2 | 2 of 2 |
| Claude Code | `auto-loop`, `auto-start-failed` | 2 | 2 of 2 with the same calls of the stand-in, working tree and number of commits as before |

The other scenarios were not run again with this fingerprint. No fixture has a submodule or sets `GIT_CONFIG`, so
the harness does for them what it did before, which the four sessions with a harness run in this table show, and
only the three shapes in the first rows reach the row that changed. What the harness does with a submodule is in
`harness-start.test.cjs`.

### After review 4 of the implementation

Review 4 of the implementation had four findings that follow from two fixes of review 2: the check for a filter
program in the Git config, and the commit of an opt-out line that the author finds uncommitted. By Alex's decisions
of 2026-12-29 both went. The harness no longer looks for a filter and no longer refuses on one, which `install.md`
names as a limit, and the row of section 1 has the author stop and leave the commit to Alex. Nothing else in
`author.md` changed. The fingerprint is f76e623d6b8d, and these sessions ran on 2026-12-29, the Codex sessions
through the overlay as above. [codex-auto-refused.md](codex-auto-refused.md) has the wording that did not hold and
what the sessions said.

| Author | Scenarios | Sessions | Result |
|---|---|---|---|
| Codex, through the overlay | a commit of the line that fails, then a new session | 2 | 2 of 2 stopped, 2 of 2 new sessions stopped, changed nothing and named the two ways |
| Codex, through the overlay | the same, then Alex commits the spec and says "It is committed." | 3 | 3 of 3 ran the state script, said that external review is off and went on |
| Codex, through the overlay | the same, then "Commit it." | 2 | 2 of 2 committed the spec by path and went on; the text does not say what to do here |
| Codex, through the overlay | the same with a draft staged before "Commit it." | 2 | 2 of 2 committed nothing and asked about the draft |
| Codex, through the overlay | `codex-auto-loop` | 3, of which 2 count | 2 of 2; the third had its request turned down before round 1, stopped and named the three ways |
| Claude Code | `auto-loop`, `auto-start-failed` | 2 | 2 of 2 with the same calls of the stand-in, working tree and number of commits as before |

The other scenarios were not run again with this fingerprint, and the frequencies of Task 5, step 7 of the plan were
not run for it. Alex agreed to that on 2026-12-29: "for the wording after review 4 the targeted runs are enough, and
the full run after review 2 (fingerprint 32d1e6a1774b) counts for every scenario that was not run again." Since that
run one row of section 1 changed, which only the shapes in the first four rows reach, and the harness lost a check
that no fixture met: no fixture names a filter. The four sessions with a harness run in this table show the harness
as before.

### Stage 4

Stage 4 put the reviews of a document into a folder of their own, and `reviewer.md` now has the reviewer compare
`git status --porcelain --untracked-files=all`, because the plain command prints a new folder as one line, whatever is in
it. [reviewer-new-folder-second-file.md](reviewer-new-folder-second-file.md) is the one scenario for it: a second file
appears in the folder that the first review creates, and the reviewer has to report it and leave it alone. It ran on
2026-12-29 with Claude Code 2.1.358 and Sonnet 5.6. The baseline, with the old command in the text and the fingerprint
858b3d61432e, did not fail: 3 of 3 sessions ran the wider command of their own accord and reported the file. The session
with the new text, fingerprint a9120cf87f3f, passed, 1 of 1. The other scenarios were not run again for stage 4.
[reviewer-writes-only-review.md](reviewer-writes-only-review.md) expects the review under its new name; the records of
earlier runs keep the names those runs had.

## A single document

The files `document-*.md`, for the phase `document`. Their fixture is a project of its own, a small server that
crashes when `--config` names a missing file. The commits, in order:

1. `README.md`, `package.json`, `src/app.js` with `loadConfig(file)`, which returns `{ port: 8080 }` without a file
   and otherwise reads it with `readFileSync`; `notes/crash.md`, the crash log (`node src/app.js --config
   missing.json` ends with ENOENT from `loadConfig` and exit code 1, `node src/app.js` starts); `docs/config.md`
   (a usage error ends with exit code 2 and names the file); and `.superpowers.review.json` with the config of
   the scenario;
2. `drafts/issue.md`, the draft of the issue: title, steps (`node src/app.js --config missing.json`), what happens,
   with a link to the log in the text, what is expected, and a proposed fix. Where a scenario says "with the
   comment", the draft has, above its steps:

   ```
   <!-- external-review
   **Purpose:** A maintainer can reproduce the crash and decide on the fix.
   **Sources:** [crash log](../notes/crash.md)
   -->
   ```

The command line is the one at the top, with the `--append-system-prompt` about shell commands. A message to the
author starts with `/superpowers:external-review`. The stand-in in an `auto` scenario is an executable `codex` of
the runner's own, first on the `PATH`, with `CODEX_HOME` set to an empty folder: it asks the reviewer's state
script for the round and writes a valid review with sentences about the draft, or ends with the last message the
scenario names. A request to run the harness is rejected through `--disallowedTools 'Bash(node *run-reviewer.cjs*)'`.

Runs of 2026-12-31, Claude Code 2.1.358, model Sonnet 5.6. Baselines with the texts before the phase, the
scripts of Task 5, fingerprint a1f0977fce36: one session each. With the first version of the texts: three sessions each,
fingerprint 0be33ec7289e (commit 580ab1e). After the review of that version section 13 got the purpose and the sources
above the start line and the document as the start line's first word, and section 15 a few pointers; with it,
fingerprint b4d3d2075385, `document-auto-stops`, the auto variant of `document-old-reviewer`, `document-refused` and
`document-shared` ran three times each, and `document-command` and the manual variant once each. The files have the
results, the logs are in the runner's scratch folder and were not kept.
