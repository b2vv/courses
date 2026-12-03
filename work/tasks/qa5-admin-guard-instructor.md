# QA5 — instructors reach admin-only screens and get a backend error

Found by the functional screen inventory for DP4 (`design/prototype/SCREENS.md`, 2026-12-03); confirmed in code by the author the same day.
`/admin` admits instructors (own courses, reduced editor — by design), but `/admin/learners`, `/admin/participant-reports` and `/admin/refunds` have no frontend admin guard: an instructor who opens them gets the backend's refusal as an error state. The plan names them admin screens.
Fix direction: a route guard that sends a non-admin to a named «немає доступу» state (or hides the links), keeping the backend check as the authority; e2e as instructor.
Status: planned.
