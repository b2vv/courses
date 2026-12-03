# QA1 — sign-in shows a raw key when logins are rate limited

Found by the functional screen inventory for DP4 (`design/prototype/SCREENS.md`, 2026-12-03); confirmed in code by the author the same day.
`LoginView.tsx` renders `t(`login.error.${errorCode}`)`; the session adapter maps a 429 `rate_limited` answer (`modules/identity/adapters/session-repository.ts:76-77`), but `login.error` in `uk.ts`/`en.ts` has no `rate_limited` entry, so the person sees the key `login.error.rate_limited`. Also check what nginx's own 429 (login zone, not the API body) maps to.
Fix direction: add the copy in both locales (e.g. «Забагато спроб входу. Спробуйте за хвилину.»), a unit test, and a test that every `LoginErrorCode` has copy.
Status: planned.
