# QA2 — destructive actions run without confirmation

Found by the functional screen inventory for DP4 (`design/prototype/SCREENS.md`, 2026-12-03); confirmed in code by the author the same day.
No confirmation before: admin user delete (`/admin/users`), comment remove and review remove (moderation), roster block, refund approve/decline (`/admin/refunds`); also lesson-document section and material delete in the document builder. One click is final.
Fix direction (checkpoint to decide per action): an inline confirm like LD's comment delete (plan §19 LD, no dialog) or a React Aria dialog for irreversible admin actions; keyboard focus returns to the trigger; e2e for each.
Status: planned.

## S4 implementation evidence

- 2026-12-05 — The author's S4 implementation brief requested one shared React Aria confirmation, integration for all eight QA2 actions, both locales, unit coverage, and updates to existing Playwright interactions. The owner chose the dialog for every action in [the S4 pre-code checkpoint](../in-progress/qa-product-fixes.md#s4--pre-code-checkpoint-2026-12-05).
- Implemented on `qa-fixes` at working-tree base `883d1dc8`. User delete, comment and review removal, roster block, refund approval and decline, section delete, and material delete name the target and describe the effect. Cancel is the initial focus and restores focus to the trigger, as does Escape. Pending and errors are shown in the dialog, with a synchronous duplicate-submit guard. When a successful action removes its trigger, focus goes to the existing result or editor control, or to a stable list or section heading.
- Unit tests cover all eight triggers and the shared dialog's pending, error, keyboard, and focus behavior. Six existing Playwright scenarios now confirm inside a dialog scoped by role and name. The recorded refund outcome and the roster communication restriction follow their current backend behavior.
- Frontend verification from `frontend/`, in order: `npm run format` exit 0, `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test` with loopback exit 0 (1,820 passed across 124 files, zero failed or skipped). `git diff --check` passed. The test declaration audit found zero removed `test(`, `it(`, or `test.each(` lines.
- Docker and Playwright were not run per the implementation brief. Browser verification of light/dark and 200% text zoom remains open.
