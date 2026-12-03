# DP4 R0 — tokens and shell: browser evidence

| | |
|---|---|
| Date | 2026-12-03 |
| Plan | [`work/in-progress/dp4-client-redesign.md`](../../../work/in-progress/dp4-client-redesign.md) «R0 … revision 7» (plan critique round 7: `VERDICT: ACCEPTED`) |
| Code | branch `dp4-r0-tokens-shell`, commit `0c09e0ac` |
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
| `/orders/<unknown id>` student («Замовлення не знайдено») | not measured (the global default gave other pages 71.2) | **32** | 32. Paid/pending/failed states NOT_TESTED: the stack has 0 orders (`select count(*) from orders`); `OrderStatusView` `h1` has no own size rule |

## R0-3 — control radius

In-shell client buttons 12 → **8 px** on every client route above; catalog card buttons stay 999 px (pill, R1). Menu-card portal button stays **6 px** (root token) and its `h2` **18 px**, light and dark. Admin/teach 10 px unchanged.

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
| keyboard order (6 pages × 12 Tab stops at 1440) | — | identical before/after, every stop with a visible ring |

Found and fixed during capture: a transparent reserve border was painted by forced colors as a visible system-colour border on the non-current link (two «current» marks). The reserve is now `padding-block-end: 2px`, the border exists only on the current link.

## R0-5 — footer

| Width | Before height | After height | One band? | Link heights |
|---|---|---|---|---|
| 1440 / 1089 / 1088 / 1024 | 204–256 | **93** | yes (brand and links on one line) | 44 |
| 768 / 767 | 281–333 | **93** | yes | 44 |
| 390 / 385 / 384 / 320 | 255–307 | **167** | stacked (brand, then links) | 44 |
| 768@200 · 513@200 · 512@200 · 390@200 · 320@200 | 467–688 | 291–517 | stacked | 45 |

Footer text 14 px, wordmark 18/700 with the ink tile, no fill, hairline border. Guest and student (student adds «Моє навчання»).

## R0-6 — programme reflow and overflow (owner Q4)

| Page @200 % | Before doc width | After | Overflowing elements after |
|---|---|---|---|
| `/courses/dp4-audit…` 390 | 413 | **390** | none |
| `/courses/dp4-audit…` 320 | 413 | **372** | one: a `span` inside the nested lesson list (right 328 px); allowed residue, closed in R1 |
| `/courses`, `/login`, `/courses/go-backend-foundations` 390 and 320 | ≤ viewport | ≤ viewport | none |
| `/` 320 | 372 | 372 | hero `span` (pre-existing, home is R1) |
| all footer widths in the R0-5 table except the audit course at 320@200 | ≤ viewport | ≤ viewport | none |

## Captures

Before/after pairs (full page) in [`screens/DP4/R0/`](../screens/DP4/R0/): catalog 1440, course 1440 / 390 / 320 / 390@200, lesson 1440 and 390-dark, account 1440, learn 1440-dark, admin 1440-dark (unchanged). The full 50-capture matrix per side (390, 768, 1024, 1440 light; 390, 1440 dark; 390 and 1440 at 200 %; 320 — for catalog, course, learn, account, lesson, admin) was reviewed locally and is not committed (size).

## Pre-existing defects seen, not in R0

- compact header wraps to two rows at 320@200 and 513@200 (157 px) — before and after;
- home hero overflows at 320@200 (372 px) — home is R1;
- `/teach` workspace landing has no `h1` (T0-1 in `findings.md`).

## Not done here

Ordered `make check` (needs the owner's consent), independent Codex code review, PR.
