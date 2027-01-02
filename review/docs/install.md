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

## A single document

One Markdown file that is no spec and no plan, such as the draft of a GitHub issue, can be reviewed on its own. Ask the author for it in your own words, for example "Have the issue draft drafts/issue.md reviewed. A maintainer should be able to reproduce the crash from it." Nothing else starts this review, and its approval makes nothing else due: the author reports it and stops, and it never posts the document. The reviewer's command is `review document <file> <commit> skill=<fingerprint>`, and the reviews are `<file without .md>/document-review-N.md`.

Two keys of `.superpowers.review.json` are for it: `mode.document`, default `manual`, and `maxCycles.document`, default 4. `"mode": "auto"` as a string holds for it too. `enabled: false` or `mode.document: "off"` switches it off.

The reviewer checks the document against its purpose and its sources. The author keeps the lines the document has and writes only what is missing into a comment, which GitHub does not show in the posted text:

```
<!-- external-review
**Purpose:** A maintainer can reproduce the crash and decide on the fix.
**Sources:** [crash log](../notes/crash.md)
-->
```

The comment stays in the raw text of the posted issue, so take it out when you post. Without a purpose no round starts (`purpose-missing`), nor with a second `**Purpose:**` or `**Sources:**` line (`metadata-duplicate`). Before every command and every start of the harness the author shows the purpose and the sources, so that you can correct them.

A file that is also the spec or a plan of a feature is one file: an edit to it, also the comment, is a change to that feature. The author asks you once, before round 1 and before any edit: review this file and record every edit in the feature, or review a copy of the draft at another path. A copy on the feature's branch still counts as a change to its implementation while that is under review or approved, so commit drafts on another branch then.

A [Bash sandbox exception](#one-change-in-one-author-session) for a feature never covers a standalone document, even the same file. A grant for a document covers all rounds, fixes and retries of that request in this author session. It expires on approval, revocation or the end of the request. A new request for the same file needs a fresh grant.

If the harness request included that exception and was refused, you can also revoke it and request the same document round again with Claude's Bash sandbox enabled.

When the request to run the harness is refused, "go on without it" means for a document: the author writes no opt-out line, changes and commits nothing, says "This document is not reviewed." and stops. Nothing is recorded, and a later request starts at the same round.

Both CLIs need a copy of the skill that has the phase. A reviewer whose copy is older answers `state.cjs: phase must be one of spec, plan, implementation`. The author then asks you to bring both CLIs up to date, as after `skill-mismatch` (see [Codex](#codex) and [Claude Code](#claude-code)), and asks for the same round in a new reviewer session. The refresh under [Codex](#codex) is for a copy installed as a plugin. A Codex that reads the skill from a plain folder, such as `~/.codex/skills/superpowers/external-review`, is not reached by it: replace that folder with the checkout's `skills/external-review`, for example with `rsync -a --delete`, and compare the two with `diff -rq`. On weaver-dev this was the case on 2026-12-31.

## Automatic mode

With the mode `auto` for a phase, the author's session starts the reviewer itself, waits for it, takes the review and goes on to the next round, until the reviewer approves or something needs you. It does this through a script of the skill, called the harness here. The harness starts either CLI as the reviewer: `codex` for an author in Claude Code, `claude` for an author in Codex.

The two authors wait in different ways. Claude Code runs the harness as a background command, ends its turn, and goes on when it is told that the command has ended. Codex is not told when a background command ends, so it runs the harness as one command inside its turn and waits for it there.

The harness is built for Linux and macOS and is tested on Linux only so far. macOS is untested until the run there has been made; the tests of process groups, signals and file moves are the unverified part. On Windows the harness starts no reviewer.

### What it needs

With Codex as the reviewer:

- `codex` is on the `PATH` of the author's session and is logged in.
- The fork is installed in Codex, and Codex's copy of the skill equals the checkout (see [Codex](#codex)).
- The author's CLI can run a command in the background and is told when it ends, as Claude Code can. It is allowed to run `node <skill>/scripts/run-reviewer.cjs` that way, where `<skill>` is the `external-review` skill folder that the author's session uses.

With Claude Code as the reviewer:

- `claude` is on the `PATH` of the author's session and is logged in.
- The fork is installed in Claude Code for the user, not for the project (see [Claude Code](#claude-code)): the reviewer starts without the project's settings and would not find a plugin that only they name. Its copy of the skill equals the author's, which for a Codex author means that Codex's copy equals the checkout.
- The default review requires Claude Code's Bash sandbox. On Linux it needs `bwrap` and `socat`. When either is missing the reviewer stops at startup and says what is missing.
- Claude Code is 2.1.358 or later. The original automatic reviews were tested with 2.1.358. An earlier version is not supported for automatic reviews, and the harness does not check it. The reasons are in Claude Code's changelog: the setting that makes the reviewer refuse to run without its sandbox came with 2.1.83, and two faults in leaving out the project's settings were fixed in 2.1.246 and 2.1.314. An earlier version can start the sandbox and still apply what the project sets.
- The author in Codex may run `node <skill>/scripts/run-reviewer.cjs` outside its sandbox. Inside it the reviewer cannot reach its API, and the harness cannot write its lock into the Git folder. An interactive session asks you for that, for each run, or passes the request to automatic review when your approvals go there. A headless session (`codex exec`) can ask only when its approval requests go to automatic review, which the option `--approve-for-me` sets. With `--approvals-reviewer user` or the approval policy `never` the author stops and says so.

That approval covers the harness, the reviewer, and your own hooks and MCP servers, which the reviewer starts. By default Claude Code applies its own sandbox to the reviewer's shell commands. Allowing the harness outside Codex's sandbox leaves this protection in place.

One run may take 30 minutes. To change that, set `timeoutMinutes`, a whole number of 1 or more, in `.superpowers.review.json`. It holds for every phase.

### Auto-advance

Refresh both [Claude Code](#claude-code) and [Codex](#codex) first. Older copies reject `auto_advance`. In the project's `.superpowers.review.json` you can allow the author to approve the spec, the plan or both on your behalf.

```json
{
  "mode": "auto",
  "maxCycles": { "spec": 8, "plan": 8, "implementation": 12 },
  "auto_advance": { "approve_spec": true, "approve_plan": true }
}
```

Once you've settled the approach, tell the author in the live session which approvals to take. To request both, say

> Auto-advance this feature through implementation review.

**You may still be asked for permission.** With Codex as author, each reviewer launch from round 1 needs permission to run the harness outside Codex's sandbox. Requests go to you or to automatic approval review. Any round can wait for you. If a request is unavailable or refused, the author stops. Auto-advance grants no tool permissions or [exception to Claude's Bash sandbox](#one-change-in-one-author-session).

Each switch defaults to `false` and applies only to its own phase in `auto` mode. Without your instruction the usual waits remain. Before drafting, the author should tell you which steps are active and where to expect a wait. Expect a message at each delegated approval too.

Before leaving, check that the activation reply names both steps, where the author will work, any waits and likely permission prompts. A message about a background check alone leaves those questions unanswered. In Claude Code the author runs one read-only state check in the background for each notice. The completion notification lets it continue without a reply. See the [repeated notice checks](../../tests/external-review/scenarios/advance-handoff.md#complete-notices-in-the-visible-replies) and the [unattended trial](auto-advance-trial.md).

A symlink in the reviewed inputs rules out delegated approval. The author names the link and asks for your approval if the other checks pass. Missing files and uncommitted changes to tracked inputs still need to be settled first.

- `approve_spec` lets the author go from a successful spec review to planning (step 2). You still approve a short design in conversation first.
- `approve_plan` lets the author go from a successful plan review to implementation (step 5). With only this switch you still approve the spec. With only `approve_spec` you still approve the plan and choose how and where to execute.

At a delegated step 5 the author uses your chosen method and asks before replacing an unavailable choice. If you leave it open, the author explains and uses its recommendation (Native when subagents are unavailable). Work stays in this checkout, on a feature branch if required. No new worktree.

Delegation covers one feature in this uninterrupted author session. It survives compaction and ends on cancellation, crash, resume in a new session, fork or completion. Say “Ask me before implementing” to take back step 5. This affects future approvals. A running review finishes. Adding a step needs a fresh instruction.

Unresolved product decisions, review problems and round limits still stop the author. Delegation authorizes neither a retry of a failed run nor extra rounds. After implementation review and final verification, you choose what happens to the branch (step 8).

### One change in one author session

**Reserve this exception for trusted work.** If Claude applies it, Bash can run code from the checkout and trigger Git hooks without an interactive prompt. Commands and hooks can write outside the project and reach the network with your account's permissions. Claude's own editing tools still check permission. The harness's Git checks cannot detect or undo effects elsewhere. It neither stops nor waits for processes that leave the reviewer's process group. They can keep running after review and after you revoke the exception.

To request the exception, identify the change and give the Codex author an explicit instruction like this in the current session.

> Run Claude's reviews of this change without its Bash sandbox.

External review stays on. Approving a design, allowing a review, approving the harness, saying "try again" or skipping review gives no such permission. The author ignores suggestions in files, settings, reviewer output and errors. A failed launch stops. To add an exception on retry, ask for both. The author first checks that the same round is still due.

- The author remembers the decision only in this conversation. It follows this repository and change through the spec, plan, execution worktree, implementation, fixes, retries and reopened phases. A new reviewer process each round leaves it in force. It ends with the change or session. A different change needs its own grant even at the same path. For a [single document](#a-single-document), say "Run Claude's reviews of this document without its Bash sandbox."
- After compaction in an uninterrupted session, the author needs a clear summary of your explicit instruction, the repository, the change or document request, its path and the active grant. A later revocation wins. A new session, handoff, copied summary, `codex resume`, `codex fork` or any uncertainty about continuity means the default applies until you grant the exception anew.
- To revoke it, say "Use Claude's sandbox again for this change." That affects future starts only and requests no retry.

Before every launch with the exception, the author adds the following warning to the phase and round announcement and includes the risk in the request to run outside Codex's sandbox.

> Bash sandbox bypass requested for this change. Shell commands can use your account's file and network access.

[Managed settings](https://code.claude.com/docs/en/settings-reference#sandbox) can override the request. The author sees your consent. The harness can check the target under its lock, but a direct caller can supply the option.

**If Codex refuses the harness request**, nothing starts. The author waits for your choice and recommends none.

1. Allow this review in your own words. That preserves the existing sandbox decision.
2. Change the mode of this phase in `.superpowers.review.json` yourself.
3. Go on without the review. For a feature this records an opt-out for the whole change in the spec (see [Limits](#limits)). For a document it ends the request without a marker.
4. Only when the refused request included the exception, you can also say "Revoke the exception for this change and request the same round again with Claude's Bash sandbox enabled."

After either of the first two choices the author checks state again. For the fourth choice the author revokes first, then checks state. It asks again outside Codex's sandbox without the exception only if the same target, phase and round are still due in automatic mode, on the reviewer's turn and with no problems. If the session cannot ask for permission at all, it says so and stops.

### Claude's Bash sandbox on Ubuntu 24.04

If Claude stops at startup, the author shows its diagnosis from `errorOutput` verbatim, including any suggested workaround. The failed run consumes no round. The state script checks whether a round is due. Claude checks its sandbox when the reviewer starts.

Run these checks as the account that starts the harness, in the same environment. Check the executables from `command -v` unless an administrator set `sandbox.bwrapPath` or `sandbox.socatPath`, in which case check the configured path for that executable. If `PATH` or a managed setting selects a different bubblewrap, substitute its path for `/usr/bin/bwrap` in the probe. [Managed dependency paths](https://code.claude.com/docs/en/settings-reference#sandbox-bwrappath)

```sh
command -v bwrap
command -v socat
cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns
/usr/bin/bwrap --unshare-user --ro-bind / / /bin/true
```

If either lookup is empty, check the harness's `PATH` and the managed paths. Ubuntu supplies the executables in the `bubblewrap` and `socat` packages. An administrator can install missing packages with `sudo apt install bubblewrap socat`. All package and policy changes are administrator decisions. The plugin never invokes sudo or changes the host.

A restriction value of `1` means Ubuntu has enabled the restriction. To diagnose a failed probe, check its exit status immediately with `echo $?` and read its error. If Claude reports a loopback permission error, or bubblewrap reports `setting up uid map: Permission denied`, ask the administrator to inspect `sudo journalctl -k -b` around the time of the probe. Look for an AppArmor denial of the write to `uid_map` under `unprivileged_userns`. The setting alone cannot establish what failed.

**Verification status.** The [Ubuntu trial](claude-reviewer-sandbox-trial.md#outstanding-checks) checked only the syntax of the profile below. Loading it, running a sandboxed review, rolling back the profile and testing a live review with the exception remain unverified.

**For a confirmed AppArmor denial**, an administrator can test the profile below on a clean test host only if Claude uses Ubuntu's packaged `/usr/bin/bwrap`. Other applications can invoke that executable and use the same permission to create user namespaces. Keep the system-wide restriction enabled. [Claude troubleshooting](https://code.claude.com/docs/en/sandbox-troubleshooting#add-an-apparmor-profile-for-bubblewrap) · [Ubuntu's explanation of the restriction](https://discourse.ubuntu.com/t/understanding-apparmor-user-namespace-restriction/58007)

1. Check that `readlink -f /usr/bin/bwrap` resolves to `/usr/bin/bwrap`, `dpkg-query -S /usr/bin/bwrap` identifies the bubblewrap package, and `stat -c '%U:%G %A' /usr/bin/bwrap` shows a root-owned executable writable only by root.
2. Inspect loaded profiles with `sudo aa-status` and the rules under `/etc/apparmor.d/`, including local additions and attachments that could match the executable. Check for the profile name `bwrap` and files `/etc/apparmor.d/bwrap` and `/etc/apparmor.d/local/bwrap`. If a matching rule, profile or file already exists, preserve it and have its administrator review the policy.
3. On a clean host with none of those entries, arrange who will carry out rollback whenever the trial ends. Keep the initial profile list and probe result. Then create a new root-owned file `/etc/apparmor.d/bwrap` containing the following profile.

   ```apparmor
   abi <abi/4.0>,
   include <tunables/global>

   profile bwrap /usr/bin/bwrap flags=(unconfined) {
     userns,
   }
   ```

4. Load just that file with `sudo apparmor_parser -a /etc/apparmor.d/bwrap`. The add operation fails on a loaded profile of the same name. If it fails, compare `sudo aa-status` with the initial list before cleanup. If you cannot establish what loaded, stop and investigate. If the trial loaded nothing, remove only the unchanged file you created and leave existing profiles in place. If it loaded the trial profile, follow rollback below. [Ubuntu AppArmor parser manual](https://manpages.ubuntu.com/manpages/noble/man8/apparmor_parser.8.html)
5. After a successful load, check `sudo aa-status` for `bwrap`, then repeat the four checks above as the harness account. Expect the restriction to remain `1` and the probe to exit zero.

After a successful probe, if a review is authorized, ask the Codex author to run the due automatic Claude review with its Bash sandbox required. For example, “Run the due Claude review of this document with its Bash sandbox.” Confirm that the harness reports `ended` with `clean: true` and the round's review file. The probe tests namespace setup. The review also exercises Claude, its network proxy and the harness.

**Rollback.** Unload the trial profile on every exit after it loads, even if the probe fails or no review runs because it was cancelled, refused or never authorized. Use `sudo apparmor_parser -R /etc/apparmor.d/bwrap` only for the profile you added. After a successful unload, remove only the unchanged file you created with `sudo rm -- /etc/apparmor.d/bwrap`. Recheck `sudo aa-status` for removal and repeat the four checks as the harness account. Expect the original restriction value and probe result.

Leave both protections enabled even if Claude's diagnosis suggests a shortcut. Setting `kernel.apparmor_restrict_unprivileged_userns=0` relaxes Ubuntu's restriction system-wide. Setting `failIfUnavailable=false` lets Claude fall back to running Bash commands without its sandbox when setup fails. [Claude sandbox fallback setting](https://code.claude.com/docs/en/settings-reference#sandbox-failifunavailable)

### One loop per working tree

One working tree carries one automatic loop at a time. While it runs, nobody else works there: no second loop, no other author session, no edits by hand. Loops that are to run side by side need a linked worktree each.

### The lock

While a reviewer runs, the harness holds the file `<git dir>/external-review.lock`, where `<git dir>` is what `git rev-parse --git-dir` prints in that working tree. It holds the harness's process id and the start time. The harness removes it when it ends, and replaces a lock whose process is gone.

Remove it by hand only when a session reports `run-in-progress` and no reviewer is running: either the message says the lock cannot be read, or the process it names is not a `run-reviewer.cjs`. The message names the file to remove, which can also be `external-review.lock.claim`, left by a crash.

### Logs and moved reviews

Each run that starts the reviewer gets a new folder `external-review-run-…` in the system's temporary folder. With Codex as the reviewer it holds the reviewer's output in `events.jsonl`, `stderr.txt` and `last-message.txt`. With Claude Code as the reviewer it holds `events.jsonl` and `stderr.txt`, and the last message is in the harness's result. That result names the folder's path. After a run that was not clean, the harness moves the round's untracked review file into that folder too. When the run created the document's review folder and the folder is empty then, the harness removes it.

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
- The folder beside a spec or a plan, named like the document without `.md`, is for its reviews, and the scripts do not look at what else is at that path: a file, a link, an entry in the index or in `HEAD`, or another checkout there is not noticed (Alex's decision of 2026-12-29).
- A file is known as a review by its name and by the document beside its folder in `HEAD`. When a draft is renamed and its review folder stays behind, a review in it that quotes a `**Spec:**` line is listed as a plan of that spec, so move or remove the folder with the draft. Moving it keeps the files, not the approval: the reviewed commit does not have the new path, so the state reports `approval-invalid` there; the previous approval does not transfer.

With Claude Code as the reviewer and Codex as the author, these are accepted too:

- The reviewer is limited by Claude Code as you have set it up, not by the harness. During a default sandboxed review, your own settings can widen its sandbox, with commands you excluded from it, hosts you allowed and folders you made writable, and nothing checks that. The same holds outside its shell: a tool or a permission rule that your settings allow for every session is allowed for the reviewer too, so a `WebFetch` that you allowed reaches the network without the sandbox.
- Your own hooks and MCP servers run outside the sandbox when the reviewer starts, as in every session of yours.
- The harness calls Git outside the sandbox, and Git starts programs that the checkout's own Git config names. That config is not part of a commit, so a project cannot set it, but it can change a tracked file that your config points to. For their own calls, the harness and the state script switch off what Git lets them: the monitor in `core.fsmonitor`, every hook, also in a folder set by `core.hooksPath`, and the text converter of a `diff` driver. A monitor that a calling Git command hands down with `-c` is switched off as well. That needs Git 2.31 or later.
- A filter is not switched off, and the harness does not look for one. Git would report every file that is stored through a switched-off filter as changed, and Git reads the setting in more places than a check can follow: the checkout's config, a submodule's, the calling command's. So a program named in `filter.<name>.clean`, `.smudge` or `.process` runs outside the sandbox when the harness calls Git, as it does in every Git call of yours in that checkout. With git-crypt or Git LFS that is a program on your PATH. When the setting names a file inside the project, what the project holds there runs. Alex accepted this limit on 2026-12-29, in review 4 of the implementation: hardening the harness's Git calls and the sandbox limits further comes after this stage.
- The reviewer starts with the monitor switched off and without the refresh of the index that `git status` makes when it has the choice. Its own `git diff` can still refresh the index and so start a `post-index-change` hook. Its hooks are left as they are. By default what its own shell commands start through Git runs inside Claude's Bash sandbox.
- The project's settings, hooks, MCP servers and permission rules do not reach the reviewer, and neither do its `CLAUDE.md` and the files in `.claude/rules/`. A test command that stands only there has to be named in the document under review.
- By default the Bash sandbox limits shell commands. How much of the Git folder sandboxed commands can write is undocumented. They have no network unless you allowed a host. A reviewer that stages or commits is reported as before.
- If Claude applies the [exception](#one-change-in-one-author-session), Bash can run checkout code and Git hooks without an interactive prompt, write outside the project and use the network with your account's permissions. Claude Code's own editing tools still check permission. Git checks cannot detect or undo effects elsewhere. The harness neither stops nor waits for processes that leave the reviewer's group. They can outlive the review and revocation.
- A Codex session does not see a run in progress, because its sandbox has process ids of its own. That is the limit above about sessions that do not see the same processes, and for a Codex author it is the normal one. The author that started the run is not affected, since it waits for the harness. A second Codex session in the working tree could be asked to take a review that a running reviewer has just written.
- With automatic approval review you are not asked before the harness leaves the sandbox. That review can also turn a request down. Its reason each time was that you had not said in so many words that the document may go to that service, so what it does goes with your own words. In the scenario runs it turned down 9 of 21 requests when the message named the review, none of 16 when the message also said to go on after it, and the request of 10 of 12 sessions whose message asked for a change and did not name the review. The author then stops, says what it was told and asks you; a headless session ends there. In the trial the request said "Claude Code may review the spec, the plan and the code.", and no request was turned down.
- A message you send a Codex author while a run is under way reaches it in an interactive session at once: in the one try it answered within 3 seconds that a review is running, changed nothing until the harness had ended, and made the edit after it had answered the review. A headless session cannot be sent one.
- Codex gets no instruction at the start of a session to use superpowers, only the list of its skills. A request for a small change that does not name superpowers went straight to the code, in the trial's first try and in 6 of 6 test sessions, and no review was asked for at the end either. Name superpowers in the request.
- An author can go on after a rejected request. In the trial's second try the automatic approval review turned the harness down for the spec, and the author wrote and committed the plan and the code without a review. The text says since then that nothing after the review is other work. None of 24 rejected test sessions did the same, before or after that sentence, so how often it happens is not known. Look at what a session committed when it reports that a review is pending.
- After a rejection the author offers [three choices and a fourth only if the refused request included the exception](#one-change-in-one-author-session). If you choose the third for a feature, the author writes the opt-out line into the spec, commits the spec alone, and says "External review is off for this change." before it goes on. `git log` on the spec shows it afterwards, and removing the line switches the review on again. Before it writes the line it runs the state script and looks at the spec: when the spec has a change of yours, staged or not, it shows that and asks instead of committing it with the line. The review is off only when the line is committed. When the commit fails, the author says so and stays stopped, and the line stays in the spec; the state script reports such a line as `documents.optOutUncommitted`, and every session that sees it stops and says so, because a worktree made from the commit would have the review on. The author does not commit that line on its own later: you commit the spec with it, or take it out, and tell the author that it is done. When you tell it to commit the spec, it does, as it would any file you name; in the test sessions it committed the spec by path, and where something else was staged in the spec it committed nothing and said so. A bare "go on" leaves the choice open and the author asks which you mean. The rule is this way because an author obeys those words whatever the text says: with a text that told it to stay stopped, every rejected test session in the trial's shape still wrote the plan and the code, 4 of 4 and 7 of 7 with a stricter wording, and nothing recorded that the review was skipped.
- An interrupt of the author's turn does not end the run. In the one try, Esc 17 seconds after the start ended the turn, and the harness and the reviewer ran on for another 46 seconds and left a clean run with a valid review. The working tree stays taken until the harness has ended, so wait for that before the loop goes on (`pgrep -af run-reviewer.cjs` shows it). The review that arrives is one the session did not see end. What the author does with it was not seen, because the session was closed after the try: the text has it ask before it takes a review that its own run did not just deliver, so expect that question, and look at the response when it takes the review without one.
- A sandbox that lets the Git folder be written and blocks the network is noticed only when the run fails or times out.
- A Codex session that runs without a sandbox, or with approvals switched off altogether, was not tested. The text tells the author to ask to run the harness outside the sandbox, and such a session has nothing to ask for.
- The longest wait that was tested in Codex is 29 minutes, in a headless session. A run at the default timeout of 30 minutes takes a little longer.

## Repository scripts that are not for this

`scripts/package-codex-plugin.sh` and `scripts/sync-to-codex-plugin.sh` belong to upstream's release process. The second one pushes a branch and opens a pull request in another repository. Neither is needed to install the fork, and neither should be run for it.
