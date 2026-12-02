# E2E-B19 — the e2e login ledger misses browser sign-ins in accounts.spec

Found by the independent code review of design-pass CC, round 2 (2026-12-02, `docs/design-pass/_wip-review-cc-code-r2.md` finding 4). Pre-existing on `main`; not introduced by CC.
B19 (`docs/admin/plan.md:681`) bounds host-originated `POST /auth/login` per e2e run to ≤7 total and ≤3 consecutive, counted by the ledger in `frontend/e2e/auth.ts` (`recordRequest`, `trackPageRequests`) and asserted in `frontend/e2e/auth.teardown.ts`. `frontend/e2e/accounts.spec.ts` signs in through the form (`login`, ~line 199) about 14 times without recording, so the teardown can report a count below the real one. The full gate has stayed green because the nginx login zone has not refused those requests, not because the budget holds.
Fix direction (checkpoint to decide): record every login POST in the ledger (e.g. `trackPageRequests` on the accounts pages), then either keep the budget and move accounts sign-ins to registration/disposable sessions where the test does not prove the form, or amend B19 with a dated decision and its mechanism.
Status: ledger coverage implemented on `dp2-tails`. Awaiting the owner's decision on the B19 total.

## Pre-code checkpoint (2026-12-02)
- Owner: same instruction as DP2-REV1 (2026-12-02). Branch `dp2-tails`.
- Step 1: record every browser and request login in the B19 ledger (accounts.spec and any other untracked site — scan `/auth/login` and the login form across `frontend/e2e`).
- Step 2: measure the real count on a full e2e run. If it exceeds 7 total or 3 consecutive, move sign-ins that do not prove the login form itself to registration/disposable sessions. Any remaining excess that the accounts journeys need (form, remember-me, 2FA) is an amendment of B19 (`docs/admin/plan.md:681`) — **owner's decision**, proposed with its mechanism (the e2e nginx login zone `infrastructure/nginx/login-req.e2e.conf`) and the measured number; not taken by the author.
- Check: the teardown prints the true count; ordered `make check` green.
- READY for step 1 and the measurement; step 2's amendment waits for the owner.

## Implementation and stop condition (2026-12-02)

The author's brief asked for a repository-wide static inventory and the four frontend checks below, with
the existing B19 ceilings and journey assertions preserved. `accounts.spec.ts` now records the
default page and the separate password-change verifier page with `trackPageRequests`. The other
login sites already used the ledger. See the [working log](../../docs/design-pass/_wip-tails-b19.md).

| Full-run login order | Planned POSTs | Form submissions required by the existing journeys |
| --- | ---: | --- |
| `setup`, auth setup | 3 | 2. The student and admin submit the form and follow the real `/admin` return URL, with different role outcomes. The instructor API POST bootstraps that role's stored session. |
| `chromium`, accounts | 14 | 12. Acc01–Acc08 signs in with the reset password and then with the changed email and password (2). Acc16 compares ordinary and remembered login cookies (2). Acc26–Acc29/Acc31 exercises wrong and valid TOTP, recovery success and reuse rejection, and rejection of a code invalidated by regeneration, including the fresh challenges needed to sign back in (7). A final password-only sign-in verifies the admin reset (1). The other two submissions provide a separate same-user session for the password-change revocation check and a signed-in starting point for TOTP enrolment. |
| `chromium`, purchase | 3 | 3. CC-1 (1), (2), and (5) each follow a real guest sign-in return URL to an available, reordered, or archived preview. |
| `playback`, R34 | 1 | 0. The API POST provides a verified non-member session to test denied playback. |
| **Total** | **21** | **17 retained form submissions** |

The planned maximum is **at most 2 consecutive** in the ledger. The setup student form and
instructor API POST can be adjacent. The admin form starts with a tracked navigation. Each
accounts and purchase submission has a tracked navigation leading into it. Playback records
requests before the outsider POST. The login-bearing projects execute in the dependency chain
`setup → chromium → media → playback-profile → playback → recovery`. The playback profile teardown
can share recovery's phase, and both finish before `login-budget`. Configuration uses
`fullyParallel: false`, one worker and zero retries.

The 17 form submissions already exceed the seven-POST total. Implementation stopped at ledger
coverage for the owner's decision, before any session migrations. Two fixture POSTs have extra
constraints. The password-change verifier needs a distinct live session for the same user, and
the instructor setup creates the stored instructor session other tests depend on. The B19 ceilings
remain 7 total and 3 consecutive.

nginx keys the `login` zone by client IP at `10r/m` in `infrastructure/nginx/nginx.conf`. Its
exact `/api/v1/auth/login` location includes `/etc/nginx/login-req.conf`. The production include
uses `burst=5 nodelay`. The e2e Compose overlay mounts
`infrastructure/nginx/login-req.e2e.conf` at that path with `burst=50 nodelay`. Other requests
end a ledger streak. The nginx bucket drains with elapsed time.

From `frontend/`, `npm run format`, `npm run typecheck`, `npm run lint`, and
`npx playwright test --list` passed. Playwright listed 202 tests in 32 files. The counts above
are static. Browser e2e and the ordered Make gate were not run (excluded by the brief).

## Owner decision (2026-12-02)
- «Ліміт 21, ≤3 поспіль» — B19 amended to ≤21 total, ≤3 consecutive (`docs/admin/plan.md` B19 row, `frontend/e2e/auth.teardown.ts`). Check: the ordered gate's teardown prints the true count.

- Independent Codex review of `dp2-tails` (`docs/design-pass/_wip-review-tails-code*.md`): R1 — REV1 BLOCK (revoked viewer 403 on «More reviews»), NF1/ACC1/B19 PASS; fix `656a463e`; **R2 — all four PASS**. Non-blocking R2 note: media-404 recovery on the lesson now also waits for the membership re-read (up to ~5 s if that request stalls).
- Ordered `make check` (owner: «Так, запускай», 2026-12-02, Kiri): attempt 1 on `a77a9d83` red — e2e DP2-ACC1 (blocked member still offered «Купити курс»: `CanPurchaseBy`) and ratings LD-11 (и) (REV1 gate read the cached signed-out identity); both product defects fixed `205afa8a`, review R3 PASS. **Attempt 2 on `205afa8a`: GATE_EXIT=0**, unit 1765, e2e 202 passed (26.8 min), B19 total=21, maximum consecutive=1.
- **Merged** as PR #130, squash `cad6174e` (owner: «Merge», 2026-12-02). Closed.
