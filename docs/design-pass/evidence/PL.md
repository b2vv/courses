# PL — browser evidence (design-pass §19.3)

| | |
|---|---|
| Date | 2026-12-01 |
| Branch | `design-pass-pl` |
| Build | frontend from `76c1b095` on the local e2e stack (Kiri, `docker-compose.e2e.yml`); measured by the e2e test `PL states` (`frontend/e2e/playback.spec.ts`), last targeted run on `2617605c` |
| Account | test student from `frontend/e2e/auth.ts`; the playback suite's own fixture course (real HLS) |
| Captures | written by the test to `test-results/` and kept in the session scratchpad only (not committed) |

## Observed

| Row | State | Viewport | Observation | Result |
|---|---|---|---|---|
| PL-1 | paused, playing | 1440 | controls inside the dark frame, no light strip or grey border; time row above the buttons; control bar background = frame background (computed) | PASS |
| PL-2 | paused | 1440 | play/pause 44×44 (±1), central play 72 px in the primary colour | PASS |
| PL-3 | all | 1440 | volume, settings, PiP, fullscreen 44×44 (±1) | PASS |
| PL-3 | focus | 320 at 100 % and 200 %, 1440 at 200 %; light and dark | Tab through scrubber, play, volume, volume slider, settings, PiP, fullscreen and the open settings menu (speed, quality): every ring inside the viewport and not clipped by an ancestor with overflow | PASS |
| §19.5 | buffering | 1440 | all segments held; 240 s unbuffered before the seek, `readyState` < 3 and `currentTime` still after 1.5 s; spinner shown; playback resumes on release | PASS |
| §19.5 | settings open | 1440 | dialog above the bar, speed and quality groups | PASS |
| §19.5 | fullscreen | 1440 | the frame enters `:fullscreen` (required; a refusal fails the test) | PASS |
| §19.5 | end with «Далі» | 1440 | lesson 3 → «Наступний урок · Fourth lesson», «Відтворити зараз», «Переглянути знову» (the card shows only when the next lesson has a ready video) | PASS |
| seek rail | played / buffered / empty | light and dark | played fill on the buffered fill 3.56:1, on the empty rail 6.43:1 (computed paint, WCAG 1.4.11 ≥ 3:1). Round-1 review measured 1.05:1 with the primary colour; fixed with `--color-player-accent` | PASS after fix |
| layout | baseline classes | 320, 390, 768, 1024, 1440 | phones (≤ 42rem): tools row right-aligned (owner 2026-12-01); no clipping | PASS |

## Not checked here

| What | Why |
|---|---|
| volume slider fill contrast | plan §19.3 PL-3 keeps the slider as is (`accent-color: primary`) — NOT_TESTED |
| reduced motion autoplay countdown | the test runs with reduced motion; countdown covered by unit tests |
