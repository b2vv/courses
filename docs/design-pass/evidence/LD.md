# LD — browser evidence (design-pass §19.2)

| | |
|---|---|
| Date | 2026-12-01 |
| Branch | `design-pass-ld` |
| Build | api + frontend images built from `a007a886` (first pass) and frontend from `e2d6cc23` (second pass), local e2e stack on Kiri |
| Account | test student from `frontend/e2e/auth.ts`; for the locked and email-gate states a local test account registered in the stack on 2026-12-01 (email not confirmed, no purchase; credentials kept outside the repository); audit fixtures from plan §9 (2026-11-30) |
| Captures | session scratchpad only (not committed); the observations below are what was checked in them |

## Observed

| Row | State / page | Viewport | Observation | Result |
|---|---|---|---|---|
| LD-9, LD-5 | My learning | 1440 | course titles are links; «Start» / «Continue» drawn as primary buttons; courses with 0 lessons say «Coming soon» without an action; no «member» pill | PASS |
| LD-3 | My learning tab title | 1440 | full load: «My learning — CourseForge». After a client-side move from sign-in the tab said «Learning — CourseForge» (the empty `/learn/$` splat match named it). Fixed in `5fb72f67`, unit test strengthened; fix rechecked on the second build | PASS after fix |
| LD-2, LD-3 | document lesson | 1440 | course line (plain text) + `h1` lesson title; tab «<lesson> · <course> — CourseForge» | PASS |
| LD-10 (a) | document lesson | 1440 | no transcript section and no transcript text | PASS |
| LD-11, LD-4 | document lesson | 1440, 390 | composer card full width; textarea width = card content width (324 = 324 at 390); no «Add moment» on a document lesson | PASS |
| LD-13 | comment date | 1440 | localized date («Nov 30, 2026» in EN) | PASS |
| LD-15 | reviews | 1440 | own review only in «Your review», not repeated in the list (`isOwn`); review cards | PASS |
| LD-1 | neighbours | 1440 | «Previous lesson ← Горутини: перший запуск · COMPLETED», «Next lesson … →» | PASS |
| LD-1 | single column | 390 | «Course contents» anchor above the lesson | PASS |
| LD-8 | outline | 1440 | one «Course contents» heading, full-width rows | PASS |
| LD-4 | video lesson | 1440 | before Play: no «Add moment»; after Play (duration 2.13 s known): «Add moment 0:01», 44 px high | PASS |
| LD-2 | purchased lesson without video and with an empty document | 1440 | course line + `h1`; «Lesson materials are being prepared» | PASS |
| LD-2 | locked lesson (non-member, paid course) | 1440 | course line + `h1` «Перший урок»; «Lesson requires purchase» with price and «Buy the course»; «Next lesson → Відкритий урок · OPEN LESSON»; outline marks «After purchase» | PASS |
| LD-2 | email-verification gate (preview lesson, email not confirmed) | 1440, 390 | course line + `h1` «Відкритий урок»; «Confirm your email to watch» with «Send email again» and «Account settings»; no overflow at 390 (390 = 390) | PASS |
| LD-5 | course with 0 lessons | 1440 | `h1` course title, «Lessons for this course are still being prepared», «Go to the catalog» | PASS |
| reflow | document lesson | 320, 390, 768, 1024, 1440 | `scrollWidth` ≤ viewport at every width (768 and 1024 differ by the 15 px scrollbar); at 320 no control under 44 px in `main` | PASS |

## Not checked here

| What | Why | Where it is covered |
|---|---|---|
| order page states | needs an order in each state | rstest `OrderStatusView`; e2e `purchase.spec`, `purchase-wayforpay.spec` |
| 200 % text zoom | not run in this pass | — NOT_TESTED |
| hold / 503 / offline journeys | need Playwright route control | e2e `discussion.spec`, `ratings.spec` (written, not yet run) |
| contrast measurement | no new colours; not measured | NOT_TESTED |

## Pre-existing defect seen during the pass (not an LD regression)

- A signed-in non-member on a lesson of a paid course sees «Reviews — Could not load …». The lesson route reads the learning review list unconditionally (`learn.$.tsx`, `useInfiniteQuery(learn.reviews(course.id))` on `main` too), and the server refuses non-consumers (`discussion/application/application.go`, `CanConsumeBy` → `ErrForbidden`). Same on `main`; outside the LD rows. Recorded for a separate task.
