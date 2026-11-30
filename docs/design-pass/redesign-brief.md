# DP4 — client redesign: brief for the Fable design agent

| | |
|---|---|
| Date | 2026-11-30 |
| Owner request | 2026-11-30: «по курсу треба передивитись відступи та після закінчення задач передивитись дизайн — він не закінчений, тобто він є, але готовий на 70–80%. Треба зробити опис і запустити агента на fable для редизайну, бо виглядає ну дуже погано. Під це треба окрема задача.» |
| Task | `work/tasks.md` DP4. A separate task from DP2: it starts **after** the DP2 fix slices (plan §19) are merged, because both touch the same client files and the project allows one active writer per checkout. |
| Model | Fable (`claude-fable-5-2`), in its own session. |

## Why

The client screens work: the journeys, states and accessibility gates pass. But the owner judges the visual design as unfinished. Each screen has had targeted fixes (S1, G0, C2, C3, C3b, ACCT and the §19 slices). Nobody has yet designed the screens as one product, with one composition system, one spacing rhythm and finished components. The audits `evidence/L-audit.md` and `evidence/CD-desktop-audit.md` show the symptoms:
- unstyled lists;
- sections that touch;
- destructive buttons louder than content;
- decoration without meaning;
- a player and comment form that look like raw controls.

## Goal

Raise the client side from «works, 70–80 % designed» to a finished, coherent product look. A visitor and a student should feel the screens were designed together, not assembled.

**Done when:**
- every in-scope screen has passed `design-pass` at the four baseline viewports, with 200 % text and 320 reflow, in light and dark;
- each screen has before/after captures and an `interface-review` gate with blocker and major empty;
- the owner has approved the direction before the bulk of the code (step 2 below).

## Scope

Client side only, as a student and a guest sees it:

| Screen | Route | Notes |
|---|---|---|
| Shell: header, menu card, footer | all | G0 compact header stays; the footer and spacing are open |
| Home | `/` | C1 deferred by the owner (2026-11-23), still the original mock-up |
| Catalog | `/courses` | cards, covers, search row, first screen |
| Course page | `/courses/<slug>` | hero, programme, decision box, reviews, spacing |
| My learning | `/learn` | cards, progress, primary action |
| Lesson | `/learn/<slug>/<lesson>` | **player**, transcript, document, **discussion and comment form**, reviews, course outline, next/previous |
| Order | `/orders/<id>` | all four states |
| Account pages | `/settings/account`, verify and change email, sign-in, registration, reset | AUTH and ACCT slices are the baseline |

Out of scope: `/admin` and `/teach` (dark-only work tools, a later task if the owner asks), backend, API, data.

## Fixed constraints (do not reopen)

- Project rules in `AGENTS.md`:
  - TanStack Start with Rsbuild, React Aria, semantic design tokens;
  - keyboard access, visible focus, controls ≥ 44 px, light and dark, 200 % text;
  - no new UI libraries (no Tailwind, Radix, shadcn) and no web-font dependency without the owner's OK (Q5: Inter with `tabular-nums`).
- Behaviour, routes, API calls, query keys and accessible names that e2e relies on stay unchanged, unless the slice updates the specs in the same commit and runs the full e2e. Gotcha: a control moved into a menu breaks e2e at narrow viewports.
- Player behaviour is proven by Phase 6, multi-audio and multi-subtitles: seeking, captions, audio tracks, keyboard and PiP stay as they are (`docs/playback/report.md`, `docs/multi-subtitles/report.md`). The redesign changes layout and look, not playback logic.
- Global CSS changes are shared state: each slice runs the ordered `make check` with the full e2e.
- Owner decisions already recorded in `docs/design-pass/plan.md` §9 and in the evidence files stand, unless the owner reopens them.

## Process

1. **Read** `work/CTO-RESEARCH.md`, `docs/design-pass/plan.md` (§3 states, §5 order, §9 decisions), `findings.md`, every `evidence/*-audit.md`, and the frontend tokens in `frontend/src/app/styles/`.
2. **Direction first, no code.** Use the `design-pass`, `frontend-design` and `anti-slop-design` skills. Deliver:
   - the design read and the dials;
   - a spacing and type scale;
   - a component inventory (cards, lists, forms, player chrome, comment thread, review item, empty and error states);
   - before-and-after mock captures of three key screens: course page, lesson with discussion, catalog.

   Then **stop for the owner's approval.**
3. **Slices**, one PR per group (plan §8 Q2): shell and catalog and course; lesson (player, discussion, reviews, outline); learning and order and account. Each PR goes through the pre-code checkpoint, then code, the browser evidence at four viewports, `interface-review`, the ordered `make check` and an independent Codex review.
4. **Report** in `docs/design-pass/report.md` (DP3).

## Inputs

- Audits and owner answers: `evidence/L-audit.md`, `evidence/CD-desktop-audit.md`, `evidence/C1-audit.md`, `evidence/C2-audit.md`, `evidence/C3-audit.md`, `evidence/A3-A7-audit.md`, `evidence/G0-audit.md`.
- Owner remarks 2026-11-30: the comment-writing block is very poor in UX and UI and needs rethinking; the player design is disliked; the course page spacing needs review.
- Test accounts: `frontend/e2e/auth.ts` only. Audit fixtures: plan §9 (2026-11-30).
