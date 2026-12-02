# DP2-ACC1 — a blocked member of a paid course sees the purchase screen

Found by the independent review of design-pass plan §19 rev 11 (2026-11-30); named there as Л-ACC1.
The access contract lets a blocked member consume content (`backend/internal/contracts/access/access.go:37-52`). The learning projection marks `Entitled` only for an active grant (`backend/internal/course/adapters/postgres/learning.go:125-127`), so `PurchaseRequiredBy` (`backend/internal/course/domain/learning.go:110-114`) locks paid lessons for a blocked buyer and shows the purchase screen.
Fix direction: derive the projection's entitlement from the same contract predicate (`CanConsume`). Prove it with a blocked paid member opening a paid lesson.
Related, same root: the public course read carries no viewer membership state, so a revoked buyer opening a paid receipt lands on the lesson purchase screen, where the repurchase refusal is suppressed (plan §19 Л-LD3).
Status: planned; priority is the owner's call.

## Pre-code checkpoint (2026-12-02)
- Owner: same instruction as DP2-REV1 (2026-12-02). Branch `dp2-tails`.
- Class (scanned 2026-12-02, `grep Entitled`): four adapters set `Entitled` only for an `active` membership — course learning (`learning.go:127`), lesson document (`document.go:116`), transcript (`transcript/.../repository.go:86`), image (`image/.../access.go:45`); `access.PurchaseRequired`/`accessExempt` read it, while `CanConsume` already treats `blocked` as a member.
- Decision (author, 2026-12-02, closes «per-adapter fix»): fix it once in the contract — the purchase/view exemption counts a blocked membership as owned, the same membership facts `CanConsume` uses (ADR 013: pure contract, modules map their own facts). Blocking still removes communication only (`CanCommunicate`, enrollment report §4); revoke still removes everything.
- Check: contract unit table for active/blocked/revoked/none × paid preview/non-preview; course/transcript/document/image tests that a blocked paid member is not purchase-required; e2e: a blocked member of a paid course opens a paid lesson (video/document), not the purchase screen, and still cannot comment.
- Impact: `backend/internal/contracts/access`, possibly tests in the four modules; frontend none. READY.

- Independent Codex review of `dp2-tails` (`docs/design-pass/_wip-review-tails-code*.md`): R1 — REV1 BLOCK (revoked viewer 403 on «More reviews»), NF1/ACC1/B19 PASS; fix `656a463e`; **R2 — all four PASS**. Non-blocking R2 note: media-404 recovery on the lesson now also waits for the membership re-read (up to ~5 s if that request stalls).

## Ordered gate repair checkpoint (2026-12-02)

Author's brief after the gate failure on `dp2-tails@a77a9d83`: fix the purchase button seen by a blocked paid member and scan the frontend purchase decisions. READY for the small follow-up. The trace shows the unlocked lesson and the API's `canPurchase: true`. Reuse the shared purchase-required rule for the outline's course-level flag. The public course decision and order endpoint already honor blocked membership. Scope is the learning domain and its regression test. No tracked changes were present at intake. Browser evidence and command results are in [the working log](../../docs/design-pass/_wip-tails-gatefix.md).

The learning DTO still carried `canPurchase: true` after 86c02811 unlocked the blocked member's lesson. `CanPurchaseBy` now shares the contract used by lesson locking, evaluated for the whole paid course. The new blocked-member case in `TestLearningCourseCanPurchaseBy` failed before the fix and passed afterward. The full non-integration `go test ./...` passed with loopback access. The original enrollment browser case still checks material, the absence of the purchase button, and comment denial. Re-running it against a build containing the repair remains pending.
- Ordered `make check` (owner: «Так, запускай», 2026-12-02, Kiri): attempt 1 on `a77a9d83` red — e2e DP2-ACC1 (blocked member still offered «Купити курс»: `CanPurchaseBy`) and ratings LD-11 (и) (REV1 gate read the cached signed-out identity); both product defects fixed `205afa8a`, review R3 PASS. **Attempt 2 on `205afa8a`: GATE_EXIT=0**, unit 1765, e2e 202 passed (26.8 min), B19 total=21, maximum consecutive=1.
- **Merged** as PR #130, squash `cad6174e` (owner: «Merge», 2026-12-02). Closed.
