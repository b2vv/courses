# DP2-REV1 — a non-member on a paid lesson sees «Could not load reviews»

Seen in the LD browser pass (2026-12-01, `docs/design-pass/evidence/LD.md`, «Pre-existing defect»). Same behaviour on `main` before LD.
A signed-in non-member opening a lesson of a paid course (for example its open preview lesson) gets the reviews section error. The lesson route reads the learning review list unconditionally (`frontend/src/routes/learn.$.tsx`, `useInfiniteQuery(learn.reviews(course.id))`). The server refuses a viewer who cannot consume the course (`backend/internal/discussion/application/application.go`, `LearningReviews` → `CanConsumeBy` → `ErrForbidden`, 403).
Fix direction (to decide in the task's checkpoint, against `docs/ratings/report.md` and `docs/enrollment/report.md`): do not read or show learning reviews for a viewer who cannot consume the course, or show the public review list there. Prove it with an e2e case: a non-member on a paid course's preview lesson sees no error.
Owner: «Yes» to taking it as a separate task (2026-12-01). Status: planned; priority is the owner's call.

## Pre-code checkpoint (2026-12-02)
- Owner: «Спочатку DP2-REV1, DP2-NF1, E2E-B19, DP2-ACC1 після їх закриття повернемось до DP4» (2026-12-02). Branch `dp2-tails`, one PR with DP2-NF1, E2E-B19, DP2-ACC1; each task its own commit and review section.
- Decision (author, 2026-12-02, closes «show the public review list under the lesson»): the lesson route reads the learning review list only for a viewer who can consume the course (owner, admin, membership active or blocked — the server's `CanConsume` at course level). For anyone else (non-member on a preview lesson) it does not send the request and the reviews section shows a quiet line with a link to the course page's reviews. Reason: the learning list exists for members (progress per review, own review); the public list already lives on the course page; one list per place.
- Check: unit — no learning-reviews request and the link shown for a non-member; members unchanged. e2e — a signed-in non-member on a paid course's preview lesson sees no reviews error and no 403 on `/learn/.../reviews`.
- Impact: frontend `routes/learn.$.tsx`, the review block, locales; no API change. READY.

## Implementation evidence (2026-12-02, `dp2-tails`)
- Implementation (Codex, from the author's brief; owner instruction is in the checkpoint above). The learning route checks existing course membership and ownership reads before enabling the list. Administrators, the owner, and active and blocked members retain the list. The fallback links directly to the public reviews heading. The separate own-review panel retains its existing behavior.
- Unit proof: `frontend/src/routes/route-guards.test.tsx` verifies the request and UI for no membership, revoked, active, blocked, owner and admin. The paid-preview case in `frontend/e2e/purchase.spec.ts` uses the stored student session and asserts zero learning-review requests and navigation to the public reviews.
- `npm run format`, `npm run typecheck`, `npm run lint` and `npm test` passed (1,760 tests). `npx playwright test --list` discovered the browser case. Browser execution remains pending (the brief excluded e2e runs).

## Review finding 1 fix (2026-12-02, `dp2-tails`)
- Author's brief to Codex (review finding 1): “a 403 refusal of the learning review list … re-reads the learning course (membership) … the section shows the same fallback link instead of an error; no request loop.”
- The catalog adapter preserves the endpoint's `403 course_forbidden`. Pagination and refetch use the same access refresh as playback, re-reading the learning outline and this viewer's enrollment. The existing review gate then disables the list and shows its public reviews link when the refreshed membership is revoked.
- Four new rstest cases cover pagination, list refetch, and retry for service and response failures. Both revocation cases stalled on stale membership before the change. All 10 DP2-REV1 cases passed after the change.
- From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and `npm test` passed. Rstest passed 1,764 tests in 120 files with zero skips on the retry with loopback access. `git diff --check` passed. E2E, Make and Docker were excluded for this review fix. No commit was made.

- Independent Codex review of `dp2-tails` (`docs/design-pass/_wip-review-tails-code*.md`): R1 — REV1 BLOCK (revoked viewer 403 on «More reviews»), NF1/ACC1/B19 PASS; fix `656a463e`; **R2 — all four PASS**. Non-blocking R2 note: media-404 recovery on the lesson now also waits for the membership re-read (up to ~5 s if that request stalls).

## Ordered gate repair checkpoint (2026-12-02)

Author's brief after the gate failure on `dp2-tails@a77a9d83`: diagnose LD-11 (и) and preserve the same-tab held-write proof. READY for the small follow-up. The trace shows the session fetch identifies B and B's own review loads, with neither membership nor list requested after navigation. Use the observed session that the protected route refreshes to identify the viewer throughout the lesson. Preserve the member/owner/admin eligibility policy and existing browser test. Scope is the learning route and its regression test. No tracked changes were present at intake. Browser evidence and command results are in [the working log](../../docs/design-pass/_wip-tails-gatefix.md).

62f4042d gated reviews on the root's identity snapshot, which still represented the signed-out viewer when the /learn guard confirmed B's session during same-tab navigation. The lesson now reads the session that the guard refreshed and scopes memberships, review lists, and writes to that viewer. The route regression reproduced B's own review plus the empty list before the fix, then passed with A's updated review in B's list. The ten existing REV1 checks also passed. Frontend format, lint, typecheck, and the full suite passed (1,765 tests). The original LD-11 (и) held-PUT browser test remains intact and awaits a build containing the repair.
- Ordered `make check` (owner: «Так, запускай», 2026-12-02, Kiri): attempt 1 on `a77a9d83` red — e2e DP2-ACC1 (blocked member still offered «Купити курс»: `CanPurchaseBy`) and ratings LD-11 (и) (REV1 gate read the cached signed-out identity); both product defects fixed `205afa8a`, review R3 PASS. **Attempt 2 on `205afa8a`: GATE_EXIT=0**, unit 1765, e2e 202 passed (26.8 min), B19 total=21, maximum consecutive=1.
- **Merged** as PR #130, squash `cad6174e` (owner: «Merge», 2026-12-02). Closed.
