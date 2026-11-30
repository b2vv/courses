# DP2-ACC1 — a blocked member of a paid course sees the purchase screen

Found by the independent review of design-pass plan §19 rev 11 (2026-11-30); named there as Л-ACC1.
The access contract lets a blocked member consume content (`backend/internal/contracts/access/access.go:37-52`). The learning projection marks `Entitled` only for an active grant (`backend/internal/course/adapters/postgres/learning.go:125-127`), so `PurchaseRequiredBy` (`backend/internal/course/domain/learning.go:110-114`) locks paid lessons for a blocked buyer and shows the purchase screen.
Fix direction: derive the projection's entitlement from the same contract predicate (`CanConsume`). Prove it with a blocked paid member opening a paid lesson.
Related, same root: the public course read carries no viewer membership state, so a revoked buyer opening a paid receipt lands on the lesson purchase screen, where the repurchase refusal is suppressed (plan §19 Л-LD3).
Status: planned; priority is the owner's call.
