# DP2 — design-pass per-screen slices

| | |
|---|---|
| Index row | [`work/tasks.md`](../tasks.md) DP2 |
| Plan | [`docs/design-pass/plan.md`](../../docs/design-pass/plan.md) §5 (order), §9 (decisions), §19 (current slices) |
| Status | in progress |

## Done
AUTH #115, D5+TYPE #117, G0 #118, G0b #119, C2/C2b #120, C3 #122, C3b #123, ACCT #124 (details in the index row and `docs/design-pass/evidence/`).

## Current: §19 — slices LD, PL, CC (owner 2026-11-30, «fix all»)
- Audits: `evidence/L-audit.md` (L1–L15), `evidence/CD-desktop-audit.md` (CD1–CD16), owner answers recorded in both.
- Plan §19 **ACCEPTED** at rev 42 (`d00e8b2c`, 2026-12-01): independent Codex critique 0 findings, defense 5/5 DEFENDED, after 41 BLOCKED rounds (owner: «Ще кола до ACCEPTED», «ганяй до ACCEPTED»). Late rounds hardened LD cache behaviour: LD-P pagination after a write, LD-O deletion overlay, LD-W no queued writes, LD-V viewer-scoped discussion cache, `isOwn` on the learning review list; CC-1 preview entry via `?preview=<N>&rev=<updatedAt>` with a recovery page (R21 kept). Review logs `docs/design-pass/_wip-review-dp19-*.md` (local, not committed).
- Order of PRs: LD (lesson, discussion with a rethought comment form, reviews, My learning, order) → PL (player look) → CC (catalog, course page, spacing).
- Audit fixtures live in the local stack (plan §9, 2026-11-30); removed after the slices are rechecked.

## LD implementation (branch `design-pass-ld`, 2026-12-01)
- Owner: «Так, починай LD». Code via Codex in six sub-slices, each committed on the branch: LD-a backend and contract (`4d4bddef`), LD-b order and My learning (`bc3944b9`), LD-c lesson layout (`f6b7e0d8`), LD-c2 seek channel (`0fe8b686`), LD-d discussion (`60ee21d5`, helper `2b8d8e69`), LD-e reviews (`a007a886`), fix `804436e5` (a second `role="status"` on a course page without reviews broke two unit tests).
- Checked on `804436e5`: frontend format, lint, typecheck, rstest 1724/1724; backend `go vet`, `go test ./...` (non-integration).
- Not checked: Postgres integration tests added in LD-a (not run), e2e (specs updated, not run), browser pass at four viewports, ordered `make check` (needs the owner's consent).

- Browser pass (2026-12-01, local stack built from the branch): `docs/design-pass/evidence/LD.md`. Found and fixed the /learn tab title on client-side navigation (`5fb72f67`). Seen a pre-existing defect outside LD: a non-member on a paid lesson gets «Could not load reviews» (403 on the learning review list; same on `main`).
- Independent Codex code review: round 1 BLOCK (2 major: a stale pending GET hid a published comment; reply-edit focus lost the parent fallback; 4 minor test gaps) → fixed `e2d6cc23`; round 2 BLOCK (2 minor) → offline form tests `c4491125`; round 3 BLOCK (1 minor, evidence of locked and email-gate states) → `37854bac`; **round 4 PASS** at `37854bac` (no findings). Logs `docs/design-pass/_wip-review-ld-code*.md` (local).
- Checked on `c4491125`: rstest 1736/1736, lint, typecheck, format; `go test ./...`.
- Not checked: ordered `make check` (Postgres integration, e2e), 200 % text in the browser, contrast measurement.

- Ordered `make check` (owner: «Так, запускай», 2026-12-01, Kiri, `local-runtime.override.json`):
  - round 1 at `3a1abfe8`: all steps green up to e2e; e2e 14 failed / 51 did not run / 121 passed. One product defect: the outline `nav` inherited a wrapping flex layout, rows 551 px short of the panel at 1024 (L-audit #10). Thirteen test defects, eight of them a cascade from a new test (ratings LD-11 (и)) that signed in over the shared stored student session. Fixed `871d3b78`.
  - round 2 at `871d3b78`: e2e 1 failed (subtitles E10, strict mode: the LD-1 «Наступний урок → <title>» link shares the outline link's name) / 41 did not run / 144 passed. Class scanned: only `subtitles.spec.ts` had unscoped lesson-link lookups; scoped to the outline `f6bc59f1`.
  - **round 3 at `f6bc59f1`: GATE_EXIT=0, e2e 186 passed** (25.3 min).
- Not checked: 200 % text in the browser, contrast measurement.

- **Merged** as PR #126, squash `6a55790e` (owner: «Merge», 2026-12-01).

### PL (player look, §19.3) — branch `design-pass-pl`
- Code `34c24bad` (Codex): controls inside the dark frame, time row above, 44×44 icon controls, 72 px play overlay. Test `PL states` `412fbe8f`: six states, sizes, background, focus geometry.
- Owner 2026-12-01: «Вирівняти праворуч» — phone tools row right-aligned.
- Independent Codex code review: R1 BLOCK (seek rail played/empty 1.05:1; missing 320 px @ 200 % focus check; buffering not proven; fullscreen could skip; heartbeat unroute) → fixed `76c1b095` → **R2 PASS**; R2 minor (contrast helper ignored alpha) fixed `2617605c`.
- Ordered `make check` (owner: «Запускати ordered make check для PL», 2026-12-02, Kiri) on `2617605c`: **GATE_EXIT=0**, unit 1736, e2e 187 passed (25.0 min).
- Evidence `docs/design-pass/evidence/PL.md`. Not checked: volume slider fill contrast (slider kept as is by PL-3).

- **Merged** as PR #127, squash `4845f8fd` (owner: «Yes» to merge, 2026-12-02).

### CC (catalog and course page, §19.4) — branch `design-pass-cc`
- Owner 2026-12-02: «Fix comment, next slice CC» (SRV1 done first, #128).
- CC-a (CC-2…CC-8, visual) `c2620316` (Codex): section spacing, decision box beside the title and search beside the catalog heading on ≥1024, neutral covers, «Детальніше: <course>», no value strip, ≤3 columns; new e2e layout measurements for guest and student. Targeted `catalog.spec` on the rebuilt e2e stack: 13/13 passed. Browser at 1440 and 390: as planned, no overflow at 390; observation — the catalog `h1` wraps to two lines at 1440 (within the plan's measurements), to settle with the review.
- CC-b (CC-1, preview links): in progress (Codex).

- CC independent code review R1 at `07e89514`: BLOCK (B19 login tally bypassed by the CC guest sign-ins; (3г) gap before Back; one-character card title under 44 px). Author's repair checkpoint (2026-12-02, no owner instruction): keep the B19 ceilings and the three real CC guest sign-ins, count the playback outsider, and reuse existing guard form sign-ins for stored-state setup. Preserve isolated logout sessions and all route assertions. Arm the details interceptor before recovery and measure the one-character catalog title link. Verification is limited to the authorized frontend checks and Playwright collection where live fixtures invoke Docker.

- CC review repair implemented in the working tree. `auth.setup`, `route-guards`, `accessibility`, `disposable-student`, `purchase`, and `playback` now allocate seven planned B19 login calls (three role sessions, three CC guest sign-ins, one verified outsider). The login-budget assertions are unchanged. `purchase` holds detail reads before recovery, with the 404 and 503 outcomes retained. `main.css` and `catalog.spec` add and measure a 44 × 44 px minimum one-character title link. Final format, typecheck, lint and diff checks passed. Rstest passed 1,751 tests. Playwright collected 24 purchase/catalog tests. Runtime B19, immediate Back and title geometry still need browser verification because the specs invoke Docker and the running Kiri image (`e4b1016e`) predates the CSS fix. Progress: `docs/design-pass/_wip-cc-fix2.md`. Committed `5fd9800d`; frontend rebuilt from it; targeted e2e with setup/teardown (purchase, catalog, route-guards, accessibility): 43 passed, B19 teardown green.

- Review R2 (`_wip-review-cc-code-r2.md`): BLOCK — finding 2 (gap before Back, minor) open, finding 4 (accounts.spec sign-ins outside the B19 ledger) pre-existing → own task E2E-B19 (`work/archive/e2e-b19-ledger-gap.md`, done in PR #130). **R3 (`_wip-review-cc-code-r3.md`): PASS**; R3 kept minor 2 open (the router test passes with `useEffect`). Author closed it: in (3г) Back now fires from an in-page MutationObserver in the frame the recovery heading commits; CC-1 e2e 30/30 over three repetitions.

- Ordered `make check` (owner: «Так, запускай», 2026-12-02, Kiri) on `625820df`: **GATE_EXIT=0**, unit 1751, e2e 199 passed (28.3 min), B19 total=7, maximum consecutive=1.
- Not checked: the catalog `h1` wraps to two lines at 1440 (within the plan's measurements, left as is); light theme of CC screens seen only through e2e measurements.

- **Merged** as PR #129, squash `d43b8bdc` (owner: «Yep» to merge, 2026-12-02). §19 slices LD, PL, CC are all merged.

## T1 — instructor course workspace (owner 2026-12-06: «Так, T1», from the rebuilt `work/AGENDA.md` `66118611`)
- ui-audit on `main` @ `6421096a` (live stack from `09cdb288`, same tree): [`docs/design-pass/evidence/T1-audit.md`](../../docs/design-pass/evidence/T1-audit.md). Findings: 8 sure (#1–#8: no section styling, h1 without the course name, Block/Report glued, «Модерація» label and no way back, tab «Редактор курсу», інструктор/викладач, three empty-state looks, duplicated progress), 3 suspect (#9 report dialog layout, #10 raw ID in the block confirmation, #11 shell header at 320/200%), 1 taste.
- Rechecks: T0-1 closed (QA3 #131); T1-2 partly closed (list exists, label and way back remain = #4); D3-1 not looked (no lessons in the seed).
- 2026-12-06, owner: «Так, фікстури». Local SQL fixtures (ids `7e1…`) on the «Go» course; pass 2 added #12–#17 and moved #10 to probably intended. D3-1 rechecked: still open (`/teach` lesson editor, 46 px over at 320).
- 2026-12-06, owner (on the audit): «Скріни дуже погано виглядають навіть на десктопі, нема gap & separate, I think this has view as list into rac». Read as: the findings stand (the page lacks spacing and separation), and the lists become React Aria list views. Owner, dated; check: this line.

### T1 — pre-code checkpoint (author, 2026-12-06)
- **Scope (one PR, branch `design-pass-t1`):** `/teach/courses/<id>` only — findings #1–#8 and #12–#17 of `evidence/T1-audit.md`. Out: #11 (shared admin/teach shell at 320/200%, its own task if the owner wants it), D3-1 (lesson editor, belongs to D3/T3), the `/teach` index and `/teach/learners` beyond the nav label (#4).
- **Design:**
  - `PageHeader` with eyebrow «Робоче місце викладача», the course title as h1, a back link «← Мої курси» (#2, #4). The tab title is the course title plus the eyebrow (#5). «викладач» in all UA strings on `/teach` (#6). The nav item «Модерація» is renamed «Мої курси» and is active on course pages (#4).
  - The order is the moderation queue, then participants, then the programme, then recent comments (#12). Each section is a `ui-card` panel with one header row (title, count) and one empty-state style (#1, #7).
  - **New shared primitive `ListView`** in `presentation/ui`: a React Aria `GridList` (`selectionMode="none"`, `keyboardNavigationBehavior="tab"`), with separated rows (gap and a row edge), a row layout of «main / meta / actions» and an `renderEmptyState` slot. It is used for the queue (#13, #16: lesson link, visible «★ 1/5»), participants (#3 gap between actions, #8 one progress value, #17 status as `ui-pill`), comments (#14: lesson link, author, text, meta «01:05 у відео · date»; the 3 most recent plus «Показати ще») and the programme (#15: modules as headings, lessons as rows with «Редагувати»).
- **Defaults for the suspects (change them if you disagree):** #9 — the report dialog gets the `ConfirmActionDialog` footer and the participant's name in its title. It is shared with the other report dialogs, so all of them change. #10 — keep the ID: it is the only thing that tells two participants with the same name apart (fixtures). Taste «Записався» → «Дата запису».
- **Impact:** frontend only; no API or contract change. Files: `routes/teach.courses.$courseId.tsx`, `modules/teach/ui/{CourseRoster,CommentModerationRow,ReviewModerationRow,TeachLessonList}.tsx`, the teach shell nav, `presentation/ui` (+`ListView`), `main.css`, locales. Report dialog: `CourseRoster` and any other user of the same component (grep at implementation). E2E that select by role or name on this page: `instructor.spec`, `enrollment.spec`, `learning.spec`, `discussion.spec`, `ratings.spec`. The rows become `row`/`gridcell` instead of `listitem`, and keyboard focus moves differently, so these get the **full** e2e set, not a targeted one (AGENTS §Decisions).
- **Risk (spike first):** dialogs opened from inside a GridList row. RAC 1.21 row handlers ignore keys whose target is outside the row's DOM (`nodeContains` in `react-aria/dist/private/gridlist/useGridListItem.mjs:129,236`), and the dialogs render in a portal, so typing in the report textarea should be safe. Spike: one row with the report dialog, in the browser — Space, arrows and Escape in the textarea, focus return. If it fails, fall back to `ul`/`li` cards (`admin-queue-card` pattern) with the same layout, and tell the owner.
- **Verification:** unit tests for `ListView` and the changed rows; design-pass browser pass at 1440/1024/768/390 plus 320 and 200% text, keyboard and both dialogs, with the T1 fixtures; independent Codex review; ordered `make check` with the owner's consent; PR.
- **Layout variants (author's proposal, 2026-12-06, after the owner asked for something better and then for HTML mockups of both):** A, tabs with the active tab in `?tab=` (`docs/design-pass/mockups/T1-A-tabs.html`); B, one page with two columns on desktop and the queue first (`T1-B-single-page.html`). Author's recommendation: A. Both add a count strip under the header and a link to the public course page. **Not chosen yet.**
- **Revised proposals for #9/#10 (replace the defaults above, not confirmed by the owner):** #9, the title is «Скарга на учасника» with the name on its own line (names cannot be declined automatically), one sentence on who reads the report, a required reason with a counter, and Cancel and Send together. #10, no UUID: enrolment date and progress tell participants with the same name apart.
- 2026-12-06, owner: «використовуйте codex». Read as: Codex does the work on T1. It names no variant, so product code has not started; Codex first reviews the mockups and this checkpoint.
- **2026-12-06, owner: «А — вкладки».** Closes variant B. Check: this line and `docs/design-pass/mockups/T1-A-tabs.html`. The choice was made before the Codex review of the plan returned.
- **Plan review round 1 (Codex, `a284d98a`): BLOCKED**, 2 blockers, 6 major, 2 minor (`docs/design-pass/_wip-review-t1-plan.md`, local). It recommended B: queue, participants and editing visible together, fewer focus and history decisions. The owner had already chosen A without seeing that review; A stands unless the owner changes it.

### T1 — checkpoint revision 2 (author, 2026-12-06; replaces conflicting lines above)
Layout A. Frontend only. Source facts checked by the author: queue and comments return pages of 50 and the roster pages of 20, each with `nextCursor` and no total; `studentCount` counts active grants only; the report reason is 1–500 code points after trimming; `ReportDialog` is also used by `CourseView`; the two block mutation families invalidate different query keys.
- **Counts (B1).** A count is the number of loaded rows; with a `nextCursor` it reads «50+» / «20+», and while loading or after a failure it is not shown. The queue counts reported items, so its strip label is «матеріали зі скаргами»; each row shows its own «Скарг: N». «Заблоковані» appears only when the whole roster is loaded. Lessons are exact. Comments count every row returned, removed placeholders included. No request is made only to obtain a total. Closes: exact totals through a new API field; check: multi-page unit test.
- **Tabs (M2).** Order: Скарги, Учасники, Коментарі, Програма; values `reports|participants|comments|program` in `?tab=`, validated by the route. A valid explicit value wins. Otherwise the default is resolved once per entry from the first queue page: reports if it has rows, participants if it is empty, reports if it failed (the error and retry are there). It does not move when the last report disappears or a refetch ends. Switching uses history `replace`, so Back leaves the workspace and returning restores the tab. The course link on «Учні» opens `?tab=participants`. Inactive panels unmount; queries and mutations stay in the route.
- **ListView on GridList (B2), gated by a spike.** One `GridListItem` per row with a stable key (`kind:id` in the queue), `textValue`, selection off, `keyboardNavigationBehavior="tab"`; main/meta/actions are CSS inside one cell; repeated buttons have names tied to the row. The spike runs in the real route in a browser with several queue and roster rows: entering, moving between controls and rows, leaving in both directions; Space, arrows and Escape in the report textarea; Cancel back to the trigger; focus after the row disappears, after block flips to unblock and back, and after the last «Показати ще». If any of these cannot be met, stop and ask the owner about `ul`/`li` with the same look. Screen-reader output is checked through the accessibility tree; a real screen reader stays NOT_TESTED.
- **Queue and comments (M1).** The date is when the comment or review was published. The lesson link opens `/learn/<slug>/<lessonId>`; it does not jump to the comment, so the label is «Відкрити урок». Programme rows link to the `/teach` lesson editor, with the lesson title in the accessible name. «Відкрити сторінку курсу» is shown only for a published course.
- **Report dialog (M3).** Title, explanation and footer come through props, so the lecturer report on `CourseView` keeps its text. Copy: «Скарга надійде до черги адміністратора. Учасник не отримає її в застосунку.» The counter and validation use trimmed code points, limit 500, without the native `maxLength`.
- **Same names (m1).** Name, enrolment date and progress; if another loaded participant shows the same three, the row and the confirmation also show the user ID.
- **Admin (M4).** Keeps «Прибрати відгук» and the current guards; the back link is «Курси» to `/admin`. Instructors get «Мої курси» to `/teach`.
- **States (M5).** Each panel keeps its own loading, error with retry, action error, empty state and «Показати ще»; loaded rows survive a failed next page. Comments show all loaded rows in their own tab (the three-row preview belonged to B). Text is not clamped. Removed-comment placeholders stay.
- **Cross-refresh.** Block and unblock from either tab refresh both the roster and the moderation queue, also after a conflict.
- **Tests (M6).** Add to the list above: `route-guards.test.tsx`, `route-guards.spec`, `teach-editor.spec`; `discussion.spec` should not change. Selectors may change, behavioural assertions may not be dropped; W14 gets a positive denial assertion. Every panel is covered by axe and by the zoom check.
- **Narrow (m2).** At 320 px, with and without 200% text, every panel and both dialogs: no horizontal page overflow, no clipped action, names wrap, controls at least 44 px, focus visible. The shell header (#11) and the lesson editor (D3-1) stay out.
- **Slices on `design-pass-t1` (code by Codex):** S1 `ListView` and the spike with queue and roster; S2 tabs, header, counts, comments, programme, navigation; S3 report dialog; S4 e2e updates. S2–S4 start only after the S1 browser proof.
- **Plan review round 2 (Codex, `be43569e`): S1 ACCEPTED to start as a bounded spike; S2–S4 BLOCKED** (`docs/design-pass/_wip-review-t1-plan-r2.md`, local).

### T1 — revision 3, amendments after round 2 (author, 2026-12-06)
- **Dialogs and tabs (R2-B1).** The dialogs are modal, so the tabs cannot be reached while one is open, and `replace` leaves no history entry that switches tabs inside the workspace; Back leaves the route. Results that can settle after a switch (direct unblock, its error) are kept and announced by the route; focus stays on the selected tab. Tests: a slow success and a slow failure of unblock with a tab switch; Back with a dialog open.
- **Default tab (R2-M1, R2-m1).** Resolved in the component, not in the loader: the first settled queue result after entry, cached data included, is latched once and written to the URL with one `replace`. Until then the tab list and a loading panel are shown. Reload and Forward therefore restore an explicit tab. An unknown value counts as absent.
- **Same names (R2-M2).** The row shows the ID on a loaded collision. Both dialogs show it on a collision and whenever the roster has more pages.
- **Reason (R2-m2).** One normalisation for counter, validation and submission, matching Go `strings.TrimSpace` (U+0085 is trimmed, U+FEFF is not). Cases: whitespace only, 500/501, a non-BMP character.
- **Next page (R2-m3).** A failed next page shows its error beside «Показати ще» and retries with `fetchNextPage`; the button keeps focus while pending; after the last page focus goes to the first added row.
- **S1 proof (R2-M3).** Fixtures with more than 20 participants and more than 50 reported items. Expected focus: Cancel on opening the confirmation; the trigger after Cancel or Escape; the section heading after a removed row and after Block; the replacement Block button after Unblock.
- **S1 spike result (Codex, 2026-12-06; rerun by the author with the same outcome): GridList does not meet the focus contract.** Isolated Chromium page with stock react-aria-components 1.21.0, `selectionMode="none"`, `keyboardNavigationBehavior="tab"`, a row with two buttons, the second opening a dialog:

  | | Cancel / Escape | Row removed |
  |---|---|---|
  | No GridList | the button that opened the dialog | `body` (the product's `fallbackFocus` covers this) |
  | `focusMode="row"` | the whole row | the next row |
  | `focusMode="child"` | the **first** button of the row, not the one pressed | the next row |

  The spike code was discarded; the tree equals `main` (Codex: 1842/1842 unit tests on the restored tree). Patch and test page are kept outside the repository. Not checked: the real route, 320 px, 200% text, a screen reader.
- **2026-12-06, owner: «1»** to the two options «звичайний список» / «лишити GridList». Lists are `ul`/`li` with the look of mockup A; buttons, dialogs and tabs stay on React Aria. Replaces every GridList line above (keys, `textValue`, row roles, arrow navigation). Accepted cost: Tab only, more presses in a long list. Check: the spike table above.
- **Readiness: S1 READY** with `ul`/`li` (writer: Codex on `design-pass-t1`; browser proof: this session). **S2–S4 BLOCKED** on review round 3 of the tab plan (Codex, separate run) and on the S1 browser pass.

## Next action
T1: S1 with `ul`/`li` rows on branch `design-pass-t1` (Codex), browser pass by this session; plan review round 3 for S2–S4 in parallel.

## Related
- [`dp4-client-redesign.md`](dp4-client-redesign.md) — phase 1 (direction) recorded 2026-12-02, waiting for the owner.
- [`../archive/dp2-srv1-comment-write-response.md`](../archive/dp2-srv1-comment-write-response.md) — server defects found by the plan review (Л-SRV1); done, PR #128.
