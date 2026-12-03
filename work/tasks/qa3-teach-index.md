# QA3 — `/teach` has no index: «Модерація» opens an empty page

Found by the functional screen inventory for DP4 (`design/prototype/SCREENS.md`, 2026-12-03); confirmed in code by the author the same day.
There is no `teach.index` route (`frontend/src/routes` has `teach.tsx`, `teach.courses.$courseId.tsx`, `teach.learners.tsx`, lesson editor), so the instructor nav item that points at `/teach` renders the layout with an empty main. The instructor report describes an overview there.
Fix direction: an instructor overview (own courses with links to their workspaces, open reports) or point the nav at an existing page; check against `docs/instructor/report.md`.
Status: planned.
