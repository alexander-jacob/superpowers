# Installing the fork

The fork is used from the local checkout on branch `review`. Its marketplace is named `superpowers-dev`, and the plugin is `superpowers@superpowers-dev`.

The fork and the official plugin are both called `superpowers`, and both can show version 7.1.0. Tell them apart by the part after the `@`, and by the skill `external-review`, which only the fork has.

Only one `superpowers` plugin may be active in a CLI. With two active, a session can load either one's skills, and then the pointers or the `external-review` skill may be missing without any message.

Everything under "Install" and "Which one is active" was run on 2026-12-23 with Claude Code 2.1.357 and codex-cli 0.179.0. The sections "Switching back" were not run; they are built from each CLI's help text.

**Decision, 2026-12-23:** Alex chose not to switch back while stage 1 is in use ("remove both, we can install the official superpowers later anytime"). The way back is therefore unverified, and for Codex it is not known whether the removed official plugin can be added again. Whoever follows "Switching back" first records the commands as run and the status line each CLI then shows, and removes this note. Until then, treat the fork as the only installed `superpowers` in both CLIs and do not remove it unless being without the plugin for a while is acceptable.

## Claude Code

### Install

```bash
claude plugin disable superpowers@claude-plugins-official --scope user
claude plugin marketplace add /home/alex/projects/alex/superpowers
claude plugin install superpowers@superpowers-dev
```

The first command keeps the official plugin installed but inactive. Sessions that are already open keep the plugin they started with; start a new session.

Claude Code reads the fork in place (`Read from:` in the listing below), not from a copy.

### Which one is active

```bash
claude plugin list
```

After the install it shows:

```
  ❯ superpowers@claude-plugins-official
    Version: 7.0.2
    Scope: user
    Status: ✘ disabled

  ❯ superpowers@superpowers-dev
    Version: 7.1.0
    Read from: /home/alex/projects/alex/superpowers
    Scope: user
    Status: ✔ enabled
```

`claude plugin details superpowers@superpowers-dev` lists 16 skills, `external-review` among them. A new session answers yes when asked whether `superpowers:external-review` is in its list of skills.

### Switching back (not run)

```bash
claude plugin uninstall superpowers@superpowers-dev
claude plugin enable superpowers@claude-plugins-official --scope user
claude plugin marketplace remove superpowers-dev
```

Afterwards `claude plugin list` should show `superpowers@claude-plugins-official` as `✔ enabled` and no `superpowers-dev` entry.

### For one session only

`claude --plugin-dir /home/alex/projects/alex/superpowers` loads the checkout for that session without installing anything. The scenario runs of this feature used it. With the official plugin enabled at the same time, check in the session which `superpowers` it loaded.

## Codex

Codex has no command to disable a plugin. An official `superpowers` plugin is taken out of the way with `remove`.

### Install

Before the install, two official plugins were installed and enabled: `superpowers@claude-plugins-official` 7.0.2 and `superpowers@openai-curated-remote` 7.1.0.

```bash
codex plugin remove superpowers@claude-plugins-official
codex plugin remove superpowers@openai-curated-remote
codex plugin marketplace add /home/alex/projects/alex/superpowers
codex plugin add superpowers@superpowers-dev
```

Output of the last two:

```
Added marketplace `superpowers-dev` from /home/alex/projects/alex/superpowers.
Installed marketplace root: /home/alex/projects/alex/superpowers
Added plugin `superpowers` from marketplace `superpowers-dev`.
Installed plugin root: /home/alex/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0
```

Codex works from a **copy** under `~/.codex/plugins/cache/`. Right after the install the copy of `skills/external-review` was identical to the checkout. Later commits on `review` do not reach Codex by themselves. To refresh the copy, remove the plugin and add it again:

```bash
codex plugin remove superpowers@superpowers-dev
codex plugin add superpowers@superpowers-dev
```

This was run once, after later commits, and the copy was identical to the checkout again. Compare the two folders when in doubt:

```bash
diff -rq skills/external-review ~/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review
```

A reviewer whose copy of the skill differs from the author's writes no review: it refuses with `skill-mismatch` and names both fingerprints. When Codex's copy is the one behind, the refresh above is the way out, whether Codex is the author or the reviewer. Claude Code reads the checkout in place, so its files are never behind the checkout; a session that was already open keeps the instructions it read, and needs to be started anew. The fingerprint is taken from the files as they are on disk, so a checkout with other line endings (`core.autocrlf`) never matches a copy without them.

Link or copy the whole skill folder, never single script files into a copy: the scripts have to be plain files. What you see when they are not depends on the link:

- A link below `scripts/`, to a file or a folder, whose target exists, also when the target is inside the skill folder: both scripts stop with `the skill folder cannot be used: <file> is a link (<target>), and links below scripts/ are not supported`.
- A link below `scripts/` that leads nowhere: `the skill folder cannot be read: <path>`.
- An entry script, `scripts/state.cjs` or `scripts/check-review.cjs`, that Node cannot start, for example because it is itself a link that leads nowhere: only Node's own error, and no line from the script.
- An entry script or the `scripts` folder as a link to an older version: that version runs with its own checks, and nothing in the copy can notice it.
- A link to the whole skill folder works. The exception is one that Node and the operating system follow to two different folders, which can happen when its target goes through another link and then up with `..`. Both scripts then stop with `the skill folder cannot be used: <folder> leads to <real folder>, but the script that runs is <script>`. Link to the real folder instead. When the folder that Node follows such a link to holds an older version without this check, that version runs, as in the case above.

The check has a limit: it compares the reviewer's copy with the author's as it was when the command was printed. When only the author's installation changes after that, and the reviewed documents and code stay as they are, the reviewer does not notice, and that review counts. Two other cases differ. A change that reaches the reviewer's copy before the command is pasted is refused with `skill-mismatch`. And in a repository where the skill is itself under review, a commit to it changes what is being reviewed: a review that is waiting for its answer becomes stale (`review-stale`), and the reviewer may replace it in the same round. Whoever works on the skill itself therefore waits with such a commit until the round is answered. If one was made all the same, run the author's state script first and see whether the review is still valid (`review.valid`), before answering it and reopening the phase. A stale review is replaced in the same round instead. When the review is still valid, the reviewer does not write another one for the same round (`author-turn`): to have the round repeated, the author answers it and reopens the phase for a further round, which counts against the phase's rounds. A refusal before any file was written is retried in the same round.

### Which one is active

`codex plugin list` is slow and prints hundreds of lines. Shorter:

```bash
codex plugin list --json | jq -r '.installed[] | select(.name=="superpowers") | "\(.pluginId) \(.version) enabled=\(.enabled)"'
```

After the install it prints exactly one line:

```
superpowers@superpowers-dev 7.1.0 enabled=true
```

A new `codex exec` session answers yes when asked whether the skill `external-review` of the superpowers plugin is available.

### Switching back (not run)

```bash
codex plugin remove superpowers@superpowers-dev
codex plugin marketplace remove superpowers-dev
codex plugin add superpowers@openai-curated-remote
```

One official plugin is enough; `openai-curated-remote` is Codex's own channel and had the newer version. Not known: whether `add` works for a remote plugin after it was removed, and whether removing it had any effect beyond this machine. If the `add` fails, `codex plugin add superpowers@claude-plugins-official` is the other source.

## Automatic mode

With the mode `auto` for a phase, the author's session starts the reviewer itself, waits for it, takes the review and goes on to the next round, until the reviewer approves or something needs you. It does this through a script of the skill, called the harness here. In stage 2 the harness starts `codex` only. With `claude` as the reviewer, an `auto` phase runs as `manual`, and the session says so.

The harness is built for Linux and macOS and is tested on Linux only so far. macOS is untested until the run there has been made; the tests of process groups, signals and file moves are the unverified part. On Windows the harness starts no reviewer.

### What it needs

- `codex` is on the `PATH` of the author's session and is logged in.
- The fork is installed in Codex, and Codex's copy of the skill equals the checkout (see [Codex](#codex)).
- The author's CLI can run a command in the background and is told when it ends, as Claude Code can. It is allowed to run `node <skill>/scripts/run-reviewer.cjs` that way, where `<skill>` is the `external-review` skill folder that the author's session uses.

One run may take 30 minutes. To change that, set `timeoutMinutes`, a whole number of 1 or more, in `.superpowers.review.json`. It holds for every phase.

### One loop per working tree

One working tree carries one automatic loop at a time. While it runs, nobody else works there: no second loop, no other author session, no edits by hand. Loops that are to run side by side need a linked worktree each.

### The lock

While a reviewer runs, the harness holds the file `<git dir>/external-review.lock`, where `<git dir>` is what `git rev-parse --git-dir` prints in that working tree. It holds the harness's process id and the start time. The harness removes it when it ends, and replaces a lock whose process is gone.

Remove it by hand only when a session reports `run-in-progress` and no reviewer is running: either the message says the lock cannot be read, or the process it names is not a `run-reviewer.cjs`. The message names the file to remove, which can also be `external-review.lock.claim`, left by a crash.

### Logs and moved reviews

Each run that starts the reviewer gets a new folder `external-review-run-…` in the system's temporary folder. It holds the reviewer's output (`events.jsonl`, `stderr.txt`, `last-message.txt`), and the harness's result names its path. After a run that was not clean, the harness moves the round's untracked review file into that folder too.

### Limits

These are accepted:

- A later session does not know how an earlier run ended, so after a failed run whose stop you did not answer, a new session starts the round again without asking you.
- A review that waits and that the state script calls valid is taken on your word, wherever it came from, also one you ran by hand in an `auto` phase or one that was finished after its harness was killed, and the session cannot tell you how that run ended.
- One loop per working tree is a rule and not a lock: between two reviewer runs a second session can start a reviewer there, and then its run ends not clean or the first author's response becomes stale.
- A harness that is killed outright, also because the author session dies, cannot clean up, so the reviewer can run on and a review file of a run that would not have been clean can stay.
- What the reviewer staged or committed stays: the harness reports it and the author stops, but a later session reads a committed review like any other.
- A session that takes over a review looks for a response in the file in the working tree. A response that is only staged, while the file does not have it, is not seen, and the session's own response replaces it at the commit. That takes a session that stopped between staging and committing and a file that was changed afterwards, so if you see a staged review when you hand a loop to another session, say so.
- An approval that was committed before it was answered can cost a step. When the author then fixes one of its findings, the state script reports a problem and the phase is not approved, and the session stops and asks you. For `unrecorded-change`, a `keeps` record settles a fix to the spec or the plan without another round, and a fix to the code needs a further round. Another fault of the approval, such as `approval-invalid` after a squash merge that brought the review and its documents in together, needs a new round.
- The comparison of the project before and after a run sees `HEAD` and what `git status` lists, so it misses a change to an ignored file, a further edit to a file that was already changed before the run, and a file mode change that Git does not report.
- A process that left the reviewer's process group is not ended or waited for, and can write after the harness has looked.
- Of the reviewer's last message the harness judges the closing line and whether it is a `skill-mismatch` refusal, and nothing else.
- The lock goes by the process id, so an id that the system has given to another process makes a dead harness look alive until that process ends or you remove the lock file.
- The lock also assumes that every session in the working tree sees the same processes. From inside a container or a sandbox with process ids of its own, a running harness looks dead: the state script reports no `run-in-progress` there, and a harness started there would replace the lock and start a second reviewer.

## Repository scripts that are not for this

`scripts/package-codex-plugin.sh` and `scripts/sync-to-codex-plugin.sh` belong to upstream's release process. The second one pushes a branch and opens a pull request in another repository. Neither is needed to install the fork, and neither should be run for it.
