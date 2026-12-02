# DP4 — client redesign by a Fable agent

Index row: [`work/tasks.md`](../tasks.md) DP4. Owner request 2026-11-30: the design is 70–80 % done; write a brief and run a Fable agent for a redesign, as a separate task.
Brief: [`docs/design-pass/redesign-brief.md`](../../docs/design-pass/redesign-brief.md).
Depends on: DP2 §19 slices merged (same files, one writer).
Status: **waiting owner** (phase 1 done, 2026-12-02). Next action: the owner answers Q0–Q3 in [`dp4-direction.md`](../../docs/design-pass/dp4-direction.md) §7; on «так» to Q0 — pre-code checkpoint for slice R0 here, then code on a branch from `main`. Owner: the repository owner.

## Phase 1 — direction (2026-12-02)

- Start: owner 2026-12-02 approved starting DP4 as a separate Fable session after DP2-REV1, DP2-NF1, E2E-B19, DP2-ACC1 (all merged, #127–#130). Session started from the orchestrator session `local_756482a9…`.
- Writer: this Fable session. review_mode for phase 2: `independent_subagent` — `codex exec --approve-for-me "$(cat brief)" < /dev/null` per slice (brief by the starting session); reference pending until the first slice.
- Done: studied tokens (`tokens.css`, `tokens.client.css`, `main.css` @ `85137021`), plan §9/§19, findings, CD/L/C1 audits; captured the live Kiri stack (guest + student, 1440 and 390, light/dark) and wrote the proposal [`docs/design-pass/dp4-direction.md`](../../docs/design-pass/dp4-direction.md) with before captures and static after sketches (`docs/design-pass/screens/DP4/`).
- Measured: 34 distinct `font-size`, 5 font weights, 18 `border-radius` values in client CSS (`grep -ohE … | sort -u | wc -l`).
- Data: audit fixture under the plan §9 (2026-11-30) precedent, via admin API + SQL for three foreign reviews: published paid course `dp4-audit-mx61xdyc` (id `d5ed1cef…`), granted to the test student, 4 comments, 3 reviews, 3 `@example.test` review authors. Three failed earlier runs left drafts `dp4-audit-mx61wqa4`, `-mx61wtol`, `-mx61xa5f` (draft, not public; `draft→archived` answers 409, so they stay). The published course is kept for the phase-2 before/after captures and is archived at the end of R3 (or now, if the owner says so).
- Not checked: the sketches are static HTML — no 200 %, 320, keyboard or contrast checks on them; the home, learning, order and account screens have no sketch (direction in text only, §3). The player "before" is the PL slice capture of 2026-12-01, not a fresh one (the stack has no ready video).
- Questions to the owner: Q0 direction, Q1 home cover, Q2 reviews under a lesson, Q3 «⋯» menu for edit/delete.
