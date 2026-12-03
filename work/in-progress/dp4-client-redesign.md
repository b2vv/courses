# DP4 — client redesign by a Fable agent

Index row: [`work/tasks.md`](../tasks.md) DP4. Owner request 2026-11-30: the design is 70–80 % done; write a brief and run a Fable agent for a redesign, as a separate task.
Brief: [`docs/design-pass/redesign-brief.md`](../../docs/design-pass/redesign-brief.md).
Depends on: DP2 §19 slices merged (same files, one writer).
Status: **R0 — code done, in review** (2026-12-03). Code review round 1 (`_wip-review-dp4-r0-code.md`) and round 2 (`-r2.md`): CHANGES REQUIRED; real code defects found and fixed (forced-colors double border, nav ring gap, catalog title vs search overlap); evidence extended (`docs/design-pass/evidence/DP4-R0.md`). Next action: owner answers Q6–Q8 (focus-ring criterion, programme residue at 390/200 %, consent to the ordered `make check`), then the gate, then code review round 3. Q1–Q3 still open (they bind R1/R2, not R0). Owner: the repository owner.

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
- **2026-12-03, owner** (Q5, «Так, 32 px»): client page `h1` is 32 px and `h2` 21 px at every width, including 1440 (71.2 → 32, card titles 25.44 → 21); this supersedes the TYPE slice's desktop ±2 px band (plan §9/§12, 2026-11-22) for client headings. The course `h1` gets 40 px in R1. Closes: keeping display-size page headings on desktop. Check: R0 heading table at 1440.
- **2026-12-03, owner** (Q4, «Правило в R0, решта в R1»): R0 adds `.course-detail .course-program { grid-template-columns: minmax(0, 1fr) }`, which clears the programme overflow at 390/200 % (measured with an injected rule: 413 → 390, 0 elements); the 320/200 % residue (372 px, the nested lesson list) is closed by the R1 programme rebuild. Closes: shipping R0 with the 390/200 % overflow. Check: R0 overflow rows + R1 acceptance item «programme fits at 320/200 %».
- **2026-12-03, owner** (Q6 «Так, в межах екрана»): R0 focus rings must be inside the viewport and not clipped; «inside the shell» is dropped. Check: `DP4-R0.md` R0-5.
- **2026-12-03, owner** (Q7 «Віддати в R1»): at 390/200 % the in-card overflow of the long lesson word and the stranded «·» separator join the R1 programme rebuild with the 320/200 % residue. Check: R1 acceptance item «programme fits at 320/200 % and 390/200 % inside its card».
- **2026-12-03, owner** (Q8 «Так, запускай»): ordered `make check` on the R0 branch now, with the two published audit courses archived before and republished after. Check: gate log + course status before/after.
- **2026-12-03, author:** the R0 focus-ring criterion «inside the shell» becomes «inside the viewport, not clipped» (R0 code review DP4-R0-02). Measured: 24 of 30 footer link rings were already past the shell edge before R0, as is every shell-edge link; after R0 all are inside the viewport. Closes: padding the footer nav. Check: `docs/design-pass/evidence/DP4-R0.md` R0-5 and `DP4-R0-data/extra-*.json`.
- **2026-12-02, author:** phone `h1` becomes 32 px (`--text-3xl`) instead of the TYPE slice's ~30 px (owner 2026-11-22, «~30 px h1 … at 390»): +2 px, within that decision's «~». Check: R0 capture at 390 and 320.
- **2026-12-03, author:** spacing roles (`--gap-*`), layout tokens (`--page-max`, `--measure`, `--rail`), `--color-primary-soft`/`--color-star` and the rail layout move from R0 (direction §6 put tokens in R0) to R1, where they get their first consumers (course page). Closes: defining them unused in R0. Check: on the R0 branch `rg -n -e "--gap-" -e "--page-max" -e "--measure" -e "--rail" -e "--color-primary-soft" -e "--color-star" frontend/src` → 0 matches (baseline on `main` @ `64c7d030`: 0).
- **2026-12-02, author:** R0 does not change the language switcher's pressed fill. A fill-less pressed state needs its own contrast design (WCAG 1.4.11); out of R0. Check: header captures unchanged there.

## R0 — tokens and shell: pre-code checkpoint (2026-12-03, revision 7)

Revision 6 got `VERDICT: CHANGES REQUIRED` in round 6 (`_wip-review-dp4-r0-plan-r6.md`): R4-07 resolved, R4-03 still asked for the Ready-video fixture — now created (revision 7). Revision 5 got `VERDICT: CHANGES REQUIRED` in round 5 (`_wip-review-dp4-r0-plan-r5.md`): 7 of 8 round-4 findings resolved; R4-03 major (transcript fixture) and R4-07 minor (footer wordmark weight) remained — both closed in revision 6. Revision 4 got `VERDICT: CHANGES REQUIRED` in round 4 (`_wip-review-dp4-r0-plan-r4.md`): 0 blocker, 6 major, 2 minor, all about evidence, none about the design; dispositions in «R0 critique round 4». Revision 3 got `VERDICT: CHANGES REQUIRED` in round 3 (`_wip-review-dp4-r0-plan-r3.md`): 1 blocker, 5 major, 2 minor; dispositions in «R0 critique round 3». Revision 2 got `VERDICT: CHANGES REQUIRED` in round 2 (working file `docs/design-pass/_wip-review-dp4-r0-plan-r2.md`): 1 blocker, 4 major, 2 minor; dispositions in «R0 critique round 2». Revision 1 got `VERDICT: CHANGES REQUIRED` from the independent plan critique (Codex, `codex exec --approve-for-me`, brief `scratchpad/dp4/r0-plan-critique-brief.md`, working file `docs/design-pass/_wip-review-dp4-r0-plan.md`, local only): 2 blocker, 6 major, 3 minor. Dispositions are in «R0 critique round 1» below; this revision is the plan that answers them.

**Scope and acceptance.** Source: direction §2.1, §2.3 rows «Хедер», «Футер», §6 R0. All px figures are at a 16 px root and 100 % text; 200 % and 320 px are checked separately (below).
- **R0-1 Type tokens.** `tokens.css` gains the scale `--text-xs .75rem`, `--text-sm .875rem`, `--text-md 1rem`, `--text-lg 1.125rem`, `--text-xl 1.3125rem`, `--text-2xl 1.625rem`, `--text-3xl 2rem`, `--text-4xl 2.5rem` and `--weight-regular 400`, `--weight-medium 550`, `--weight-bold 700`. R0 consumers: `--text-3xl` (client `h1`), `--text-xl` (client `h2`), `--text-sm` and `--weight-medium` (primary nav, footer), `--text-lg` and `--weight-bold` (wordmark text). First consumers of the remaining steps, named so none is a speculative token: `--text-4xl` course `h1` (R1), `--text-xs` chips (R1), `--text-md` and `--weight-regular` body text (R1); secondary buttons reuse `--weight-medium` (R1), `--text-2xl` lesson `h1` on phones (R2). They are defined in R0 because the scale is one contract; a step whose named consumer is dropped is removed in that slice. No spacing-role, layout (`--page-max/--measure/--rail`) or colour tokens in R0: they arrive with their first consumer in R1 (UC-01). `.shell` stays as is: `min(72rem, 100% − 3rem)`, and `calc(100% − 2rem)` under `max-width: 40rem` (main.css:75–77, 656–659); the direction's 75rem page width is decided in R1 with the rail layout (LG-03).
- **R0-2 Client headings.** After the bare `h1`/`h2` defaults in `main.css` (l.53–74): `:where([data-surface='client']) h1 { font-size: var(--text-3xl) }` and `:where([data-surface='client']) h2 { font-size: var(--text-xl) }` — font-size only; line-height, tracking, weight and margins stay. Specificity (0,0,1) ties the bare default and wins only by order, so every class-qualified heading rule (`.ui-dialog h2`, `.ui-state h2` in `tokens.css`; `.home-hero h1`, `.availability h2`, `.lesson-heading h1`, `.course-outline-heading h2`, `.ui-menu-card-head h2` …) keeps its own size (EC-01). Scope: descendants of `.app-shell[data-surface='client']` only. React Aria portals (the menu card) and root status pages rendered outside that shell keep the global scale; `/admin` and `/teach` (`data-surface='admin'`) unchanged (EC-02).
- **R0-3 Client control radius.** `tokens.client.css` `--radius-control: var(--radius-panel)` (12 px) → `0.5rem` (8 px), in-shell only. The menu card portal stays on the root 6 px radius, as today (EC-02). `--radius-pill` users (catalog card buttons) untouched until R1.
- **R0-4 Header.** Wide layout: `.header-inner` `min-height` 5.25rem → 4rem (a minimum; the row may grow when it wraps). Wordmark text: wide `.client-wordmark` 1.3rem/750 → `font-size: var(--text-lg)` (18 px), weight `--weight-bold` (700); compact `.client-wordmark` keeps its own 1.125rem (18 px, main.css:253–257). Wordmark mark at **all** widths: flat tile, `background: var(--color-text)`, `color: var(--color-background)`, no gradient, no shadow, no tinted border; compact keeps its own size (2.25rem) and every G0 geometry/behaviour: the 68em/24em/16em container thresholds, one visible navigation layout, the menu card (32 px inset, Escape, focus return), header ≤ 80 px at 390 and ≤ 120 px at 390/200 % (LG-02). Primary nav links: no grey fill; separate `font-size: var(--text-sm)` and `font-weight: var(--weight-medium)` (computed 14 px / 550 at a 16 px root; min height stays 44 px). Two different mechanisms so they cannot collapse into one under colour remapping (R2-01): the **current page** has `border-block-end: 2px solid var(--color-primary)` (other links reserve `2px solid transparent`), and in `@media (forced-colors: active)` that border is `Highlight`; **hover** is `text-decoration: underline` only, no border. Current + hover shows both; the current link stays the only one with a border while another is hovered. The global 3 px focus outline (main.css:40–46) stays. «Увійти» stays the only filled primary action in the header (G0 #3); the language switcher's pressed fill is a state indicator and is unchanged.
- **R0-5 Footer.** Content exactly as G0 (brand wordmark, tagline, the «Навчання» heading and the guest/member links; no ©; DOM, names and the `footerLearning` landmark unchanged). Typography: `.site-footer` font-size 0.9rem → `var(--text-sm)` (14 px), link weight `--weight-medium` (550); the footer wordmark (shared `.wordmark`, 1.5rem/750, main.css:95–113) scoped as `.site-footer .wordmark` → `font-size: var(--text-lg)`, `font-weight: var(--weight-bold)` and its mark `.site-footer .wordmark > span[aria-hidden]` → the same flat ink tile; admin wordmarks untouched. Layout: grey fill removed, hairline top border, block padding `var(--space-6)`; `.footer-grid` becomes `display:flex; flex-wrap:wrap; justify-content:space-between; gap`, both groups `flex: 0 1 auto; min-inline-size: 0` so each can shrink to the shell. Inside `.footer-links` (heading + links are siblings in one `nav`, __root.tsx:423–427) the nav is also a wrapping flex row: heading first, then the links; items wrap to further lines when the group is narrow, DOM and reading order unchanged (R2-02). The footer overrides at main.css:2168–2193 (`max-width: 52rem` and `30rem`) are removed. Acceptance: one band (brand and links on one line) at 1440/1024/768 normal text; at 390, 320, 768/200 % and 320/200 % both groups, all link texts and their focus outlines inside the shell, document width ≤ viewport + 1 px, links ≥ 44 px high; guest and student, UA and EN.
- **R0-6 Programme reflow** (owner Q4): `.course-detail .course-program { grid-template-columns: minmax(0, 1fr) }` (main.css:1866), see «Named residual».
- ~~R0-7 main padding~~ — dropped from R0 (LG-01): the home hero cancels `.main-content` padding with a negative margin (main.css:387–390, 1962–1975), so the inset and the hero offset move together in R1 with the home.

Non-goals: per-screen font-size literals (34 distinct matching value strings across the three files: `grep -ohE "font-size:[^;]+" main.css tokens.css tokens.client.css | sort -u | wc -l` in `frontend/src/app/styles` @ `59d63f57`) other than the client `h1/h2` defaults; button weights; cards, programme, reviews, player, discussion, outline, home hero; `--color-hero-*`/`--color-accent` removal; menu card and language switcher paint; admin/teach; any DOM, route, query or accessible-name change.

**Grilling.** Owner decisions used: Q0 (direction), G0 #3, TYPE 2026-11-22 (phone h1 ~30 px → 32 px, author decision above). Answers to the critic's questions: LG-02 — the flat ink mark is intended at all widths; compact keeps geometry and behaviour, not paint. LG-03 — 72rem is the current shell, unchanged in R0; 75rem is an R1 decision. EC-02 — root status pages outside the client shell keep the global scale (no URL-based exception). Alternatives rejected: migrating all 34 literals in R0; an unscoped heading change (would shrink admin `h2`).

**Dependencies and writers.** Root `/Users/strelia/projects/courses`, branch `dp4-r0-tokens-shell` from `main` @ `64c7d030`, one writer (this session) by the owner's decision above; courses-14 does not write here meanwhile. Untracked before code: only other sessions' `_wip-*.md` notes and `docs/design-pass/_gate-ld/`, never staged.

**Scoped impact** (direct search; CRG not used — CSS selectors are not in the code graph):
- Files: `tokens.css` (new tokens), `tokens.client.css` (radius), `main.css` (after l.74 client headings; `.header-inner` l.88; `.client-wordmark*` l.117–141; `.client-primary-nav*` l.159–172; `.site-footer`/`.footer-*` l.419–449; footer overrides l.2168–2193). `__root.tsx` unchanged.
- Selectors: `rg -n --fixed-strings -e footer-grid -e footer-brand -e client-wordmark -e site-footer -e header-inner frontend/src frontend/e2e` → `main.css`, `__root.tsx`; zero e2e matches (a selector count only).
- Geometry the change can move, carried forward as checks (AI-01): guest 390×844 decision box bottom ≤ 844 and sign-in limits (`catalog.spec.ts:139–152`, `enrollment.spec.ts:342–359`); CC-3/4/8 predicates — desktop overlap, first-card and decision-box viewport bottoms, card widths/row count, catalog label baseline, the three title rects at 1920, narrow/200 % containment (`catalog.spec.ts:237–348`); compact client menu for an admin viewer at 200 % (`accessibility.spec.ts:232–282`). Source arithmetic only (not evidence): at 390 the compact header keeps its 64 px minimum + 1 px border (equal height is a check), course `h1` 30 → 32 px at line-height 1.03 = +2.06 px per unchanged line at 100 %, +4.12 at 200 %, before re-wrapping. Browser before/after values decide; the existing assertions (incl. the exact three title rects at 1920, `catalog.spec.ts:165–169, 323–337`) stay unchanged. The navigation landmark lookup in `route-guards.spec.ts:153–158` uses the named header landmark, unaffected by R0 paint.
- Not covered by tests, covered by capture: heading sizes on catalog, course, status, account, order, learn pages.

**Verification plan (per outcome).** Computed-style checks in the browser (Playwright, Kiri stack, a frontend image built from this branch) with before/after values recorded in `docs/design-pass/evidence/DP4-R0.md`. Heading rows, each with its expected winner (R2-03):
| Route / state (fixture) | Heading | Winner → expected at 1440, 16 px root |
|---|---|---|
| `/courses` guest | page `h1` «Каталог курсів» | client default → 32 px (before 71.2) |
| `/courses` guest | card title `h2.course-cover-title` (CatalogView.tsx:183) | client default → 21 px (before 25.44); only size, card layout untouched |
| `/courses/dp4-audit-mx61xdyc` guest | `h1` course title; `h2` «Про курс», «Програма курсу», «Відгуки» | client default → 32 / 21 px |
| same, decision box | `.availability h2` | own rule 1.15rem → 18.4 px, unchanged |
| `/courses/no-such-course-dp4` (course 404, CatalogStates, inside the shell) | `h1` | client default → 32 px |
| `/no-such-page-dp4` (unmatched URL: root NotFound rendered by the shell's `Outlet`, R3-02) | StatusPage `h1` | client default → 32 px (`.status-page h1` sets margin only) |
| course pending (`courses.$slug.tsx:48–51`, delayed request as `catalog.spec.ts:564–607`) | loading status, no `h1` | no heading; status text and focus contained at 320/200 % |
| course load failure (handled failure fixture, `catalog.spec.ts:564–607`) | StatusPage `h1` (CatalogStates.tsx:23–50) | client default → 32 px (64 px at 200 %); retry = same-address reload, action bounds and focus at 320/200 %, light and dark |
| student on `/admin/courses` (client-shell not-found, `route-guards.spec.ts:55–67`) | StatusPage `h1` | 32 px |
| root error boundary replacing Layout (outside the shell) | StatusPage `h1` | global scale, unchanged — claim limited to the CSS winner (`:where` scope needs the shell ancestor); NOT_TESTED live, no way to induce it |
| `/login` guest, password step / two-factor step | `h1`; two-factor `h2` (LoginView.tsx:58–63) | 32 px; 21 px (two-factor only if reachable with a 2FA test account, else NOT_TESTED) |
| `/settings/account` student | `h1`; three section `h2` | 32 / 21 px |
| `/learn` student | `h1` | 32 px |
| `/orders/<id>` one state | `h1` | 32 px |
| lesson `/learn/dp4-audit-mx61xdyc/83245626-…` (document lesson, no video) student | lesson `h1` (`.lesson-heading h1`), outline `h2` | own rules, unchanged |
| same | «Матеріали уроку», «Обговорення» `h2` (mounted: published document, discussion) | 21 px |
| `/learn/dp4-audit-mx61xdyc/83245626-…` student, after the fixture got Ready media and a Ukrainian transcript on 2026-12-03 through the editor upload and `PUT /admin/lessons/{id}/transcript` (the production path of `transcript.spec.ts:250–331`; mint 201, state `ready`, transcript 200) | player «Відео уроку» `h2` (`#lesson-player-title`, LessonPlayer.tsx:949), transcript `h2` (`#transcript-heading`) | 21 px each (no class-qualified font-size: only `.transcript-header h2 { margin: 0 }`, main.css:3476–3478). NOT_TESTED per heading only if that heading does not mount, with the reason |
| `/orders/<id>` for the student, one existing order state (created through the WayForPay stub if none) | `h1` | 32 px; captured |
| `/` guest | home hero `h1` (own clamp) | unchanged |
| `/admin` (admin): the draft-row «Видалити» dialog (CourseListView.tsx:291–318), cancelled; `/teach/courses/<owned course>` (instructor) with an enrolled student: the «Поскаржитися» report dialog (CourseRoster.tsx:121–125, ReportDialog.tsx:65–79), not submitted — block is a direct action and is never pressed | page `h1`, portal `h2`, one portal button: font-size, colour, background, border-radius | equal to before |
| admin workspace sign-out (top-bar button, `use-sign-out.ts:13–27`: `navigate({to:'/courses'})`, no reload), in a disposable browser session | `body[data-surface]` removed by the layout effect (__root.tsx:193–208); sentinel **survives**; then compact guest menu: `h2`, button radius, palette | 18 px, 6 px (in-shell button 8 px), client palette; light, system dark, explicit dark |
| admin → client via the real «До сайту» link, then client menu open | menu `h2`, menu button radius, palette | every surface crossing is a full document load by contract (`aria-router.ts:40–41`, `AdminShell.tsx` `reloadDocument`, C3b R2); a `window` sentinel proves the reload (sentinel disappears); then 18 px (main.css:322–326), 6 px, client palette; light, dark, system-dark and explicit theme. Link crossings reload; sign-out is the one same-document crossing and has its own row (R4-05) |
Status pages keep their retry actions, containment and focus at 320/200 %.

Shell transition checks (R3-04), guest and student, UA and EN: the container queries are inclusive `max-width`, so at a 16 px root: 1088 compact / 1089 wide (68em); guest «Увійти» beside «Меню» 384 hidden / 385 visible (24em), plus 390 as the G0 regression (G0.md:84–103) and hidden at 390/200 %; wordmark text at a 32 px root 512 hidden / 513 visible (16em), plus the compact 390/200 % glyph and focus; each: exactly one visible navigation layout, compact row one line, controls ≥ 44 px, keyboard order as G0. Forced colors (Chromium `forcedColors: 'active'`): the wordmark glyph distinguishable from its tile and the tile from the header (border or system colours if needed, as main.css:3827–3846), and, on signed-in `/courses` at a wide viewport with «Моє навчання» as the other link: exactly one current border, an underline only on the hovered link, a visible focus outline on the focused other link. Compact: the menu behaviour and the glyph are checked separately.

Captures (R3-03), per plan.md:69–75 and direction §6: before/after at 390×844, 768×1024, 1024×768, 1440×900, light and dark, 200 % at 390 and 1440, 320 px, keyboard walk — for `/courses`, `/courses/<slug>`, `/learn`, `/settings/account`, the lesson and `/admin`; the footer row also at 1024 normal text; with computed sizes and weights (incl. the footer wordmark 700), widths and link/focus containment recorded next to the screenshots. `--radius-control` on an in-shell button vs the menu-card button; header height 1440/1024/768/390 and 390/200 %; nav current/hover/focus in light, dark, forced colors; footer at 1440, 768, 767, 390, 320, 768/200 %, 320/200 % for guest and student; geometry predicates above. Then `interface-review`, ordered `make check` (owner's consent), independent Codex code review.

**Named residual (R2-05, R3-06).** Build: live stack image from `main` before R0 (frontend image of 2026-12-02); revision of R0 evidence pinned by the branch HEAD. Guest, UA, `/courses/dp4-audit-mx61xdyc`, `html{font-size:200%}`, measured 2026-12-03:
| Viewport | Document width | Overflowing elements | With `.course-detail .course-program{grid-template-columns:minmax(0,1fr)}` injected |
|---|---|---|---|
| 390 | 413 | 3 module rows (`.course-program > li`, right 413) | 390, 0 elements |
| 320 | 413 | 19 (rows, `h3`, nested `ol`, lesson `li`, `.course-preview-link`) | 372, 1 element — the nested lesson list: 2 × 24 px `ol` indent + the `inline-flex` preview link's min-content (251 px) |
Mechanism: the grid has no `minmax(0,1fr)` track (main.css:1866–1877), so a row takes the min-content of its widest descendant (the `h3`/nested `ol`, 299 px scroll width). Not caused by R0; the CC fixture does not reach it. Disposition (owner Q4, 2026-12-03): **R0-6** adds the `minmax(0, 1fr)` track. Before/after are pinned to revisions: before = a frontend image built by this session from the R0 branch before any code commit (its `frontend/` equals `main` @ `64c7d030`; `git diff --stat 85137021 64c7d030 -- frontend` → empty), recorded with its image ID; the live image measured on 2026-12-03 (`3721837f…`, created 2026-12-02T10:14Z, before `cad6174e` was committed at 11:17Z, so its source revision is unknown) is only the discovery sample, not the baseline; after = this branch's HEAD image. The measuring query (all `body *` with right edge > viewport + 1, plus the nested lesson list, the preview link, its text range and its focus outline box) and its output go into `evidence/DP4-R0.md`. Acceptance: at 390/200 % zero overflowing elements and document width ≤ 391 px; at 320/200 % the only exception is that course's nested lesson list (right edge ≤ 372 px), any clipping inside it reported; shell, footer, headings and unrelated actions fit independently; every other footer fixture ≤ 321 px at 320/200 % (R1 closes the exception, acceptance item «programme fits at 320/200 %»); shell and headings are measured independently and must fit; both CC scroll assertions (`catalog.spec.ts:198–205, 339–348`), the dark 390/200 % overflow scan (`accessibility.spec.ts:169–189`) and the admin-viewer menu check (`accessibility.spec.ts:232–282`) stay.

**Planning review.** Round 7 (Codex), scoped to R4-03 only.

**Readiness:** **READY** (2026-12-03). Round 7 (Codex, `_wip-review-dp4-r0-plan-r7.md`): `VERDICT: ACCEPTED`, no blocker or major open; Q4, Q5 answered by the owner. Scope of READY: R0 as written in revision 7 only. Owner of the next step: this session.

**Paused 2026-12-02 by the owner** («поки зроби паузу»); **resumed 2026-12-03** («continue»). Round-2 critique was started and stopped before a verdict (partial working file `docs/design-pass/_wip-review-dp4-r0-plan-r2.md`, if any, is not a verdict). Before-measurements taken on the live stack (main image): `scratchpad/dp4/measure-before.json` — e.g. client `h1` 71.2 px at 1440, header 85 px wide / 65 px compact, and 390 px at 200 % text already overflows on the course page — see «Named residual» below. (Historical: the pending action then was to rerun round 2; done 2026-12-03.) Checkout state: branch `dp4-r0-tokens-shell` @ `64c7d030`, this record edited (uncommitted); no product code.

## R0 critique round 1 — dispositions

| Finding | Sev | Disposition |
|---|---|---|
| LG-01 home hero offset | blocker | accepted: main padding (then R0-6, now R0-7) dropped, moves to R1 with the home |
| EC-01 heading specificity | blocker | accepted: `:where()` zero-specificity defaults after the bare rules, font-size only |
| LG-02 compact paint vs geometry | major | accepted: flat mark at all widths, compact geometry/behaviour listed |
| LG-03 72/75rem, footer content | major | accepted: no width token in R0; G0 footer content kept |
| EC-02 portal and status scope | major | accepted: shell-only scope stated; menu card radius split kept; admin/teach and status checks listed |
| EC-03 footer breakpoints | major | accepted: overrides removed, flex wrap, 767/768 and 200 % checks |
| EC-04 nav state in forced colors | major | accepted: 2 px border, current ≠ hover, focus outline kept |
| AI-01 fold guarantee | major | accepted: prediction replaced by measured geometry and carried predicates |
| UC-01 unused tokens | minor | accepted: only the type scale and weights, with consumers |
| AI-02 grep and test scope | minor | accepted: fixed-string search, tests described by actual scope |
| AI-03 values and criteria | minor | accepted: values listed, verification per outcome |

## R0 critique round 2 — dispositions

| Finding | Sev | Disposition |
|---|---|---|
| R2-01 current vs hover in forced colors | blocker | accepted: current = border (`Highlight` in forced colors), hover = text underline only |
| R2-02 footer links do not reflow | major | accepted: nav itself a wrapping flex row, groups shrink, acceptance per viewport/state/locale |
| R2-03 verification misses headings and portal transition | major | accepted: route/state table with expected winners, admin→client menu check |
| R2-04 invalid `font` shorthand | major | accepted: separate `font-size` / `font-weight` |
| R2-05 390/200 % baseline | major | accepted: offending element and mechanism measured, named residual for R1, no-growth bound |
| R2-06 tokens without consumers | minor | accepted: first consumer named per step |
| R2-07 loose numbers | minor | accepted: command for 34, line-height arithmetic marked as non-evidence |

## R0 critique round 3 — dispositions

| Finding | Sev | Disposition |
|---|---|---|
| R3-01 desktop type vs TYPE-1 band | blocker | resolved by the owner (Q5, 2026-12-03): 32 px supersedes the TYPE desktop band |
| R3-02 root 404 row | major | accepted: unmatched URL renders inside the shell (32 px); root error boundary outside (global, NOT_TESTED live) |
| R3-03 executable checks | major | accepted: exact heading/route/winner table, capture matrix |
| R3-04 transition edges | major | accepted: 68em/24em/16em brackets, forced-colors wordmark and single current cue |
| R3-05 portal cleanup | major | accepted with a mechanism: every surface crossing reloads the document (C3b R2), proved by a sentinel; no same-document crossing to test |
| R3-06 element-level residual | major | measured element by element; owner Q4: track fix in R0 (R0-6), 320/200 % residue to R1 |
| R3-07 weight consumers | minor | accepted |
| R3-08 source claims | minor | accepted: `.shell` both rules, `rg -e` patterns with baseline, wording |

## R0 critique round 4 — dispositions

| Finding | Sev | Disposition |
|---|---|---|
| R4-01 status error and permission paths | major | accepted: course pending, course failure, student on `/admin/courses` rows |
| R4-02 teach dialog cannot open | major | accepted: admin draft Delete dialog (cancelled), teach report dialog (not submitted); block never pressed |
| R4-03 lesson fixture lacks video | major | accepted: document lesson for mounted headings; ready-video lesson from the playback fixture path or NOT_TESTED with prerequisite; order row named |
| R4-04 header brackets off by one | major | accepted: 1088/1089, 384/385, 512/513 at 32 px root; current/hover/focus fixture named |
| R4-05 sign-out is a same-document crossing | major | accepted: its own row in a disposable session, sentinel survives, body scope removed |
| R4-06 residual verifiability | major | accepted: revisions pinned, query and output in evidence, exception localized, other fixtures ≤ 321 px |
| R4-07 wordmark/footer metrics | minor | accepted: selectors and computed values |
| R4-08 stale resume pointer | minor | accepted: pause note historical; `work/tasks.md` DP4 row aligned |

## R0 code review — state (2026-12-03)

| Round | Verdict | Code defects found → fixed | Evidence findings |
|---|---|---|---|
| 1 | CHANGES REQUIRED (1 blocker, 3 major, 1 minor) | R0-05 nav ring touched the current border → `gap: var(--space-2)` (`e1d9f5ea`); during capture: forced colors painted the transparent reserve border on every link → padding reserve, border only on the current link (`0c09e0ac`) | R0-01/03/04 closed by `DP4-R0-data/extra-*.json`, `pending-*.json`, order fixture; R0-02 → owner Q6 |
| 2 | CHANGES REQUIRED (1 blocker, 5 major, 2 minor) | R0-06 catalog title no longer overlapped the search field (CC-3) → desktop title offset (`c138de1f`), overlap measured at 1024/1440/1920 | R0-07 document heading measured on lesson 1.2; R0-08 separator + in-card word overflow at 390/200 % → owner Q7; R0-09 provenance map and precise wording in the evidence file; remaining CC/e2e predicates → the ordered gate |

Owner questions:
- **Q6** focus-ring criterion «inside the viewport, not clipped» instead of «inside the shell» (24 of 30 footer rings were already past the shell before R0, as is every shell-edge link).
- **Q7** programme at 390/200 %: the page no longer scrolls sideways, but inside the module card the long word «небуферизовані» runs past the card edge and the «·» separator stands on its own line — leave both to the R1 programme rebuild (with the 320/200 % residue)?
- **Q8** consent to run the ordered `make check` on this branch. Before it: archive the two published audit courses (`dp4-audit-mx61xdyc`, `dp4-audit-order-mx7cn3ay`) so they do not change globally counted published courses (AGENTS.md «Decisions»); republish them after the gate for R1/R2.
