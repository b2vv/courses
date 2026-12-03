# QA2 — destructive actions run without confirmation

Found by the functional screen inventory for DP4 (`design/prototype/SCREENS.md`, 2026-12-03); confirmed in code by the author the same day.
No confirmation before: admin user delete (`/admin/users`), comment remove and review remove (moderation), roster block, refund approve/decline (`/admin/refunds`); also lesson-document section and material delete in the document builder. One click is final.
Fix direction (checkpoint to decide per action): an inline confirm like LD's comment delete (plan §19 LD, no dialog) or a React Aria dialog for irreversible admin actions; keyboard focus returns to the trigger; e2e for each.
Status: planned.
