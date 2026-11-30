# DP2-SRV1 — discussion writes report failure after commit

Index row: [`work/tasks.md`](../tasks.md) DP2-SRV1. Found by the independent review of design-pass plan §19 (rev 4–7, 2026-11-30); named there as Л-SRV1.
- POST comment commits, then builds the response by a separate read; a failed read returns 503 for a saved comment, so resending duplicates it (`backend/internal/discussion/application/application.go:268`, `adapters/postgres/repository.go:208`).
- PATCH the same (`repository.go:238`).
- Moderator delete commits the soft delete before the audit insert; an audit failure is reported as failure and a retry cannot restore the audit row (`application.go:318`, `moderation.go:117`).
Fix direction: build each response from the write's own result, and put the audit insert in the same transaction.
Status: planned; priority is the owner's call.
