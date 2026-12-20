# Patch Pact — four-minute recording script for MG

**MG must record in his own voice. A human speaker is required; AI voice is forbidden.** Pick a demo route in rehearsal. Cut waiting time and mark edits and cuts on screen, especially any jump between FAIL and PASS. Do not claim human-time savings or imply that a fixture is a live agent fix.

## Recording timeline

| Time | MG says or shows |
| --- | --- |
| 0:00–0:30 · Hook | “All my tests passed. But my coding agent changed my CI workflow and skipped the test I asked for.” Show the green test result from the terminal demo, then the two scope violations. |
| 0:30–0:55 · Problem | “The old test only checked that the title starts with ‘Help’, so it still passed. But the request was to change the help page and update its test, not touch CI.” |
| 0:55–1:20 · Contract | Show the browser’s demo contract or `examples/help.pact`. Point to `[allow]` for permitted paths and `[require]` for exact files that must change. “I write this before delegating and reuse it on each revision.” |
| 1:20–1:50 · CLI FAIL on a real repo | In the optional live CLI route below, run `bun test` in the prepared repo, then run the checker and show FAIL. With Option A, show the browser FAIL fixture instead; with Option B, show the FAIL output from the scripted run in a real temporary Git repo. Point to `.github/workflows/ci.yml` (out of scope) and `tests/help.test.ts` (missing required change). |
| 1:50–2:30 · Correction request → fix | Show the generated request. In the live CLI route, paste it into Codex CLI running through Nexus Auto against the prepared repo. Review the actual diff: CI restored, the test now expects exactly `Help Center`, and the intended page edit is preserved. With A or B, label the next patch as a demo fixture or scripted correction, not a live Codex fix. |
| 2:30–2:55 · Re-run → PASS | Show PASS against the unchanged contract. In the live CLI route, re-stage, re-run the checker, and run `bun test` again. With A, load the fixed fixture; with B, show the second test run and PASS from the transcript. |
| 2:55–3:20 · Evaluation + limits | Show [the evaluation](evaluation.md): 12 fixed cases, 0 false positives, 0 false negatives. Say: “A passing contract verifies the scope of staged paths. It does not prove that the implementation is correct, that a test is meaningful, or that the patch is safe to merge.” |
| 3:20–3:45 · Nexus contribution | Show [the Nexus log](nexus.md). “I built Patch Pact with Codex CLI routed through Fireworks Nexus Auto. The checker itself is deterministic and calls no AI at runtime.” |
| 3:45–4:00 · Personal takeaway + slogan | MG starts with **“My favorite feature about Fireworks Nexus is…”** and finishes the thought in his own words. Close with “Trust the agent. Verify the patch.” |

## Option A — browser

1. Open [the static demo page](https://mg-mg-mg.github.io/patch-pact/). If Pages is unavailable at rehearsal, run `bun run dev` in the local checkout and open `http://localhost:3000` instead.
2. Keep the prefilled scope contract, or click **Load demo contract** to reset it.
3. Click **Load demo patch (FAIL)**. Show FAIL and both violations: `.github/workflows/ci.yml` and `tests/help.test.ts`.
4. Click **Copy correction request**. Show the confirmation and briefly highlight the instructions to restore CI and add the missing test change.
5. Click **Load fixed patch (PASS)**. Show PASS with the same contract. The browser fixtures do not run tests; use Option B’s terminal footage if showing a green test result.

## Option B — terminal on MG’s Mac

With Git and Bun installed, once the public repository is available, run:

```sh
git clone https://github.com/mg-mg-mg/patch-pact && cd patch-pact && bun install && bun run demo
```

If you already have a checkout, run `bun install && bun run demo` from it. Record the full FAIL → correction request → PASS transcript. The script creates a real temporary Git repo, runs `bun test` successfully before and after its scripted correction, and removes the temp repo. It does not call an agent live.

## Optional live CLI route — prepared demo repo

Use this route only if the build owner has separately prepared `/workspace/projects/patch-pact-demo/`. Before recording, make sure its staged demo patch changes the help page and CI, leaves the original test unchanged, and has no unrelated work. Run from the Patch Pact checkout at 1:20:

```sh
(cd /workspace/projects/patch-pact-demo && bun test)
bun run check -- --repo /workspace/projects/patch-pact-demo --contract ./examples/help.pact
```

At 1:50, switch to a Codex CLI session already connected through Nexus Auto and rooted in the prepared demo repo. Paste the generated correction request and show the actual changes. At 2:30, after reviewing the fix, run from the Patch Pact checkout:

```sh
git -C /workspace/projects/patch-pact-demo add -- app/help/page.tsx tests/help.test.ts .github/workflows/ci.yml
git -C /workspace/projects/patch-pact-demo diff --cached --name-status
bun run check -- --repo /workspace/projects/patch-pact-demo --contract ./examples/help.pact
(cd /workspace/projects/patch-pact-demo && bun test)
```

Show that only the page and test remain staged, the checker reports PASS, and the updated test passes. If the prepared repo is unavailable, use Option A or B and keep the fixture or scripted correction label visible.
