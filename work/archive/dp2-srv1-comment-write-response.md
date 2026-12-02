# DP2-SRV1 — discussion writes report failure after commit

Index row: [`work/tasks.md`](../tasks.md) DP2-SRV1. Found by the independent review of design-pass plan §19 (rev 4–7, 2026-11-30); named there as Л-SRV1.
- POST comment commits, then builds the response by a separate read; a failed read returns 503 for a saved comment, so resending duplicates it (`backend/internal/discussion/application/application.go:268`, `adapters/postgres/repository.go:208`).
- PATCH the same (`repository.go:238`).
- Moderator delete commits the soft delete before the audit insert; an audit failure is reported as failure and a retry cannot restore the audit row (`application.go:318`, `moderation.go:117`).
Fix direction: build each response from the write's own result, and put the audit insert in the same transaction.
Status: planned; priority is the owner's call.

## Pre-code checkpoint (2026-12-02)
- Owner: «Fix comment, next slice CC» (2026-12-02) — taken as this task; CC follows.
- Size: small backend slice, one module (`internal/discussion`), no API shape change, no migration.
- Class (scanned 2026-12-02, `grep WriteModerationLog`/`Remove(`): a write committed, then a second statement whose failure is reported as the write's failure.
  1. POST comment (`application.go` Create → `InsertRoot`/`InsertReply`, then `Get`).
  2. PATCH comment (`repository.go` `UpdateBody` → `Get` after the update).
  3. Comment remove by a moderator (`Remove`, then `WriteModerationLog`).
  4. Dismiss comment reports (`DismissReports`, then `WriteModerationLog`).
  5. Dismiss review reports (`DismissReviewReports`, then `WriteModerationLog`).
- Decision (author, 2026-12-02, closes «read after commit» and «retry the read»): the response read and the audit insert run inside the write's own transaction, so either everything commits or nothing does: a failure **before** COMMIT leaves nothing and a retry is safe. Not covered — see Л-SRV1-COMMIT below. Check: integration tests that force the in-transaction read / audit insert to fail and assert no comment row, no edit, no removal, no dismissal persisted; plus the existing behaviour tests unchanged.
- Impact: HTTP responses and status codes unchanged on success; on failure the form keeps the draft and the person resubmits with the same button (LD-W). Frontend untouched.
- Verification: `go test ./...`, `make integration` (discussion), ordered `make check` with the owner's consent. Review: independent Codex code review (`review_mode=independent_subagent`).
- READY.

## Limitation Л-SRV1-COMMIT (author, 2026-12-02)
- Mechanism: if PostgreSQL commits and the connection drops before the driver receives the COMMIT acknowledgment, the request returns 503 although the write persisted; a resent POST gets a new id and duplicates the comment. Found by the independent review R1 (`docs/discussion/_wip-review-srv1-code.md`), traced in the pinned pgx source, not fault-injected. No magnitude was measured; the limitation rests on this mechanism.
- Also: a report dismissal resent after a lost acknowledgment can append a second audit entry (no duplicate dismissal, the dismissal itself is idempotent).
- Pre-existing: comment creation had the same ambiguity before this task (plus the separate post-commit read that this task removes). Not every write shares it: orders and comment reports already have replay protection.
- Open alternatives, neither taken here (owner's call as a separate task): (a) server-side — on a COMMIT error, look the comment up by the id already returned by `INSERT … RETURNING` before COMMIT and answer success if it exists; this narrows the case but the lookup can fail the same way; (b) a client idempotency key stored under a unique constraint, which also deduplicates separate resends.

## Implementation evidence
- Implementation `fdcc0d5d` (Codex, branch `dp2-srv1`): all five sites use adapter-owned transactions (`execWithModerationLog`, `readCommentAndCommit`); application passes the audit entry down; six PostgreSQL regression cases (root and reply creation, update, moderator remove, both dismissals) force the in-transaction read/audit to fail and assert nothing persisted; the three moderation cases then clear the fault and retry successfully, while root POST, reply POST and PATCH have their success covered by separate existing tests.
- Implementer's runs: `go build`, `go vet`, discussion unit tests, discussion integration tests on Kiri, `make lint` — passed. Ordered `make check` not yet run (needs the owner's consent).
- Independent Codex code review R1 (`docs/discussion/_wip-review-srv1-code.md`): BLOCK, one finding — the checkpoint over-claimed retry safety across a lost COMMIT acknowledgment. Answered by narrowing the decision and recording Л-SRV1-COMMIT; code unchanged.
- R3 (`_wip-review-srv1-code-r3.md`): **PASS**; two non-blocking wording notes applied (client resubmits with the same button; dismissal resend can add a second audit row).
- R2 (`_wip-review-srv1-code-r2.md`): BLOCK on the record only — pre-COMMIT claim confirmed accurate, fix complete; the limitation's supporting claims corrected (not all writes share it; no measured magnitude; server-side lookup alternative named).
- Ordered `make check` (owner: «Ну?» after the consent question, 2026-12-02, Kiri): attempt 1 on `7c649bd8` red at `make test` — 4 frontend timeouts in `CourseEditorView.test.tsx` (untouched by this branch) under host load average 31; the file passed alone. **Attempt 2 on `7c649bd8`: GATE_EXIT=0**, unit 1736, e2e 187 passed (28.5 min).
- **Merged** as PR #128, squash `cff2e6f2` (owner: «Merge», 2026-12-02). Closed; Л-SRV1-COMMIT alternatives remain the owner's call.
