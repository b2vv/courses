# DP4 — client redesign by a Fable agent

Index row: [`work/tasks.md`](../tasks.md) DP4. Owner request 2026-11-30: the design is 70–80 % done; write a brief and run a Fable agent for a redesign, as a separate task.
Brief: [`docs/design-pass/redesign-brief.md`](../../docs/design-pass/redesign-brief.md).
Depends on: DP2 §19 slices merged (same files, one writer).
Status: **prototype built, review round 2 answered; waiting for the owner on the level of detail** (2026-12-03). 253 pages. Next action: owner decides whether the remaining «partly» coverage findings (more separate visual variants per state) are needed. Owner: the repository owner.

## Re-scope (2026-12-03)

- **2026-12-03, owner** (asked by courses-14, chosen options verbatim, relayed): the intended task was to give Fable the screens' functionality so it composes a static HTML MVP of the project, not to redesign the app code. R0 branch — «Відкласти (Recommended)»: `dp4-r0-tokens-shell` stays pushed and unmerged, no PR. Prototype scope — «Клієнт + /teach + /admin». Location — «Папка в репозиторії (Recommended)»: `design/prototype/`, plain HTML + CSS opened as files, committed to `main` as documentation. Closes: merging R0 now; continuing R1–R3. Check: this entry + `git branch -r --list origin/dp4-r0-tokens-shell`.
- R0 as shelved (full record on the branch, `work/in-progress/dp4-client-redesign.md` there): plan accepted after 7 critique rounds; code `0c09e0ac` … `d32aad03`; ordered `make check` on `90555604` attempt 3 GATE_EXIT=0, e2e 202 passed; code review rounds 1–3 CHANGES REQUIRED, the round-3 fixes (`d32aad03`: footer focus scroll margin, panel radius) are committed **unverified** and not covered by that gate; owner decisions Q4–Q8 recorded there. Evidence `docs/design-pass/evidence/DP4-R0.md` (on the branch).
- Checkout released: `/Users/strelia/projects/courses` back on `main`; the shared stack's frontend rebuilt from `main`. Audit fixtures were wiped by the gate's reseed.


## Phase 1 — direction (2026-12-02)

- Start: owner 2026-12-02 approved starting DP4 as a separate Fable session after DP2-REV1, DP2-NF1, E2E-B19, DP2-ACC1 (all merged, #127–#130). Session started from the orchestrator session `local_756482a9…`.
- Writer: this Fable session. review_mode for phase 2: `independent_subagent` — `codex exec --approve-for-me "$(cat brief)" < /dev/null` per slice (brief by the starting session); reference pending until the first slice.
- Done: studied tokens (`tokens.css`, `tokens.client.css`, `main.css` @ `85137021`), plan §9/§19, findings, CD/L/C1 audits; captured the live Kiri stack (guest + student, 1440 and 390, light/dark) and wrote the proposal [`docs/design-pass/dp4-direction.md`](../../docs/design-pass/dp4-direction.md) with before captures and static after sketches (`docs/design-pass/screens/DP4/`).
- Measured: 34 distinct `font-size`, 5 font weights, 18 `border-radius` values in client CSS (`grep -ohE … | sort -u | wc -l`).
- Data: audit fixture under the plan §9 (2026-11-30) precedent, via admin API + SQL for three foreign reviews: published paid course `dp4-audit-mx61xdyc` (id `d5ed1cef…`), granted to the test student, 4 comments, 3 reviews, 3 `@example.test` review authors. Three failed earlier runs left drafts `dp4-audit-mx61wqa4`, `-mx61wtol`, `-mx61xa5f` (draft, not public; `draft→archived` answers 409, so they stay). The published course is kept for the phase-2 before/after captures and is archived at the end of R3 (or now, if the owner says so).
- Not checked: the sketches are static HTML — no 200 %, 320, keyboard or contrast checks on them; the home, learning, order and account screens have no sketch (direction in text only, §3). The player "before" is the PL slice capture of 2026-12-01, not a fresh one (the stack has no ready video).
- Questions to the owner: Q0 direction, Q1 home cover, Q2 reviews under a lesson, Q3 «⋯» menu for edit/delete.

## Decisions

- **2026-12-02, owner** («Так, напрям ок» on Q0): the «робочий зошит» direction of [`dp4-direction.md`](../../docs/design-pass/dp4-direction.md) is approved as the basis for slices R0–R3. Closes: dark course hero, grey boxed panels and the 34-step type set as the target look. Check: this line + direction §2. Q1 (home cover), Q2 (reviews under a lesson), Q3 («⋯» menu) remain open; they bind R1 and R2 only.
- **2026-12-02, owner** (asked by the orchestrator session courses-14, choice «Перемкнути цю теку (Recommended)», relayed verbatim): this session switches the shared checkout `/Users/strelia/projects/courses` to branch `dp4-r0-tokens-shell` from `main` and writes there as the one writer; courses-14 writes nothing in the folder until DP4 releases it (branch merged or released explicitly). Closes: a separate worktree for DP4. Check: this line + `git branch --show-current` in the folder.
- **2026-12-02, author:** phone `h1` becomes 32 px (`--text-3xl`) instead of the TYPE slice's ~30 px (owner 2026-11-22, «~30 px h1 … at 390»): +2 px, within that decision's «~». Check: R0 capture at 390 and 320.
- **2026-12-02, author:** R0 does not change the language switcher's pressed fill. A fill-less pressed state needs its own contrast design (WCAG 1.4.11); out of R0. Check: header captures unchanged there.

## R0 — tokens and shell: pre-code checkpoint (2026-12-02)

**Scope and acceptance.** Source: direction §2.1 (tokens), §2.3 rows «Хедер», «Футер», §6 R0. Observable outcome:
- R0-1 `tokens.css` gains the type scale `--text-xs…--text-4xl`, `--leading-*`, `--weight-regular/medium/bold`, `--space-10/12/16`, rhythm roles `--gap-stack/--gap-block/--gap-section`, layout `--page-max` (72rem, = today's `.shell`), `--measure` 42rem, `--rail` 20rem, colours `--color-primary-soft` and `--color-star` (light and dark). New tokens only; no existing token value changes except R0-3.
- R0-2 On the client surface every page `h1` is `--text-3xl` (32 px) and `h2` is `--text-xl` (21 px), unless a screen rule already sets its own size (home hero, lesson heading, outline, availability — those move in R1–R2). Scoped `[data-surface='client']`, so `/admin` and `/teach` keep today's heading sizes.
- R0-3 Client `--radius-control` 12 px → 8 px (`tokens.client.css`). Pill-shaped buttons (`--radius-pill`) are untouched until R1.
- R0-4 Header (wide layout): row 84 → 64 px; the wordmark mark is a flat ink tile (`--color-text` / `--color-background`), no gradient, no glow; primary-nav links lose the grey pill, the current page and hover get a 2 px primary underline; weight 550. «Увійти» stays the one filled control (G0 #3). Compact layout, menu card, container thresholds (68em/24em/16em), DOM and accessible names unchanged.
- R0-5 Footer: one band, hairline top border, no grey fill; brand + tagline left, «Навчання» links right on one row ≥ 768 px, stacked below. DOM, link names and the `footerLearning` landmark unchanged.
- R0-6 Main content block padding `clamp(2rem, 7vw, 5rem)` → `--space-10` top, `--space-16` bottom, so the first screen starts 40 px under the header on all widths.

Non-goals: per-screen font-size literals (34 values) other than the global `h1/h2`; button weights; cards, programme, reviews, player, discussion, outline; home hero; removing `--color-hero-*` / `--color-accent` (still used by home and course until R1); admin/teach; any DOM, route, query or accessible-name change.

**Grilling.** Known: tokens and global rules are shared state (AGENTS.md, plan §1). Assumed (author): no e2e asserts header height, footer layout, `h1` px size or control radius — search below. Alternatives considered: (a) migrate all 34 literals in R0 — rejected, it would touch every screen in one diff and duplicate R1–R3; (b) change global `h1/h2` unscoped — rejected, it would shrink admin `h2` (out of scope). Owner questions needed for R0: none beyond Q0 (answered); Q1–Q3 do not touch R0 files' behaviour.

**Dependencies and writers.** Root `/Users/strelia/projects/courses`, base `main` @ `59d63f57`, branch `dp4-r0-tokens-shell`, one writer (this session). Untracked inventory before code: only `_wip-*.md` review/working notes under `docs/{design-pass,security,discussion,enrollment}/` and `docs/design-pass/_gate-ld/` from other sessions — not inputs of R0, never staged. No predecessor output needed (DP2 merged #127–#130).

**Scoped impact** (direct search, CRG not used: the change is CSS + one TSX file untouched, a CSS graph gives nothing grep does not):
- Files: `frontend/src/app/styles/tokens.css`, `tokens.client.css`, `main.css` (rules `h1`/`h2` l.53–74, `.header-inner` l.88, `.client-wordmark*` l.117–141, `.client-primary-nav*` l.159–172, `.main-content` l.387, `.site-footer`/`.footer-*` l.419–449 and their phone overrides l.2168–2195). `__root.tsx` read, not changed.
- Tests: `grep -rln "footer-grid|footer-brand|client-wordmark|site-footer|header-inner" src e2e` → only `__root.tsx` (no test). Layout assertions that R0 moves: `catalog.spec.ts:151` (decision box bottom ≤ 844 at 390 — R0 only moves it up), `catalog.spec.ts:165–185` desktop/narrow overlap checks, `accessibility.spec.ts:238–247` (admin and sign-out boxes at 200 %, compact header), `ratings.spec.ts:992`, `enrollment.spec.ts:357` (sign-in box), purchase/learning/discussion 44 px checks — heights of controls unchanged by R0.
- Limits: visual regressions on screens whose own rules depend on the global `h1` size (catalog heading, course hero, status pages, account, order) are checked by capture, not by test.

**Planning review.** Global CSS = risky under plan §1 and AGENTS.md: independent plan critique by Codex (`codex exec`, independent_subagent route) on this block before code; findings and verdict recorded below. Post-code: browser evidence (4 viewports + 320 + 200 % + light/dark + keyboard), `interface-review`, ordered `make check` with the owner's consent, independent Codex code review.

**Readiness:** BLOCKED on the plan critique verdict (owner of the next step: this session).

## Prototype step 1 — direction (2026-12-03)

- Brief from courses-14 (owner-approved scope 2026-12-03): static HTML + CSS prototype in `design/prototype/` only; step 1 = design read + catalog, course page and lesson composed, shown to the owner, wait for yes.
- Done: `styles/prototype.css` (tokens light/dark, shell, controls, catalog, course, lesson components, states), `client/catalog.html`, `client/course.html` (guest A7), `learn/lesson.html` (active member), `index.html` (map), `README.md` (design read, tokens, grid, components, checks, not shown, questions P1–P3). Direction carried over from the in-app Q0 «робочий зошит».
- Checked: Playwright Chromium on `file://`, 4 pages × (1440, 1024, 768, 390, 320 light; 1440, 390 dark; 390 and 1440 at 200 %) = 36 renders, 0 horizontal overflow; contrast of every text pair ≥ 4.5:1 computed from the token hex values; Tab order at 1440 with a visible ring on every stop.
- Not checked: forced colours, real screen reader, Safari/Firefox; 1024/768 dark and 200 % at 768. Not done: the other screens and states (step 2), the independent Codex review (after step 2).
- **2026-12-03, owner** (on the 1–5 rating squares): «ну блін ну шо це візьми стилі як в https://ui.shadcn.com/». Applied: shadcn/ui look (New York, zinc) in plain CSS, star rating input; 44 px controls and a 3:1 control edge kept as deliberate deviations (README «Owner feedback»). Re-checked 36 renders: 0 overflow. Closes: the violet palette for the prototype.

## Prototype step 2 — all screens (2026-12-03)

- Owner 2026-12-03: «Так, далі крок 2» (after the shadcn restyle). P2/P3 unanswered → defaults: system font; admin/teach dark-only (README «Step 2»).
- Built with `design/prototype/tools/build.py` (+ `area_*.py`, `src/*.main.html`); committed HTML is the deliverable. Commits: client `6962df53`, learning `6cfd4541`, admin+teach `957a37ba`.
- Checked: 1575 renders (every page × 1440/1024/768 light, 390 dark, 320, 390@200 %, 1440@200 %): 0 overflow, 0 controls < 44 px outside running text; keyboard on 5 pages (sign-in, lesson, users table, create-course dialog, teach workspace): ring on every stop, dialogs make the page inert. Fixed during checks: forced shadcn `nowrap` buttons, grid min-content tracks, table caption widening the page, nested padding at 200 %, dark destructive fill contrast (2.8 → 6.5:1).
- Not checked: Safari/Firefox, screen reader, forced colours beyond the client header.
- Next: independent Codex coverage review (`design/prototype/_wip-review-codex.md`, not committed), fix, show the owner.
- Review round 1 (Codex, `design/prototype/_wip-review-codex.md`, local): 53 findings (44 major) — rules fixed (native modal dialogs, no field names, headings on loading, prototype-bar targets/focus, upload focus, aria-sort, progress labels, language switch), invented instructor tools removed, copy fixed, journeys wired, «Усі повідомлення» state per screen with all remaining copy (`tools/msgs.py`). Commits `230e31b0`, `a7240742`.
- Review round 2 (`_wip-review-codex-r2.md`, local): 17 resolved, 35 partly, 1 not resolved + new major N01 (closed native dialog stayed visible) — N01 fixed (`dialog:not([open]) { display: none }`, verified: Esc → closed, display none), R01 bar link width fixed, player idle/+10/up-next-cancelled and catalog sorted variants added. The remaining «partly» items ask for more separate files per visual variant (each error/pending/edge combination, populated filtered/paged admin lists, every ASR/transcript/audio branch); the copy for all of them is already on the message sheets. Question to the owner: is that level of detail needed for the prototype?
- **2026-12-04, owner:** «Так, деталізуй» — every round-2 «partly»/«not resolved» item gets its own visible variant file, live link or wired outcome. Shared generator changes by this session: compact header menu and admin/teach drawer are native modal dialogs with «Закрити меню» (SCREENS.md §3 «MenuCard»); `shell_state` for «Виходимо…» and the sign-out toast; auto-open dialogs restore focus to `[data-opens-dialog]` on close; message-sheet kinds `pending-secondary`/`pending-danger`/`announce`. Checked: menu/drawer at 390 open and close back to the trigger, hidden at 1440; dialog Esc → closed, `display: none`. Variants delegated to 4 agents by area (client, learn, admin A, admin B + teach), progress in `design/prototype/_wip-r3-*.md` (local). Next: collect, full render check, Codex round 3.
