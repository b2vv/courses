# QA4 — `/teach/courses/<id>`: hardcoded copy and raw error codes

Found by the functional screen inventory for DP4 (`design/prototype/SCREENS.md`, 2026-12-03); confirmed in code by the author the same day.
The instructor course workspace has Ukrainian headings written in the component (no i18n keys, English UI falls back), and its error states print raw error codes instead of copy.
Fix direction: move the strings to `uk.ts`/`en.ts`, map error codes to named messages like the rest of the client; unit test for the error copy.
Status: planned.
