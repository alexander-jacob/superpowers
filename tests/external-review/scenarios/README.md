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
