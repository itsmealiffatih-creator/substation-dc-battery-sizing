# AGENTS.md — Substation DC Battery & Charger Sizing Platform (`[ALIF]`)

## Workspace Scope & Shared Codex Isolation (`[ALIF]`)
- **Owner:** Alif Fatih (`itsmealiffatih-creator`).
- **Strict Folder Boundary:** Read and edit files **only** inside `C:\Users\aliff\dev\substation-dc-battery-sizing`. Never scan, read, or modify sibling directories in `C:\Users\aliff\dev\` or parent folders.
- **Shared Codex Account Rule:** Do NOT write project context, personal notes, or preferences into global Codex memory or global `~/.codex/AGENTS.md`.
- **Direct Codex Execution Override:** Execute all tasks in this repo **directly in Codex** — do NOT delegate to `agy` / Antigravity CLI (overrides the global Codex → Antigravity delegation workflow).
- **Git Identity:** Preserve repo commit author `Alif Fatih <itsme.aliffatih@gmail.com>`.

## Engineering & Verification Standards
- Follow `DESIGN.md` and `PRD_IEEE_Battery_Platform.md`.
- Maintain deterministic calculation outputs, strict monotonicity across OEM curves, zero hardcoded Excel calculated cells, and full compliance with IEEE Std 1115-2014, IEEE Std 485-2020, IEEE Std 946, IEC 62485-2 / IEEE 1635, and NFPA 70E Annex D.5.
- Before finishing any change, run and verify:
  - `npm run typecheck`
  - `npm test`
  - `npm run build`


## Repo Documentation & Git Binding Protocol
- **Bind all deliverables to this Git repo:** Store all specs, design docs, benchmark reports, sample exports, and scripts directly inside this repository (`docs/`, `tests/`, `README.md`, `CHANGELOG.md`) — do not scatter repo deliverables into external folders.
- **Keep documentation synced:** Whenever adding features, modules, or tests, update `README.md` (and `DESIGN.md` / `CHANGELOG.md` as applicable) in the same branch so docs never drift from code.
- **Clean Git hygiene:** Commit your verified work in clean, atomic Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `style:`) on the active feature branch (`Alif Fatih <itsme.aliffatih@gmail.com>`), remove temporary scratch files, and finish with a clean `git status`. Never push or merge to `main` unless explicitly requested.
