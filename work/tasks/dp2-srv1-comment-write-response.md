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
- Decision (author, 2026-12-02, closes «read after commit» and «retry the read»): the response read and the audit insert run inside the write's own transaction, so either everything commits or nothing does and a retry is safe. Check: integration tests that force the in-transaction read / audit insert to fail and assert no comment row, no edit, no removal, no dismissal persisted; plus the existing behaviour tests unchanged.
- Impact: HTTP responses and status codes unchanged on success; on failure the client already shows a retry (LD-W keeps the draft). Frontend untouched.
- Verification: `go test ./...`, `make integration` (discussion), ordered `make check` with the owner's consent. Review: independent Codex code review (`review_mode=independent_subagent`).
- READY.
