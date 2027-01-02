# Claude reviewer on Ubuntu 24.04 stops at the sandbox check

Observed on 2027-01-01 while preparing a Sonic document review at `c3d8d92`.
Codex was the author, Claude Code 2.1.358 the reviewer, and the Superpowers
fork was at `6f33f0a` (skill fingerprint `1c3e39dd2980`).

The state script reported round 1 ready, `turn: reviewer` and no problems.
The [automatic review prerequisites](../install.md#automatic-mode) list
`bwrap` and `socat`. Neither was on `PATH`. I unpacked Ubuntu's packages in
a temporary directory and tested bubblewrap directly before starting the
harness. This first check stopped before the reviewer ran.

## Reproduce the failure

Run as the user who starts the review, with the unpacked binaries on `PATH`.

```sh
command -v bwrap socat
cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns
bwrap --unshare-user --ro-bind / / /bin/true
```

With bubblewrap `0.9.0-1ubuntu0.3` and socat `1.8.0.0-4ubuntu0.1`, both
commands were available and the kernel setting was `1`. The last command
exited with status 1 and printed `bwrap: setting up uid map: Permission denied`.
The kernel log showed AppArmor denying `bwrap` write access to
`proc/<pid>/uid_map` under the `unprivileged_userns` profile.

## Successful retry

With the user's approval, I loaded a temporary AppArmor profile allowing
user namespaces for one root-owned copy of the same `bwrap` binary. The
system-wide setting stayed at `1`. The probe passed and the unchanged harness
ran Claude Code to completion. The document was approved in round 1. I verified
that the temporary profile and tools were removed afterward.

## What to check

The [command builder](../../../skills/external-review/scripts/lib/reviewers.cjs)
passes `--setting-sources user`, the required sandbox settings,
`--model claude-opus-5-6` and `--effort high`. No additional CLI argument
was needed for the successful run.

Check whether the packaged executable at its normal install path can create
the namespace under the host's AppArmor policy. Document how to check for
namespace access and distinguish a missing binary from a denied namespace
in the startup diagnostic. Keep `failIfUnavailable` enabled.
