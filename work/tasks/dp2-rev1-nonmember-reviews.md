# DP2-REV1 — a non-member on a paid lesson sees «Could not load reviews»

Seen in the LD browser pass (2026-12-01, `docs/design-pass/evidence/LD.md`, «Pre-existing defect»). Same behaviour on `main` before LD.
A signed-in non-member opening a lesson of a paid course (for example its open preview lesson) gets the reviews section error. The lesson route reads the learning review list unconditionally (`frontend/src/routes/learn.$.tsx`, `useInfiniteQuery(learn.reviews(course.id))`). The server refuses a viewer who cannot consume the course (`backend/internal/discussion/application/application.go`, `LearningReviews` → `CanConsumeBy` → `ErrForbidden`, 403).
Fix direction (to decide in the task's checkpoint, against `docs/ratings/report.md` and `docs/enrollment/report.md`): do not read or show learning reviews for a viewer who cannot consume the course, or show the public review list there. Prove it with an e2e case: a non-member on a paid course's preview lesson sees no error.
Owner: «Yes» to taking it as a separate task (2026-12-01). Status: planned; priority is the owner's call.
