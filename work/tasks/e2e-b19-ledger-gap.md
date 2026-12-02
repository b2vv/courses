# E2E-B19 — the e2e login ledger misses browser sign-ins in accounts.spec

Found by the independent code review of design-pass CC, round 2 (2026-12-02, `docs/design-pass/_wip-review-cc-code-r2.md` finding 4). Pre-existing on `main`; not introduced by CC.
B19 (`docs/admin/plan.md:681`) bounds host-originated `POST /auth/login` per e2e run to ≤7 total and ≤3 consecutive, counted by the ledger in `frontend/e2e/auth.ts` (`recordRequest`, `trackPageRequests`) and asserted in `frontend/e2e/auth.teardown.ts`. `frontend/e2e/accounts.spec.ts` signs in through the form (`login`, ~line 199) about 14 times without recording, so the teardown can report a count below the real one. The full gate has stayed green because the nginx login zone has not refused those requests, not because the budget holds.
Fix direction (checkpoint to decide): record every login POST in the ledger (e.g. `trackPageRequests` on the accounts pages), then either keep the budget and move accounts sign-ins to registration/disposable sessions where the test does not prove the form, or amend B19 with a dated decision and its mechanism.
Status: planned; priority is the owner's call.
