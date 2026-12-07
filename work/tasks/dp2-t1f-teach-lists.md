# DP2-T1F — teach course lists: refresh, error text, cache by viewer

Index row: [`work/tasks.md`](../tasks.md) DP2-T1F. Source: independent code review of T1 (2026-12-07), "Pre-existing problems". All were on `main` before [#132](https://github.com/b2vv/courses/pull/132).
Status: proposed, not authorized.

1. **"Show more" and a background refresh cancel each other** in the queue, roster and comments lists. A click can lose its page, or a refresh after a write can be dropped and the next page is appended to old data. Confirmed in source; not reproduced in a browser.
2. **Named errors show generic text.** The backend sends `report_own_person` with 403, the adapter accepts it only with 400, so its message never appears. 401 and timeouts in roster and author actions are generic too.
3. **Teach and roster query keys do not include the viewer.** After a sign-out and sign-in as another user in the same tab, cached lists of the previous user can be read for up to 60 s. The API still checks access. Confirmed in source; not reproduced in a browser.

Done when: each item has a test that failed before the fix, an independent review passes and the ordered `make check` is green.
