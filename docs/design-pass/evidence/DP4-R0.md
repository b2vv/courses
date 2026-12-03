# DP4 R0 — tokens and shell: browser evidence

| | |
|---|---|
| Date | 2026-12-03 |
| Plan | [`work/in-progress/dp4-client-redesign.md`](../../../work/in-progress/dp4-client-redesign.md) «R0 … revision 7» (plan critique round 7: `VERDICT: ACCEPTED`) |
| Code | branch `dp4-r0-tokens-shell`: `0c09e0ac` (R0) + the review fix (nav gap 8 px), after image `496de766904b` (`courses-frontend:dp4-r0-after`) for the supplementary rows |
| Stack | Kiri, `http://localhost:8080`, e2e compose config; only the `frontend` container swapped |
| Before image | `courses-frontend:dp4-before` `1ad617333503`, built from `git archive 64c7d030` (= `main`, no frontend change since `85137021`). Its measurements equal those of the first baseline image `e27c1a037155` (built from the branch before any code): 0 differing heading/geometry/overflow rows |
| After image | `courses-frontend:dp4-r0-after` `e907b11d97ab`, built from the branch at `0c09e0ac` |
| Method | Playwright 1.62 Chromium, `deviceScaleFactor` 1, `reducedMotion: reduce`; 200 % = `html{font-size:200%}`; forced colors = `forcedColors: 'active'`. Scripts and raw output: [`DP4-R0-data/`](DP4-R0-data/) (`r0-measure.mjs` → `before.json` / `after.json`, 70 rows each; `r0-matrix.mjs` → 50 captures per side) |
| Accounts | test accounts from `frontend/e2e/auth.ts`; audit fixture `dp4-audit-mx61xdyc` (now with Ready media and a transcript on its preview lesson) |

## R0-1/R0-2 — headings (1440, 16 px root)

| Route / state | Before | After | Expected |
|---|---|---|---|
| `/courses` page `h1` · card titles | 71.2 · 25.44 | **32 · 21** | 32 · 21 |
| `/courses/<slug>` `h1` · «Про курс», «Програма», «Відгуки» · `.availability h2` | 71.2 · 25.44 · 18.4 | **32 · 21 · 18.4** | 32 · 21 · own 18.4 |
| course 404 · unmatched URL 404 · student on `/admin/courses` | 71.2 each | **32** each | 32 |
| `/login` · `/learn` (+ card `h2`) · `/settings/account` (+ 3 `h2`) | 71.2 (25.44) | **32 (21)** | 32 (21) |
| lesson `h1` · «Відео уроку», «Транскрипт», «Обговорення», «Ваш відгук», «Відгуки» · «Зміст курсу» | 33.6 · 25.44 · 21.6 | 33.6 · **21** · 21.6 | own · 21 · own |
| `/` home hero `h1` | 75.52 | 75.52 | unchanged (R1) |
| `/admin` `h1` · draft «Видалити» dialog `h2` / button radius | 38.4 · 24 / 10 px | 38.4 · 24 / 10 px | unchanged |
| `/teach/courses/<id>` `h1` · report dialog `h2` / button radius | 38.4 · 24 / 10 px | 38.4 · 24 / 10 px | unchanged |
| root error boundary outside the shell | — | — | NOT_TESTED live (cannot be induced); CSS winner: `:where([data-surface='client'])` needs the shell ancestor |
| `/orders/<id>` student, a real pending order (created 2026-12-03 through the course «Купити курс» on a second paid audit course `dp4-audit-order-mx7cn3ay`, `fixture-order.mjs`) | 71.2 «Оплата курсу» | **32** (1440 and 390) | 32 ([before](../screens/DP4/R0/before/order-1440-light.png) / [after](../screens/DP4/R0/after/order-1440-light.png)). Paid and failed states NOT_TESTED (they need the stub callback; same component, no own size rule) |
| `/orders/<unknown id>` («Замовлення не знайдено») | not measured | 32 | 32 |
| course pending (SPA move, delayed API, `pending-*.json`) | status «Завантажуємо курс» inside the shell, the catalog `h1` stays while loading | same; status 144–1296 at 1440, 32–288 at 320@200, light and dark, no overflow | as before |
| course failure (SPA move, API 503) | — | `h1` «Не вдалося завантажити курс» **32 px** (64 px at 200 %); retry link focus ring 3 px, inside the viewport, light and dark ([320@200 capture](../screens/DP4/R0/after/course-failure-320-200.png)) | 32 / retry reachable |
| `/login` two-factor step | — | — | NOT_TESTED: needs an account with TOTP enabled; the step's `h2` has no own size rule |

## R0-3 — control radius

In-shell client buttons 12 → **8 px** on every client route above; catalog card buttons stay 999 px (pill, R1). Menu-card portal button stays **6 px** (root token) and its `h2` **18 px**, light and dark, both after the same-document workspace sign-out (sentinel survives, body scope removed) and after the «На клієнт» link (sentinel gone = full reload) — `X signout *`, `E exit link`. Radius values are per sampled button (the first non-quiet in-shell button per route; none on `/`). An explicit `data-theme` override is N/A: no product code sets it (`rg -n "dataset\.theme|data-theme" frontend/src` matches CSS only). Admin/teach 10 px unchanged.

## R0-4 — header

| Check | Before | After |
|---|---|---|
| wide row height (1440, 1089) | 85 | **65** (4rem + 1 px border) |
| compact row (1088 … 320) | 65 | 65 |
| 68em: 1088 compact / 1089 wide | yes | yes |
| 24em: guest «Увійти» beside «Меню» 384 hidden / 385 visible / 390 visible / 390@200 hidden | yes | yes |
| 16em at 32 px root: wordmark text 512 hidden / 513 visible | yes | yes |
| wordmark text (wide · compact) | 20.8/750 · 18 | **18/700 · 18** |
| wordmark tile | primary fill (the shared `.wordmark > span[aria-hidden]` (0,2,1) beat the gradient rule (0,2,0), so the gradient never showed) | **flat `--color-text` tile, no shadow**; selector lifted to (0,2,1) so the later rule wins, compact size rule lifted the same way |
| primary nav (current · other) | grey fill on both under hover | **14 px / 550**; current: 2 px primary border; hover: text underline only, no border |
| forced colors, «Моє навчання» hovered and focused, «Каталог» current | — | exactly one border (on «Каталог», `Highlight`), underline + 3 px outline on the other ([capture](../screens/DP4/R0/after/nav-forced-colors-1440.png)) |
| keyboard order (catalog, course, learn, account, lesson, order × 12 Tab stops at 1440, `A tab *`) | recorded | identical before/after (6/6), every stop has a 3 px solid outline |
| compact 390: controls · menu card inset · Escape · focus return (`D compact *`) | — | wordmark 151×44, «Увійти» 78×44, «Меню» 102×44; card 32/32 px; closes; focus back on «Меню»; guest light, student dark; at 390@200 forced colors the tile keeps a system-colour border and the glyph ([capture](../screens/DP4/R0/after/compact-forced-colors-390-200.png)) |
| nav, light and dark, current hovered / other hovered (`C nav *`) | — | the current link alone has the 2 px border; the underline is only on the hovered link |

Found and fixed during capture: a transparent reserve border was painted by forced colors as a visible system-colour border on the non-current link (two «current» marks). The reserve is now `padding-block-end: 2px`, the border exists only on the current link.

## R0-5 — footer

| Width | Before height | After height | One band? | Link heights |
|---|---|---|---|---|
| 1440 / 1089 / 1088 / 1024 | 204–256 | **93** | yes (brand and links on one line) | 44 |
| 768 / 767 | 281–333 | **93** | yes | 44 |
| 390 / 385 / 384 / 320 | 255–307 | **167** | stacked (brand, then links) | 44 |
| 768@200 · 513@200 · 512@200 · 390@200 · 320@200 | 467–688 | 291–517 | stacked | 45 |

Footer computed (`B footer computed`, before → after): text 14.4 → **14 px**; top border `--color-border` → **`--color-hairline`**; fill `--color-surface` → **none**; link 600 → **550**; heading 700 → **550**; wordmark 24/750 → **18/700**; tile primary → **ink**. Footer links reached by Tab for guest/student × UA/EN × 1440, 768, 390, 320@200, 768@200 (`B footer *`): one band at 1440 and 768, stacked below; document width = viewport everywhere; every link ring inside the viewport.

**Focus-ring criterion (decision 2026-12-03, author):** the plan's «focus outlines inside the shell» is replaced by «inside the viewport, not clipped». Measured: before R0, 24 of 30 footer link rings already reached past the shell edge (a link on the shell edge plus a 3 px ring at a 3–4 px offset), and so does every edge link on every page (retry link at 1440: x 144 with a 6 px ring). After R0 all 30 are inside the viewport. Closes: padding the footer nav to keep rings inside the shell.

## R0-6 — programme reflow and overflow (owner Q4)

| Page @200 % | Before doc width | After | Overflowing elements after |
|---|---|---|---|
| `/courses/dp4-audit…` 390 | 413 | **390** | none |
| `/courses/dp4-audit…` 320 | 413 (row `li` 32–413, `h3` to 372, nested `ol`…) | **372** | one element: the «Безкоштовно» `span` (`span < li < ol < li < ol.course-program`, 121–328); allowed residue, closed in R1. Preview link and its text 121–247, its focus ring inside the shell and viewport; shell, `h1`, header row and footer grid all within 32–288 (`G programme 320@200`) |
| `/courses`, `/login`, `/courses/go-backend-foundations` 390 and 320 | ≤ viewport | ≤ viewport | none |
| `/` 320 | 372 | 372 | hero `span` (pre-existing, home is R1) |
| all footer widths in the R0-5 table except the audit course at 320@200 | ≤ viewport | ≤ viewport | none |

## Captures

Before/after pairs (full page) in [`screens/DP4/R0/`](../screens/DP4/R0/): catalog 1440, course 1440 / 390 / 320 / 390@200, lesson 1440 and 390-dark, account 1440, learn 1440-dark, admin 1440-dark (unchanged). The full 50-capture matrix per side (390, 768, 1024, 1440 light; 390, 1440 dark; 390 and 1440 at 200 %; 320 — for catalog, course, learn, account, lesson, admin) was reviewed locally and is not committed (size).

## Pre-existing defects seen, not in R0

- compact header wraps to two rows at 320@200 and 513@200 (157 px) — before and after;
- home hero overflows at 320@200 (372 px) — home is R1;
- `/teach` workspace landing has no `h1` (T0-1 in `findings.md`).

## Regression predicates not re-run here

The CC-3/4/8 geometry predicates (incl. the exact three title rects at 1920), the 390 decision-box fold and sign-in limits, the dark 390/200 % scan and the admin-viewer menu at 200 % are e2e assertions (`catalog.spec.ts`, `enrollment.spec.ts`, `accessibility.spec.ts`); they run in the ordered `make check` and are NOT_TESTED until it runs.

## Not done here

Ordered `make check` (needs the owner's consent), independent Codex code review, PR.
