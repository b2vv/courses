# QA1–QA11 — product fixes from the DP4 inventory and audit

Primary task record for QA1–QA11 (`work/tasks/qa*.md`). Owner's choice, 2026-12-05: «QA1–QA11 (Recommended)» over porting the DP4 prototype, answered in the Courses session. The owner accepted the directions for QA6–QA11 the same day («Suggest all»). QA1–QA5 were filed earlier, on 2026-12-03 («Заводити на них задачі зараз щоб не тратити»).

Route: small fixes, grouped into four slices on one branch `qa-fixes` from `main`, one writer (Courses 1, implementing through Codex). Each slice gets an independent Codex review. Owner decision, 2026-12-05: «make check після s4» — one ordered `make check` after S4, then one PR (supersedes the earlier one-PR-per-slice plan). Every slice touches the frontend, so it also follows design-pass: browser checks at 390/768/1024/1440, 200 % text, 320 px and keyboard.

| Slice | Tasks | What | Status |
|---|---|---|---|
| S1 copy | QA1, QA4, QA7, QA8, QA11 | missing or misleading copy, raw error codes; i18n only, no behaviour change | checkpoint below |
| S2 course card | QA6, QA9 | lock mark on non-preview lessons; no price while access is checking or failed | planned |
| S3 access and navigation | QA3, QA5, QA10 | `/teach` index, frontend guard on admin-only screens, disabled forms on a denied lesson | planned |
| S4 confirmations | QA2 | confirm before destructive actions; the confirm style for each action needs an owner decision before code | planned |

## S1 — pre-code checkpoint (2026-12-05)

- **Root / HEAD / dirty:** `/Users/strelia/projects/courses`, `main` @ `c8515de8`. Dirty: only untracked `_wip-*` review files under `docs/` from earlier phases. Nothing tracked is modified.
- **Scope and acceptance:**
  - QA1: `login.error` in `uk.ts`/`en.ts` gets `rate_limited` (today only the account-settings `error` block has it, `uk.ts:1272`). `LoginView.tsx:69,104` renders `login.error.${errorCode}`, so a 429 shows the raw key. A unit test checks that every `SessionErrorCode` (`modules/identity/domain/identity.ts:10`) the login view can show has copy.
  - QA4: hardcoded strings in the `/teach/courses/<id>` workspace move to i18n keys. Raw error codes map to named messages, with a unit test.
  - QA7: the after-press `email_not_verified` copy on buy and enrol names the next step (resend verification) in both locales.
  - QA8: `enrollment.blockedNote` becomes «Матеріали курсу доступні. Коментувати й писати відгуки не можна.», with an English equivalent.
  - QA11: `login.label` «Кабінет студента» and `login.title` «Вхід у кабінет» become role-neutral (e.g. «Вхід» / «Увійдіть, щоб продовжити»). The description no longer says «навчання» alone.
- **Non-goals:** no layout or behaviour change; no backend change; the prototype's other proposals are not ported.
- **Grilling:** these are copy fixes whose wording the owner accepted with the audit directions. Exact strings are the author's proposal and are checked in the browser. No further owner question is needed.
- **Impact:** the strings are used by `LoginView.tsx` and `CourseView.tsx` (member card), the purchase/enrol error mapping (`CourseView.tsx` `enrollErrorKey`, `purchase/ui/LockedLessonPanel.tsx:52`) and the teach workspace route. e2e selectors that match the old text must be searched and updated: `grep -rn "Кабінет студента\|Вхід у кабінет\|Доступ до контенту відкрито" frontend/e2e`.
- **Review:** `review_mode=independent_subagent` → Codex `codex exec` on the slice diff. No planning gate (small route).
- **Readiness:** READY for S1. S2–S4 get their own checkpoints. S4 is BLOCKED on the owner's confirm-style decision.

### S1 implementation evidence (2026-12-05)

Per the author's brief for slice S1 (copy fixes), Codex worked on `qa-s1-copy` at `709f0431`. Updated the Ukrainian and English login, instructor workspace, enrollment and purchase messages. Added login error coverage, workspace error mapping tests, and an after-press enrollment assertion in the existing account e2e spec. The API JSON 429 maps to the new rate-limit message. An nginx HTML 429 follows the existing `invalid_response` path, which has named copy in both locales.

Frontend format, typecheck and lint passed. All 1,786 unit tests passed once Rstest could bind its loopback port. Browser and e2e verification remain pending. Command results are in [the S1 working log](../../docs/design-pass/_wip-qa-s1.md).

### S1 review fixes (2026-12-05)

Per the author’s follow-up brief, buy and enrol refusals now link to the signed-in resend page at `/verify-email`. The account e2e spec follows the enrolment link and checks for the resend button. Instructor comment dates use the selected app language. Known limitation (Codex, 2026-12-05) — My Learning can still show the blocked note after a blocked learner becomes the course owner. The membership response and frontend row lack ownership, while `CanCommunicate` checks ownership. Frontend format, typecheck and lint exited 0. All 1,786 unit tests passed after a retry with loopback binding. Docker and e2e were outside this run. Exit codes are in the [S1 review fixes log](../../docs/design-pass/_wip-qa-s1-fix1.md).


### S1 review (2026-12-05)

Codex round 1: CHANGES (1 major, 2 minor; `docs/design-pass/_wip-review-qa-s1.md`). Round 2 on `d7a73dda`: PASS, with the My Learning owner case accepted as the dated limitation above (`docs/design-pass/_wip-review-qa-s1-r2.md`). Browser check and `make check` deferred to after S4 by the owner.

## S2 — pre-code checkpoint (2026-12-05)

- **Root / HEAD:** `qa-fixes` @ `729e798c`; tracked tree clean.
- **Scope:**
  - QA6: in the course page program (`CourseView.tsx:131–160`), a non-preview lesson gets a small lock mark with an accessible name («закрито» / "locked"), but only when the viewer has no content access. The availability card's action kind is then one of guest/sign-in, enroll, buy or coming-soon, never member, owner or admin. Preview lessons keep their link and «Ознайомчий» label.
  - QA9: the `checking` and `unavailable` availability branches (`CourseView.tsx:208–226`) drop `{price}`. The title and retry stay.
- **Non-goals:** no backend change; no change to the member/owner/admin program rendering.
- **Grilling:** the lock is shown only to someone without access. To a member every lesson is open, so a lock would be false. This is the author's inference from the access contract, within the direction the owner accepted (Р-035).
- **Impact:** `CourseView.tsx`, `main.css` (`.course-program` 1866–1884), CourseView unit tests. A search of `frontend/e2e` for the price, checking and access-failed text found no hits. The e2e program assertions in `catalog.spec.ts`/`purchase.spec.ts` (preview links) must still pass.
- **Readiness:** READY.

### S2 implementation evidence

- Source: the author's S2 implementation brief for QA6 and QA9.
- QA6: `CourseView` marks non-preview program lessons for the sign-in, enroll, buy and coming-soon actions. The SVG is hidden from assistive technology and paired with localized hidden text. The trailing em-sized mark uses the muted text token and keeps the lesson text start aligned with preview rows. The action already available to the view supplies the access decision.
- QA9: the checking and unavailable boxes omit the price and retain the heading, status or retry. `CatalogView.test.tsx` checks the mixed preview/locked guest program, the lesson lock by action, and price removal in both access states.
- Frontend command exits: `npm run format` 0, `npm run typecheck` 0, `npm run lint` 0, `npm test` 0 with loopback permission (1,796 passed across 121 files). The initial sandboxed test attempt exited 1 at the local `::1:3000` bind.
- An isolated Chromium fixture using the program markup and project styles held the viewport at 320 px in both themes at 100% and 200% text. Text starts matched at 61 px and 105 px respectively. The lock scaled from 16 px to 32 px. Docker and e2e were outside the requested checks.

## S3 — pre-code checkpoint (2026-12-05)

- **Scope:**
  - **QA3.** The nav item «Модерація» (`routes/__root.tsx:254`, `to: '/teach'`, exact) opens `/teach`, which has no index route and shows an empty `<Outlet/>` (`routes/teach.tsx:20–24`). Fix: add a `teach.index` route. It lists the viewer's own courses and links each to its `/teach/courses/<id>` workspace, where course moderation lives (`docs/instructor/report.md`). It reuses the existing owner-scoped course query; there is no new endpoint. The empty state says the viewer has no courses yet. Accept the existing data source only after checking it returns owner-scoped courses for an instructor.
  - **QA5.** In the admin nav (`__root.tsx` ~270–300), `/admin/learners`, `/admin/participant-reports` and `/admin/refunds` are not gated by `canAdministerAccounts`, and their routes (`admin.learners.tsx` etc.) have no frontend guard. Fix: show those nav items only when `canAdministerAccounts(viewer)` is true. In each route's `beforeLoad`, send a non-admin to a named «немає доступу» state (or `notFound`, as `/teach` already does). The backend check stays authoritative. Check against the plan which screens are admin-only. An instructor's own learners stay reachable at `/teach/learners`.
  - **QA10.** When a lesson's playback returns `denied` (`LessonPlayer.tsx` ~313/366/483, directive `refresh: true`), first check what the product does after the refresh. If the page re-renders as locked, the forms are already gone: record that as evidence and change nothing. If the discussion composer and the review form stay enabled, show them as unavailable with one line of reason.
- **Non-goals:** no backend change.
- **Impact:** `__root.tsx` nav, the `admin.*` routes, a new `teach.index.tsx` and its route tree (generated `routeTree.gen.ts`), `LessonPlayer.tsx`/`CourseLearningView.tsx`, `DiscussionPanel.tsx`, the review form. The e2e specs `route-guards.spec.ts` and `instructor*.spec.ts`/`moderation*.spec.ts` navigate these routes as an instructor, and a moved or hidden nav item breaks selectors at narrow viewports (`_gotchas` 2026-11-22). They are checked by viewport, not by name.
- **Readiness:** READY once the S2 review is in (one writer at a time on the tree).

### S2 review (2026-12-05)

Codex on `89fe018c`: PASS, no findings (`docs/design-pass/_wip-review-qa-s2.md`).

## S3 implementation evidence (2026-12-05)

Implemented QA3, QA5 and QA10 from the author’s S3 implementation brief on `qa-fixes`, based on `e3c0ad3b`.

- **QA3.** The instructor workspace index lists the signed-in viewer’s own courses, links to each course’s moderation workspace and gives viewers with no courses a localized empty state. `GET /api/v1/admin/courses` calls `listAdminCourses`, which maps the authenticated identity and passes it to `authoring.List`. The repository passes `is_admin=false` and the viewer’s ID for instructors, so SQL restricts rows to their ownership. Admins receive all owners from the same endpoint. The index filters by viewer ID for both roles and follows the endpoint’s paging contract (50 rows per request, offset at most 10,000). The results have a viewer-specific Query key and share the existing course-list invalidation prefix. The TanStack Start plugin generated the route tree through `npm run build`. [HTTP handler](../../backend/internal/course/adapters/http/admin_handler.go#L155), [repository](../../backend/internal/course/adapters/postgres/authoring.go#L75), [SQL](../../backend/sql/queries/courses.sql#L84), [admin plan](../../docs/admin/plan.md#L41), [instructor report](../../docs/instructor/report.md#L9).
- **QA5.** The admin shell shows learners, participant reports and refunds only for `canAdministerAccounts(viewer)`. Their `beforeLoad` guards use the same `notFound` state as analytics and users. The course-management shell and `/teach/learners` remain available to instructors. The corresponding backend handlers require an administrator. [Learners plan](../../docs/learning/plan.md#L25), [participant reports](../../docs/enrollment/report.md#L26), [refunds plan](../../docs/refund/plan.md#L139), [orders handlers](../../backend/internal/orders/adapters/http/handler.go#L55), [discussion handler](../../backend/internal/discussion/adapters/http/handler.go#L50).
- **QA10.** Mint or heartbeat denial calls `terminalFailure`, which refreshes the learning course and membership queries. A paid lesson that refreshes as locked replaces `OpenLesson` with `LockedLesson`, unmounting both forms. The learning projection derives `Locked` from `PurchaseRequired`, so a published free non-preview lesson after revocation can still refresh with `locked: false`. For a confirmed `playback_forbidden` or `course_purchase_required` response, the open lesson now removes the discussion and review forms and shows one localized reason. A viewer with an existing review can still delete it. The reviews area still provides its public fallback after membership refresh. The suppression is scoped to the lesson mount and can lift on a successful playback retry. An `email_not_verified` playback refusal gets a verification-specific reason because posting a comment or review requires verified email, while readable discussion stays visible. A media error followed by a successful heartbeat does not establish a write refusal. [Recovery directives](../../frontend/src/modules/playback/application/recovery.ts#L19), [player refresh](../../frontend/src/modules/playback/ui/LessonPlayer.tsx#L278), [learn route](../../frontend/src/routes/learn.$.tsx#L200), [learning projection](../../backend/internal/course/application/learning.go#L30), [access predicates](../../backend/internal/contracts/access/access.go#L32), [discussion and review write checks](../../backend/internal/discussion/application/application.go#L239).
- **Viewport and browser coverage.** The existing learner-link selector in `enrollment.spec.ts` uses an administrator at the Desktop Chrome viewport. Report and refund specs enter directly with admin sessions. No existing narrow case relies on the removed links. The new instructor cases cover direct route refusal before API requests, an own-course link and return via Moderation, and the retained instructor learners link at 390 px (drawer) and 1280 px (sidebar). [Browser cases](../../frontend/e2e/route-guards.spec.ts), [viewport breakpoint](../../frontend/src/app/styles/main.css#L3800).
- **Verification.** Final frontend exit codes were 0 for `npm run format`, `npm run typecheck`, `npm run lint` and `npm test` (1,806 passed in 121 files with loopback enabled). The initial sandbox run exited 1 on `listen EPERM ::1:3000`. The first loopback run caught a missing `/teach/` row in the exact route inventory assertion. That assertion now includes the generated child. `npm run build` used for route generation and the final `git diff --check` both exited 0. Docker and Playwright were outside this run. Branch and HEAD stayed at `qa-fixes` and `e3c0ad3b`.

### S3 review fixes (2026-12-05)

Per the author’s follow-up brief, this small frontend fix on `qa-fixes` at `4416f011` covers findings 1–5 in [the S3 review](../../docs/design-pass/_wip-review-qa-s3.md). The tracked tree was clean at entry. Earlier untracked working logs remain in place. The scope and verification are explicit in the brief, including unit coverage, four frontend checks, and no Docker or e2e run.

**Decision (Codex, 2026-12-05).** The administrator’s `/teach` index explains where to manage courses and links to `/admin`. The shared endpoint [accepts only limit, offset, status, search and sort](../../backend/internal/course/adapters/http/admin_handler.go#L320), and [only instructors are owner-scoped in SQL](../../backend/sql/queries/courses.sql#L108). The instructor path continues to use its existing query. A route test checks that the administrator branch makes zero course-list requests.

- Known-unverified viewers get the email verification reason and resend link at `/verify-email` even when the player is absent. An email-only refusal preserves permissioned editing and deletion of existing comments. The own-review panel keeps Retry available after a failed read during a refusal, so a successful retry exposes Delete.
- A newer affirmative access read clears the playback refusal in place. The route test revokes and restores membership, refocuses the open lesson, and checks both forms have returned with one playback request in total. The refusal is scoped to the viewer, course and lesson.
- Final frontend exit codes were `npm run format` 0, `npm run typecheck` 0, `npm run lint` 0 and `npm test` 0 with loopback access (1,801 tests passed across 121 files). Docker and e2e were outside this run. [Working log](../../docs/design-pass/_wip-qa-s3-fix1.md).

Author note, 2026-12-05: the S3 fix run deleted the five QA5 route-guard unit tests (`route-guards.test.tsx`, nav links by role and instructor refusal on three admin-only routes), which is why the suite dropped from 1,806 to 1,801. The author restored them unchanged from `4416f011`; they pass (rstest, `route-guards.test.tsx` 223/223).

### S3 round-2 fixes

The author’s 2026-12-05 brief authorizes the two frontend fixes in the [S3 round-2 review](../../docs/design-pass/_wip-review-qa-s3-r2.md#L18). The small-fix checkpoint is READY on `qa-fixes` at `986aacd1` in the Courses checkout. The only pre-existing tracked edit restores G05 in `frontend/src/routes/route-guards.test.tsx`. Preserve it and all QA5 and other tests. A deferred initial membership read must leave both editors unavailable after a playback denial. The admin course list must link each course to its W16 workspace, with localized directions on `/teach`. Direct inspection covered the playback callbacks, access queries, admin list and workspace route. The scope and checks are explicit in the brief. Verify with format, typecheck, lint, at least 1,808 passing frontend tests, and the test diff against `986aacd1`. The brief excludes Docker, e2e, branch changes, commits and pushes.

- **QA10.** A playback refusal cancels pending reads that could clear it and records the settled cache values before accepting new successful access data. Query invalidation now starts a fresh membership request even when the initial GET had no cached data. The deferred route test failed on the original implementation when the old `active` response cleared the refusal. It passes with the fix and verifies that the fresh `revoked` response governs the forms.
- **QA3 / W16.** The admin course list gives each row a localized «Модерація» / “Moderation” link to `/teach/courses/<id>`. The `/teach` admin explanation directs viewers to that action. Route tests click from `/teach` through the admin list to an instructor-owned course workspace and verify that the same action is absent from instructor course rows.
- **Verification.** From `frontend/`, final exit codes were 0 for `npm run format`, `npm run typecheck`, `npm run lint`, and loopback `npm test`. The full suite passed 1,811 tests across 121 files with zero failures, skips, or todos. The test diff against `986aacd1` contains zero removed declarations. The two restored G05 and five QA5 cases match their references byte-for-byte. The existing QA3 test's explanation assertion was updated for the revised text. Docker and e2e were outside the brief. Branch and HEAD stayed at `qa-fixes` and `986aacd1`. [Working log](../../docs/design-pass/_wip-qa-s3-fix2.md).

### S3 round-3 fixes (2026-12-05)

The author's brief requests both [round-3 findings](../../docs/design-pass/_wip-review-qa-s3-r3.md#L33) on `qa-fixes` at `4cf50726`. The small fix is READY in the Courses checkout. The tracked tree is clean and the untracked review and progress files are existing evidence. The instructor-only `ownCourses` query feeds the `/teach` loader and index. The regression test will pass mixed-owner pages to that route and verify only the instructor's links appear. Scope includes a visible cap, Ukrainian and English copy, and route tests that check the cap and /admin destination. The existing backend endpoint and test cases stay in place.

Decision by Codex, per the author's 2026-12-05 brief. Scan up to 500 course rows in pages of 50, for at most 10 list requests per load. This caps the scan below the configured [nginx API burst of 20](../../infrastructure/nginx/api-req.conf) at [10 requests/s per IP](../../infrastructure/nginx/nginx.conf#L21). Other requests from that IP share the budget. Show the note and link when the response total indicates more rows after request ten. Check 500 and 501 rows through the route, with no request for row 501. The explicit brief and bounded frontend scope resolve the implementation choices without a separate planning review.

Restored the mixed-owner QA3 fixture with foreign rows on both response pages and checked that no foreign course link appears. Added /teach route tests for 500 and 501 owned courses. Both stop after ten requests and show the 500th course. Only the 501-course case shows «Показано перші 500 курсів.» and the /admin link. No existing test was removed or weakened.

Frontend verification on the working tree at `4cf50726`: `npm run format`, `npm run typecheck`, `npm run lint`, and loopback `npm test` each exited 0. Rstest reported 1,813 passed across 121 files, with zero failures, skips, or todos. Docker and e2e were outside the brief.

### S3 round-4 fix (2026-12-05)

The author’s brief requests the [round-4 fix](../../docs/design-pass/_wip-review-qa-s3-r4.md#L27) on `qa-fixes` at `b557601f`. The tracked tree was clean at entry. The `/admin` list can show the existing moderation action to both roles because the [repository passes the authenticated actor’s ID](../../backend/internal/course/adapters/postgres/authoring.go#L84) and [SQL applies it to instructor rows and counts](../../backend/sql/queries/courses.sql#L108). This small frontend correction is ready for the route and regression changes and the four requested frontend checks.

Decision per the author’s brief (2026-12-05). Update `QA3 shows the course moderation entry according to the %s role` to require the link and workspace navigation for the instructor’s owned course. Extend `QA3 stops at ten course requests when the instructor owns %i courses` to follow the 501-course fallback to the omitted draft’s workspace.

The instructor can now open «Модерація» / “Moderation” from an owned course row in `/admin`. The 501-course regression follows the fallback, searches for the omitted draft, and opens its workspace. From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and loopback `npm test` each exited 0. Rstest passed all 1,813 tests across 121 files. Backend ownership was verified in source. Docker and browser e2e were outside this run. [Working log](../../docs/design-pass/_wip-qa-s3-fix4.md).

### S3 round-5 fix (2026-12-05)

The author's brief requests the [round-5 fix](../../docs/design-pass/_wip-review-qa-s3-r5.md#L45) on `qa-fixes` at `bec93257`. The Courses checkout had no tracked edits and contains prior untracked review logs. This small fix is READY. The `/admin` loader and render share the paginated query, and slug recovery also reads its cached pages. Follow the `/teach` query's viewer ID and role scoping and use `AdminCourse.instructorId` for each instructor row's Moderation action. The brief specifies the acceptance case and the four frontend checks, so the fix needs no further planning decision.

The paginated list and slug recovery now use the viewer-scoped cache. Instructors get a Moderation link only for courses they own. The route regression reproduced the foreign row and link before the fix, then verified that signing in as an instructor fetches a separate list and shows only the owned row and its Moderation link. The mixed-owner fixture independently checks the per-row link for both roles. All existing tests were preserved.

From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and loopback `npm run test` each exited 0. Rstest passed 1,814 tests across 121 files with zero failures or skips. [Working log](../../docs/design-pass/_wip-qa-s3-fix5.md).

### S3 review (2026-12-05)

Codex rounds 1–5: CHANGES (QA10 unverified gate, stale access read, in-place restore, admin moderation handoff, course-scan cap, actor-scoped list cache). Fix runs twice deleted unrelated tests (QA5, G05); the author restored them from `4416f011` and later briefs forbade removing tests. Round 6 on `97ff7e92`: PASS (`docs/design-pass/_wip-review-qa-s3-r6.md`). S4 waits on the owner's confirm-style decision.

## S4 — pre-code checkpoint (2026-12-05)

- **Owner decision, 2026-12-05:** confirm style «Б», a dialog. The owner saw both variants rendered (inline in the row versus a dialog) and chose the dialog for every destructive action in QA2. The author's mixed recommendation was declined.
- **Scope (QA2, `work/tasks/qa2-destructive-actions-confirm.md`):** a confirmation dialog before each of these actions:
  - admin user delete (`/admin/users`);
  - comment remove and review remove in moderation;
  - roster block;
  - refund approve and decline (`/admin/refunds`);
  - section delete and material delete in the lesson-document builder.
- **Dialog behaviour:**
  - The dialog says what will be lost and names the object.
  - Cancel is the safe default and takes initial focus. The destructive button is labelled with the verb.
  - Esc and Cancel close the dialog. Focus returns to the trigger.
  - Pending and error states stay inside the dialog, so the action cannot be sent twice.
  - The dialog is built as one shared React Aria component, reused across the codebase. `ResetPasswordDialog.tsx`, `ReportDialog.tsx`, `RefundQueue.tsx` and `ParticipantReportQueue.tsx` already use Aria dialogs: reuse their pattern and primitives and do not add a new dependency.
- **Non-goals:**
  - No backend change.
  - The existing inline confirm for comment delete on the lesson page (LD, plan §19) stays as is, because it is not a QA2 item. Converting it for consistency is a separate owner question.
- **Impact:**
  - Unit tests for each trigger.
  - e2e specs that click these buttons directly now need a confirm step. Scan `frontend/e2e` for each action's button name (admin users, moderation, roster, refunds, document builder), by viewport.
  - The race and gotcha notes about `isPending` on a vanishing button apply (`_gotchas` 2026-10-14, 2026-11-27).
- **Readiness:** READY.

### S4b — owner decision (2026-12-05)

The owner was asked whether to convert the existing inline confirm for deleting a comment on the lesson page (LD, plan §19) to the same dialog for consistency. The owner answered «Так, теж на діалог». S4b does this conversion with the shared `ConfirmActionDialog` from S4 (S4 commit `5b887497`).

#### S4b pre-code checkpoint (2026-12-05, author)

READY on `qa-fixes` at `5b887497`. The owner approved the lesson comment confirmation change above. The scoped author implementation covers the existing `DiscussionPanel` action, its English and Ukrainian dialog copy, the shared dialog consequence CSS and the affected frontend tests. `learn.$.tsx` supplies the existing scoped mutation and acknowledgement overlay. The action's `canRemove` permission also covers course-owner and admin use on the lesson page, as exercised by K20. Preserve the LD-12 focus targets and GET-only retry. The task record already contains the owner edit, and the prior working logs are untracked. The narrow frontend delta uses the small route. Checks are format, typecheck, lint, all frontend unit tests with loopback, and isolated Chromium layout. The brief excludes Docker, e2e execution and Git writes.

### S4b implementation evidence (2026-12-05)

Implemented the author's S4b brief on `qa-fixes` at `5b887497`, following the owner's decision above. The lesson's existing Delete action uses `ConfirmActionDialog` wherever the server grants `canRemove`. Cancel restores the trigger, and DELETE errors stay in the dialog with the existing localized message. Confirmed deletion keeps the LD mutation and refresh flow. Focus moves to the tombstone, next comment, or Discussion heading according to the refreshed list. A failed refresh moves focus to its warning and preserves the GET-only retry. Updated the existing unit and browser scenarios and added unit coverage for all three success targets after the trigger disappears. The [working log](../../docs/design-pass/_wip-qa-s4b.md) records each test decision.

The shared dialog consequence uses `overflow-wrap: break-word`. An isolated headless Chromium fixture loaded the dialog styles and local fonts at a 320 CSS px viewport with 16 px and 32 px root text in English and Ukrainian, in both themes. Across eight combinations, the dialog measured 294.41 px wide, with no internal or viewport horizontal overflow. A 64-character unbroken sample name wrapped to four lines at 16 px and eight at 32 px. Text ranges detected zero ordinary word splits in the surrounding consequence copy.

From `frontend/`, final exits were 0 for `npm run format`, `npm run typecheck`, `npm run lint`, and `npm run test` with loopback. Rstest passed 1,823 tests across 124 files with zero skips. The initial full run stalled in an affected lesson route test and was stopped. Using the existing isolated portal pattern in those route fixtures resolved it. The first Chromium launch hit the sandbox's Mach-port restriction and passed with local browser-launch permission. Docker and e2e runs were excluded by the brief. The test diff removed zero `test(`, `it(`, or `test.each(` declaration lines.

### S4 review fix 1 pre-code checkpoint (2026-12-05)

Small route on `qa-fixes` at `7d22f0fa`. Claude, the implementation author, supplied the fix brief for independent findings 1–4. The tracked tree is clean and the review and working logs are untracked. The scope is the lesson-delete focus handoff and the requested unit and browser assertions. Keep the pending dialog mounted across DELETE acknowledgement, preserve the LD destinations and GET-only retry, and use isolated browser data. The brief gives the acceptance targets directly. Verification is frontend format, typecheck, lint and unit tests with loopback. Browser specs are write-only for this pass.

### S4 review fix 1 evidence

Claude, the implementation author, supplied the brief for independent review findings 1–4. The lesson comment confirmation stays mounted with focus on Confirm after DELETE acknowledgement and through the pending GET. The tombstone is visible during the refresh. At settlement the existing focus handoff selects the tombstone, next comment, Discussion heading or refresh warning. Retry still issues only the read. The panel and route tests hold the GET and assert interim focus, and the shared dialog test checks keyboard activation, pending focus and keyboard access after failure.

The new refund-decline and course-material deletion browser scenarios use separate course fixtures and the existing cleanup hooks. They check the Declined refund outcome and material removal after reload. The admin users scenario scopes the exact success status to the admin users section and asserts focus, matching `UserListView` when the trigger disappears.

From `frontend/`, the final exits for `npm run format`, `npm run typecheck`, `npm run lint` and `npm run test` with loopback were all 0. Rstest passed 1,823 of 1,823 tests across 124 files with zero skips. Docker and browser scenarios were not run. `git diff --check` passed. The `git diff -- '*.test.ts*' '*.spec.ts'` removed-declaration list for `test(`, `it(` and `test.each(` was empty. Branch `qa-fixes` remains at `7d22f0fa`. [Working log and test decisions](../../docs/design-pass/_wip-qa-s4-fix1.md)

### S4c — owner decision (2026-12-05)

The S4 review listed one-press damaging controls outside the eight QA2 actions: moderator «Block author» (comment and review queues), admin account block, course Archive, and draft table-column removal in the lesson document editor. The author reported them as out of scope because they are reversible or draft-only; the owner answered «для них діалог». S4c puts the damaging branch of each behind `ConfirmActionDialog`; unblock and restore stay direct.

#### S4c pre-code checkpoint (2026-12-05)

READY for the owner's «для них діалог» decision in the Courses checkout on `qa-fixes` at `4e8da889`. The tracked task record already contains the owner edit, and prior untracked work logs belong to earlier slices. The five controls reuse the S4 dialog and their existing mutation or draft update. Errors are handled in the confirmation for block and archive. Focus falls back to the moderation heading, account result, course lifecycle heading, or add-column control when the trigger disappears. The affected browser scenarios are P08, P20, P21, Lo12 and Lo13. The existing component and route seams support this small change without a separate planning review. Verification follows the author's brief and excludes Docker, e2e execution and Git writes.

### S4c implementation evidence

Implemented the owner's «для них діалог» decision on `qa-fixes` at `4e8da889`. Both moderation queues confirm author block, the admin directory confirms account block, the published course editor confirms Archive, and the lesson document editor confirms draft column removal. The inverse actions remain direct. The dialogs name the affected object in English and Ukrainian, use the shared Cancel and pending focus behavior, and surface rejected writes in the dialog. When a trigger disappears, focus falls back to the moderation heading, account result, course status heading, or add-text-column button. Confirmation headings wrap long names and course titles.

Five new unit cases cover the controls. The account tests cover pending Confirm focus and keep the axe check on the exposed directory during a direct Restore. The column test verifies that confirmation removes one column and that the existing save action persists the edit. Updated browser scenarios P08, P20, P21, Lo12 and Lo13, including both block clicks in Lo13. [Working log and per-test decisions](../../docs/design-pass/_wip-qa-s4c.md).

From `frontend/`, the final exit codes for `npm run format`, `npm run typecheck`, `npm run lint`, and loopback `npm run test` were 0, 0, 0, and 0. Rstest passed all 1,828 tests across 124 files with zero failures or skips. `git diff --check` passed. The removed-declaration list from `git diff -- '*.test.ts*' '*.spec.ts'` was empty for `test(`, `it(`, and `test.each(`. Docker and browser e2e were not run.

### S4 review fix 2 pre-code checkpoint (2026-12-05)

READY in the Courses checkout on `qa-fixes` at `234cf4a0`, with a clean tracked tree and existing untracked review logs. Claude, the implementation author, requested [round-2 findings 1–3](../../docs/design-pass/_wip-review-qa-s4-r2.md#round-2-verdict). The two moderation rows share a focus handoff from direct Unblock to the replacement Block trigger. Confirmed Block keeps its existing heading or live-result fallback, including when the account row stays visible with Restore. Direct Restore and Publish keep focus while pending and use the course status heading on success. These are local frontend changes with explicit acceptance targets and no production API change. Verification is frontend format, typecheck, lint, loopback unit tests, and a removed-test audit. Lo12, Lo13 and P08 are write-only in this pass.

### S4 review fix 2 evidence

Claude, the implementation author, requested round-2 findings 1–3. Direct Unblock in either moderation queue hands keyboard focus to the replacement Block button after the row refreshes. Both row tests activate Unblock with Enter and assert the focused element before and after refresh. Confirmed moderation Block tests deliver the updated row and assert focus on the queue heading. Confirmed account Block tests assert focus on the live result both when the active-only row disappears and when the all-status row stays and offers Restore. Added corresponding focus assertions to Lo12, Lo13 and admin users P08.

Direct course Restore and Publish keep the button focusable with `aria-disabled` and a synchronous guard while pending, then focus the course status heading on success if the user has not moved focus elsewhere. Both paths have unit coverage for a held transition and the published state. The existing unsaved-edit gate and its M5 test are preserved.

From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and `npm run test` with loopback each exited 0. Rstest passed 1,832 of 1,832 tests across 124 files, with zero failures, skips, or todos. `git diff --check` passed. The removed-declaration list from `git diff -- '*.test.ts*' '*.spec.ts'` was empty for `test(`, `it(`, and `test.each(`. Docker and Playwright were not run. The work is on `qa-fixes` at `234cf4a0`. [Working log and per-test decisions](../../docs/design-pass/_wip-qa-s4-fix2.md)

### S4 review fix 3 pre-code checkpoint (2026-12-05)

READY for finding 2 of the [round-3 review](../../docs/design-pass/_wip-review-qa-s4-r3.md#round-3-verdict) on `qa-fixes` at `e237c345`. Claude, the implementation author, supplied the brief. The tracked diff was empty at entry. The existing untracked `AuthorModerationAction.tsx` is the author's finding 1 work and is available to the local tests. Use Tab and Enter in the two moderation and two account Block-success paths, preserving state swaps, focus targets and account action-lock assertions. The exact scenarios and expected targets are established, so this local test correction uses the existing tests and shared confirmation dialog without a new planning review. The brief calls for the frontend checks and removed-test audit.

### S4 review fix 3 evidence

Claude's round-3 finding 2 brief is implemented in four existing tests. Tab reaches each Block trigger, Enter opens the confirmation, and Tab from Cancel followed by Enter confirms. The refreshed comment and review rows offer Unblock and focus the queue heading. The all-status account row offers Restore, the active-only row disappears, and both flows focus the live result. The active-only test retains its pending Confirm focus and its Confirm, trigger and cross-row lock checks. The keyboard journeys passed with the existing components. The local run used the author's worktree copy of `AuthorModerationAction.tsx`.

From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and `npm run test` with loopback each exited 0. The initial sandboxed test attempt exited 1 because Rstest could not bind `::1:3000`. With loopback, Rstest passed 1,832 of 1,832 tests across 124 files, with zero failures, skips or todos. `git diff --check` passed. Removed declarations from `git diff -- '*.test.ts*' '*.spec.ts'` for `test(`, `it(`, or `test.each(` were none. Docker and Playwright were outside this verification. [Working log and per-test decisions](../../docs/design-pass/_wip-qa-s4-fix3.md)

### S4 + S4b + S4c review — PASS (2026-12-05)

Independent review by a separate Codex runtime (`codex exec`, fresh context), four rounds over `883d1dc8..882992b5`:
- r1 (`7d22f0fa`) BLOCK — 1 major (focus on `<body>` during the post-DELETE refresh), 3 minor; fixed in `4e8da889`.
- r2 (`234cf4a0`, after S4c) BLOCK — 1 major (direct Unblock drops focus at the state swap), 2 minor; fixed in `e237c345`.
- r3 (`e237c345`) BLOCK — 1 blocker (`AuthorModerationAction.tsx` left untracked by the author's commit), 1 minor (click-driven focus tests); fixed in `882992b5`.
- r4 (`882992b5`) **PASS** — imports resolve from the committed archive; typecheck and 1,832 unit tests pass from it.

Review logs (untracked): `docs/design-pass/_wip-review-qa-s4.md`, `-r2.md`, `-r3.md`, `-r4.md`. Not checked: Docker, Playwright e2e (the updated and new e2e scenarios have not run yet; they run in the ordered `make check` after S4), browser design-pass checks.
Open for the owner: the r2 report lists remaining one-press controls outside QA2/S4c (unsaved module/lesson removal, transcript line removal and snapshot discard, loading or regenerating a transcript draft over current lines, abandoning an interrupted upload, dismissing moderation and participant reports).

### S4d — owner decision (2026-12-06)

The author asked whether to add the dialog to the remaining one-press controls listed in the S4 r2 review (`docs/design-pass/_wip-review-qa-s4-r2.md`). The owner answered «Так, і для них». S4d gates: unsaved module/lesson removal in the course editor; transcript line removal and recovery-snapshot discard; loading a generated draft over current transcript lines; requesting replacement of an existing generated transcript draft; abandoning an interrupted video or audio upload; dismissing a moderation report (comment and review queues) and resolving an admin participant report. Inverse or non-destructive actions stay direct.

#### S4d pre-code checkpoint (2026-12-06)

READY on `qa-fixes` at `68077f20` in the primary Courses repository. The owner approved the exact S4 review list («Так, і для них»), and Claude supplied the implementation brief. The task record was already modified for that decision, and the untracked files at entry were design and review artifacts. The existing shared dialog and S4c focus tests are the predecessor evidence. Direct inspection of the eight components, the teach and participant report route handlers, and frontend test entry points establishes the scope for this local change. Keep first generation, loading into an empty transcript, restoring recovery, resuming uploads and inverse actions direct. Verify keyboard cancel and post-mutation focus in component tests, preserve existing assertions, and update affected browser tests for the next ordered gate. The brief authorizes the frontend checks and excludes Docker and browser execution. No further product decision is needed to implement the listed controls.

### S4d implementation evidence

Implemented the owner's «Так, і для них» on `qa-fixes` at `68077f20`. The shared confirmation dialog now covers all 11 approved controls. Unsaved course rows focus the adjacent title or Add after deletion. Transcript line removal focuses Add Line, recovery discard focuses the next offer or the editor, and loading replacement lines focuses the editor. Regeneration and upload abandonment return focus to their section headings. Comment/review dismissal and participant report resolution return focus to the queue heading when the action disappears. UK and EN dialogs identify the affected object and explain the consequence.

The unit journeys use Tab and Enter through the state change and verify Cancel or Escape restores the trigger. Pending Confirm stays focused and uses `aria-disabled`; repeated confirmation is blocked. The regeneration dialog remains open if the server reports that recognition is already running and the query changes the job state before the error arrives. Detached recovery retains the existing best-effort storage policy: a refused clear dismisses the offer for the open visit and leaves the durable copy available. A failed read of a competing revision stays in the dialog for retry. First generation, loading into an empty editor, restoring recovery and resuming an upload stay direct.

From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and `npm run test` with loopback all exited **0** on the final worktree. Rstest passed **1,837 of 1,837** tests across **125** files, with zero failures, skips or todos. The 28-file frontend scope digest is `7fb3e81a42e1ebb9418b1bb8f283f4358089bf5b85a1b59feb829473ccd4dc4f`. `git diff --check` passed. The removed-declaration audit of `git diff -- '*.test.ts*' '*.spec.ts'` found no removed `test(`, `it(` or `test.each(` lines. Affected Playwright flows in `asr.spec.ts`, `instructor.spec.ts` and `enrollment.spec.ts` now confirm inside the modal. Docker and Playwright were not run. [Working log and test decisions](../../docs/design-pass/_wip-qa-s4d.md)

New source files to include in the author's commit:

- `frontend/src/modules/admin/ui/ParticipantReportQueue.test.tsx`
- `frontend/src/test/confirm-action.ts`

### S4d review fix 1 pre-code checkpoint (2026-12-06)

READY on `qa-fixes` at `0e60acb7` in the primary Courses checkout. Claude, the implementation author, requested findings 1–2 of the S4d review. The tracked tree was clean and the review logs were already untracked. The small fix uses the existing confirmation and version-checked storage paths. A refused operation leaves the offer available in the dialog, and a competing revision is re-offered for a fresh confirmation. The caller tests hold the existing mutations pending through their busy transitions. The brief specifies the outcome and limits verification to the four frontend commands with loopback for unit tests.

### S4d review fix 1 evidence

Claude, the implementation author, requested findings 1–2 on `qa-fixes` at `0e60acb7`. Confirmed discard of an own or detached transcript snapshot awaits version-checked storage. A refused delete or refresh keeps the dialog and recovery offer in place, shows a localized EN or UK error, and allows keyboard retry. When storage has a competing revision, the editor offers that revision for a fresh confirmation. Keyboard tests cover refusal, durable deletion after retry, focus return, and competing revision preservation.

Audio upload abandonment, comment and review report dismissal, and participant report resolution each have a deferred caller test. Each checks that Confirm stays focused with `aria-disabled`, repeat Enter submits once while the request is pending, and a failed request can be retried before focus moves to the refreshed section heading. The moderation and participant fixtures exercise their caller pending props. Per-test decisions are recorded in the [working log](../../docs/design-pass/_wip-qa-s4d-fix1.md).

The final checks from `frontend/` were `npm run format` (0), `npm run typecheck` (0), `npm run lint` (0), and `npm run test` with loopback (0). Rstest passed 1,838 of 1,838 tests across 125 files with zero failures, skips or todos. Docker and e2e were outside this run. Removed `test(`, `it(` and `test.each(` lines in `git diff -- '*.test.ts*' '*.spec.ts'` were none. Untracked source files created were none. `git diff --check` passed.

### S4d review fix 2 pre-code checkpoint (2026-12-06)

READY on `qa-fixes` at `2d1ae293` in the primary Courses checkout. Claude, the implementation author, requested round-2 finding 1. The tracked tree was clean and the review log was already untracked. Direct inspection traced the shared dialog, the editor's read-only gate and save handler, and the same-key recovery capture and cleanup. The local fix adds an own-offer continuation after a refused discard. Save keeps using the transcript's existing server token. Because the local store has one snapshot per key, continuing pauses capture until the offered snapshot is resolved. The explicit product behavior is given in the author brief and needs no further decision. Verify English and Ukrainian copy, persistent refusal and retry, keyboard continuation and focus, and preservation through editing and saving. Preserve all existing tests and run the four frontend commands with a floor of 1,838 unit tests. Docker and e2e are outside this request.

### S4d review fix 2 evidence

Claude, the implementation author, requested round-2 finding 1 on `qa-fixes` at `2d1ae293`. After a refused own-snapshot discard, the dialog keeps keyboard retry available and explains how to continue. Close the dialog to return focus to Discard, then Tab to **Keep snapshot and continue editing**. Activating it focuses the first transcript text field or Add Line when the transcript is empty. The editor opens on the saved lines and keeps the snapshot offer visible. New edits use the existing server save token. Local recovery capture stays paused while the offered snapshot occupies the recovery slot.

The English and Ukrainian keyboard tests keep storage refusing deletion, retry the same revision, continue, edit, and save. They verify focus, the saved baseline and token, the visible recovery offer, and the unchanged durable snapshot through save and unmount. The existing successful-retry test still asserts the exact localized alert and verifies that the second discard really deletes the snapshot. [Working log and test decisions](../../docs/design-pass/_wip-qa-s4d-fix2.md)

From `frontend/`, the final exits for `npm run format`, `npm run typecheck`, `npm run lint`, and loopback `npm run test` were **0, 0, 0, and 0**. Rstest passed **1,840 of 1,840** tests across 125 files with zero failures, skips or todos. The SHA-256 of the scoped `git diff --binary -- .` from `frontend/` is `fcd71ab9d2cffcce2b194ced0ad0155563316f43522810f999b344563f5f3b2a`. `git diff --check` passed. Removed `test(`, `it(`, and `test.each(` declaration lines in `git diff -- '*.test.ts*' '*.spec.ts'` were none. Untracked source files created were none. The only new untracked file is the requested working log. Docker and e2e were outside this run.

### S4d review fix 3 pre-code checkpoint (2026-12-06)

READY for findings 1–2 of the [round-three review](../../docs/design-pass/_wip-review-qa-s4d-r3.md) on `qa-fixes` at `23fe05d3`. Claude, the implementation author, supplied the brief. The primary checkout had no tracked edits, and existing untracked files were working and review artifacts. The owner approved S4d confirmation. The author specified that continuing after a failed own-snapshot discard resumes ordinary single-slot recovery capture. Direct inspection traced the editor, shared confirmation, capture and version-checked retirement, and detached offers from language tabs. The small correction uses existing recovery and confirmation contracts. Verify keyboard capture and dirty detached Restore with the requested frontend checks. No Docker or e2e.

### S4d review fix 3 evidence

Claude, the implementation author, requested round-three findings 1–2 on `qa-fixes` at `23fe05d3`. After a failed own-snapshot discard, **Keep snapshot and continue editing** allows ordinary automatic capture in the same recovery slot. A successful capture replaces the earlier revision and closes its offer. An accepted server Save retires the revision written by this visit using the existing version check. Detached Restore opens the shared replacement confirmation when the editor contains unsaved changes. Escape preserves the buffer and restores focus to Restore. Confirm applies the offered snapshot.

The EN and UK keyboard cases prove that Tab away from the edited field writes the new lines under the original key and that Save uses the original server token and retires the captured revision. The detached keyboard regression exercises failed own discard, Keep, edit, successful retry, and Cancel and Confirm on the detached Restore. The A→B restoration test now confirms the second Restore and still verifies that Save retires only B and reoffers A. The three new regression outcomes failed against the original production code. [Working log and per-test decisions](../../docs/design-pass/_wip-qa-s4d-fix3.md)

From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and loopback `npm run test` each exited **0**. Rstest passed **1,841 of 1,841** tests across **125** files with zero failures, skips or todos. The SHA-256 of `git diff --binary -- frontend` from the repository root is `45d07f796d7319c2ff8cbc7c96dd273c8f700a685c3dfa107330c0a1bf5b31b7`. `git diff --check` passed. Removed `test(`, `it(`, or `test.each(` lines in `git diff -- '*.test.ts*' '*.spec.ts'`: none. Untracked source files created: none. The requested working log is untracked. Docker and e2e were outside this run.

### S4d review fix 4 pre-code checkpoint (2026-12-06)

READY for finding 1 of the [round-four review](../../docs/design-pass/_wip-review-qa-s4d-r4.md) in the primary Courses checkout on `qa-fixes` at `a1207272`. Claude supplied the correction as implementation author. The tracked baseline was clean, with untracked review and working artifacts and no untracked frontend source. Direct inspection of the baseline and current editor handlers, recovery hook, and keyboard tests established that a refused delete and a failed revision refresh are separate paths. Reuse the existing Keep action and visit-local detached offer tracking for rejected deletes. Verify that two rejected keyboard attempts followed by Keep advance to the second offer and preserve the edited buffer and both durable snapshots. The supplied behavior resolves the local product decision. The requested verification is the four frontend commands with loopback unit tests and a floor of 1,841. Docker and e2e are outside scope.

### S4d review fix 4 evidence

Claude, the implementation author, requested finding 1 of round four on `qa-fixes` at `a1207272`. After a detached snapshot delete rejects, the editor offers the existing **Keep snapshot and continue editing** action. Activating it skips that offer for the current visit and advances to the next one while preserving the edited buffer and both stored revisions. Discard retry, revision-mismatch refresh, and the dirty Restore confirmation retain their existing behavior.

The new keyboard test rejects two discard attempts on the first of two detached snapshots. It closes the dialog, activates Keep with Tab and Enter, checks that the second offer appears, and compares the editor text and both stored snapshots with their expected values. The targeted run against the original editor exited 1 at the missing Keep control. The existing successful-retry tests are intact. [Working log and test decision](../../docs/design-pass/_wip-qa-s4d-fix4.md)

From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and `npm run test` with loopback each exited **0**. Rstest passed **1,842 of 1,842** tests across **125** files with zero failures, skips, or todos. The SHA-256 of `git diff --binary -- frontend` from the repository root is `306e5e28e5edd4077ebf7b05d4a2cc4222e4fff413eb153fe16f96a3916fa62d`. Docker and e2e were outside the run. Removed `test(`, `it(`, or `test.each(` lines in `git diff -- '*.test.ts*' '*.spec.ts'` were none. Untracked source files created were none. The requested working log is untracked. `git diff --check` passed.

### S4d review — PASS (2026-12-06)

Independent review by a separate Codex runtime (`codex exec`, fresh context), five rounds over `68077f20..965e3a5e`:
- r1 (`0e60acb7`) BLOCK — high: snapshot discard closed silently on storage failure; medium: caller-level pending/double-submit tests missing. Fixed in `2d1ae293`.
- r2 (`2d1ae293`) BLOCK — medium: read-only editor after repeated failed discard. Fixed in `23fe05d3`.
- r3 (`23fe05d3`) BLOCK — medium: recovery capture paused after Keep; medium: detached Restore over unsaved edits without confirmation. Fixed in `a1207272` (capture stays armed as before S4d; detached Restore confirms).
- r4 (`a1207272`) BLOCK — medium: second detached snapshot hidden after failed discard of the first (regression against pre-S4d). Fixed in `965e3a5e`.
- r5 (`965e3a5e`) **PASS**, zero findings; typecheck and 1,842 unit tests pass from the committed archive.

Review logs (untracked): `docs/design-pass/_wip-review-qa-s4d.md`, `-r2.md` … `-r5.md`. Not checked: Docker, Playwright e2e, browser design-pass checks — next, with the ordered `make check` the owner asked for after S4.

### Ordered `make check` after S4 (2026-12-06)

Owner: «make check після s4» (S4 now includes S4b, S4c, S4d by later owner decisions). Kiri, `COMPOSE_FILE=docker-compose.yml:<kiri local-runtime override>`. Attempt 1 on `09cdb288`: **GATE_EXIT=0**, frontend unit 1,842 passed / 0 failed / 0 skipped, e2e **209 passed** (28.3 min), whole gate 35 min (10:43–11:18 UTC). The new and updated confirmation e2e scenarios (refund decline, material deletion, admin users, moderation block/unblock, LD-11/12, ASR) ran green in it. Log kept outside the repo (author scratchpad). Not yet done: browser design-pass checks of the dialog surfaces, PR.

### Browser design-pass check of the confirmation dialog (2026-12-06)

Author, in-app browser against the e2e stack on `localhost:8080` (HEAD `796a2bea`, same build as the green gate), admin test account from `frontend/e2e/auth.ts`, surface `/admin/users` → «Block» on the longest-name row (`Owner e2e-te-…`), dark theme. Opened only; every dialog was cancelled — no data changed.
- 1440×900, 1024×768, 768×1024, 390×844: dialog inside the viewport, no page horizontal overflow; focus enters on Cancel; Escape closes and returns focus to the row's Block trigger. PASS.
- 390: Cancel 80×44, Block 69×44 CSS px (≥44 px). PASS.
- 320×700 at 200 % root text: dialog 292 px wide inside 320; content taller than the viewport scrolls inside `.ui-modal` (`overflow-y:auto`), Tab reaches Block and scrolls it into view; Tab/Shift-Tab stay inside the dialog; title and consequence `scrollWidth == clientWidth` (260/260), words break only at hyphens and the email's dot, no ordinary word split. PASS.
- Keyboard open with Enter on the focused trigger: PASS.
NOT_TESTED in the browser: light theme (contrast measured by the S4 reviewer: danger text 6.70:1 light, 9.64:1 dark), the other 20+ dialog call sites (same shared component; covered by unit tests and the green e2e run), confirm-path success focus (unit + e2e only).

## Closed (2026-12-06)

Owner: «Так, зливай». PR [b2vv/courses#131](https://github.com/b2vv/courses/pull/131) squash-merged into `main` as `deabbbee`. All eleven QA tasks are done; their task files stay in `work/tasks/` as the per-task contracts. Result: copy (S1), course card (S2), access (S3), confirmation dialogs (S4–S4d); evidence above. Not done: production deployment (test mode); light theme of the dialog not checked in the browser.
