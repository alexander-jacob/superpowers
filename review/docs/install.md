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

A reviewer whose copy of the skill differs from the author's writes no review: it refuses with `skill-mismatch` and names both fingerprints. When Codex's copy is the one behind, the refresh above is the way out, whether Codex is the author or the reviewer. Claude Code reads the checkout in place, so its files are never behind the checkout; a session that was already open keeps the instructions it read, and needs to be started anew. The fingerprint is taken from the files as they are on disk, so a checkout with other line endings (`core.autocrlf`) never matches a copy without them. Link or copy the whole skill folder, never single script files into a copy: the scripts have to be plain files. That message is for a link whose target exists; one that leads nowhere is reported as `the skill folder cannot be read:` with its path. That goes most of all for the two scripts that are started, `scripts/state.cjs` and `scripts/check-review.cjs`: a link from one of them, or from the `scripts` folder, to an older version runs that version with its checks, and nothing in the copy can notice it. One below `scripts/` that is a link, also to a file inside the folder, stops both scripts with `the skill folder cannot be used: <file> is a link (<target>), and links below scripts/ are not supported`. The check has a limit: it compares the reviewer's copy with the author's as it was when the command was printed. When only the author's installation changes after that, and the reviewed documents and code stay as they are, the reviewer does not notice, and that review counts. Two other cases differ. A change that reaches the reviewer's copy before the command is pasted is refused with `skill-mismatch`. And in a repository where the skill is itself under review, a commit to it changes what is being reviewed: a review that is waiting for its answer becomes stale (`review-stale`), and the reviewer may replace it in the same round. Whoever works on the skill itself therefore waits with such a commit until the round is answered. If one was made all the same, run the author's state script first and see whether the review is still valid (`review.valid`), before answering it and reopening the phase. A stale review is replaced in the same round instead. When the review is still valid, the reviewer does not write another one for the same round (`author-turn`): to have the round repeated, the author answers it and reopens the phase for a further round, which counts against the phase's rounds. A refusal before any file was written is retried in the same round.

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

## Repository scripts that are not for this

`scripts/package-codex-plugin.sh` and `scripts/sync-to-codex-plugin.sh` belong to upstream's release process. The second one pushes a branch and opens a pull request in another repository. Neither is needed to install the fork, and neither should be run for it.
