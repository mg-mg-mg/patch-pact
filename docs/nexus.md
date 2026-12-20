# Fireworks Nexus contribution log

- **Nexus account ID:** `mg-mg-mg`
- **Coding agent:** Codex CLI `0.177.1`; Nexus CLI `v0.12.10`
- **Connection:** `nexus codex` → `model = nexus/auto`, `model_provider = fireworks-ai`, `base_url = https://api.fireworks.ai/inference/v1`, `wire_api = responses`
- **Build date:** 2026-12-20 (build week: December 14–20, 2026)

## Project sessions

The three completed sessions below are from `nexus codex usage`. Codex used ChatGPT sign-in; each session requested `nexus/auto` and was served by `gpt-6.2-sol`. Token counts are input and output, respectively.

| Task | Files | Nexus contribution | Verification command |
| --- | --- | --- | --- |
| 1. Core engine | `src/git.ts`, `src/contract.ts`, `src/check.ts`, `src/correction.ts`, their tests, `examples/help.pact` | Session `01a2924f-ea34-72a3-8383-a8193925d816`; 7 requests; 122,775 input + 9,128 output tokens; commit `0efb38d`. | `bun run typecheck`; `bun test` (41 tests at that point). |
| 2. CLI, demo, evaluation | `cli.ts`, `tests/cli.test.ts`, `examples/demo.ts`, `examples/cases.ts`, `examples/evaluate.ts`, `docs/evaluation.md` | Session `01a29253-a05d-7d30-94b1-a25ef7d59e5b`; 8 requests; 186,152 input + 7,600 output tokens; commit `42477d3`. | `bun test` (47 total); `bun run evaluate` (12 cases, 0 FP, 0 FN); `bun run demo` (exit 0). |
| 3. Web UI | `next.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css` | Session `01a29256-791b-7fc3-82e0-189c7fc2147e`; 19 requests; 538,403 input + 9,582 output tokens; commit `a33273c`. | `bun run build` (static export, `out/index.html`). |
| 4. Docs | `README.md`, `docs/nexus.md`, `docs/demo.md` | `<FILL: docs session ID, requests, and session minutes>`; `<FILL: docs input and output tokens>`; `<FILL: docs commit hash>`. | `<FILL: docs verification command and result>` |
| 5. Independent audit | `<FILL: files reviewed in the independent audit>` | `<FILL: audit session ID, requests, and session minutes>`; `<FILL: audit input and output tokens>`; `<FILL: audit commit hash, if applicable>`. | `<FILL: audit verification command and result>` |

**Connection check only (not project work):** Session `01a29245-493e-7281-abb4-43d6ddf0f57a`, 1 request, 3,849 tokens, served by `deepseek-v4p1-flash-1214-ultrafast`.

Nexus Auto was used to build the project. The checker itself is deterministic and calls no AI at runtime.
