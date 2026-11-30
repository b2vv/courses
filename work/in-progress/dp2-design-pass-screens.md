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
- Plan §19, rev 11 at `c70c1361`. Independent Codex critique and defense: rev 1–10 BLOCKED (15 → 10 → 10 → 7 → 5 → 4 → 3 → 2 → 2 → 2), round 11 running. Review logs `docs/design-pass/_wip-review-dp19-*.md` (local).
- Order of PRs: LD (lesson, discussion with a rethought comment form, reviews, My learning, order) → PL (player look) → CC (catalog, course page, spacing).
- Audit fixtures live in the local stack (plan §9, 2026-11-30); removed after the slices are rechecked.

## Next action
Owner: none until the plan verdict. Author: on ACCEPTED, branch `design-pass-ld` from `main`, implement LD, ordered `make check`, Codex code review, PR.

## Related
- [`../tasks/dp4-client-redesign.md`](../tasks/dp4-client-redesign.md) starts after CC.
- [`../tasks/dp2-srv1-comment-write-response.md`](../tasks/dp2-srv1-comment-write-response.md) — server defects found by the plan review (Л-SRV1).
