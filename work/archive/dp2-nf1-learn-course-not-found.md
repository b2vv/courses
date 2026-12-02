# DP2-NF1 — a lesson URL of a missing course says «Could not check your session»

Seen while implementing PL (2026-12-01), read from the code on `main` @ `4845f8fd`; not yet reproduced in a browser.
`/learn/<slug>/<lessonId>` reads the learning course in the route loader (`frontend/src/routes/learn.$.tsx`, `ensureRouteQuery(... context.learn.course(slug))`). For an unknown slug the server answers 404 and the adapter maps it to `course_not_found` (`frontend/src/modules/playback/adapters/playback-repository.ts:62`). The route's `errorComponent` is `LearnRouteFailure` (`frontend/src/modules/identity/ui/ProtectedRouteStates.tsx`), which handles only `course_forbidden` and renders everything else as `ProtectedRouteFailure` — the session-check failure «Не вдалося перевірити сесію» with a retry. A missing course is not a session problem; a missing lesson in an existing course already throws `notFound()`.
Fix direction (to decide in the task's checkpoint): map `course_not_found` to the route's not-found state (the 404 page from G0), keep the retry state for real dependency failures. Prove it with a unit test on `LearnRouteFailure`/the loader and an e2e visit to a non-existent course slug.
Status: planned; priority is the owner's call.

## Pre-code checkpoint (2026-12-02)
- Owner: same instruction as DP2-REV1 (2026-12-02). Branch `dp2-tails`.
- Decision (author, 2026-12-02): `course_not_found` from the learning course read renders the route's not-found page (the G0 404 «сторінку не знайдено» state), like a missing lesson in an existing course; `course_forbidden` keeps `LearnAccessDenied`; every other error keeps the retry state. Browser verified before the fix.
- Check: unit on `LearnRouteFailure`/the loader for the three branches; e2e: a signed-in user opening `/learn/<unknown-slug>/<uuid>` sees the 404 page, not «Не вдалося перевірити сесію».
- Impact: frontend `modules/identity/ui/ProtectedRouteStates.tsx` and/or `routes/learn.$.tsx`. READY.

## Implementation evidence (2026-12-02, `dp2-tails`)
- Implementation (Codex, from the author's brief; owner instruction is in the checkpoint above). The learning route maps a missing course to the same G0 404 used for a missing lesson. Access denial, dependency retry and stale preview-link recovery retain their existing states.
- Unit proof: `frontend/src/routes/route-guards.test.tsx` verifies the 404, denied and retry branches on direct lesson URLs. The unknown-course case in `frontend/e2e/route-guards.spec.ts` uses the stored student session.
- `npm run format`, `npm run typecheck`, `npm run lint` and `npm test` passed (1,760 tests). `npx playwright test --list` discovered the browser case. Browser execution remains pending (the brief excluded e2e runs).

- Independent Codex review of `dp2-tails` (`docs/design-pass/_wip-review-tails-code*.md`): R1 — REV1 BLOCK (revoked viewer 403 on «More reviews»), NF1/ACC1/B19 PASS; fix `656a463e`; **R2 — all four PASS**. Non-blocking R2 note: media-404 recovery on the lesson now also waits for the membership re-read (up to ~5 s if that request stalls).
- Ordered `make check` (owner: «Так, запускай», 2026-12-02, Kiri): attempt 1 on `a77a9d83` red — e2e DP2-ACC1 (blocked member still offered «Купити курс»: `CanPurchaseBy`) and ratings LD-11 (и) (REV1 gate read the cached signed-out identity); both product defects fixed `205afa8a`, review R3 PASS. **Attempt 2 on `205afa8a`: GATE_EXIT=0**, unit 1765, e2e 202 passed (26.8 min), B19 total=21, maximum consecutive=1.
- **Merged** as PR #130, squash `cad6174e` (owner: «Merge», 2026-12-02). Closed.
