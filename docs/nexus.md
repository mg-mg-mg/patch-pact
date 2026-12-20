# Fireworks Nexus contribution log

- **Nexus account ID:** `mg-mg-mg`
- **Coding agent:** Codex CLI `0.177.1`; Nexus CLI `v0.12.10`
- **Connection:** `nexus codex` → `model = nexus/auto`, `model_provider = fireworks-ai`, `base_url = https://api.fireworks.ai/inference/v1`, `wire_api = responses`
- **Build date:** 2026-12-20 (build week: December 14–20, 2026)

Nexus Auto routed the early high-effort build sessions to the closed `gpt-6.2-sol` model (billed through the builder's Codex sign-in; such closed-model turns do not appear in the Analytics token view). The review, audit, and fix sessions were pinned to Fireworks Ultra-fast open models (`kimi-k3p1-pro-ultrafast`, `deepseek-v4p1-flash-1214-ultrafast`), which are the tokens shown in Nexus Analytics: **1.56M total tokens for Dec 20**, models `kimi-k3p1-pro` and `deepseek-v4p1-flash-1214`.

## Project sessions

Token counts are input (including cache reads) / output.

| Task | Files | Session (routing) | Requests | Tokens (in / out) | Commit | Verification / outcome |
| --- | --- | --- | ---: | ---: | --- | --- |
| 1. Core engine | `src/git.ts`, `src/contract.ts`, `src/check.ts`, `src/correction.ts`, their tests, `examples/help.pact` | `01a2924f-ea34-72a3-8383-a8193925d816` (Nexus Auto → `gpt-6.2-sol`) | 7 | 122,775 / 9,128 | `0efb38d` | `bun run typecheck`; `bun test` (41 tests). |
| 2. CLI, demo, evaluation | `cli.ts`, `tests/cli.test.ts`, `examples/demo.ts`, `examples/cases.ts`, `examples/evaluate.ts`, `docs/evaluation.md` | `01a29253-a05d-7d30-94b1-a25ef7d59e5b` (Nexus Auto → `gpt-6.2-sol`) | 8 | 186,152 / 7,600 | `42477d3` | `bun test` (47 tests); `bun run evaluate` (12 cases, 0 FP, 0 FN); `bun run demo` (exit 0). |
| 3. Web UI | `next.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css` | `01a29256-791b-7fc3-82e0-189c7fc2147e` (Nexus Auto → `gpt-6.2-sol`) | 19 | 538,403 / 9,582 | `a33273c` | `bun run build` (static export, `out/index.html`). |
| 4. Docs | `README.md`, `docs/nexus.md`, `docs/demo.md` | `01a2925b-6bbf-78b1-9def-fb519a92e3c8` (Nexus Auto → `gpt-6.2-sol`) | 11 | 250,928 / 5,204 | `ce825bc` | `bun run typecheck`; `bun test`; `bun run demo`; `bun run evaluate`. |
| 5. Edge-case review | Review only (no file changes) | `01a2925f-e495-74c2-8b07-39b340c2eac4` (pinned `deepseek-v4p1-flash-1214-ultrafast`) | 2 | 10,898 / 49,568 | — | Named 3 wrong-PASS candidates, including the `src/../outside` directory bypass. |
| 6. Independent audit #1 | Read-only audit (no file changes) | `01a29261-97a7-7260-a323-8b053e38b33a` (pinned `kimi-k3p1-pro-ultrafast`) | 18 | 952,163 / 8,716 | — | Verdict **CHANGES REQUESTED**: 2 defects (changed paths with `..` could bypass directory scope and return PASS; correction block not shown for `contract_error`). Re-ran `typecheck`, `bun test` (47), `evaluate`, `demo`, `build`, `build:pages`. |
| 7. Audit fixes | `src/git.ts`, `app/page.tsx`, `tests/git.test.ts`, `tests/check.test.ts`, `.gitignore` | `01a29263-b679-7a51-9da2-867d3a9e198f` (pinned `deepseek-v4p1-flash-1214-ultrafast`) | 8 | 155,158 / 5,772 | `0e47d8c` | `bun run typecheck`; `bun test` (52 tests); `bun run evaluate` (12 cases, 0 FP, 0 FN); `bun run build`. |
| 8. Independent audit #2 | Read-only audit (no file changes) | `01a29264-a2fe-75c1-b9d3-e51ea278816e` (pinned `kimi-k3p1-pro-ultrafast`) | 12 | 428,103 / 13,810 | — | Verdict **PASS 98/100** (User value 40/40, Technical execution 29/30, Presentation 24/25, Documentation 5/5); one minor (`jsx` setting) fixed in commit `d7bb96e`. |
| 9. Docs update | `docs/nexus.md` | `01a29267-6e47-7990-9e97-eafc3f5a910b` (pinned `deepseek-v4p1-flash-1214-ultrafast`) | see `nexus codex usage` | see `nexus codex usage` | pending | Docs-only. |

**Connection check only (not project work):** Session `01a29245-493e-7281-abb4-43d6ddf0f57a`, 1 request, 3,849 tokens, `deepseek-v4p1-flash-1214-ultrafast` (`pong` connectivity check only).

**Aborted session (not project work):** Session `01a2924e-b65d-7b22-b7be-c17c7f0c7a21` (8 requests, `gpt-6.2-sol`) aborted before any change because the brief file path was missing; it is not listed as project work.

Nexus Auto was used to build the project; the checker itself is deterministic and calls no AI at runtime.
