# Ubuntu trial of the Claude reviewer sandbox

On 2027-01-02 the harness launched the real Claude Code executable for a default document review. Claude refused to start when its Bash sandbox was unavailable. The round remained due. A successful sandboxed review and a separately authorized exception are both pending.

## Setup

| Component | Observed value |
| --- | --- |
| Host | Ubuntu 24.04.5 LTS, kernel `6.8.0-138-generic` |
| Tools | Git 2.43.0, Node v24.21.0, Claude Code 2.1.358 |
| Dependencies | bubblewrap 0.9.0 at `/usr/bin/bwrap`, socat 1.8.0.0 at `/usr/bin/socat` |

The disposable Git project contained the standalone document `drafts/example.md` at fixture commit `e4d4d02`. Document review was automatic. The process used isolated home, configuration and temporary directories, a dummy API key and an unreachable loopback API endpoint. No real credentials were supplied or live review submitted. Effective managed settings were unverified.

The trial used checkout `d0322b4` with uncommitted author instructions, giving skill fingerprint `3a299b5e855b`, subsequently committed at `f1d7a9d`. At verification, checkout `3e7998e` had fingerprint `ae3b96fd8dc0`. Only the author instructions about checking a refused plan's path on retry had changed within the skill. The reviewer scripts matched the trial revision. Claude’s enabled development plugin reads the checkout directly. The installed Codex skill (`1c3e39dd2980`) differed from the checkout used for the trial.

## Denied default

The user-namespace restriction was `1`. Both `/etc/apparmor.d/bwrap` and `/etc/apparmor.d/local/bwrap` were absent. Reading the kernel's loaded profiles returned permission denied. The packaged bubblewrap executable resolved to `/usr/bin/bwrap` and was writable only by root. The guide's profile parsed successfully with cache access and kernel loading disabled.

1. Immediately before launch, `/usr/bin/bwrap --unshare-user --ro-bind / / /bin/true` exited 1 with `bwrap: setting up uid map: Permission denied`.
2. The harness launched the default reviewer once. Claude reported `loopback: Failed RTM_NEWADDR: Operation not permitted` and refused to start without a working sandbox. No administrator audit-log confirmation was obtained.
3. The harness returned `ended`, `clean: false`, exit code 1, signal `null` and `moved: null`. Its reasons were `reviewer-error`, `exit-code`, `no-last-message` and `no-valid-review`. Before and after the attempt, Claude had the reviewer turn for document round 1, with zero used and no state problems. The fixture HEAD stayed at `e4d4d02`, Git status was empty, and there was no lock, claim or review file. The trial's disposable files were removed.

## Outstanding checks

| Check | Result and completion condition |
| --- | --- |
| Profile load and sandboxed review | Not run. Administrator approval and permission to submit a live review were unavailable. On an approved host, confirm the denial and follow the [Ubuntu guide](install.md#claudes-bash-sandbox-on-ubuntu-2404). After a successful probe with restriction `1`, use a fresh fixture. Verify sandbox use from diagnostics or a process trace, a clean exit with only the valid review added, and the turn returning to the author. |
| Rollback | Inapplicable to this run because no profile was added or loaded. After a future load, follow the guide's rollback and compare profile files, loaded state, restriction and probe with the baseline. |
| Explicit exception | Not run. There was no session authorization for an exception or permission to submit the document. After restoring the denial, use a separate fresh fixture and obtain explicit consent for that document, including the risk of running without Claude's Bash sandbox. Record the observed outcome and effective policy separately. |
