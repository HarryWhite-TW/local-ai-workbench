# Course Host Quick Restore Runbook

## Purpose

This runbook defines the short daily recovery path for reset or restore-card course Windows computers.

It exists because course-host recovery is a recurring operational workflow, not an occasional troubleshooting event.

Normal target: one approved complete-recovery package, one repository-native command, conditional browser interaction only if needed, then paste the compact result back for ChatGPT adjudication. The command stops before live acceptance, Dispatcher, Runner, Codex task, or GitHub write.

## When To Use

Use this runbook when the user asks to quickly restore the course computer after a reboot or restore-card reset.

Do not begin with broad discovery unless the quick-restore path fails.

## Non-Authorization

This runbook does not authorize:

- source, test, or script changes;
- dependency or tool installation;
- `-Apply`;
- `-PersistUserPath`;
- permanent PATH changes;
- GitHub write;
- commit, push, PR, merge, Issue mutation, labels, milestones, or assignees;
- live Bridge acceptance;
- Dispatcher, Runner, PollOnce, or Codex runtime task execution;
- RV2-04, OPT-06, or later Roadmap activation.

## Daily Quick Restore: Complete Recovery

From the repository root:

    Set-Location "C:\Users\admin\Desktop\local-ai-workbench"

    $expectedHead = git rev-parse HEAD
    $evidenceRoot = "$env:TEMP\lawb-course-quick-restore-audit"

    Remove-Item -LiteralPath $evidenceRoot -Recurse -Force -ErrorAction SilentlyContinue

    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\course_environment_restore_review.ps1 `
        -RepoRoot "C:\Users\admin\Desktop\local-ai-workbench" `
        -ExpectedBranch "master" `
        -ExpectedHead $expectedHead `
        -EvidenceRoot $evidenceRoot `
        -CompleteRecovery

    Write-Output "===== wrapper exit ====="
    Write-Output $LASTEXITCODE

    Write-Output "===== summary json ====="
    Get-Content -Raw "$evidenceRoot\course_environment_restore_review_summary.json"

    Write-Output "===== final git state ====="
    git status --short
    git rev-parse HEAD
    git rev-parse origin/master
    git rev-list --left-right --count HEAD...origin/master

Expected normal result:

    Layer 1 restore status: READY
    Layer 2 Host Check status: READY
    Layer 3 drift reasons: none
    wrapper exit: 0
    working tree: clean
    HEAD == origin/master
    divergence: 0 0

## Decision Rules

### Case A: Layer 1 READY and Layer 2 READY

Stop. The course host is ready.

Do not run `-Apply`.

### Case B: Layer 1 READY but Layer 2 BLOCKED by Git identity or PATH drift

Use the Host Hygiene Repair path.

This may set repo-local Git identity and current-process PATH only.

It must not use:

    git config --global
    -PersistUserPath
    -Apply

### Audit-Only Mode

Omit `-CompleteRecovery` to run the read-only audit path. It creates no venv, installs nothing, changes no Git identity or PATH, and does not start browser authentication.

The repository-native reviewed Codex baseline is exactly `0.156.1`. Audit-only mode requires the reviewed launcher to match that manifest version exactly; it does not install, upgrade, downgrade, or otherwise change the runtime.

`-Apply` and `-CompleteRecovery` remain separately governed recovery actions. Do not use either merely to silence a Codex version mismatch.

### Case D: GitHub authentication is missing

Without an explicitly approved complete-recovery package that includes conditional browser authentication, `gh auth login --web` remains a separately approved, user-visible operation.

When that authority is included, as in the approved REC-02 package, `-CompleteRecovery` may invoke browser authentication conditionally inside the same transaction. It must recheck authentication and verify the exact expected account before continuing. This does not grant standing authentication authority to future recovery runs.

### Case E: Codex launcher check is confusing

Prefer the reviewed launcher path:

    & "C:\Users\admin\AppData\Local\LocalAIWorkbench\npm\codex.cmd" --version

Do not rely only on bare `codex`, because PowerShell may resolve `codex.ps1`.

## Host Hygiene Repair

Use only after audit shows Layer 1 READY but Host Check is blocked by local hygiene drift.

    Set-Location "C:\Users\admin\Desktop\local-ai-workbench"

    git config --local user.name "HarryWhite-TW"
    git config --local user.email "harry061892@gmail.com"

    $reviewedGhDir = "C:\Users\admin\AppData\Local\LocalAIWorkbench\gh\current"
    $reviewedCodexDir = "C:\Users\admin\AppData\Local\LocalAIWorkbench\npm"

    $pathParts = @($env:PATH -split ";" | Where-Object { $_ })
    if (-not ($pathParts | Where-Object { $_.TrimEnd("\") -ieq $reviewedGhDir.TrimEnd("\") })) {
        $env:PATH = "$reviewedGhDir;$env:PATH"
    }

    $pathParts = @($env:PATH -split ";" | Where-Object { $_ })
    if (-not ($pathParts | Where-Object { $_.TrimEnd("\") -ieq $reviewedCodexDir.TrimEnd("\") })) {
        $env:PATH = "$reviewedCodexDir;$env:PATH"
    }

Then rerun the audit-only wrapper.

## Venv Rule

Do not manually activate the venv during quick restore.

Use the reviewed Python path directly:

    .\.venv-course\Scripts\python.exe

## Evidence To Paste Back

Paste only:

    Layer 1 restore status
    Layer 2 Host Check status
    Layer 3 drift reasons
    wrapper exit
    summary JSON if requested
    final git status / HEAD / origin/master / divergence

Do not paste large raw JSON unless reviewer asks for it.

## Stop Marker

A successful wrapper run should print:

    COURSE_ENVIRONMENT_RESTORE_REVIEW_DONE
    NO_LIVE_ACCEPTANCE_NO_DISPATCHER_NO_RUNNER_NO_CODEX_TASK_NO_GITHUB_WRITE

If these markers are missing, treat the result as incomplete evidence.

## Prism Worlds preservation checkpoint (2026-12-07)

This is an engineering checkpoint, not a V5.7 release or a replacement for HL-10. Windows is required for the native workflow. Start in a new directory, not an existing daily installation:

```powershell
git clone --branch nexus-prism-integration-checkpoint-20261207 --single-branch https://github.com/HarryWhite-TW/local-ai-workbench.git nexus-prism-checkpoint
Set-Location nexus-prism-checkpoint
git rev-parse HEAD
```

For exact restoration, use the owner's separately stored private `01-Windows-Candidate-Exact.zip`. Extract it into a new directory, verify `CANDIDATE-SHA256.json`, then work from its `candidate` folder. It includes the exact scene and tide image, which are not publicly mirrored here pending redistribution clearance. Do not copy the old session state, browser profile, credentials, or database. Connect using the destination computer's own existing account if needed.

Use a dedicated Windows Python environment from `requirements-companion-lock.txt`, and check Python imports, browser/WebGL, and port 47767 before running. The original parent batch launcher expects the original sibling environment; on a different machine, point to your own Python executable and run from the recovered `candidate` directory:

```powershell
& 'C:\path\to\venv\Scripts\python.exe' -I -B -X utf8 -c "import sys; sys.path.insert(0, '.'); from src.companion_core.daily import main; raise SystemExit(main())" --natural-engineering-collaboration --prism-worlds --port 47767 --no-browser
```

Open http://127.0.0.1:47767/ in a separate Chrome window. The first GPU shader compile may take longer. New state/credentials are deliberately not recreated by the archive. Exact authenticated native diagnosis depends on the existing Windows verified runtime, account and local instructions; do not defeat that check if unavailable. The preserved review is evidence, not an instruction to rerun the original proposal.



## Context Intelligence Phase I checkpoint (2026-12-08)

This independent engineering checkpoint does not replace the daily product.
Clone the nexus-context-intelligence-checkpoint-20261208 branch in a new directory.
Follow the Phase I private archive recovery note and check both the outer ZIP SHA-256
and every candidate file against CANDIDATE-SHA256.json. The public Git tree omits
only the private A4 entry scene and tide texture, and has this updated runbook.
Use a new isolated local state directory and an already approved Python environment.
Do not restore credentials, databases or historic approval state. A basic recovery
check does not repeat real-provider or human-approval acceptance.


## Interaction Experience checkpoint (2026-12-09)

This independent preservation checkpoint is LIMITED TECHNICAL ACCEPTANCE, not a production release.
Clone the nexus-interaction-experience-checkpoint-20261209 branch. The authorized private preservation repository holds the matching exact candidate, visual assets, SHA-256 manifest, and INTERACTION-RECOVERY.md. Check those before recovery. Keep credentials and historical approval state off the restored workspace.


## Adaptive Autonomy checkpoint (2026-12-09)

Status: CLOSED — LIMITED TECHNICAL ACCEPTANCE. Do not replace the daily product.
Use the private preservation release tagged
'adaptive-autonomy-checkpoint-20261209' for the exact candidate, checksums,
isolated restore instructions, and offline evidence. The public Git branch
'nexus-adaptive-autonomy-checkpoint-20261209' omits the restricted Prism scene
and tide image, historical approvals, and all runtime state. The private
package is required for a complete visual restore. Do not stage those assets.
Restore into a new directory; use the existing dependency lock with an
approved environment. Do not replay old approvals or import a live database.
