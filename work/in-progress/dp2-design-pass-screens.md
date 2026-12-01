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

## Next action
Author: branch `design-pass-ld` from `main`, implement LD (§19.2), then ordered `make check` (needs the owner's consent), independent Codex code review, PR. Then PL, then CC. Not checked yet: nothing implemented; the plan is a static review only.

## Related
- [`../tasks/dp4-client-redesign.md`](../tasks/dp4-client-redesign.md) starts after CC.
- [`../tasks/dp2-srv1-comment-write-response.md`](../tasks/dp2-srv1-comment-write-response.md) — server defects found by the plan review (Л-SRV1).
